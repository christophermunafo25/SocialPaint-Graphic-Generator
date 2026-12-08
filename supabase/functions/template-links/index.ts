// Admin management of public template links: list, create, rename, revoke,
// regenerate, and each link's own page (migration 0053): its heading and
// message, and the look of the page around the form.
//
// Every mutation lives here rather than behind an RLS write policy for two
// reasons. Tokens are minted server-side and stored with their hash (the
// gate checks only the hash; since 0033 the plaintext is kept too, so an
// admin can copy a link again), so the client must never be the thing that
// decides what a token is; and every action
// lands in the link audit trail, which only works if there is one door.
//
// Two authorisation checks, both required:
//   * requireRole(companyId, "admin") — the caller is an admin of the company
//     they claim.
//   * the template (or the link's template) actually belongs to that company.
// The second is what stops an admin of company A passing company A's id
// alongside company B's template id.

import { requireRole, serviceClient } from "../_shared/figma.ts";
import {
  GENERIC_ERROR,
  HttpError,
  handleOptions,
  jsonResponder,
  logError,
} from "../_shared/http.ts";
import {
  optionalFutureIso,
  optionalInt,
  optionalString,
  parseBody,
  requireEnum,
  requireUuid,
} from "../_shared/validate.ts";
import {
  hashToken,
  missingDependencies,
  mintToken,
  templateDependencies,
  type PublicBucket,
} from "../_shared/publicLink.ts";
import {
  parsePageStyle,
  parsePageText,
  readPageStyle,
  readPageText,
  type PageStyle,
} from "../_shared/publicPage.ts";

const MAX_LINKS_PER_TEMPLATE = 50;
const MAX_NAME_CHARS = 80;

/** The admin's view of a link. token_hash is not here and must never be:
 * it is not a working key, but there is no reason to move it around either. */
interface LinkView {
  id: string;
  name: string;
  allowUploads: boolean;
  /** The one variation this link renders, or null: the visitor chooses. */
  pinnedVariantId: string | null;
  expiresAt: string | null;
  useCap: number | null;
  useCount: number;
  revokedAt: string | null;
  createdAt: string;
  lastUsedAt: string | null;
  /** The page's own words for visitors, or null (migration 0053). */
  heading: string | null;
  message: string | null;
  /** What heads the page and its colors, or null for every default. */
  pageStyle: PageStyle | null;
}

// One literal, not a concatenation: the client's select() typing parses
// the column list from the literal type, and `string` falls to an error.
const LINK_COLUMNS =
  "id, name, allow_uploads, pinned_variant_id, expires_at, use_cap, use_count, revoked_at, created_at, last_used_at, heading, message, page_style";

/** A variation id is minted client-side (crypto.randomUUID, or a timestamp
 * slug where that is missing): an opaque token of bounded length and a
 * narrow charset, never looked up here. Null unpins. */
function optionalVariantId(v: unknown, field: string): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(v)) {
    throw new HttpError(400, `${field} is not a valid variation id.`);
  }
  return v;
}

interface LinkRow {
  id: string;
  name: string;
  allow_uploads: boolean;
  pinned_variant_id: string | null;
  expires_at: string | null;
  use_cap: number | null;
  use_count: number;
  revoked_at: string | null;
  created_at: string;
  last_used_at: string | null;
  heading: string | null;
  message: string | null;
  page_style: unknown;
}

const toView = (r: LinkRow): LinkView => ({
  id: r.id,
  name: r.name,
  allowUploads: r.allow_uploads,
  pinnedVariantId: r.pinned_variant_id ?? null,
  expiresAt: r.expires_at,
  useCap: r.use_cap,
  useCount: r.use_count,
  revokedAt: r.revoked_at,
  createdAt: r.created_at,
  lastUsedAt: r.last_used_at,
  heading: readPageText(r.heading, "heading"),
  message: readPageText(r.message, "message"),
  pageStyle: readPageStyle(r.page_style),
});

/** The link's own page from a create or update body (migration 0053): the
 * columns for exactly the keys the body names, each checked, blank as null.
 * A logo picked by id must be one of this company's own logos, so an admin
 * cannot head their page with another company's picture. */
async function pageColumns(
  db: ReturnType<typeof serviceClient>,
  body: Record<string, unknown>,
  companyId: string,
): Promise<Record<string, unknown>> {
  const columns: Record<string, unknown> = {};
  for (const field of ["heading", "message"] as const) {
    if (!(field in body)) continue;
    const words = parsePageText(body[field], field);
    if (words.error !== undefined) throw new HttpError(400, words.error);
    columns[field] = words.text;
  }
  if ("pageStyle" in body) {
    const look = parsePageStyle(body.pageStyle);
    if (look.error !== undefined) throw new HttpError(400, look.error);
    const logo = look.style?.logo;
    if (logo && logo !== "name" && logo !== "none") {
      const { data, error } = await db
        .from("brand_assets")
        .select("id")
        .eq("id", logo)
        .eq("company_id", companyId)
        .eq("kind", "logo")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new HttpError(400, "That logo isn't one of this workspace's logos.");
    }
    columns.page_style = look.style;
  }
  return columns;
}

/** How long the throwaway URLs from the existence check live. They never
 * leave this function; the TTL only bounds them if one ever did. */
const EXISTENCE_CHECK_TTL_S = 60;

/** The signer missingDependencies asks: sign one bucket's paths with the
 * service role, the call public-template makes, and answer with the paths
 * that signed.
 *
 * Signing, not a storage.objects query: the project exposes only public and
 * graphql_public to the API, so `.schema("storage")` fails with PGRST106,
 * and every link for a template with an image returned a 500. */
function signablePaths(db: ReturnType<typeof serviceClient>) {
  return async (bucket: PublicBucket, paths: string[]): Promise<string[]> => {
    const { data, error } = await db.storage
      .from(bucket)
      .createSignedUrls(paths, EXISTENCE_CHECK_TTL_S);
    if (error) throw error;
    return (data ?? [])
      .filter((entry) => entry.signedUrl && !entry.error && entry.path)
      .map((entry) => entry.path as string);
  };
}

Deno.serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;
  const json = jsonResponder(req);

  try {
    const body = await parseBody(req);
    const companyId = requireUuid(body.companyId, "companyId");
    const action = requireEnum(body.action, "action", [
      "list",
      "create",
      "update",
      "revoke",
      "regenerate",
    ] as const);

    const caller = await requireRole(req, companyId, "admin");
    if ("error" in caller) return json({ error: caller.error }, caller.status);

    const db = serviceClient();

    if (action === "list" || action === "create") {
      const templateId = requireUuid(body.templateId, "templateId");
      const { data: template, error } = await db
        .from("templates")
        .select("id, company_id, status")
        .eq("id", templateId)
        .maybeSingle();
      if (error) throw error;
      // Not found and belongs-to-someone-else take the same answer: an admin
      // has no business learning that a template id exists elsewhere.
      const row = template as { id: string; company_id: string; status: string } | null;
      if (!row || row.company_id !== companyId) {
        throw new HttpError(404, "That template doesn't exist.");
      }

      if (action === "list") {
        const { data, error: listError } = await db
          .from("template_links")
          .select(LINK_COLUMNS)
          .eq("template_id", templateId)
          .order("created_at", { ascending: false });
        if (listError) throw listError;
        return json({ links: (data as LinkRow[]).map(toView) });
      }

      // Create. Only for a published template: a link to a draft would be a
      // link that refuses on its first open, which is worse than refusing to
      // create it.
      if (row.status !== "published") {
        throw new HttpError(400, "Publish this template before sharing a public link.");
      }

      // Every object the template paints has to exist, or the link would
      // refuse on its first open with no explanation the admin could see.
      const [tpl, flds] = await Promise.all([
        db
          .from("templates")
          .select("background_storage_path, variants")
          .eq("id", templateId)
          .single(),
        db
          .from("template_fields")
          .select("field_key, label, type, is_static, static_value")
          .eq("template_id", templateId),
      ]);
      if (tpl.error) throw tpl.error;
      if (flds.error) throw flds.error;
      const missing = await missingDependencies(
        templateDependencies(
          tpl.data as { background_storage_path: string | null; variants: unknown },
          (flds.data ?? []) as Parameters<typeof templateDependencies>[1],
        ),
        row.company_id,
        signablePaths(db),
      );
      if (missing.length) {
        const list = missing.map((m) => `“${m}”`).join(", ");
        throw new HttpError(
          400,
          `This template points at ${missing.length === 1 ? "an image that no longer exists" : "images that no longer exist"}: ${list}. Replace ${missing.length === 1 ? "it" : "them"} in the builder, then share.`,
        );
      }

      const { count, error: countError } = await db
        .from("template_links")
        .select("id", { count: "exact", head: true })
        .eq("template_id", templateId);
      if (countError) throw countError;
      if ((count ?? 0) >= MAX_LINKS_PER_TEMPLATE) {
        throw new HttpError(400, `A template can have at most ${MAX_LINKS_PER_TEMPLATE} links.`);
      }

      const page = await pageColumns(db, body, companyId);
      const token = mintToken();
      const { data: created, error: insertError } = await db
        .from("template_links")
        .insert({
          ...page,
          template_id: templateId,
          name: optionalString(body.name, "name", MAX_NAME_CHARS) ?? "",
          token_hash: await hashToken(token),
          // Stored retrievably since 0033 (at CJ's direction) so Insights
          // can offer copy-to-clipboard later. The gate never reads it.
          token,
          allow_uploads: body.allowUploads === undefined ? true : body.allowUploads === true,
          pinned_variant_id: optionalVariantId(body.pinnedVariantId, "pinnedVariantId"),
          expires_at: optionalFutureIso(body.expiresAt, "expiresAt", { maxYearsAhead: 5 }) ?? null,
          use_cap: optionalInt(body.useCap, "useCap", { min: 1, max: 1_000_000 }) ?? null,
          created_by: caller.userId,
        })
        .select(LINK_COLUMNS)
        .single();
      if (insertError) throw insertError;

      const link = toView(created as LinkRow);
      await audit(db, link.id, companyId, "created", caller.userId, { name: link.name });
      // The plaintext goes back with the new link; since 0033 it is also
      // stored, so the link can be copied again from Sharing or Insights.
      return json({ link, token });
    }

    // update / revoke / regenerate all address an existing link.
    const linkId = requireUuid(body.linkId, "linkId");
    const { data: existing, error: findError } = await db
      .from("template_links")
      .select("id, use_count, name, templates!inner(company_id)")
      .eq("id", linkId)
      .maybeSingle();
    if (findError) throw findError;
    const found = existing as {
      id: string;
      use_count: number;
      name: string;
      templates: { company_id: string };
    } | null;
    if (!found || found.templates?.company_id !== companyId) {
      throw new HttpError(404, "That link doesn't exist.");
    }

    if (action === "revoke") {
      // Immediate by construction: the gate reads revoked_at on every
      // request and nothing caches it, so the next open fails. There is no
      // expiry to wait out.
      const { data, error } = await db
        .from("template_links")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", linkId)
        .select(LINK_COLUMNS)
        .single();
      if (error) throw error;
      await audit(db, linkId, companyId, "revoked", caller.userId, {
        name: found.name,
        useCountAtRevoke: found.use_count,
      });
      return json({ link: toView(data as LinkRow) });
    }

    if (action === "regenerate") {
      // One action, two effects: the old token stops matching the moment the
      // hash is replaced, and the new one is live. There is no window in
      // which both work, and no second step an admin can forget.
      //
      // The count resets because the reason to regenerate is that the old
      // link got somewhere it shouldn't — an admin re-issuing a capped link
      // wants the cap to apply to the new audience, not to the leak. The
      // prior count is kept in the audit detail.
      const token = mintToken();
      const { data, error } = await db
        .from("template_links")
        .update({
          token_hash: await hashToken(token),
          // See the create path: retrievable since 0033.
          token,
          use_count: 0,
          revoked_at: null,
          last_used_at: null,
        })
        .eq("id", linkId)
        .select(LINK_COLUMNS)
        .single();
      if (error) throw error;
      await audit(db, linkId, companyId, "regenerated", caller.userId, {
        name: found.name,
        previousUseCount: found.use_count,
      });
      return json({ link: toView(data as LinkRow), token });
    }

    // update: name, expiry, cap, upload switch, pinned look, and the link's
    // own page. Never the token.
    const patch: Record<string, unknown> = await pageColumns(db, body, companyId);
    if ("name" in body) patch.name = optionalString(body.name, "name", MAX_NAME_CHARS) ?? "";
    if ("allowUploads" in body) patch.allow_uploads = body.allowUploads === true;
    if ("pinnedVariantId" in body) {
      patch.pinned_variant_id = optionalVariantId(body.pinnedVariantId, "pinnedVariantId");
    }
    if ("expiresAt" in body) {
      patch.expires_at =
        optionalFutureIso(body.expiresAt, "expiresAt", { maxYearsAhead: 5 }) ?? null;
    }
    if ("useCap" in body) {
      patch.use_cap = optionalInt(body.useCap, "useCap", { min: 1, max: 1_000_000 }) ?? null;
    }
    if (Object.keys(patch).length === 0) throw new HttpError(400, "Nothing to update.");

    const { data, error } = await db
      .from("template_links")
      .update(patch)
      .eq("id", linkId)
      .select(LINK_COLUMNS)
      .single();
    if (error) throw error;
    await audit(db, linkId, companyId, "updated", caller.userId, {
      changed: Object.keys(patch),
    });
    return json({ link: toView(data as LinkRow) });
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    logError("template-links", e);
    return json({ error: GENERIC_ERROR }, 500);
  }
});

/** Audit writes must never be the reason a link action fails — the action
 * already happened by the time we get here. Failures are logged loudly so a
 * silently unaudited trail is visible in the function logs. */
async function audit(
  db: ReturnType<typeof serviceClient>,
  linkId: string,
  companyId: string,
  action: "created" | "updated" | "revoked" | "regenerated",
  actorId: string,
  detail: Record<string, unknown>,
): Promise<void> {
  const { error } = await db.from("template_link_events").insert({
    link_id: linkId,
    company_id: companyId,
    action,
    actor_id: actorId,
    detail,
  });
  if (error) console.error("[template-links] audit write failed", action, linkId, error.message);
}
