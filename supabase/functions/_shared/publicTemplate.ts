// The public read payload: exactly what an anonymous visitor needs to render
// and fill one template, and nothing else.
//
// The payload is shaped as the same snake_case ROWS the authenticated client
// already receives, so the browser maps it with the one existing mapper
// (src/lib/stores/supabase/rows.ts). That is deliberate. A second mapper
// would drift the moment someone adds a column, and a template that renders
// differently on the public page than it does for a signed-in member breaks
// the promise this feature makes: the exported PNG is byte-identical either
// way.
//
// The two tables are treated differently on purpose:
//
//   * templates      — an explicit ALLOWLIST. The row carries company_id,
//                      status, category, tags, autobuild_meta (which holds
//                      build provenance down to per-field rationale) and
//                      timestamps. None of it renders; all of it stays home.
//   * template_fields — passed through minus template_id, with the row id and
//                      any storage reference substituted. Every column on
//                      that table is a render property; passing them through
//                      is what keeps the two render paths in step.

import {
  fontAssetFamily,
  parseStorageRef,
  refKey,
  refWithImpliedBucket,
  referencedColorKeys,
  referencedFontFamilies,
  referencedTypeStyleKeys,
  refInCompany,
  type FieldLike,
  type FontAssetLike,
  type StorageRef,
  type TypeStyleLike,
} from "./publicLink.ts";
import { readPageStyle, readPageText, type PageStyle } from "./publicPage.ts";

/** A row as it comes out of Postgres. Loose on purpose — the pass-through
 * for template_fields must not need updating when a column is added. */
export type Row = Record<string, unknown>;

export interface PublicPayload {
  template: Row;
  brandKit: Row;
  fontAssets: Row[];
  /** Whose page this is (premium polish D19): the workspace's name, and the
   * logo the link's page asks for (its primary by default), signed, with the
   * surfaces its tag names. Null when the link's page shows no header. */
  workspace: PublicWorkspace | null;
  /** The link's own page (migration 0053): its admin's words and the colors
   * around the form. Null when the link has none of it. */
  page: PublicPage | null;
  /** Whether image fields accept an upload on this link. */
  allowUploads: boolean;
  /** The variation this link is pinned to, or null. When pinned, the
   * template above carries ONLY that variation — the visitor sees no
   * picker, and the other colourways never leave the tenant. */
  pinnedVariantId: string | null;
  /** How long the signed asset URLs in this payload last, so the page can
   * re-read the link before they lapse rather than after. */
  assetTtlSeconds: number;
}

/** The surfaces a logo can be tagged for (LogoAssetMetadata.surfaces). */
const LOGO_SURFACES = ["dark", "light"] as const;

/** The workspace as a visitor sees it: a name and a picture, and nothing a
 * company row or an asset row holds beyond them. The picture's signed URL
 * names its object, which sits in the company's folder, so the company id
 * rides inside it, as it does in every signed asset. */
export interface PublicWorkspace {
  name: string;
  logo: { url: string; surfaces: Array<(typeof LOGO_SURFACES)[number]> } | null;
}

/** A link's own page as a visitor receives it (migration 0053): the words
 * its admin wrote and the colors of the page around the form, each null
 * when unset. What heads the page travels as `workspace`. */
export interface PublicPage {
  heading: string | null;
  message: string | null;
  pageColor: string | null;
  stageColor: string | null;
  buttonColor: string | null;
}

/** The workspace's primary logo among its logo rows: the kit's primary
 * (the legacy column, the dark primary falling back to the light one), else
 * the first logo, as BrandContext.primaryLogoUrl picks it. Null when the
 * workspace has none. */
export function pickWorkspaceLogo(brandKit: Row | null, logos: Row[]): Row | null {
  const primary = brandKit?.primary_logo_asset_id;
  return logos.find((l) => primary && l.id === primary) ?? logos[0] ?? null;
}

/** The logo a link's page shows (migration 0053): the one its style names
 * while that is still one of the workspace's logos, else the primary as
 * pickWorkspaceLogo picks it. None when the page shows the name or nothing,
 * so a logo that will not be shown is never signed. */
export function pickLinkLogo(
  style: PageStyle | null,
  brandKit: Row | null,
  logos: Row[],
): Row | null {
  const choice = style?.logo;
  if (choice === "name" || choice === "none") return null;
  const chosen = choice ? logos.find((l) => l.id === choice) : undefined;
  return chosen ?? pickWorkspaceLogo(brandKit, logos);
}

/** Columns of template_fields that must never leave, whatever else does. */
const FIELD_COLUMNS_WITHHELD = new Set(["template_id"]);

/** The visitor's view of the template id. There is no reason for a public
 * page to learn a real one: nothing on that path queries by id, and the two
 * places the client touches it (a React key and an error-report context) do
 * not care what the string is. */
export const SURROGATE_TEMPLATE_ID = "public-link";

const surrogateFieldId = (index: number): string => `f${index + 1}`;

/** Substitute a storage reference for its signed URL.
 *
 * Returns the value untouched when it is not one of our objects (a genuinely
 * external image, a data URL), and an empty string when it IS one of ours but
 * signing failed. Empty is the honest answer: the renderer marks the image
 * unresolved, and the export gate refuses rather than shipping a PNG with a
 * hole where the logo should be. */
export function signValue(
  impliedBucket: "brand-assets" | "template-backgrounds",
  value: string | null | undefined,
  signed: Map<string, string>,
): string | null {
  if (!value) return null;
  const ref = refWithImpliedBucket(impliedBucket, value);
  if (!ref) return value;
  return signed.get(refKey(ref)) ?? "";
}

/** The per-element keys a variation may carry (the whitelist in
 * src/lib/templates/variants.ts). Anything else in the stored blob stays
 * home — a variation is appearance only, and the public payload is the last
 * place a stray geometry key should ever travel. The Deno runtime cannot
 * import from src, so this is a copy; variants.test.ts fails if the two
 * lists drift. */
export const VARIANT_OVERRIDE_KEYS = [
  "colorHex",
  "textGradient",
  "typeStyleKey",
  "opacity",
  "blendMode",
  "plateColor",
  "strokeColor",
  "staticValue",
  "effects",
  "hidden",
] as const;

interface VariantLike {
  id?: unknown;
  name?: unknown;
  isDefault?: unknown;
  backgroundColor?: unknown;
  backgroundGradient?: unknown;
  backgroundUrl?: unknown;
  canvasEffects?: unknown;
  overrides?: Record<string, Record<string, unknown>> | null;
}

/** The variations this link serves: every one when unpinned, exactly the
 * pinned one (falling back to the default, then the first, when the pin
 * names a since-deleted variation) when pinned. Empty when the template
 * has none. Mirrors getVariant in src/lib/templates/variants.ts. */
export function servedVariants(template: Row, pinnedVariantId: string | null): VariantLike[] {
  const raw = template.variants;
  if (!Array.isArray(raw)) return [];
  const all = raw.filter((v): v is VariantLike => Boolean(v) && typeof v === "object");
  if (all.length === 0) return [];
  if (!pinnedVariantId) return all;
  const pinned =
    all.find((v) => v.id === pinnedVariantId) ?? all.find((v) => v.isDefault === true) ?? all[0];
  return [pinned];
}

/** A variation's override map, restricted to whitelisted keys and to
 * fields that exist. Image staticValue overrides are storage references
 * and get signed like the field's own. */
function publicVariant(variant: VariantLike, fields: Row[], signed: Map<string, string>): Row {
  const imageKeys = new Set(
    fields.filter((f) => f.type === "image").map((f) => f.field_key as string),
  );
  const liveKeys = new Set(fields.map((f) => f.field_key as string));
  const overrides: Record<string, Record<string, unknown>> = {};
  for (const [fieldKey, raw] of Object.entries(variant.overrides ?? {})) {
    if (!liveKeys.has(fieldKey) || !raw || typeof raw !== "object") continue;
    const out: Record<string, unknown> = {};
    for (const key of VARIANT_OVERRIDE_KEYS) {
      if (raw[key] === undefined) continue;
      out[key] =
        key === "staticValue" && imageKeys.has(fieldKey)
          ? signValue("brand-assets", raw[key] as string, signed)
          : raw[key];
    }
    overrides[fieldKey] = out;
  }
  return {
    id: variant.id,
    name: variant.name,
    ...(variant.isDefault === true ? { isDefault: true } : {}),
    ...(variant.backgroundColor !== undefined ? { backgroundColor: variant.backgroundColor } : {}),
    ...(variant.backgroundGradient !== undefined
      ? { backgroundGradient: variant.backgroundGradient }
      : {}),
    ...(typeof variant.backgroundUrl === "string"
      ? {
          backgroundUrl: signValue("template-backgrounds", variant.backgroundUrl, signed),
        }
      : {}),
    // Appearance only: shadows, blur and grain, never a geometry key.
    ...(Array.isArray(variant.canvasEffects) ? { canvasEffects: variant.canvasEffects } : {}),
    overrides,
  };
}

/** Type styles a variation binds that no base field does — they must reach
 * the visitor's kit too, or the merged field resolves against nothing. */
function variantStyleCarriers(variants: VariantLike[]): FieldLike[] {
  const out: FieldLike[] = [];
  for (const v of variants) {
    for (const raw of Object.values(v.overrides ?? {})) {
      const key = raw?.typeStyleKey;
      if (typeof key === "string" && key) out.push({ type_style_key: key });
    }
  }
  return out;
}

export interface BuildInput {
  /** The templates row, straight from the database. */
  template: Row;
  /** template_fields rows, in sort order. */
  fields: Row[];
  /** The company's active brand_kits row, or null. */
  brandKit: Row | null;
  /** The company's brand_assets rows of kind 'font'. */
  fontAssets: Row[];
  /** refKey → signed URL, for every object this template paints. */
  signed: Map<string, string>;
  allowUploads: boolean;
  assetTtlSeconds: number;
  /** The link's pinned variation, or null. */
  pinnedVariantId?: string | null;
  /** The company's name and the logo row its header shows (pickLinkLogo),
   * for the page's header. The logo's signed URL is in `signed` when signing
   * it worked. */
  workspace?: { name: unknown; logo: Row | null } | null;
  /** The link's own page as stored (migration 0053): template_links.heading,
   * .message and .page_style, read here through the allowlist. */
  page?: { heading: unknown; message: unknown; style: unknown } | null;
}

/** Build the response. Pure: the caller does the database reads and the
 * signing, so this function — the one that decides what crosses the
 * boundary — is fully testable. */
export function buildPublicPayload(input: BuildInput): PublicPayload {
  const { template, fields, brandKit, fontAssets, signed } = input;

  const pinnedVariantId = input.pinnedVariantId ?? null;
  const variants = servedVariants(template, pinnedVariantId);
  // Style references come from the base fields AND from what the served
  // variations bind, so a "Headline on dark" style only a colourway uses
  // still crosses — and only when that colourway is served.
  const fieldLikes = [...(fields as unknown as FieldLike[]), ...variantStyleCarriers(variants)];
  const typeStyles = ((brandKit?.type_styles as TypeStyleLike[] | null) ?? []).filter(
    (s): s is TypeStyleLike => Boolean(s?.key),
  );

  const boundStyleKeys = referencedTypeStyleKeys(fieldLikes);
  const boundColorKeys = referencedColorKeys(fieldLikes, typeStyles);
  const families = referencedFontFamilies(fieldLikes, typeStyles);

  return {
    // ALLOWLIST. Adding a line here is a decision about what an anonymous
    // stranger on the internet may read; treat it as one.
    template: {
      id: SURROGATE_TEMPLATE_ID,
      name: template.name,
      description: template.description ?? "",
      canvas_width: template.canvas_width,
      canvas_height: template.canvas_height,
      background_storage_path: signValue(
        "template-backgrounds",
        template.background_storage_path as string | null,
        signed,
      ),
      background_color: template.background_color ?? null,
      background_gradient: template.background_gradient ?? null,
      // Shadows, blur and grain over the canvas (migration 0048).
      canvas_effects: template.canvas_effects ?? null,
      layout_groups: template.layout_groups ?? null,
      // Appearance overrides keyed by field_key, whitelisted key by key and
      // signed where they name an object. Pinned links carry ONE.
      variants: variants.length ? variants.map((v) => publicVariant(v, fields, signed)) : null,
      caption_template: template.caption_template ?? "",
      // Constants, not data. The mapper wants these columns; the visitor
      // learns nothing from them.
      company_id: "",
      status: "published",
      category: "",
      tags: [],
      autobuild_meta: null,
      created_at: "",
      updated_at: "",
      template_fields: fields.map((field, index) => publicField(field, index, signed)),
    },
    brandKit: {
      id: "",
      company_id: "",
      // Only the palette entries a bound type style actually names. The rest
      // of the brand's colours are none of a public visitor's business.
      colors: ((brandKit?.colors as Array<{ key?: string }> | null) ?? []).filter(
        (c) => c?.key && boundColorKeys.has(c.key),
      ),
      type_styles: typeStyles.filter((s) => boundStyleKeys.has(s.key)),
      // Free-text brand rules are the most confidential thing in the kit and
      // render nothing. Never.
      guidelines: [],
      // Used by Brand Studio and the font pickers, never by field
      // resolution — so the public path does not need them.
      heading_font: null,
      body_font: null,
      primary_logo_asset_id: null,
      primary_logo_dark_asset_id: null,
      primary_logo_light_asset_id: null,
    },
    fontAssets: fontAssets
      .filter((asset) => families.has(fontAssetFamily(asset as unknown as FontAssetLike)))
      .map((asset, index) => publicFontAsset(asset, index, signed)),
    allowUploads: input.allowUploads,
    assetTtlSeconds: input.assetTtlSeconds,
    pinnedVariantId,
    ...publicPageParts(input, signed),
  };
}

/** The header and the page, from the link's own page. A page set to show
 * nothing at the top sends no workspace at all; one set to show the name
 * sends no logo, whatever the caller picked. */
function publicPageParts(
  input: BuildInput,
  signed: Map<string, string>,
): Pick<PublicPayload, "workspace" | "page"> {
  const style = readPageStyle(input.page?.style);
  const header = style?.logo;
  const workspace =
    header === "none"
      ? null
      : publicWorkspace(
          header === "name" && input.workspace
            ? { ...input.workspace, logo: null }
            : (input.workspace ?? null),
          signed,
        );
  const page: PublicPage = {
    heading: readPageText(input.page?.heading, "heading"),
    message: readPageText(input.page?.message, "message"),
    pageColor: style?.pageColor ?? null,
    stageColor: style?.stageColor ?? null,
    buttonColor: style?.buttonColor ?? null,
  };
  return {
    workspace,
    page: Object.values(page).some((value) => value !== null) ? page : null,
  };
}

/** The header's name and logo. Only a logo that is one of our objects and
 * was signed leaves: one outside the company's folder or missing from
 * storage, and any value that is not a storage reference at all (an
 * external or data URL, which the app never writes for a logo), is dropped,
 * so the page shows the name in its place. */
function publicWorkspace(
  workspace: BuildInput["workspace"],
  signed: Map<string, string>,
): PublicWorkspace {
  const name = typeof workspace?.name === "string" ? workspace.name.trim() : "";
  const path = workspace?.logo?.storage_path;
  const ref = typeof path === "string" ? refWithImpliedBucket("brand-assets", path) : null;
  const url = ref ? (signed.get(refKey(ref)) ?? null) : null;
  const tagged = (workspace?.logo?.metadata as { surfaces?: unknown } | null | undefined)?.surfaces;
  const surfaces = LOGO_SURFACES.filter((s) => Array.isArray(tagged) && tagged.includes(s));
  return {
    name,
    // An untagged logo shows on both surfaces, as Brand Studio reads it.
    logo: url ? { url, surfaces: surfaces.length ? surfaces : [...LOGO_SURFACES] } : null,
  };
}

function publicField(field: Row, index: number, signed: Map<string, string>): Row {
  const out: Row = {};
  for (const [column, value] of Object.entries(field)) {
    if (FIELD_COLUMNS_WITHHELD.has(column)) continue;
    out[column] = value;
  }
  out.id = surrogateFieldId(index);
  if (field.type === "image") {
    out.static_value = signValue("brand-assets", field.static_value as string | null, signed);
    if (field.mask_url !== undefined) {
      out.mask_url = signValue("template-backgrounds", field.mask_url as string | null, signed);
    }
  }
  return out;
}

function publicFontAsset(asset: Row, index: number, signed: Map<string, string>): Row {
  return {
    id: `font-${index + 1}`,
    company_id: "",
    kind: "font",
    name: asset.name,
    storage_path: signValue("brand-assets", asset.storage_path as string | null, signed) ?? "",
    metadata: asset.metadata ?? {},
    created_at: "",
  };
}

export interface PayloadAssetRefs {
  /** The objects to sign, every one inside the company's own folder. */
  own: StorageRef[];
  /** References the template names outside the company's own folder. Never
   * signed; the caller refuses the link when there are any. */
  foreign: StorageRef[];
}

/** Every object this response needs signed: the template's own assets plus
 * the files behind the uploaded font families it renders with.
 *
 * Each one is a value a company's admin wrote, and the service role will
 * sign whatever it is given. So each is held to the tenant check here, the
 * one place every reference passes through before signing: a reference
 * outside "{bucket}/{companyId}/" lands in `foreign` and never in `own`.
 * Otherwise an admin could put another company's path in a field and read
 * that company's file through their own public link. */
export function payloadAssetRefs(input: {
  template: Row;
  fields: Row[];
  brandKit: Row | null;
  fontAssets: Row[];
  pinnedVariantId?: string | null;
  /** The company the link resolved to: the template's own. */
  companyId: string;
}): PayloadAssetRefs {
  const refs = new Map<string, StorageRef>();
  const add = (ref: StorageRef | null) => {
    if (ref) refs.set(refKey(ref), ref);
  };

  add(
    refWithImpliedBucket(
      "template-backgrounds",
      input.template.background_storage_path as string | null,
    ),
  );
  const imageKeys = new Set<string>();
  for (const field of input.fields) {
    if (field.type !== "image") continue;
    imageKeys.add(field.field_key as string);
    add(refWithImpliedBucket("brand-assets", field.static_value as string | null));
    // Masks are rehosted into template-backgrounds (figma-import).
    add(refWithImpliedBucket("template-backgrounds", field.mask_url as string | null));
  }

  // The served variations' own objects: a swapped background, a logo's
  // colourway asset. Exactly the ones publicVariant will sign, so the
  // "signed every ref" check stays exact.
  const variants = servedVariants(input.template, input.pinnedVariantId ?? null);
  for (const v of variants) {
    if (typeof v.backgroundUrl === "string") {
      add(refWithImpliedBucket("template-backgrounds", v.backgroundUrl));
    }
    for (const [fieldKey, raw] of Object.entries(v.overrides ?? {})) {
      if (!imageKeys.has(fieldKey) || typeof raw?.staticValue !== "string") continue;
      add(refWithImpliedBucket("brand-assets", raw.staticValue));
    }
  }

  const typeStyles = ((input.brandKit?.type_styles as TypeStyleLike[] | null) ?? []).filter(
    (s): s is TypeStyleLike => Boolean(s?.key),
  );
  const families = referencedFontFamilies(
    [...(input.fields as unknown as FieldLike[]), ...variantStyleCarriers(variants)],
    typeStyles,
  );
  for (const asset of input.fontAssets) {
    if (!families.has(fontAssetFamily(asset as unknown as FontAssetLike))) continue;
    add(refWithImpliedBucket("brand-assets", asset.storage_path as string | null));
  }

  const own: StorageRef[] = [];
  const foreign: StorageRef[] = [];
  for (const ref of refs.values()) {
    (refInCompany(ref, input.companyId) ? own : foreign).push(ref);
  }
  return { own, foreign };
}

/** Defence in depth for the review this function is supposed to get: no
 * value that looks like one of our storage references may survive into the
 * response. If one does, signing missed an object and the page would attempt
 * an anonymous sign, which RLS refuses — a slow, confusing failure instead of
 * a loud one. */
export function findUnsignedRefs(payload: PublicPayload): string[] {
  const found: string[] = [];
  const walk = (value: unknown) => {
    if (typeof value === "string") {
      if (parseStorageRef(value)) found.push(value);
      return;
    }
    if (Array.isArray(value)) {
      value.forEach(walk);
      return;
    }
    if (value && typeof value === "object") {
      Object.values(value).forEach(walk);
    }
  };
  walk(payload.template);
  walk(payload.brandKit);
  walk(payload.fontAssets);
  // The logo alone: the name is never signed or fetched, so a workspace
  // named like a storage path must not refuse its own links. The page's
  // words are the admin's own and its colors are #RRGGBB, and neither is
  // ever signed or fetched either.
  walk(payload.workspace?.logo);
  return found;
}
