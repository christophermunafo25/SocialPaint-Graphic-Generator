// Postgres row shapes (snake_case) and mappers to domain types.

import type {
  BrandAsset,
  BrandColor,
  BrandKit,
  BrandTypeStyle,
  Company,
  FontRef,
  TemplateField,
  TemplateSchema,
  TemplateStatus,
} from "../../types";
import { BUCKETS, toImageSource } from "../storageRef";
import { withFontRoles } from "../../brand/fontRoles";
import { supabaseUrl } from "../../config/supabaseEnv";
import { connectorAddress } from "../../connectedApps/connectorAddress";

export interface CompanyRow {
  id: string;
  name: string;
  slug: string;
  created_at: string;
  timezone: string;
  link_default_allow_uploads: boolean;
  link_default_expiry_days: number | null;
  link_default_use_cap: number | null;
  website: string | null;
  /** Migration 0057. Optional: a row read before the column exists has no
   * key. */
  connected_apps_enabled?: boolean | null;
  /** Migration 0058. */
  connector_code?: string;
}

/** Columns every Company read must select — the auth provider's membership
 * join and the store share this so neither can hand out a company missing
 * its settings. */
export const COMPANY_COLUMNS =
  "id, name, slug, created_at, timezone, link_default_allow_uploads, " +
  "link_default_expiry_days, link_default_use_cap, website, connected_apps_enabled, " +
  "connector_code";

export const toCompany = (r: CompanyRow): Company => ({
  id: r.id,
  name: r.name,
  slug: r.slug,
  createdAt: r.created_at,
  timezone: r.timezone ?? "UTC",
  linkDefaults: {
    allowUploads: r.link_default_allow_uploads ?? true,
    expiryDays: r.link_default_expiry_days ?? null,
    useCap: r.link_default_use_cap ?? null,
  },
  website: r.website ?? undefined,
  connectedAppsEnabled: r.connected_apps_enabled ?? false,
  connectorAddress: r.connector_code && connectorAddress(supabaseUrl!, r.connector_code),
});

export interface BrandKitRow {
  id: string;
  company_id: string;
  colors: BrandColor[];
  type_styles: BrandTypeStyle[] | null;
  guidelines: string[] | null;
  heading_font: FontRef | null;
  body_font: FontRef | null;
  primary_logo_asset_id: string | null;
  primary_logo_dark_asset_id: string | null;
  primary_logo_light_asset_id: string | null;
  allow_style_override: boolean | null;
  allow_off_palette: boolean | null;
  /** Migration 0052. Optional: a row read before the column exists has no
   * key. */
  system?: import("../../types").BrandSystem | null;
}

/** A kit row as the app reads it, with its font roles in place (PHASE-6 §9
 * D3: a kit stored before roles gets them as it loads). */
export const toBrandKit = (r: BrandKitRow): BrandKit => withFontRoles(toBrandKitRow(r));

const toBrandKitRow = (r: BrandKitRow): BrandKit => ({
  id: r.id,
  companyId: r.company_id,
  colors: r.colors ?? [],
  typeStyles: r.type_styles ?? [],
  guidelines: r.guidelines ?? [],
  headingFont: r.heading_font ?? undefined,
  bodyFont: r.body_font ?? undefined,
  primaryLogoAssetId: r.primary_logo_asset_id ?? undefined,
  primaryLogoDarkAssetId: r.primary_logo_dark_asset_id ?? undefined,
  primaryLogoLightAssetId: r.primary_logo_light_asset_id ?? undefined,
  allowStyleOverride: r.allow_style_override ?? false,
  allowOffPalette: r.allow_off_palette ?? true,
  system: r.system ?? undefined,
});

export interface BrandAssetRow {
  id: string;
  company_id: string;
  kind: BrandAsset["kind"];
  name: string;
  storage_path: string;
  metadata: BrandAsset["metadata"];
  created_at: string;
}

export const toBrandAsset = (r: BrandAssetRow): BrandAsset => ({
  id: r.id,
  companyId: r.company_id,
  kind: r.kind,
  name: r.name,
  url: resolveUrl(BUCKETS.brandAssets, r.storage_path),
  metadata: r.metadata ?? {},
  createdAt: r.created_at,
});

export interface TemplateFieldRow {
  id: string;
  template_id: string;
  sort_order: number;
  field_key: string;
  label: string;
  type: TemplateField["type"];
  type_style_key: string | null;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number | null;
  flip_x: boolean | null;
  flip_y: boolean | null;
  anchor: TemplateField["anchor"] | null;
  z_index: number | null;
  corner_radius: import("../../types").CornerRadius | null;
  opacity: number | null;
  shape: import("../../types").ShapeKind | null;
  stroke_color: string | null;
  stroke_width_px: number | null;
  /** Migration 0048. Optional: a row read before the column exists has
   * neither key. */
  stroke_align?: import("../../types").StrokeAlign | null;
  effects?: import("../../types").FieldEffect[] | null;
  /** Migration 0049 (icon fields). Optional for the same reason. */
  vector?: import("../../types").FieldVector | null;
  /** Migration 0050 (image placement). Optional for the same reason. */
  image_rect?: import("../../types").ImageRect | null;
  /** Migration 0054 (J44). Optional: a row read before the columns exist
   * has neither key. */
  blend_mode?: import("../../types").BlendMode | null;
  constraints?: import("../../types").FieldConstraints | null;
  /** Migration 0055 (joined lines). Optional for the same reason. */
  entries?: import("../../types").FieldEntry[] | null;
  joiner?: string | null;
  plate_color: string | null;
  plate_padding_x: number | null;
  plate_padding_y: number | null;
  mask_url: string | null;
  is_static: boolean | null;
  static_value: string | null;
  font_family: string | null;
  font_weight: number | null;
  font_style: "normal" | "italic" | null;
  font_stretch: string | null;
  color_hex: string | null;
  text_gradient: import("../../types").TextGradient | null;
  font_size_px: number | null;
  min_font_size_px: number | null;
  /** numeric(3,2): Postgres hands it back as a string. */
  min_font_scale: number | string | null;
  /** Retired live palette binding (prompt 23) — the column survives in the
   * DB, unread and written null, until it has been dead long enough to drop. */
  color_key?: string | null;
  align: TemplateField["align"] | null;
  vertical_align: TemplateField["verticalAlign"] | null;
  uppercase: boolean | null;
  letter_spacing_px: number | null;
  line_height: number | null;
  max_length: number | null;
  text_sizing: TemplateField["textSizing"] | null;
  object_fit: TemplateField["objectFit"] | null;
  aspect_ratio: number | null;
  options: string[] | null;
  placeholder: string | null;
  required: boolean;
  /** Null when the field is required: the flag is written true or null,
   * never false, so "unset" stays distinguishable. */
  is_optional: boolean | null;
}

const opt = <T>(v: T | null): T | undefined => (v === null ? undefined : v);

/** storage_path columns hold storage references, bare bucket-relative paths
 * (legacy rows; bucket implied by the column), or a genuinely external URL
 * (e.g. a Figma-rendered background re-hosted elsewhere). Domain objects
 * carry the normalized SOURCE, not a fetchable URL — rendering resolves it
 * through the signed-URL layer. */
const resolveUrl = toImageSource;

export const toTemplateField = (r: TemplateFieldRow): TemplateField => ({
  id: r.id,
  fieldKey: r.field_key,
  label: r.label,
  type: r.type,
  typeStyleKey: opt(r.type_style_key),
  x: Number(r.x),
  y: Number(r.y),
  width: Number(r.width),
  height: Number(r.height),
  rotation: opt(r.rotation) === undefined ? undefined : Number(r.rotation),
  flipX: opt(r.flip_x),
  flipY: opt(r.flip_y),
  anchor: opt(r.anchor),
  zIndex: opt(r.z_index) === undefined ? undefined : Number(r.z_index),
  cornerRadius: opt(r.corner_radius),
  opacity: opt(r.opacity) === undefined ? undefined : Number(r.opacity),
  shape: opt(r.shape),
  strokeColor: opt(r.stroke_color),
  strokeWidthPx: opt(r.stroke_width_px) === undefined ? undefined : Number(r.stroke_width_px),
  strokeAlign: opt(r.stroke_align),
  effects: opt(r.effects),
  vector: opt(r.vector),
  imageRect: opt(r.image_rect),
  blendMode: opt(r.blend_mode),
  constraints: opt(r.constraints),
  entries: opt(r.entries),
  joiner: opt(r.joiner),
  plateColor: opt(r.plate_color),
  platePaddingX: opt(r.plate_padding_x) === undefined ? undefined : Number(r.plate_padding_x),
  platePaddingY: opt(r.plate_padding_y) === undefined ? undefined : Number(r.plate_padding_y),
  maskUrl: opt(r.mask_url),
  static: opt(r.is_static),
  staticValue: opt(r.static_value),
  fontFamily: opt(r.font_family),
  fontWeight: opt(r.font_weight) === undefined ? undefined : Number(r.font_weight),
  fontStyle: opt(r.font_style),
  fontStretch: opt(r.font_stretch),
  colorHex: opt(r.color_hex),
  textGradient: opt(r.text_gradient),
  fontSizePx: opt(r.font_size_px) === undefined ? undefined : Number(r.font_size_px),
  minFontSizePx: opt(r.min_font_size_px) === undefined ? undefined : Number(r.min_font_size_px),
  minFontScale: opt(r.min_font_scale) === undefined ? undefined : Number(r.min_font_scale),
  align: opt(r.align),
  verticalAlign: opt(r.vertical_align),
  uppercase: opt(r.uppercase),
  letterSpacingPx: opt(r.letter_spacing_px) === undefined ? undefined : Number(r.letter_spacing_px),
  lineHeight: opt(r.line_height) === undefined ? undefined : Number(r.line_height),
  maxLength: opt(r.max_length),
  textSizing: opt(r.text_sizing),
  objectFit: opt(r.object_fit),
  aspectRatio: opt(r.aspect_ratio) === undefined ? undefined : Number(r.aspect_ratio),
  options: opt(r.options),
  placeholder: opt(r.placeholder),
  required: r.required,
  optional: r.is_optional ? true : undefined,
});

export const fieldToRow = (
  templateId: string,
  f: TemplateField,
  sortOrder: number,
): Omit<TemplateFieldRow, "id"> => ({
  template_id: templateId,
  sort_order: sortOrder,
  field_key: f.fieldKey,
  label: f.label,
  type: f.type,
  type_style_key: f.typeStyleKey ?? null,
  x: f.x,
  y: f.y,
  width: f.width,
  height: f.height,
  rotation: f.rotation ?? null,
  flip_x: f.flipX ?? null,
  flip_y: f.flipY ?? null,
  anchor: f.anchor ?? null,
  z_index: f.zIndex ?? null,
  corner_radius: f.cornerRadius ?? null,
  opacity: f.opacity ?? null,
  shape: f.shape ?? null,
  stroke_color: f.strokeColor ?? null,
  stroke_width_px: f.strokeWidthPx ?? null,
  // Written only when set, so a field without them saves the same columns
  // it did before migration 0048.
  ...(f.strokeAlign !== undefined && { stroke_align: f.strokeAlign }),
  ...(f.effects !== undefined && { effects: f.effects }),
  ...(f.vector !== undefined && { vector: f.vector }),
  ...(f.imageRect !== undefined && { image_rect: f.imageRect }),
  ...(f.blendMode !== undefined && { blend_mode: f.blendMode }),
  ...(f.constraints !== undefined && { constraints: f.constraints }),
  ...(f.entries !== undefined && { entries: f.entries }),
  ...(f.joiner !== undefined && { joiner: f.joiner }),
  plate_color: f.plateColor ?? null,
  plate_padding_x: f.platePaddingX ?? null,
  plate_padding_y: f.platePaddingY ?? null,
  mask_url: f.maskUrl ?? null,
  is_static: f.static ?? null,
  static_value: f.staticValue ?? null,
  font_family: f.fontFamily ?? null,
  font_weight: f.fontWeight ?? null,
  font_style: f.fontStyle ?? null,
  font_stretch: f.fontStretch ?? null,
  color_hex: f.colorHex ?? null,
  text_gradient: f.textGradient ?? null,
  font_size_px: f.fontSizePx ?? null,
  min_font_size_px: f.minFontSizePx ?? null,
  min_font_scale: f.minFontScale ?? null,
  align: f.align ?? null,
  vertical_align: f.verticalAlign ?? null,
  uppercase: f.uppercase ?? null,
  letter_spacing_px: f.letterSpacingPx ?? null,
  line_height: f.lineHeight ?? null,
  max_length: f.maxLength ?? null,
  text_sizing: f.textSizing ?? null,
  object_fit: f.objectFit ?? null,
  aspect_ratio: f.aspectRatio ?? null,
  options: f.options ?? null,
  placeholder: f.placeholder ?? null,
  required: f.required ?? false,
  is_optional: f.optional ? true : null,
});

export interface TemplateRow {
  id: string;
  company_id: string;
  name: string;
  description: string;
  category: string;
  tags: string[];
  status: TemplateStatus;
  canvas_width: number;
  canvas_height: number;
  background_storage_path: string | null;
  background_color: string | null;
  background_gradient: import("../../types").TextGradient | null;
  layout_groups: import("../../types").LayoutGroup[] | null;
  /** Migration 0048; absent on rows read before the column exists. */
  canvas_effects?: import("../../types").FieldEffect[] | null;
  /** Colourways (migration 0031); null = single-variant. */
  variants?: import("../../types").TemplateVariant[] | null;
  caption_template: string;
  autobuild_meta: import("../../types").AutoBuildMeta | null;
  /** Size family (migration 0051); absent on rows read before the column exists. */
  family_id?: string | null;
  created_at: string;
  updated_at: string;
  template_fields?: TemplateFieldRow[];
}

export const toTemplate = (r: TemplateRow): TemplateSchema => ({
  id: r.id,
  companyId: r.company_id,
  name: r.name,
  description: r.description,
  category: r.category,
  tags: r.tags ?? [],
  status: r.status,
  canvasWidth: r.canvas_width,
  canvasHeight: r.canvas_height,
  backgroundColor: r.background_color ?? undefined,
  backgroundGradient: r.background_gradient ?? undefined,
  ...(r.canvas_effects != null && { canvasEffects: r.canvas_effects }),
  backgroundUrl: r.background_storage_path
    ? resolveUrl(BUCKETS.templateBackgrounds, r.background_storage_path)
    : "",
  fields: (r.template_fields ?? [])
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(toTemplateField),
  layoutGroups: r.layout_groups ?? undefined,
  variants: r.variants ?? undefined,
  captionTemplate: r.caption_template,
  autobuildMeta: r.autobuild_meta ?? undefined,
  ...(r.family_id != null && { familyId: r.family_id }),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});
