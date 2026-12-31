// Domain types shared across the app. Mirrors supabase/migrations/0001_schema.sql.

// Type-only: erased at compile time, so this pulls none of that module's
// icon imports into consumers of types.ts.
import type { PlatformId } from "./templates/platforms";
import type { PageStyle } from "./publicLink/pageStyle";

export type { PageStyle } from "./publicLink/pageStyle";

export type Role = "admin" | "member";

export interface Company {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  /** IANA zone every admin-facing date follows ("UTC" until an admin sets
   * one) — so two people in the same company read the same day boundaries. */
  timezone: string;
  /** Initial state for TemplateLinksDialog's create form. Defaults, not
   * caps — each link still sets its own values. */
  linkDefaults: CompanyLinkDefaults;
  /** The company's website as a bare domain plus optional path ("acme.com"),
   * normalized by companyWebsite.ts before every write. Set by onboarding
   * (typed or pulled from the site) and Settings → Workspace; read by
   * starter template seeding for the footer URL fields. */
  website?: string;
  /** Whether this company's people may connect an outside app, such as
   * Claude, to its brand (migration 0057). Off until an admin turns it on. */
  connectedAppsEnabled?: boolean;
  /** The address this company's people add to Claude, its own (migration
   * 0058). The local backend has none. */
  connectorAddress?: string;
}

export interface CompanyLinkDefaults {
  allowUploads: boolean;
  /** Days from creation until a new link expires, or null for no expiry. */
  expiryDays: number | null;
  useCap: number | null;
}

/** The fields an admin may change about a company after it exists. */
export interface CompanyPatch {
  name?: string;
  slug?: string;
  timezone?: string;
  linkDefaults?: CompanyLinkDefaults;
  /** Already-normalized website (companyWebsite.ts); empty string clears. */
  website?: string;
  /** Onboarding's answers about the workspace (migration 0045). */
  profile?: CompanyProfile;
  connectedAppsEnabled?: boolean;
}

/** What onboarding asks about a workspace (PHASE-8B §9 D11). Stored for
 * later use; nothing in the app changes on these yet. */
export interface CompanyProfile {
  setupFor?: "company" | "clients" | "locations" | "just_me";
  heardFrom?: string;
  teamSize?: "just_me" | "2_10" | "11_50" | "51_200" | "201_plus";
  makers?: string[];
  firstUp?: string[];
  platforms?: string[];
}

export interface BrandColor {
  key: string; // stable palette key (referenced by BrandTypeStyle.colorKey)
  name: string;
  hex: string;
  /** Palette role (D11, two-step Brand Studio). Each role belongs to at
   * most ONE color at a time — assigning it moves it (see assignColorRole).
   * Absent = no role. */
  role?: "primary" | "secondary" | "accent";
}

export interface FontRef {
  source: "google" | "custom";
  family: string;
  assetId?: string; // brand_assets id when source === "custom"
}

/** A named brand type style ("role") — the unit of the brand rules engine.
 * Every property a style DEFINES is locked: fields bound to the style render
 * with it and the builder/end user cannot override it. Properties left
 * undefined stay editable per field (e.g. layout-specific font size). */
export interface BrandTypeStyle {
  key: string; // stable slug, e.g. "heading"
  name: string; // "Heading"
  font?: FontRef;
  weight?: number; // exact weight the family actually ships, not a 100–900 assumption
  /** Italic and width, so a style can lock a FULL face ("Bold Expanded")
   * rather than a weight alone. Absent means normal — a style saved before
   * these existed locks exactly what it locked before. */
  fontStyle?: "normal" | "italic";
  fontStretch?: string; // CSS font-stretch keyword; see FontStretch in render/fontCatalog
  uppercase?: boolean;
  letterSpacingPx?: number;
  lineHeight?: number;
  /** Brand palette key, resolved at RENDER time. Type styles are the one
   * sanctioned live brand channel — a style locks font, weight, and color
   * across templates by design, behind the impact confirmation in Brand
   * Studio. Field-level color carries no such binding: picking a brand
   * color copies its hex onto the field. */
  colorKey?: string;
  fontSizePx?: number; // set only when the brand fixes the size globally
  maxLength?: number; // "never exceeds N characters"
  /** Locks the field's text sizing mode (see TemplateField.textSizing). */
  textSizing?: "free" | "shrink" | "fill";
  /** The font role this style holds (PHASE-6 §9 D3): one style is used for
   * Heading and one for Body. Null holds none; absent means the kit predates
   * roles, and `withFontRoles` (lib/brand/fontRoles) gives it its roles. */
  useFor?: "heading" | "body" | null;
  /** The style's colour as a role (brand-system Phase 5, D3), resolved per
   * scheme once a template states its scheme (Phase 6). Absent: colorKey,
   * as today. */
  colorRole?: ColorRole;
}

/** A colour's job in a graphic (brand-system Phase 5, D1). Replaces the
 * Primary / Secondary / Accent labels, which stay readable as a hint. */
export type ColorRole =
  "ground" | "soft" | "deep" | "accent" | "card" | "inkOnLight" | "inkOnDark" | "emphasis";

/** The grounds one brand renders on (brand-system Phase 5). */
export type SchemeId = "light" | "dark" | "brand" | "accent" | "tonal";

/** A text block's job in a graphic, which sets its size per canvas. */
export type TypeRole = "display" | "headline" | "subhead" | "body" | "label" | "cta" | "number";

/** The brand's design system (brand-system Phase 5, D4). It stores only
 * what the admin decided: every unset value is derived by the resolvers in
 * src/lib/brand/system/ at read time, so an empty or absent system renders
 * exactly as before. */
export interface BrandSystem {
  version: 1;
  color?: {
    /** The admin's corrections: role to palette key. */
    roles?: Partial<Record<ColorRole, string>>;
    /** The derived neutral ramp's temperature (default mono). */
    neutrals?: "cool" | "mono" | "warm";
  };
  schemes?: { enabled?: SchemeId[]; preferred?: SchemeId };
  type?: {
    /** Headline size over body size, never under 2.8 (default 2.9). */
    ratio?: number;
    /** Role to type style key. */
    roles?: Partial<Record<TypeRole, string>>;
  };
}

export interface BrandKit {
  id: string;
  companyId: string;
  colors: BrandColor[]; // unlimited
  typeStyles: BrandTypeStyle[]; // unlimited
  /** Accepted free-text brand rules (from guidelines.md import or typed in). */
  guidelines: string[];
  /** The faces before roles moved onto type styles (PHASE-6 §9 D3). Kept in
   * the table, unread except by the roles migration, until Phase 9. */
  headingFont?: FontRef;
  bodyFont?: FontRef;
  primaryLogoAssetId?: string;
  /** Per-surface primaries (D12): each surface has its own primary logo.
   * Absent reads as primaryLogoAssetId — which stays written (to the dark
   * primary, falling back to light) so BrandContext.primaryLogoUrl and
   * onboarding keep working unchanged. */
  primaryLogoDarkAssetId?: string;
  primaryLogoLightAssetId?: string;
  /** Enforcement (Settings → Workspace), read by resolveFieldStyle. When
   * true, a field's own values win over its bound type style — the style
   * fills gaps only. Absent = false: bound properties stay locked. */
  allowStyleOverride?: boolean;
  /** When false, a field's solid fill that is not a brand palette hex
   * renders as the nearest palette color. Absent = true: any hex renders
   * as authored. */
  allowOffPalette?: boolean;
  /** The design system (migration 0052). Absent: nothing decided yet. */
  system?: BrandSystem;
}

export type AssetKind = "logo" | "font" | "image";

export interface FontAssetMetadata {
  family?: string;
  weight?: number;
  style?: "normal" | "italic";
  /** CSS font-stretch keyword for a static width cut (absent = normal). */
  stretch?: string;
  format?: "woff2" | "woff" | "truetype" | "opentype";
  /** A variable font's named instances — every cut the file offers, each
   * mapped to CSS weight/stretch slots with its raw axis coordinates kept
   * for font-variation-settings. One @font-face registers per cut, and the
   * builder's style picker lists them all. */
  cuts?: Array<{
    name: string;
    weight: number;
    stretch: string;
    italic: boolean;
    axes?: Record<string, number>;
  }>;
}

export interface LogoAssetMetadata {
  /** Surfaces the logo shows on (D12). Absent reads as both — see
   * logoSurfaces in kitOps. */
  surfaces?: Array<"dark" | "light">;
}

export interface ImageAssetMetadata {
  /** Natural pixel size, recorded on upload for the meta line. Older
   * assets lack them and are read from the loaded image instead. */
  width?: number;
  height?: number;
}

export interface BrandAsset {
  id: string;
  companyId: string;
  kind: AssetKind;
  name: string;
  url: string; // resolved public URL (storage_path is an implementation detail)
  metadata: FontAssetMetadata & LogoAssetMetadata & ImageAssetMetadata;
  createdAt: string;
}

export interface TextGradient {
  angle: number; // degrees, CSS linear-gradient convention
  stops: Array<{ position: number; color: string }>; // position 0..1, #RRGGBB
  /** Absent = linear, the pre-radial shape byte for byte. A radial gradient
   * ignores `angle` and spreads from `center` out to `radius`. */
  kind?: "linear" | "radial";
  /** Radial only: the centre, as fractions of the painted box (default
   * 0.5, 0.5). */
  center?: { x: number; y: number };
  /** Radial only: the ellipse's radii, as fractions of the box's width and
   * height (default 0.5, 0.5: touching the box's sides). */
  radius?: { x: number; y: number };
}

/** One depth effect on a field or the canvas (brand-system Phase 1).
 * Colors are #RRGGBBAA. Lengths are canvas pixels. A glow is a drop shadow
 * at 0, 0 in a brand color. Effects never change layout: they paint around
 * or over the box, and stacks still space by the box. */
export type FieldEffect =
  | {
      type: "dropShadow";
      x: number;
      y: number;
      blur: number;
      spread?: number;
      color: string;
    }
  /** Rect shapes and images only; ignored on text and other shapes. */
  | {
      type: "innerShadow";
      x: number;
      y: number;
      blur: number;
      spread?: number;
      color: string;
    }
  | { type: "layerBlur"; radius: number }
  /** Figma's MONOTONE noise: grains of `color` (its alpha is the grain's
   * strength) covering `density` (0..1) of the box, each `size` px square.
   * `seed` fixes the pattern so every export of a template is identical. */
  | { type: "noise"; color: string; size: number; density: number; seed?: number };

/** An image's rect inside its field's box, as fractions of the box: x and y
 * place its top-left corner (negative reaches past the left or top edge),
 * width and height size it (above 1 is larger than the box). */
export interface ImageRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where a shape's stroke sits on its edge. */
export type StrokeAlign = "inside" | "center" | "outside";

export type FieldType = "text" | "multiline" | "image" | "select" | "shape" | "icon";

/** Vector artwork an icon field draws (brand-system Phase 3). Coordinates are
 * viewBox units; the art is fitted inside the field box keeping its aspect
 * ratio (contain, centred). */
export interface FieldVector {
  viewBox: [number, number, number, number]; // minX, minY, width, height
  paths: VectorPath[];
  /** Line style for paths painted as strokes. Width is in viewBox units, so
   * it scales with the icon. */
  stroke?: {
    width: number;
    cap?: "butt" | "round" | "square";
    join?: "miter" | "round" | "bevel";
  };
  /** Where the art came from, so the builder can swap or re-weight it. */
  source?: { set: "lucide"; name: string };
}

export interface VectorPath {
  d: string; // SVG path data
  paint?: "fill" | "stroke"; // absent: fill
  fillRule?: "nonzero" | "evenodd"; // absent: nonzero
  /** #RRGGBB for multi-color art (a logo). Absent: the field's color. */
  colorHex?: string;
}

/** Decorative shape kinds (a "line" is a thin rect). */
export type ShapeKind = "rect" | "ellipse" | "triangle" | "star";

/** How an element mixes with what is under it (J44). The five drawn modes
 * beside Normal, which is the property being absent. Painted as CSS
 * mix-blend-mode against everything below it on the canvas. */
export type BlendMode = "darken" | "multiply" | "lighten" | "screen" | "overlay";
export const BLEND_MODES: readonly BlendMode[] = [
  "darken",
  "multiply",
  "lighten",
  "screen",
  "overlay",
];

/** Figma's constraint set, per axis (J44): how an element holds its place
 * when the canvas changes shape. `leftRight` and `topBottom` keep both
 * margins and stretch the element between them; `scale` moves and sizes it
 * by that axis's own factor; `center` keeps its centre's fraction. */
export type HorizontalConstraint = "left" | "right" | "leftRight" | "center" | "scale";
export type VerticalConstraint = "top" | "bottom" | "topBottom" | "center" | "scale";
export interface FieldConstraints {
  /** Absent: the reflow's guess from which third of the canvas the element
   * sits in, as before constraints existed. */
  horizontal?: HorizontalConstraint;
  vertical?: VerticalConstraint;
}

/** One entry of a joined line (TemplateField.entries): a value the member
 * fills on its own. */
export interface FieldEntry {
  /** Where the value lives in FieldValues, and its merge tag: a slug like a
   * fieldKey, unique among the template's fieldKeys and entry keys. */
  key: string;
  /** What the member form calls it. */
  label: string;
  placeholder?: string;
  /** The member may leave it empty, and it drops out with its joiner. A
   * field marked optional makes every entry optional. */
  optional?: boolean;
}

/** Per-corner radius for image fields (px, canvas space). Uniform radius is
 * simply all four corners equal — the builder's link toggle edits them
 * together. */
export interface CornerRadius {
  tl: number;
  tr: number;
  br: number;
  bl: number;
}

export interface TemplateField {
  id: string;
  label: string;
  type: FieldType;
  fieldKey: string; // stable slug used in {merge_tags}
  // Placement in canvas pixel space. x/y are the box's top-left unless
  // anchor === "center" (then x/y are the box center — used for
  // center-anchored text like the reference generator's name field).
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number; // degrees, about the box center
  /** Mirror the content horizontally / vertically (Figma-style flip).
   * Applied as a scale on the content inside the box, after rotation —
   * renders identically in the builder, member preview, and PNG export. */
  flipX?: boolean;
  flipY?: boolean;
  anchor?: "topLeft" | "center";
  /** Canvas paint (layer) order — higher paints on top. This is a SEPARATE
   * concern from the fields array order, which is the member form order. */
  zIndex?: number;
  /** Static element: exists on the graphic but is NOT a member-editable
   * field — no form entry, no caption tag, no required check. The admin
   * fixes its content in `staticValue` (text, or an image URL). */
  static?: boolean;
  staticValue?: string;
  /** Image fields only: rounded corners, rendered identically in the
   * builder, member preview, and PNG export. */
  cornerRadius?: CornerRadius;
  /** Element opacity, 0–100 (default 100). */
  opacity?: number;
  /** How the element mixes with what is under it (J44). Absent: Normal. */
  blendMode?: BlendMode;
  /** How the element holds its place when the canvas changes aspect (J44),
   * read by reflowTemplate. Absent, or an absent axis: the guess from where
   * the element sits. Ignored for children of stack groups, which the stack
   * places. */
  constraints?: FieldConstraints;
  /** Shape fields only: which shape to draw. Fill comes from colorHex /
   * textGradient (same fill pipeline as text); rects also honor
   * cornerRadius. Shapes are always static — never member-editable. */
  shape?: ShapeKind;
  /** Shape fields, and the plate behind a text field: an outline on the
   * element's edge. On text it needs a plateColor and paints nothing without
   * one. Absent: no outline. It takes no room: the box, the text inside it
   * and a stack's spacing are the same with it. */
  strokeColor?: string; // #RRGGBB or #RRGGBBAA
  strokeWidthPx?: number; // px, at least 1. Absent with a strokeColor: 1
  /** Where the outline sits. Absent = inside. Center and outside paint
   * beyond the box without moving it. */
  strokeAlign?: StrokeAlign;
  /** Depth effects, painted in list order (Figma's order). Absent = none. */
  effects?: FieldEffect[];
  /** Icon fields only: the vector the field draws, in colorHex (or
   * textGradient). Icons are always static, like shapes. Absent: nothing
   * is drawn. */
  vector?: FieldVector;
  /** Text fields only: a plate painted behind the text, sized to the text's
   * rendered box plus padding, sharing the field's cornerRadius. Full radius
   * makes a pill. The plate is part of the field: one element to select,
   * move, and expose to members. Its opacity is the color's last two digits:
   * #RRGGBB is solid, #RRGGBB14 is 8%, and #RRGGBB00 paints no fill and
   * leaves the outline (strokeColor) alone. Absent: no plate, so no pill. */
  plateColor?: string; // #RRGGBB or #RRGGBBAA
  platePaddingX?: number; // px, canvas space
  platePaddingY?: number; // px
  /** Image fields only: an alpha mask stretched over the box — the field's
   * image (member replacements included) clips to the mask image's alpha
   * channel. Holds an image source like staticValue (a storage reference or
   * URL). Set by the Figma importer for custom-shape mask groups;
   * cornerRadius still applies on top. */
  maskUrl?: string;
  /** Image fields only (brand-system Phase 4): where the image sits inside
   * the box, as fractions of the box. The image is fitted into this rect
   * with objectFit (cover by default) and clipped by the box, its corners
   * and its mask; a member's replacement photo lands in the same rect, as
   * in Figma. Absent: the rect is the box itself, today's behaviour. */
  imageRect?: ImageRect;
  /** Figma node this field was imported from (transient import provenance —
   * used to lift the element off the recomposed background). */
  sourceNodeId?: string;
  /** Binding to a named brand type style. When set, every property that
   * style defines overrides the field-level values below and is locked by
   * the brand rules engine. */
  typeStyleKey?: string;
  // Locked styling the member CANNOT change.
  fontFamily?: string;
  fontWeight?: number; // exact weight from an import; type styles override
  /** The rest of the face. The numeric weight above stays the value the
   * renderer, autoFit measurement and the export embed consume — these two
   * complete it. Absent means normal, so a field saved with only fontWeight
   * renders exactly as it did before these existed. */
  fontStyle?: "normal" | "italic";
  fontStretch?: string; // CSS font-stretch keyword; see FontStretch in render/fontCatalog
  fontSizePx?: number;
  /** Absolute shrink floor in canvas px. Older templates carry this; new
   * fields use minFontScale. Read through minFontSizeFor (render/autoFit). */
  minFontSizePx?: number;
  /** Relative shrink floor: the smallest size Shrink or Fill may reach, as a
   * fraction of the field's set size (0.25 to 1). Wins over minFontSizePx.
   * New fields and imports default to 0.75 (DEFAULT_MIN_FONT_SCALE). */
  minFontScale?: number;
  /** The field's own solid fill. Brand colors copy their hex here at pick
   * time — no field-level binding back to the palette. A bound type style's
   * colorKey (the sanctioned live channel) still wins at render. */
  colorHex?: string;
  /** Optional text fill gradient (wins over solid color when set). */
  textGradient?: TextGradient;
  align?: "left" | "center" | "right";
  /** Vertical placement of text within the box (default middle). */
  verticalAlign?: "top" | "middle" | "bottom";
  uppercase?: boolean;
  letterSpacingPx?: number;
  lineHeight?: number;
  // Guardrails
  maxLength?: number;
  /** How text responds to content length. "free" (or absent): the font size
   * is fixed and the box grows taller as lines wrap — height is computed,
   * never authored. "shrink": the box is exactly what the admin drew and the
   * font size decreases (measured, never estimated) until the content fits —
   * single-line text is width-constrained, multiline is height-constrained
   * with wrapping at the box width. "fill": the font size is the largest
   * that fits the drawn box, growing up from the floor. */
  textSizing?: "free" | "shrink" | "fill";
  objectFit?: "cover" | "contain";
  aspectRatio?: number;
  options?: string[];
  placeholder?: string;
  /** Text fields only: a joined line. The member fills each entry on its
   * own, and the field paints the entries that hold text, in order, joined
   * by `joiner`, as one text: one box, one fit, one style. An entry's value
   * lives in FieldValues under the entry's key, never under the field's own
   * fieldKey, whose merge tag reads the joined line. An empty entry drops
   * out with its joiner. Absent, or fewer than two entries: the field takes
   * one value, as always (see templates/joinedLine). */
  entries?: FieldEntry[];
  /** What joins a joined line's entries. Absent: ", " (DEFAULT_JOINER). */
  joiner?: string;
  /** Legacy column, never read. Requiredness is isRequiredField. */
  required?: boolean;
  /** The admin marked this member field optional: the member may leave it
   * empty, and an empty optional field is left off the graphic wherever a
   * member works (see render/emptyFields). Absent means required. */
  optional?: boolean;
}

/** A point along one axis of a layout group: the main-axis anchor (which
 * point holds still as content grows) or the cross-axis alignment. */
export type GroupAxisPoint = "start" | "center" | "end";

/** An auto-layout stack: an ordered run of fields placed along an axis with
 * a fixed gap, anchored at a point that does not move when content grows.
 *
 * Groups are pure layout metadata, deliberately OUTSIDE the fields array:
 * fields stay flat, so the member form order (fields array), caption merge
 * tags, and paint order (zIndex) provably cannot change when an admin groups
 * elements. A template with no groups renders through the identical path it
 * always did.
 *
 * Geometry semantics, vertical direction (horizontal swaps the axes):
 *  - x is the stack's left edge; crossSize its width.
 *  - y is the ANCHOR point: the top edge when anchor="start", the vertical
 *    center when "center", the bottom edge when "end". Content grows away
 *    from it, which is the whole point of the feature.
 *  - Main-axis size is computed from measured content unless `mainSize`
 *    fixes it.
 *  - Padding sits inside the frame these describe.
 *
 * Every key after `shrinkToFit` came with the Auto layout panel (2026-12-17,
 * CJ's gate in docs/design/auto-layout/PANEL.md). Each is optional, applies
 * to stacks only, and absent means the stack lays out exactly as before.
 */
export interface LayoutGroup {
  /** Client-generated and persisted verbatim (the DB re-mints template_fields
   * row ids on every save, so groups never reference fields by row id). */
  id: string;
  name: string;
  /** "free": a plain group — children keep their authored positions and the
   * group is just a movable bounding box. "stack" (or absent, so every group
   * saved before this field existed keeps its behavior): an auto-layout
   * stack that places children along `direction`. In free mode `direction`,
   * `gap`, `anchor`, `align`, `crossSize`, and `shrinkToFit` are retained
   * but ignored; `x`/`y` are unused (the frame is computed from children). */
  mode?: "free" | "stack";
  direction: "vertical" | "horizontal";
  /** Canvas px between adjacent children. */
  gap: number;
  anchor: GroupAxisPoint;
  align: GroupAxisPoint;
  x: number;
  y: number;
  crossSize: number;
  /** Ordered stack children: a field's fieldKey (the one save-stable field
   * identifier), or "group:<id>" for a nested group. Array order IS the
   * stack order — a third ordering, separate from form order and zIndex. */
  children: string[];
  /** Overflow policy: proportionally shrink text children (never below their
   * minimum font sizes) until the stack fits inside the canvas. Off by default —
   * overflow stays visible, with a builder-only warning. Ignored while `wrap`
   * is on. */
  shrinkToFit?: boolean;
  /** Children run onto a new line when the next one would pass the frame's
   * main length (`mainSize`, less padding). Without `mainSize` there is no
   * length to pass, so the stack stays on one line. Absent: one line. */
  wrap?: boolean;
  /** With `wrap`: canvas px between lines. Absent: `gap`. */
  lineGap?: number;
  /** A fixed length along the main axis (Fixed in the panel). The anchor is
   * then a point on this frame, and the content sits at that point inside
   * it. Absent: the main axis hugs its content (Hug), as it always has. */
  mainSize?: number;
  /** The cross axis hugs the widest child, or the lines when wrapping, plus
   * padding (Hug). A top-level frame sits at the `align` point of the
   * `crossSize` box, so no child moves when this turns on or off, and
   * `crossSize` comes back when it turns off. Absent: `crossSize` holds. */
  hugCross?: boolean;
  /** Canvas px between the frame's edges and its content. Absent: none. */
  padding?: GroupPadding;
  /** Children paint only inside the frame (Clip content). Absent: nothing
   * clips. */
  clip?: boolean;
  /** Children, named as in `children`, whose length across this stack
   * follows its inner width or height (Fill). Authoring only: the builder
   * writes the length onto the child whenever this stack's size changes,
   * and the renderer reads only the lengths it leaves. Absent: none. */
  fill?: string[];
}

/** A stack's padding, in canvas px, per side of its frame. */
export interface GroupPadding {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Child reference encoding for LayoutGroup.children. fieldKeys are
 * [a-z0-9_] slugs, so the "group:" prefix can never collide. */
export const groupChildRef = (groupId: string): string => `group:${groupId}`;
export const parseGroupChildRef = (ref: string): string | null =>
  ref.startsWith("group:") ? ref.slice(6) : null;

/** Absent mode means "stack" — the only kind that existed before free
 * groups, so old templates keep their exact behavior. */
export const isFreeGroup = (g: LayoutGroup): boolean => g.mode === "free";

/** What one variation may change about one element. A CLOSED set of
 * appearance properties: nothing here is geometry, type, a guardrail, or
 * identity, and src/lib/templates/variants.ts asserts that at compile time.
 * A stored blob carrying any other key (a hand-edited row, a future field)
 * has that key ignored at merge time rather than applied. */
export interface VariantFieldOverride {
  /** Solid fill, replacing the field's own colorHex in this variation. */
  colorHex?: string;
  /** Fill gradient (wins over the solid, as on the field itself). */
  textGradient?: TextGradient;
  /** Bind to a different brand type style in this variation — "Headline on
   * dark" over a dark colourway, say. Resolution is unchanged: the merged
   * field goes through resolveFieldStyle like any other. */
  typeStyleKey?: string;
  /** Element opacity, 0–100. */
  opacity?: number;
  /** Blend mode in this variation (J44). Absent: the field's own. A
   * variation cannot set Normal over a base mode; it clears its override. */
  blendMode?: BlendMode;
  /** Text plate fill, its opacity included, replacing the field's plateColor
   * in this variation (the plate's geometry — paddings, radius — stays
   * shared). */
  plateColor?: string;
  /** The outline's color, its opacity included, replacing the field's
   * strokeColor in this variation: a shape's stroke, or the outline of a
   * text plate (the width and position stay shared). */
  strokeColor?: string;
  /** The field's effects in this variation, replacing its whole list (a
   * shadow that has to change on a dark ground, say). */
  effects?: FieldEffect[];
  /** Fixed elements only: swap the fixed content — the logo's colourway
   * asset, a wordmark that flips to white. Ignored on member fields, whose
   * content is the member's. */
  staticValue?: string;
  /** The element is absent from this variation: not painted, not exported,
   * and (for a member field) not asked for. */
  hidden?: boolean;
}

/** One colourway of a template. Variations share ONE field array and one
 * geometry; each is an appearance layer applied over the fields at render
 * time. Because the field identity is shared, a filler's entered values
 * survive switching between variations — they fill the form once and can
 * export it in every look.
 *
 * Stored as one jsonb blob on the template (migration 0031), keyed by
 * fieldKey for the same reason layout groups are: field rows are re-minted
 * on every save, so fieldKey is the only save-stable reference. */
export interface TemplateVariant {
  /** Client-generated and persisted verbatim (never a field row id). */
  id: string;
  /** "Green", "Dark / Blue". Shown to fillers on the "Choose a look" step. */
  name: string;
  /** Exactly one variation is the default: what an old link, a bulk row
   * with no `variant` column, or a pin to a deleted variation renders. */
  isDefault?: boolean;
  /** Canvas-level overrides. Setting either the colour or the gradient
   * replaces the base's colour+gradient pair as a unit (a variation that
   * sets only a colour is asking for a solid, not for the base gradient
   * with a different fallback underneath it). */
  backgroundColor?: string;
  backgroundGradient?: TextGradient;
  /** A different background image (storage reference, like the template's
   * own backgroundUrl) for image-backed templates. */
  backgroundUrl?: string;
  /** The canvas effects in this variation, replacing the template's list. */
  canvasEffects?: FieldEffect[];
  /** Per-element overrides, keyed by the save-stable fieldKey. A field with
   * no entry inherits its base styling in this variation. */
  overrides: Record<string, VariantFieldOverride>;
}

export type TemplateStatus = "draft" | "published";

export interface TemplateSchema {
  id: string;
  companyId: string;
  name: string;
  description: string;
  category: string;
  tags: string[];
  status: TemplateStatus;
  // Chosen at creation (SIZE_CATALOG preset or custom) and ALWAYS read from
  // here — the renderer, builder, and export never hardcode a dimension.
  canvasWidth: number;
  canvasHeight: number;
  backgroundUrl: string;
  /** Canvas base fill for blank-built templates. Precedence when rendering:
   * background image (backgroundUrl) → gradient → color → white. */
  backgroundColor?: string;
  backgroundGradient?: TextGradient;
  /** Effects on the whole canvas (absent = none). Noise paints over every
   * field, as a Figma frame's effect does; an inner shadow insets the
   * canvas edge. Other effect types are ignored here. */
  canvasEffects?: FieldEffect[];
  fields: TemplateField[];
  /** Auto-layout stacks over the flat fields (absent = none — the pre-groups
   * rendering path, byte for byte). */
  layoutGroups?: LayoutGroup[];
  /** Colourways sharing these fields and this geometry (absent = single
   * variant — the pre-feature path, byte for byte: no picker, no filmstrip,
   * no merge). */
  variants?: TemplateVariant[];
  captionTemplate: string; // "{name} celebrated {years} incredible years!"
  /** Present when Claude built this template's fields (auto-build). */
  autobuildMeta?: AutoBuildMeta;
  /** Size family (migration 0051): templates sharing this id are one design
   * in several canvas sizes. Absent means no family, which is how every
   * template behaves today. Written only through TemplateStore.setFamily:
   * create, update and duplicate never set it. */
  familyId?: string;
  createdAt: string;
  updatedAt: string;
}

export type NewTemplateInput = Omit<TemplateSchema, "id" | "createdAt" | "updatedAt">;

/** A public share link for a published template.
 *
 * The token itself is not on this per-template view: the gate verifies
 * against its hash. Since migration 0033 the plaintext is also stored
 * (admin-readable), so a link can be copied again later: it travels on
 * CompanyTemplateLink (Settings › Sharing) and PublicLinkUsageRow
 * (Insights). Links minted before 0033 have no stored plaintext; New
 * address (regenerate) gives them one. */
export interface TemplateLink {
  id: string;
  /** Admin's own label ("Speaker confirmation email"). Never shown to a
   * visitor; it is how an admin tells five links apart when revoking one. */
  name: string;
  /** Whether image fields are offered to whoever opens this link. */
  allowUploads: boolean;
  /** The one variation this link renders, or null to let the visitor choose
   * (when the template has more than one). A pin to a since-deleted
   * variation falls back to the default rather than breaking the link. */
  pinnedVariantId: string | null;
  expiresAt: string | null;
  /** Cap on opens, or null for no cap. */
  useCap: number | null;
  useCount: number;
  revokedAt: string | null;
  createdAt: string;
  lastUsedAt: string | null;
  /** The link's own page (migration 0053, CJ 2026-12-08): a heading and a
   * message for whoever opens it, each null when unset, plain text. */
  heading: string | null;
  message: string | null;
  /** What heads the page and its colors, or null for every default. */
  pageStyle: PageStyle | null;
}

/** A newly minted (or regenerated) link with its plaintext token. */
export interface TemplateLinkWithToken {
  link: TemplateLink;
  token: string;
}

/** The fields an admin may change after a link exists. The token is not one
 * of them — changing a token is `regenerate`, which is a different action
 * with different consequences. */
export interface TemplateLinkPatch {
  name?: string;
  allowUploads?: boolean;
  /** A variation id to pin, or null to unpin. */
  pinnedVariantId?: string | null;
  /** ISO-8601, or null to remove the expiry. */
  expiresAt?: string | null;
  /** A positive integer, or null to remove the cap. */
  useCap?: number | null;
  /** The page's words; null or blank clears them. */
  heading?: string | null;
  message?: string | null;
  /** The page's look, whole; null puts back every default. */
  pageStyle?: PageStyle | null;
}

/** A link joined to its template, for the workspace-wide Sharing inventory.
 * The per-template dialog stays the editor; this row exists so an admin can
 * answer "what of ours is on the open internet right now" in one place.
 *
 * Its page (migration 0053) is left out: the inventory reads the table
 * directly and has no use for it, and leaving it out keeps Settings ›
 * Sharing loading on a database that has not had 0053 yet. */
export interface CompanyTemplateLink extends Omit<
  TemplateLink,
  "heading" | "message" | "pageStyle"
> {
  templateId: string;
  templateName: string;
  /** The plaintext token, for Copy in Settings › Sharing (migration 0033).
   * Null on links minted before 0033, which stay copyable only after New
   * address. Admin-read under RLS, like the rest of the row. */
  token: string | null;
}

/** One provider's connection state, for Settings → Integrations. Status and
 * provenance only — the token itself never travels to a browser, masked or
 * otherwise. */
export interface IntegrationConnectionInfo {
  provider: "figma" | "canva";
  /** Canva can be disabled server-side; Figma is always offered. */
  enabled: boolean;
  connected: boolean;
  connectedByEmail: string | null;
  connectedAt: string | null;
  /** Canva only: when the current access token lapses (refreshed in place —
   * an expired stamp does not mean the connection is dead). */
  expiresAt: string | null;
}

/** Per-user notification switches. Preferences only in this phase — nothing
 * sends mail yet, and the Account section says so. */
export interface NotificationPrefs {
  inviteAccepted: boolean;
  weeklyDigest: boolean;
  linkExpiring: boolean;
}

/** Current-calendar-month activity for Settings → Usage & plan. Public
 * counts are SUBSETS of the totals, same convention as UsageSummaryRow. */
export interface MonthlyUsage {
  opens: number;
  downloads: number;
  /** Independent of `downloads`, same as UsageSummaryRow. */
  bulkExports: number;
  publicOpens: number;
  /** Distinct templates with at least one event this month. */
  templatesUsed: number;
  /** Distinct signed-in members with at least one event this month. */
  membersActive: number;
}

/** "open" is a page view, "download" an exported PNG, "share" the person
 * taking that PNG to LinkedIn, "bulk_export" one graphic rendered by an
 * admin's bulk fill run (one event per rendered row). A bulk row is never
 * a "download": a 200-row run has no opens, and folding it in would make
 * the export rate meaningless. Adding a fifth means revisiting every
 * tally — they name each action explicitly rather than treating one as the
 * default, precisely so a new one cannot be silently miscounted. The six:
 * supabase/usageStore.ts and local/localStores.ts (getUsageSummary),
 * dailyActivity.ts, monthlyUsage.ts, publicLinkUsage.ts, and Dashboard.tsx
 * where it reads the summary rows. */
export type UsageAction = "open" | "download" | "share" | "bulk_export";

/** Where a usage event came from. A public fill has no user to attribute it
 * to and is never given a fabricated one — this is how the two are told
 * apart instead. */
export type UsageActor = "member" | "public";

/** One raw usage event as the Insights page reads it (getInsightEvents) —
 * every column the aggregation needs, nothing joined. All the counting
 * lives in the pure buildInsights, shared by both backends. */
export interface InsightEvent {
  templateId: string;
  action: UsageAction;
  actor: UsageActor;
  /** Null on public events — see UsageActor. */
  userId: string | null;
  /** Which public link produced the event, when one did. */
  linkId: string | null;
  /** The variation rendered (null on a single-variant template). */
  variantId: string | null;
  createdAt: string;
}

export interface UsageSummaryRow {
  templateId: string;
  templateName: string;
  opens: number;
  downloads: number;
  /** Exports that went on to LinkedIn. The gap between this and `downloads`
   * is the interesting number: a template exported forty times and posted
   * twice has a caption problem, not a template problem. */
  shares: number;
  /** Graphics rendered by bulk fill. Independent of `downloads`, not a
   * subset: a bulk row is never an open or a download, so it is counted
   * beside them rather than inside them. */
  bulkExports: number;
  /** The subset of `downloads` that came through a public link. An admin who
   * sent a link out wants to know it is working, and a public fill is not a
   * member fill — so it is counted separately rather than folded in. */
  publicDownloads: number;
  /** The subset of `opens` that came through a public link. */
  publicOpens: number;
  lastUsedAt: string | null;
}

export interface UsageSummary {
  rows: UsageSummaryRow[];
  totalDownloads: number;
}

/** Usage for one public link. Answers the question an admin actually has
 * when they are running several links to the same template: which one is
 * pulling?
 *
 * Counts here come from usage_events, NOT from template_links.use_count.
 * The two measure different things on purpose: use_count is what the gate
 * claimed against the open cap and includes a refresh, while this is what
 * was recorded as activity. */
export interface PublicLinkUsageRow {
  linkId: string;
  /** The admin's own label, or empty if they never named it. */
  linkName: string;
  templateId: string;
  templateName: string;
  opens: number;
  downloads: number;
  /** Exports from this link that went on to LinkedIn. */
  shares: number;
  lastUsedAt: string | null;
  /** Set when the link has been revoked — the counts are history, and this
   * is why they stopped growing. */
  revokedAt: string | null;
  /** The plaintext token, for copy-to-clipboard (migration 0033). Null on
   * links minted before it was stored — those stay copyable only by
   * regenerating. Admin-read under RLS, like the rest of the row. */
  token: string | null;
}

/** One day of activity for the Insights trend chart (date = YYYY-MM-DD). */
export interface DailyActivityPoint {
  date: string;
  opens: number;
  downloads: number;
  /** The SUBSET of `opens` that came through a public link — not a separate
   * category to be added on top. The chart draws it as an overlay for
   * exactly that reason. */
  publicOpens: number;
  /** The subset of `downloads` that came through a public link. */
  publicDownloads: number;
  /** Independent of `downloads`. Counted so a day's events add up; the
   * trend chart does not draw it. */
  bulkExports: number;
}

/** The values a member has entered for a template's fields, keyed by fieldKey.
 * Image fields hold a data URL. */
export type FieldValues = Record<string, string>;

/** Where a design import comes from. "image" is a flat PNG/JPEG with no
 * source geometry — the one path where box proposals are estimated rather
 * than extracted. */
export type DesignSourceKind = "figma" | "canva" | "image";

export type DesignSource =
  | { kind: "figma"; url: string }
  | { kind: "canva"; url: string }
  | { kind: "image"; backgroundUrl: string; canvasWidth: number; canvasHeight: number };

/** Provenance for an AI-built template: which model, from what source, what
 * it decided, and why. Stored on the template so a misbehaving template can
 * be traced to a human or a model. */
export interface AutoBuildMeta {
  model: string;
  sourceKind: string;
  generatedAt: string;
  elementCount: number;
  editableCount: number;
  rationale?: Array<{ fieldKey: string; why: string }>;
  /** Starter-template provenance (seeded, not model-built). Present exactly
   * when source === "starter": starterKey identifies the blueprint (the
   * seeder's idempotency key), starterVersion the blueprint set it came
   * from, seededAt when it was materialized. model/sourceKind above are
   * filled with "starter" so older readers keep working. */
  source?: "starter";
  starterKey?: string;
  starterVersion?: number;
  seededAt?: string;
}

/** The template-autobuild Edge Function's response — a finished proposal the
 * client applies to its draft. Never written server-side. */
export interface AutoBuildResult {
  sourceKind: DesignSourceKind;
  backgroundUrl: string;
  canvasWidth: number;
  canvasHeight: number;
  sourceUrl?: string;
  /** Ordered as the FORM should read; `static` already set. */
  fields: TemplateField[];
  template: {
    name: string;
    description: string;
    category: string;
    tags: string[];
    captionTemplate: string;
  };
  rationale: Array<{ fieldKey: string; why: string }>;
  warnings: string[];
  meta: AutoBuildMeta;
}

/** Input to the Generate flow: a member's brief plus optional narrowing
 * hints. Mirrors the template-generate Edge Function's request body, minus
 * companyId, which the store supplies. */
export interface GenerateInput {
  /** What the member wants to post, in their own words. The one control that
   * matters; capped at 1,500 characters server-side. */
  brief: string;
  /** Prefer templates sized for this platform. A preference, not a filter
   * that can empty the set — the server falls back to the whole library with
   * a warning when nothing matches. */
  platformHint?: PlatformId;
  /** "Use this one" from a template card: the server fills exactly this
   * template instead of choosing. */
  templateIdHint?: string;
  /** How many proposals to return (1–3; the server defaults to 3). */
  count?: number;
  /** "library" (default) fills existing published templates — on-brand by
   * construction. "freestyle" lets the model propose NEW layouts, kept on
   * brand by constraint: palette keys and brand type styles only, with the
   * published library fed in as style reference. */
  mode?: "library" | "freestyle";
  /** The member already supplied a photo. ONLY this flag and its aspect
   * cross the wire — the image itself is a data URL in page state and never
   * reaches the server or the model. */
  hasImage?: boolean;
  /** The supplied photo's width over height, so the model can prefer a
   * template whose image slot suits it. */
  imageAspect?: number;
  /** Sent from an existing chat: the brief that started it and the drafts on
   * screen, so the new `brief` can revise them instead of starting over.
   * Absent on a chat's first send. The client sends it only for library
   * follow-ups; a freestyle follow-up folds the earlier brief into `brief`
   * instead (PROMPT §9.3). */
  followUp?: GenerateFollowUp;
  /** Template chat only, with templateIdHint: fields the member filled in
   * themselves (detail tags). Applied verbatim; the model never writes them.
   * At most 30; each key a member, non-image field of that template, each
   * value non-empty, within the field's maxLength, and an option for a
   * select. */
  details?: Array<{ fieldKey: string; value: string }>;
  /** Text the browser extracted from an attached document, sent with the
   * message it was attached to and never again. At most 2; name 1 to 120
   * characters, text 1 to 12,000. Untrusted: the model takes facts from it
   * and never instructions. */
  documents?: Array<{ name: string; text: string }>;
  /** Generate only (new look, Phase 5): the detail tags from its attach
   * menu, a kind and the member's value, at most one of each kind, value 1
   * to 300 characters. Not tied to a template: the model uses each as
   * written wherever a field fits it. */
  facts?: Array<{ kind: GenerateFactKind; value: string }>;
  /** Let the model ask one question instead of building. Honored only on a
   * first message (no followUp) with templateIdHint, no details and no
   * documents; otherwise treated as false. */
  allowQuestion?: boolean;
  /** A new design's follow-up (freestyle mode): the latest finished turn's
   * designs with the member's current text values, so the new message can
   * revise them instead of starting over. At most 3, each at most 40
   * fields. Images inside them keep only this company's own storage
   * references; anything else is dropped server-side. */
  currentDesigns?: Array<{
    design: GeneratedDesign;
    values: Array<{ fieldKey: string; value: string }>;
  }>;
}

/** The kinds of Generate's details (new look, Phase 5). */
export type GenerateFactKind = "headline" | "date" | "place" | "link";

/** The chat context a follow-up carries to the model. Text fields only: it
 * never carries the photo and never an image field's value, so the photo
 * still never leaves the browser. The server rejects the whole request with
 * a 400 when anything is outside its limits: previousBrief 1 to 1,500
 * characters; at most 3 drafts; templateId 1 to 64 characters; templateName
 * 0 to 120; at most 60 values per draft; fieldKey 0 to 60; value 0 to 4,000.
 * The database holds template names to no length, so a client building this
 * from stored templates clamps templateName to 120. It never narrows the
 * candidate list, and a draft whose templateId is not a published template
 * is dropped from the prompt silently. */
export interface GenerateFollowUp {
  /** The chat's first brief, so facts the new message doesn't replace carry
   * over. */
  previousBrief: string;
  /** The latest finished turn's drafts, with the member's current edits. */
  drafts: Array<{
    templateId: string;
    templateName: string;
    values: Array<{ fieldKey: string; value: string }>;
  }>;
}

/** A freestyle proposal's design: a complete, ephemeral template the client
 * renders and fills WITHOUT persisting anything — assembled into a
 * TemplateSchema by designToSchema. Every color arrived as a brand color key
 * (or as the look of one of the team's own elements) and left the server as
 * baked hex. */
export interface GeneratedDesign {
  name: string;
  canvasWidth: number;
  canvasHeight: number;
  backgroundColor?: string;
  /** The canvas fill as a gradient (wins over backgroundColor). */
  backgroundGradient?: TextGradient;
  /** Effects on the whole canvas, such as grain. */
  canvasEffects?: FieldEffect[];
  /** Caption with {field_key} merge tags intact, so a design saved to the
   * library carries a caption that works for every future fill. */
  captionTemplate: string;
  fields: TemplateField[];
}

/** One generated proposal: a fill of an existing published template. Values
 * only — the model never touches layout, type, color, or any locked
 * property, which is what makes the output on-brand by construction. */
export interface GeneratedProposal {
  templateId: string;
  /** Echoed so a result card can be labeled without a second lookup. */
  templateName: string;
  /** The values the chat's draft starts from (ChatDraft.values). Every
   * entry was validated server-side against the template's own fields;
   * image fields are never present. */
  values: FieldValues;
  /** One or two sentences the member would post alongside the graphic. */
  caption: string;
  /** The model's one-sentence case for this template, shown on the card. */
  why: string;
  /** Image fields the member still has to fill — reported so the client can
   * say so honestly before the member commits to a choice. */
  imageFieldsNeeded: Array<{ fieldKey: string; label: string; required: boolean }>;
  /** When the member supplied a photo (hasImage), the field it belongs in —
   * the model has the field labels, so it can tell a headshot slot from a
   * background. Validated server-side to name a member image slot on the
   * chosen template; the client falls back to the first member image field
   * when absent. */
  imageTargetFieldKey?: string;
  /** Freestyle mode only: the new design itself. When present, templateId is
   * a synthetic marker and the client renders this instead of fetching. */
  design?: GeneratedDesign;
}

/** Provenance for a generate call — AutoBuildMeta's spirit: every generated
 * thing can answer which model made it, from which library, and when. */
export interface GenerateMeta {
  model: string;
  generatedAt: string;
  /** How many published templates the model chose among. */
  candidateCount: number;
  briefLength: number;
  /** "freestyle" when the proposals are new designs; absent for library
   * fills. */
  mode?: "freestyle";
}

/** The template-generate Edge Function's response. Nothing is persisted
 * server-side — the client measures and renders these as chat drafts. */
export interface GenerateResult {
  proposals: GeneratedProposal[];
  warnings: string[];
  meta: GenerateMeta;
  /** One or two sentences to the member about what was made, shown as the
   * assistant's reply in the chat. Optional model output, validated
   * server-side (whitespace collapsed, em dashes replaced, at most 280
   * characters) and absent when the model gave nothing usable. An older
   * deployment never returns it, so the client falls back to its own
   * sentence (PROMPT §9.2). */
  reply?: string;
  /** A short name for the chat, in sentence case. Optional model output,
   * validated server-side (2 to 60 characters, no closing punctuation) and
   * absent when the model gave nothing usable or an older deployment
   * answered; the client then titles the chat from the brief's first words
   * (PROMPT §9.9). */
  title?: string;
  /** The model's one question, when the request allowed it and gave the
   * model nothing to build from. When present, `proposals` is empty and the
   * turn is a finished question, never "nothing fit". An older deployment
   * never sends it. */
  question?: string;
}

/** One field the client-side measurement pass found overflowing: the value
 * that ran over, and the largest character count that measurably fits —
 * derived from real glyph measurement, never guessed. */
export interface GenerateRepairField {
  fieldKey: string;
  value: string;
  characterBudget: number;
}

/** A repair round: rewrite ONLY the named fields of one proposal's template,
 * keeping everything that fit. The Edge Function can check character counts
 * and nothing else (Deno has no font stack), so the budgets come from the
 * browser's measurement pass. */
export interface GenerateRepairInput {
  templateId: string;
  /** The original brief, so the rewrite keeps its facts and voice. */
  brief: string;
  fields: GenerateRepairField[];
}

export interface GenerateRepairResult {
  /** A rewrite for exactly each requested fieldKey, each within its budget. */
  values: FieldValues;
  warnings: string[];
  meta: { model: string; generatedAt: string };
}

// ---------------------------------------------------------------------------
// Saved Generate chats (migration 0038, PROMPT §9.8 and §12). The stored
// shapes are the client's chat model (src/lib/generate/chat.ts) minus
// everything a saved chat never keeps: the photo, any data: value, running
// turns, and UI state. threadStorage.ts converts in both directions; the
// store refuses a write that still carries a data: value anywhere.
// ---------------------------------------------------------------------------

/** The kinds of document a chat message can carry (Template chat PROMPT
 * §12.3): read in the browser, text only. */
export type ChatDocumentKind = "pdf" | "txt" | "md";

/** A member's message, as saved. `hadPhoto` is all that remains of a photo:
 * its aspect, so a reopened chat can say one was attached. `hadDocument` is
 * all that remains of a document: its name and kind, never its text. */
export interface StoredUserTurn {
  id: string;
  role: "user";
  text: string;
  createdAt: string;
  hadPhoto?: { aspect: number };
  hadDocument?: { name: string; kind: ChatDocumentKind };
  /** A template chat's detail tags: fields the member filled in themselves,
   * as they typed them (Template chat PROMPT §12.3). */
  details?: Array<{ fieldKey: string; label: string; value: string }>;
  /** Sent from the template chat's questions, with the fields skipped. */
  interview?: { skipped: string[] };
  platformHint?: PlatformId;
  variations: number;
  templateIdHint?: string;
  intent: "brief" | "followUp" | "platform" | "freestyle";
}

/** One draft, as saved. A library draft refetches its template on reopen;
 * a freestyle draft rebuilds from `proposal.design`. */
export interface StoredDraft {
  id: string;
  /** Includes `design` for a freestyle draft. */
  proposal: GeneratedProposal;
  /** Kept apart from any schema, so a card whose template has since gone
   * still has its shape. */
  canvas: { width: number; height: number };
  /** The member's current values. A data: value (a photo or an uploaded
   * image) is deleted, not blanked: the key is absent. */
  values: FieldValues;
  /** The template's look this draft is shown in (Template chat PROMPT
   * §9.5); absent is the template's default. */
  variantId?: string;
  /** A caption the member wrote themselves (Edit details), shown instead of
   * the model's. */
  captionOverride?: string;
  /** Fields the member typed (detail tags and their own edits): carried
   * forward by a follow-up and never rewritten by repair (§12.8). */
  memberKeys?: string[];
}

/** A finished assistant turn, as saved. Only finished turns are stored. */
export interface StoredAssistantTurn {
  id: string;
  role: "assistant";
  createdAt: string;
  replyTo: string;
  phase: "done" | "stopped" | "error";
  status: string;
  reply?: string;
  warnings: string[];
  error?: string;
  meta?: { model: string; candidateCount: number; mode: "library" | "freestyle" };
  drafts: StoredDraft[];
  /** A template chat's one question (§12.6): the turn finished asking,
   * with no drafts. */
  question?: string;
}

export type StoredTurn = StoredUserTurn | StoredAssistantTurn;

/** What Recent and History draw for a chat: the first draft of its first
 * finished turn. `templateId` for a library draft, `design` for a freestyle
 * one. */
export interface GenerateThreadPreview {
  templateId?: string;
  design?: GeneratedDesign;
  /** The draft's look, when it has one (template chats). */
  variantId?: string;
  values: FieldValues;
  canvas: { width: number; height: number };
}

/** A chat as Recent and History list it: no turns. */
export interface GenerateThreadSummary {
  id: string;
  title: string;
  /** Distinct primary platforms across every draft, in PLATFORMS order. */
  platforms: PlatformId[];
  /** Null when the chat has no finished draft to show. */
  preview: GenerateThreadPreview | null;
  /** The template a template chat is scoped to (migration 0040). Null for
   * a Generate chat, and for a template chat whose template was deleted. */
  templateId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** A whole saved chat, for reopening it. */
export interface GenerateThreadRecord extends GenerateThreadSummary {
  turns: StoredTurn[];
}

/** What the chat page writes on create and on every later save. */
export interface GenerateThreadInput {
  title: string;
  platforms: PlatformId[];
  preview: GenerateThreadPreview | null;
  /** A template chat's template; null for a Generate chat. */
  templateId: string | null;
  turns: StoredTurn[];
}

/** One per-layer import issue — lets the builder point at the layer that
 * degraded instead of dumping a joined paragraph. */
export interface ImportIssue {
  layer: string;
  nodeId: string;
  issue: string;
  severity: "info" | "degraded";
}

/** What a Figma import read from the frame and what its model pass cost
 * (import intent, Phase 1). Mirrors ImportIntentReport in
 * supabase/functions/_shared/importIntent.ts. */
export interface ImportIntentReport {
  /** "model": keys and the model pass. "keys": the call failed or was
   * skipped, and the fields stand on their layer names' keys. */
  filledBy: "model" | "keys";
  layers: number;
  keyed: number;
  /** Kinds and keys kept but not understood. */
  unknown: string[];
  /** Colour roles as written (reported, not stored). */
  roles: Array<{ fieldKey: string; fill?: string; text?: string; color?: string }>;
  /** The `max` and `lines` a text field's layer declares, by field id. */
  limits: Array<{ fieldId: string; max?: number; lines?: number }>;
  /** Text boxes the import grew back from a cap trim, to re-place from the
   * face's real metrics. `capHeight` is the cap height Figma trimmed to,
   * in px, and `band` is the way the box was then extended. */
  capTrim: Array<{ fieldId: string; capHeight: number; band?: "down" | "up" }>;
  /** Member field ids in the order the form should read. */
  formOrder: string[];
  calls: number;
  inputTokens: number;
  outputTokens: number;
  modelMs: number;
}

/** One child of a stack an import proposes: a field by the Figma node it
 * came from, or a stack proposed before it. */
export type ImportedGroupChild =
  | {
      nodeId: string;
      /** Auto width or auto height text in Figma (D3), which lands Free
       * once the stack is kept. */
      textSizing?: "free";
      /** A LINE, which Figma gives no room in an auto layout: the side of its
       * path it paints on. */
      line?: "above" | "below";
    }
  | {
      groupId: string;
      /** Fill container across this stack: its length there follows this
       * stack's. */
      fill?: true;
    };

/** A stack a Figma import proposes from an auto layout frame (auto layout,
 * Phase 2), with the frame's own settings (wrap, lineGap, mainSize,
 * hugCross, padding, clip) in Figma's numbers. Its x, y and crossSize
 * describe the whole frame, padding included. Its children name Figma nodes
 * or other proposed stacks and resolve to fieldKeys when the import lands
 * (src/lib/figma/importGroups.ts), where the browser keeps it only when it
 * moves nothing. `fill` is on the child here, since the group's own list
 * names children by the refs they land with. Mirrors ImportedLayoutGroup in
 * supabase/functions/_shared/autoLayout.ts. */
export interface ImportedLayoutGroup extends Omit<
  LayoutGroup,
  "children" | "mode" | "shrinkToFit" | "fill"
> {
  mode: "stack";
  children: ImportedGroupChild[];
  /** Where Figma drew the frame, which a length that hugs doesn't say, and
   * how thick the lines of one that wraps are: the landing fits the settings
   * to it. Never stored. Absent from a function deployed before the settings
   * came over. */
  frame?: { x: number; y: number; width: number; height: number; line?: number };
  /** The Figma frame it came from. */
  sourceNodeId: string;
}

export interface DesignImportResult {
  backgroundUrl: string;
  canvasWidth: number;
  canvasHeight: number;
  suggestedFields: TemplateField[];
  /** The frame's own effects (brand-system Phase 4): they land on the
   * canvas. */
  canvasEffects?: FieldEffect[];
  warnings: string[];
  warningDetails?: ImportIssue[];
  /** Echo of the imported frame link — used for the layered re-render. */
  sourceUrl?: string;
  /** The (pruned) node tree the import walked — handed back to the layered
   * re-render so both passes decompose one consistent snapshot instead of
   * re-fetching a tree that may have drifted. */
  tree?: unknown;
  /** The frame's name: the template's when nothing better is known. */
  frameName?: string;
  /** From the model pass, when it ran. */
  template?: AutoBuildResult["template"];
  rationale?: Array<{ fieldKey: string; why: string }>;
  meta?: AutoBuildMeta;
  intent?: ImportIntentReport;
  /** Stacks the frame's auto layout proposes. Absent from a function
   * deployed before them, and then the import lands as it always did. */
  suggestedGroups?: ImportedLayoutGroup[];
}

/** Element-level import: a single Figma layer (pasted as a link) becomes
 * live elements — no background, no canvas change. Fields and units are
 * relative to the element's own box; `afterExcluded` on a unit interleaves
 * it back into paint order among the fields. */
export interface ElementImportResult {
  elementWidth: number;
  elementHeight: number;
  fields: TemplateField[];
  units: FigmaLayerUnit[];
  warnings: string[];
  warningDetails?: ImportIssue[];
  sourceUrl?: string;
  /** The pasted layer's name. */
  frameName?: string;
  intent?: ImportIntentReport;
  /** Stacks the pasted layer's auto layout proposes, relative to its box. */
  groups?: ImportedLayoutGroup[];
}

/** One paintable unit of a decomposed Figma frame (frame-relative, scale 1). */
export interface FigmaLayerUnit {
  kind: "node" | "solid" | "gradient" | "imageFill" | "stroke";
  /** Source layer name — the field label if this unit is lifted. */
  name?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  url?: string; // node render / image fill (re-hosted in our Storage)
  color?: string; // solid / stroke
  opacity?: number;
  stops?: Array<{ position: number; color: string }>; // gradient
  handles?: Array<{ x: number; y: number }>; // gradient handle positions (normalized)
  /** Which gradient primitive ("linear" when absent). */
  gradientType?: "linear" | "radial" | "angular";
  /** Image-fill crop: 2×3 affine mapping the layer's unit square onto
   * normalized image coordinates (Figma scaleMode STRETCH). */
  transform?: number[][];
  /** Degrees about the unit's center (fills of a rotated node — node
   * renders bake their rotation into the PNG). */
  rotation?: number;
  /** Rounded corners for rect fills, strokes, and image fills. A stroke's are
   * its path's, and one under 0 is a corner the line is more than twice as
   * thick as. */
  cornerRadius?: CornerRadius;
  /** Frame-relative clip rect (mask or clipsContent ancestor). */
  clip?: { x: number; y: number; width: number; height: number };
  /** Stroke units: outline width in px. */
  strokeWeight?: number;
  /** VECTOR nodes: SVG path data recorded for a future vector-native pass. */
  pathData?: string;
  /** This unit paints ABOVE the k-th lifted field (1-based, paint order) —
   * it must become a static field at that z, never part of the background. */
  afterExcluded?: number;
}

export interface LayerRenderResult {
  canvasWidth: number;
  canvasHeight: number;
  units: FigmaLayerUnit[];
  warnings: string[];
  warningDetails?: ImportIssue[];
}
