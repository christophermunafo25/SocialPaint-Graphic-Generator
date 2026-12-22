import type {
  CompanyTemplateLink,
  TemplateLink,
  TemplateLinkPatch,
  TemplateLinkWithToken,
} from "../../types";
import type { PublicLinkStore } from "../interfaces";
import { readPageStyle, readPageText } from "../../publicLink/pageStyle";
import { isSupabaseConfigured, supabase } from "./client";

/** A link as template-links answers with it, its page (migration 0053) read
 * through the allowlist. A function deployed before 0053 sends no page at
 * all, which reads as every default. */
export function toTemplateLink(raw: TemplateLink): TemplateLink {
  return {
    ...raw,
    heading: readPageText(raw.heading, "heading"),
    message: readPageText(raw.message, "message"),
    pageStyle: readPageStyle(raw.pageStyle),
  };
}

/** Public share links. Every write goes through the template-links Edge
 * Function: the client never writes template_links, because the token has
 * to be minted and hashed somewhere the browser cannot reach, and because
 * every link action has to land in the audit trail on its way past.
 *
 * Since migration 0033 (CJ, 2026-09-15) the plaintext token is stored
 * beside its hash and admin-readable, so listAll returns it and a link can
 * be copied again later. The gate still checks only the hash. Links minted
 * before 0033 have no stored token; New address (regenerate) gives them
 * one. */
export class SupabasePublicLinkStore implements PublicLinkStore {
  isAvailable(): boolean {
    return isSupabaseConfigured;
  }

  async list(companyId: string, templateId: string): Promise<TemplateLink[]> {
    const { links } = await this.call<{ links: TemplateLink[] }>({
      companyId,
      action: "list",
      templateId,
    });
    return links.map(toTemplateLink);
  }

  async create(
    companyId: string,
    templateId: string,
    input: TemplateLinkPatch,
  ): Promise<TemplateLinkWithToken> {
    const result = await this.call<TemplateLinkWithToken>({
      companyId,
      action: "create",
      templateId,
      ...input,
    });
    return { ...result, link: toTemplateLink(result.link) };
  }

  async update(companyId: string, linkId: string, patch: TemplateLinkPatch): Promise<TemplateLink> {
    const { link } = await this.call<{ link: TemplateLink }>({
      companyId,
      action: "update",
      linkId,
      ...patch,
    });
    return toTemplateLink(link);
  }

  async revoke(companyId: string, linkId: string): Promise<TemplateLink> {
    const { link } = await this.call<{ link: TemplateLink }>({
      companyId,
      action: "revoke",
      linkId,
    });
    return toTemplateLink(link);
  }

  async regenerate(companyId: string, linkId: string): Promise<TemplateLinkWithToken> {
    const result = await this.call<TemplateLinkWithToken>({
      companyId,
      action: "regenerate",
      linkId,
    });
    return { ...result, link: toTemplateLink(result.link) };
  }

  /** The Sharing inventory is a READ, so it goes straight to the table under
   * RLS (admin_read_template_links already scopes rows to the caller's own
   * company; the inner join makes the companyId contract explicit) rather
   * than through the Edge Function, which exists for mutations. */
  async listAll(companyId: string): Promise<CompanyTemplateLink[]> {
    const { data, error } = await supabase()
      .from("template_links")
      .select(
        "id, name, allow_uploads, pinned_variant_id, expires_at, use_cap, use_count, " +
          "revoked_at, created_at, last_used_at, template_id, token, templates!inner(name, company_id)",
      )
      .eq("templates.company_id", companyId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (
      data as unknown as Array<{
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
        template_id: string;
        token: string | null;
        templates: { name: string } | null;
      }>
    ).map((r) => ({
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
      templateId: r.template_id,
      templateName: r.templates?.name ?? "(deleted template)",
      token: r.token ?? null,
    }));
  }

  /** The function answers a refusal with `{ error }` and a 4xx, which
   * functions.invoke surfaces as a transport error whose body the caller
   * cannot see. Read it back so the admin gets the real sentence ("Publish
   * this template before sharing a public link") rather than a status code. */
  private async call<T>(body: Record<string, unknown>): Promise<T> {
    const { data, error } = await supabase().functions.invoke("template-links", { body });
    if (error) {
      const detail = await readErrorMessage(error);
      throw new Error(detail ?? "That didn't work. Try again.");
    }
    return data as T;
  }
}

async function readErrorMessage(error: unknown): Promise<string | null> {
  const response = (error as { context?: Response }).context;
  if (!(response instanceof Response)) return null;
  try {
    const body = (await response.clone().json()) as { error?: string };
    return typeof body.error === "string" ? body.error : null;
  } catch {
    return null;
  }
}
