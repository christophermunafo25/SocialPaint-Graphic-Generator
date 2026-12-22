/** A public link's own page (migration 0053, CJ 2026-12-08): the heading and
 * message the link's admin wrote for the people who open it, and the look of
 * the page around the form: what heads it, the page's color, the color
 * behind the graphic and the color of its buttons.
 *
 * Two readings of the same allowlist. parsePageStyle and parsePageText check
 * what an admin sends, strictly, and name what is wrong (template-links).
 * readPageStyle and readPageText read what is stored, leniently, keeping
 * only what is on the allowlist and in shape, so a row edited by hand still
 * opens (public-template, and the app reading either function's answer).
 *
 * One file in two places: supabase/functions/_shared/publicPage.ts for the
 * Deno runtime, which cannot import from src, and src/lib/publicLink/
 * pageStyle.ts for the app. The two stay byte-identical; change both or
 * neither (src/lib/publicLink/pageStyle.test.ts compares them). */

export const PAGE_HEADING_MAX = 80;
export const PAGE_MESSAGE_MAX = 280;

/** What heads the page: "primary", the workspace's primary logo (the
 * default, and never stored); "name", its name; "none", nothing; or one of
 * its logos, by brand_assets id. */
export type PageLogo = string;

export interface PageStyle {
  logo?: PageLogo;
  /** The page behind everything, as #RRGGBB. */
  pageColor?: string;
  /** The stage the graphic sits on. */
  stageColor?: string;
  /** Download PNG and Post to LinkedIn. */
  buttonColor?: string;
}

export const PAGE_COLOR_KEYS = ["pageColor", "stageColor", "buttonColor"] as const;
export type PageColorKey = (typeof PAGE_COLOR_KEYS)[number];

export type PageTextField = "heading" | "message";

const LOGO_MODES: readonly string[] = ["primary", "name", "none"];
const HEX_RE = /^#[0-9a-f]{6}$/i;
const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isColorKey = (key: string): key is PageColorKey =>
  (PAGE_COLOR_KEYS as readonly string[]).includes(key);

/** A logo choice: one of the three modes, or a logo's id. */
export const isPageLogo = (value: string): boolean =>
  LOGO_MODES.includes(value) || ID_RE.test(value);

export type PageStyleResult = { style: PageStyle | null; error?: never } | { error: string };

/** Check a page style an admin sent. Null or absent clears it. An unset key
 * (null) is left out, the primary logo is the default and is left out too,
 * and a style with nothing left in it is null. Anything off the allowlist or
 * out of shape is an error that names the setting, never its value. */
export function parsePageStyle(raw: unknown): PageStyleResult {
  if (raw === null || raw === undefined) return { style: null };
  if (typeof raw !== "object" || Array.isArray(raw)) {
    return { error: "pageStyle must be an object." };
  }
  const style: PageStyle = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (value === null || value === undefined) continue;
    if (key === "logo") {
      if (typeof value !== "string" || !isPageLogo(value)) {
        return { error: "pageStyle.logo must be primary, name, none or a logo's id." };
      }
      if (value !== "primary") style.logo = value.toLowerCase();
    } else if (isColorKey(key)) {
      if (typeof value !== "string" || !HEX_RE.test(value)) {
        return { error: `pageStyle.${key} must be a color written as #RRGGBB.` };
      }
      style[key] = value.toUpperCase();
    } else {
      return { error: "pageStyle holds a setting a page does not have." };
    }
  }
  return { style: Object.keys(style).length > 0 ? style : null };
}

/** Read a stored page style: the allowlisted keys that are in shape, and
 * nothing else. Null when nothing is left. Never throws. */
export function readPageStyle(raw: unknown): PageStyle | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const stored = raw as Record<string, unknown>;
  const style: PageStyle = {};
  if (typeof stored.logo === "string" && isPageLogo(stored.logo) && stored.logo !== "primary") {
    style.logo = stored.logo.toLowerCase();
  }
  for (const key of PAGE_COLOR_KEYS) {
    const value = stored[key];
    if (typeof value === "string" && HEX_RE.test(value)) style[key] = value.toUpperCase();
  }
  return Object.keys(style).length > 0 ? style : null;
}

const MAX_CHARS: Record<PageTextField, number> = {
  heading: PAGE_HEADING_MAX,
  message: PAGE_MESSAGE_MAX,
};

/** The words as the page shows them: the heading on one line, the message
 * with its line breaks but never more than one empty line in a row, both
 * trimmed. */
function tidyText(raw: string, field: PageTextField): string {
  if (field === "heading") return raw.replace(/\s+/g, " ").trim();
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Characters as a person counts them (code points), which is also how
 * Postgres's char_length counts them for the 0053 checks. */
const charCount = (text: string): number => Array.from(text).length;

export type PageTextResult = { text: string | null; error?: never } | { error: string };

/** Check a heading or message an admin sent. Null, absent or blank clears
 * it. Longer than the page allows is an error, never a quiet cut. */
export function parsePageText(raw: unknown, field: PageTextField): PageTextResult {
  if (raw === null || raw === undefined) return { text: null };
  if (typeof raw !== "string") return { error: `${field} must be text.` };
  const text = tidyText(raw, field);
  const max = MAX_CHARS[field];
  if (charCount(text) > max) return { error: `${field} must be at most ${max} characters.` };
  return { text: text || null };
}

/** Read a stored heading or message: tidied, cut to what the page allows,
 * blank as null. Never throws. */
export function readPageText(raw: unknown, field: PageTextField): string | null {
  if (typeof raw !== "string") return null;
  const text = Array.from(tidyText(raw, field)).slice(0, MAX_CHARS[field]).join("").trim();
  return text || null;
}
