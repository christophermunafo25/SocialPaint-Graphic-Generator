// The anonymous read client.
//
// Plain fetch, deliberately: this module is the whole data layer for the
// public page, and it must not be able to reach the authenticated Supabase
// client even by accident. It never imports src/lib/stores.
//
// What comes back is mapped by the SAME row mappers the authenticated client
// uses (toTemplate, toBrandKit, toBrandAsset). That is what guarantees a
// public fill and a member fill render from identical data — and therefore
// export an identical PNG.

import type { BrandAsset, BrandKit, TemplateSchema } from "../types";
import { supabaseUrl } from "../config/supabaseEnv";
import {
  toBrandAsset,
  toBrandKit,
  toTemplate,
  type BrandAssetRow,
  type BrandKitRow,
  type TemplateRow,
} from "../stores/supabase/rows";
import { readPageStyle, readPageText } from "./pageStyle";

/** Why a public link did not open. The server refuses every ineligible token
 * identically, so the client cannot tell expired from revoked from
 * never-existed — and the page must not pretend otherwise. */
export type PublicLinkFailure = "unavailable" | "rate-limited" | "offline";

export class PublicLinkError extends Error {
  constructor(readonly reason: PublicLinkFailure) {
    super(reason);
    this.name = "PublicLinkError";
  }
}

/** Whose page this is (premium polish D19): the workspace's name, and its
 * primary logo, signed, with the surfaces its tag names. */
export interface PublicWorkspace {
  name: string;
  logo: { url: string; surfaces: Array<"dark" | "light"> } | null;
}

/** The link's own page (migration 0053): the words its admin wrote for
 * visitors and the colors of the page around the form, each null when
 * unset. What heads the page is `workspace`. */
export interface PublicPage {
  heading: string | null;
  message: string | null;
  pageColor: string | null;
  stageColor: string | null;
  buttonColor: string | null;
}

export interface PublicTemplate {
  template: TemplateSchema;
  brandKit: BrandKit;
  /** Uploaded font files the schema renders with, already signed. */
  fontAssets: BrandAsset[];
  /** Whether image fields accept an upload through this link. */
  allowUploads: boolean;
  /** Lifetime of the signed asset URLs in this response, in seconds. */
  assetTtlSeconds: number;
  /** The variation this link is pinned to, or null. A pinned payload's
   * template carries only that variation, so the fill surface shows no
   * picker without needing to know why. */
  pinnedVariantId: string | null;
  /** Null when the function predates the header, the workspace has
   * neither a name nor a logo to show, or the link's page shows nothing at
   * the top. */
  workspace: PublicWorkspace | null;
  /** Null when the function predates 0053 or the link has no page of its
   * own: the page looks as it always has. */
  page: PublicPage | null;
}

interface PublicPayload {
  template: TemplateRow;
  brandKit: BrandKitRow;
  fontAssets: BrandAssetRow[];
  allowUploads: boolean;
  assetTtlSeconds: number;
  pinnedVariantId?: string | null;
  workspace?: unknown;
  page?: unknown;
}

const LOGO_SURFACES = ["dark", "light"] as const;

/** The header's name and logo, read defensively: anything malformed is
 * left out rather than shown. */
export function toPublicWorkspace(raw: unknown): PublicWorkspace | null {
  if (!raw || typeof raw !== "object") return null;
  const { name, logo } = raw as { name?: unknown; logo?: unknown };
  const label = typeof name === "string" ? name.trim() : "";
  const picture = logo && typeof logo === "object" ? (logo as Record<string, unknown>) : null;
  const url = typeof picture?.url === "string" ? picture.url : "";
  const tagged = Array.isArray(picture?.surfaces) ? (picture.surfaces as unknown[]) : [];
  const surfaces = LOGO_SURFACES.filter((s) => tagged.includes(s));
  const shown = url ? { url, surfaces: surfaces.length ? surfaces : [...LOGO_SURFACES] } : null;
  return label || shown ? { name: label, logo: shown } : null;
}

/** The link's page, read defensively like the header: words tidied and
 * held to the page's limits, colors only as #RRGGBB, and null when nothing
 * is left to show. */
export function toPublicPage(raw: unknown): PublicPage | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const { heading, message } = raw as { heading?: unknown; message?: unknown };
  const colors = readPageStyle(raw);
  const page: PublicPage = {
    heading: readPageText(heading, "heading"),
    message: readPageText(message, "message"),
    pageColor: colors?.pageColor ?? null,
    stageColor: colors?.stageColor ?? null,
    buttonColor: colors?.buttonColor ?? null,
  };
  return Object.values(page).some((value) => value !== null) ? page : null;
}

const endpoint = (name: string): string => `${supabaseUrl}/functions/v1/${name}`;

async function post(name: string, body: unknown): Promise<Response> {
  try {
    return await fetch(endpoint(name), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    // A dead connection is not a dead link, and telling a speaker on a train
    // that their link is invalid would send them to the wrong person.
    throw new PublicLinkError("offline");
  }
}

/** Fetch the one template this token opens.
 *
 * The token travels in the body, never the URL — a token in a query string
 * ends up in referrer headers and proxy logs. */
export async function fetchPublicTemplate(token: string): Promise<PublicTemplate> {
  const response = await post("public-template", { token });
  if (response.status === 429) throw new PublicLinkError("rate-limited");
  if (!response.ok) throw new PublicLinkError("unavailable");

  let payload: PublicPayload;
  try {
    payload = (await response.json()) as PublicPayload;
  } catch {
    throw new PublicLinkError("unavailable");
  }
  if (!payload?.template) throw new PublicLinkError("unavailable");

  return {
    template: toTemplate(payload.template),
    brandKit: toBrandKit(payload.brandKit),
    fontAssets: (payload.fontAssets ?? []).map(toBrandAsset),
    allowUploads: payload.allowUploads !== false,
    assetTtlSeconds: payload.assetTtlSeconds ?? 300,
    pinnedVariantId: payload.pinnedVariantId ?? null,
    workspace: toPublicWorkspace(payload.workspace),
    page: toPublicPage(payload.page),
  };
}

/** Tell the admin who sent this link what it produced.
 *
 * Fire and forget in every sense: it counts an event, it identifies nobody,
 * and a failure here must never be something the visitor sees. */
function recordPublicEvent(
  token: string,
  action: "download" | "share",
  variantId?: string | null,
): void {
  void post("public-link-event", {
    token,
    action,
    ...(variantId ? { variantId } : {}),
  }).catch(() => undefined);
}

/** The visitor exported a PNG, in the named look when the template has more
 * than one. */
export const recordPublicDownload = (token: string, variantId?: string | null): void =>
  recordPublicEvent(token, "download", variantId);

/** The visitor took that PNG to LinkedIn. Recorded on the CLICK, not on a
 * confirmed post — LinkedIn tells us nothing about what happens in their
 * composer, and intent to post is the honest thing to measure. The admin
 * dashboard labels it accordingly. */
export const recordPublicShare = (token: string): void => recordPublicEvent(token, "share");
