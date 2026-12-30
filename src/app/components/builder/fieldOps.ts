// Shared field operations for the Creator's Fields step: palette
// element defaults, canvas layer (z) ordering, and the copy/paste clipboard.
// The fields ARRAY order is the member form order; paint order is zIndex —
// two separate concerns, never conflated.

import type {
  BrandKit,
  FieldEntry,
  FieldType,
  FieldValues,
  FieldVector,
  ImageRect,
  ShapeKind,
  TemplateField,
} from "@/lib/types";
import { newId } from "@/lib/stores/local/db";
import { suggestFieldKey } from "@/lib/caption";
import { joinedEntries, joinedPlaceholder, joinerOf } from "@/lib/templates/joinedLine";
import { keepLinesOnEdges, movedPlace } from "@/lib/templates/rescale";
import { roleFace } from "@/lib/brand/fontRoles";
import { iconTitle } from "@/lib/icons/lucide";
import { MAX_SPAN } from "@/lib/render/imageRect";

export interface PaletteItem {
  /** Stable id carried through drag-and-drop (shapes share type "shape"). */
  id: string;
  type: FieldType;
  shape?: ShapeKind;
  label: string;
  width: number;
  height: number;
  /** Field group vs decorative shape group in the palette. */
  group: "fields" | "shapes";
}

/** The draggable element palette. Dropping one creates a pre-sized, pre-typed
 * element; fields immediately open for naming. Shapes are always static —
 * design-only, never in the member form. A line is a thin rect. */
export const PALETTE_ITEMS: PaletteItem[] = [
  { id: "text", type: "text", label: "Text", width: 480, height: 90, group: "fields" },
  {
    id: "multiline",
    type: "multiline",
    label: "Paragraph",
    width: 520,
    height: 220,
    group: "fields",
  },
  { id: "image", type: "image", label: "Image", width: 420, height: 420, group: "fields" },
  { id: "select", type: "select", label: "Dropdown", width: 480, height: 90, group: "fields" },
  {
    id: "rect",
    type: "shape",
    shape: "rect",
    label: "Rectangle",
    width: 420,
    height: 300,
    group: "shapes",
  },
  {
    id: "ellipse",
    type: "shape",
    shape: "ellipse",
    label: "Ellipse",
    width: 320,
    height: 320,
    group: "shapes",
  },
  {
    id: "triangle",
    type: "shape",
    shape: "triangle",
    label: "Triangle",
    width: 320,
    height: 280,
    group: "shapes",
  },
  {
    id: "star",
    type: "shape",
    shape: "star",
    label: "Star",
    width: 320,
    height: 320,
    group: "shapes",
  },
  {
    id: "line",
    type: "shape",
    shape: "rect",
    label: "Line",
    width: 480,
    height: 8,
    group: "shapes",
  },
  // A pill is ONE plated text field, not a shape + a text grouped — see
  // TemplateField.plateColor. It lives under Shapes because that is where
  // an admin looks for it.
  {
    id: "pill",
    type: "text",
    label: "Pill",
    width: 220,
    height: 64,
    group: "shapes",
  },
];

/** The active canvas tool. Every draw tool is backed by an element the
 * palette already offers — a tool is a way to PLACE an existing element, not
 * a new kind of element, so nothing here reaches the data model. */
export type BuilderTool = "move" | "text" | "rect" | "ellipse" | "line" | "image";

/** Tool → the PALETTE_ITEMS id it draws. Move draws nothing. */
export const TOOL_PALETTE_ID: Record<Exclude<BuilderTool, "move">, string> = {
  text: "text",
  rect: "rect",
  ellipse: "ellipse",
  line: "line",
  image: "image",
};

/** Physical key → tool, matched on e.code so the letters land the same on
 * every layout. These are the industry's letters: muscle memory transfers. */
export const TOOL_KEYS: Record<string, BuilderTool> = {
  KeyV: "move",
  KeyT: "text",
  KeyR: "rect",
  KeyO: "ellipse",
  KeyL: "line",
  KeyM: "image",
};

/** The letter that reaches a tool, for labels and tooltips. */
export const TOOL_LETTER: Record<BuilderTool, string> = {
  move: "V",
  text: "T",
  rect: "R",
  ellipse: "O",
  line: "L",
  image: "M",
};

/** dataTransfer MIME key for palette drags (payload = PaletteItem.id). */
export const PALETTE_MIME = "application/x-sp-element";

/** Palette-id prefix for brand logo tiles (payload = `logo:<assetId>`). */
export const LOGO_PALETTE_PREFIX = "logo:";

const maxZ = (fields: TemplateField[]) => fields.reduce((m, f) => Math.max(m, f.zIndex ?? 0), 0);

/** Intrinsic size of an SVG document, from its markup. Logo SVGs are often
 * exported without width/height attributes; the browser then reports the
 * replaced-element fallback (300×150) as the natural size, which is NOT the
 * artwork and produces a wrong-aspect box that "contain" can't save. Explicit
 * absolute width/height win; a viewBox is the truth otherwise; null when the
 * document declares neither (nothing trustworthy to size from). Regex-based
 * so it runs identically in the browser and under vitest. */
export function svgIntrinsicSize(svgText: string): { width: number; height: number } | null {
  const open = /<svg\b[^>]*>/i.exec(svgText)?.[0];
  if (!open) return null;
  const attr = (name: string): string | null =>
    new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, "i").exec(open)?.[1] ?? null;
  // Percentages and other relative units resolve against the CONTAINER, not
  // the artwork — only unitless/px values describe the document itself.
  const absolute = (v: string | null): number | null => {
    if (!v) return null;
    const m = /^\s*(\d+(?:\.\d+)?)(?:px)?\s*$/.exec(v);
    return m ? parseFloat(m[1]) : null;
  };
  const w = absolute(attr("width"));
  const h = absolute(attr("height"));
  if (w && h && w > 0 && h > 0) return { width: w, height: h };
  const vb = attr("viewBox")
    ?.trim()
    .split(/[\s,]+/)
    .map(parseFloat);
  if (vb?.length === 4 && vb.every((n) => Number.isFinite(n)) && vb[2] > 0 && vb[3] > 0) {
    return { width: vb[2], height: vb[3] };
  }
  return null;
}

export const isSvgSource = (nameOrUrl: string): boolean =>
  /\.svg(\?|#|$)/i.test(nameOrUrl) || nameOrUrl.startsWith("data:image/svg");

/** Diagonal offset between elements added to the same spot, canvas px. */
const CASCADE_STEP = 40;

/** Nudge a landing point until nothing already sits there. Clicking a
 * palette tile repeatedly aims at the same canvas center every time, which
 * drops elements exactly on top of each other and reads as "nothing
 * happened". Each occupied spot pushes the next one down and right,
 * Finder-style; the cascade restarts at the original point once it would
 * leave the canvas, so it can never walk an element out of reach. */
export function cascadePoint(
  at: { x: number; y: number },
  existing: TemplateField[],
  canvas: { width: number; height: number },
  /** The element's size, so occupancy is judged on where the box actually
   * LANDS. Callers clamp boxes into the canvas, so past a point the cascade
   * would keep proposing fresh points that all clamp to the same spot —
   * stacking elements again, which is the very thing this prevents. */
  size?: { width: number; height: number },
): { x: number; y: number } {
  const w = size?.width ?? 0;
  const h = size?.height ?? 0;
  /** Where a click at `p` really puts the box centre, clamping included. */
  const landedCentre = (p: { x: number; y: number }) => {
    if (!size) return p;
    const x = Math.max(0, Math.min(canvas.width - w, p.x - w / 2));
    const y = Math.max(0, Math.min(canvas.height - h, p.y - h / 2));
    return { x: x + w / 2, y: y + h / 2 };
  };
  const taken = (p: { x: number; y: number }) => {
    const c = landedCentre(p);
    return existing.some((f) => {
      const cx = f.anchor === "center" ? f.x : f.x + f.width / 2;
      const cy = f.anchor === "center" ? f.y : f.y + f.height / 2;
      return Math.abs(cx - c.x) < 1 && Math.abs(cy - c.y) < 1;
    });
  };
  let point = at;
  // Bounded by the canvas, so this terminates even with hundreds of fields.
  for (let i = 1; taken(point); i++) {
    const next = { x: at.x + i * CASCADE_STEP, y: at.y + i * CASCADE_STEP };
    // Give up once the BOX would clamp — past that, every further step lands
    // in the same place and the cascade stops meaning anything.
    if (next.x - w / 2 > canvas.width - w || next.y - h / 2 > canvas.height - h) return at;
    point = next;
  }
  return point;
}

/** Build a new field of the given palette type centered at a canvas point,
 * clamped inside the canvas, painted on top of everything existing. */
export function fieldFromPalette(
  item: PaletteItem,
  at: { x: number; y: number },
  existing: TemplateField[],
  kit: BrandKit | null,
  canvas: { width: number; height: number },
): TemplateField {
  const width = Math.min(item.width, canvas.width);
  const height = Math.min(item.height, canvas.height);
  const x = Math.round(Math.max(0, Math.min(canvas.width - width, at.x - width / 2)));
  const y = Math.round(Math.max(0, Math.min(canvas.height - height, at.y - height / 2)));
  const isText = item.type !== "image" && item.type !== "shape";
  return {
    id: newId(),
    label: item.label,
    fieldKey: suggestFieldKey(item.label, existing),
    type: item.type,
    x,
    y,
    width,
    height,
    zIndex: maxZ(existing) + 1,
    ...(isText
      ? {
          // The face of the style used for Heading (PHASE-6 §9 D3).
          fontFamily: roleFace(kit, "heading").family,
          fontSizePx: Math.max(18, Math.min(90, Math.round(height * 0.5))),
          colorHex: kit?.colors.find((c) => c.key === "text")?.hex ?? kit?.colors[0]?.hex,
          align: "left" as const,
          // No floor of its own: shrink goes down to the 18px default
          // (CJ, 2026-10-04; a 75% floor stopped long copy fitting).
          textSizing: "shrink" as const,
        }
      : {}),
    ...(item.type === "shape"
      ? {
          shape: item.shape ?? ("rect" as const),
          colorHex: "#d9d9d9", // design-tool default grey; recolor in Fill
          static: true, // shapes are design-only — never in the member form
        }
      : {}),
    // The Pill tile: a fixed plated text element. cornerRadius stays UNSET so
    // it is born a true pill (the plate's radius default) and stays one as
    // the text grows; white ink reads on any brand plate color.
    ...(item.id === "pill"
      ? {
          static: true,
          staticValue: "Label",
          plateColor: kit?.colors[0]?.hex ?? "#111111",
          platePaddingX: 24,
          platePaddingY: 12,
          colorHex: "#FFFFFF",
          align: "center" as const,
          // Plated fields hug (box = text + padding) — sizing modes have
          // nothing to fit into, so the pill is born plain "free".
          textSizing: undefined,
          minFontScale: undefined,
        }
      : {}),
    ...(item.type === "select" ? { options: [] } : {}),
  };
}

/** A new icon's side: on the 8 grid, hand-sized on any canvas. */
export const ICON_SIZE = 64;

/** Build an icon field centered at a canvas point, painted on top. Icons are
 * design-only like shapes, and start in the brand's text color. */
export function iconFieldFromVector(
  vector: FieldVector,
  at: { x: number; y: number },
  existing: TemplateField[],
  kit: BrandKit | null,
  canvas: { width: number; height: number },
): TemplateField {
  const size = Math.min(ICON_SIZE, canvas.width, canvas.height);
  const label = `${iconTitle(vector.source?.name ?? "icon")} icon`;
  return {
    id: newId(),
    label,
    fieldKey: suggestFieldKey(label, existing),
    type: "icon",
    x: Math.round(Math.max(0, Math.min(canvas.width - size, at.x - size / 2))),
    y: Math.round(Math.max(0, Math.min(canvas.height - size, at.y - size / 2))),
    width: size,
    height: size,
    zIndex: maxZ(existing) + 1,
    static: true,
    colorHex: kit?.colors.find((c) => c.key === "text")?.hex ?? "#111111",
    vector,
  };
}

/** Build a fixed image field for a brand logo dropped from the palette.
 *
 * Always `objectFit: "contain"` — a logo must never crop, whatever box it
 * lands in or gets resized to. Static with the artwork as `staticValue`:
 * the logo is brand chrome, members never see it as a form field. The box
 * takes the logo's natural aspect ratio when known (scaled to a hand-sized
 * default), so "contain" shows no letterboxing until the admin reshapes it. */
export function logoFieldFromAsset(
  asset: { id: string; name: string; url: string },
  natural: { width: number; height: number } | null,
  at: { x: number; y: number },
  existing: TemplateField[],
  canvas: { width: number; height: number },
): TemplateField {
  const DEFAULT = 360; // longest side, in canvas px — prominent but not dominant
  const ratio =
    natural && natural.width > 0 && natural.height > 0 ? natural.width / natural.height : 1;
  let width = ratio >= 1 ? DEFAULT : Math.round(DEFAULT * ratio);
  let height = ratio >= 1 ? Math.round(DEFAULT / ratio) : DEFAULT;
  // Clamp preserving the ratio — "contain" would mask distortion, but the
  // box should still start true to the artwork.
  const scale = Math.min(1, canvas.width / width, canvas.height / height);
  width = Math.max(1, Math.round(width * scale));
  height = Math.max(1, Math.round(height * scale));
  const x = Math.round(Math.max(0, Math.min(canvas.width - width, at.x - width / 2)));
  const y = Math.round(Math.max(0, Math.min(canvas.height - height, at.y - height / 2)));
  const base = asset.name.replace(/\.[^.]+$/, "").trim() || "Logo";
  const label = uniqueLabel(base, existing);
  return {
    id: newId(),
    label,
    fieldKey: suggestFieldKey(label, existing),
    type: "image",
    x,
    y,
    width,
    height,
    zIndex: maxZ(existing) + 1,
    objectFit: "contain",
    ...(natural ? { aspectRatio: ratio } : {}),
    static: true,
    staticValue: asset.url,
  };
}

/** A label not already used by any field ("Photo" → "Photo copy" → "Photo copy 2"). */
function uniqueLabel(base: string, fields: TemplateField[]): string {
  const taken = new Set(fields.map((f) => f.label));
  if (!taken.has(base)) return base;
  let candidate = `${base} copy`;
  let n = 2;
  while (taken.has(candidate)) candidate = `${base} copy ${n++}`;
  return candidate;
}

/** Paint order: zIndex ascending, ties by array (form) order. */
export function paintOrder(fields: TemplateField[]): TemplateField[] {
  return fields
    .map((f, i) => ({ f, i }))
    .sort((a, b) => (a.f.zIndex ?? 0) - (b.f.zIndex ?? 0) || a.i - b.i)
    .map((e) => e.f);
}

/** Move the given fields to the front or back of the paint order, then
 * renormalize every zIndex to 0..n-1 (never negative — a negative z would
 * paint behind the background image). Array (form) order is untouched. */
export function setLayerOrder(
  fields: TemplateField[],
  ids: string[],
  where: "front" | "back",
): TemplateField[] {
  const idSet = new Set(ids);
  const ordered = paintOrder(fields);
  const moved = ordered.filter((f) => idSet.has(f.id));
  const rest = ordered.filter((f) => !idSet.has(f.id));
  const next = where === "front" ? [...rest, ...moved] : [...moved, ...rest];
  return applyPaintOrder(
    fields,
    next.map((f) => f.id),
  );
}

/** THE z-writing function: take an explicit BACK-TO-FRONT list of field ids
 * and renumber every zIndex to 0..n-1. Ids the list omits keep their existing
 * relative order behind everything it names, so a caller can hand over a
 * partial order without silently losing elements. Never negative — a
 * negative z would paint behind the background image. Array (form) order is
 * untouched, as always.
 *
 * The Layers panel's drag-to-reorder and the Bring-to-front / Send-to-back
 * buttons both land here, so paint order can only ever be written one way. */
export function applyPaintOrder(fields: TemplateField[], backToFront: string[]): TemplateField[] {
  const named = new Set(backToFront);
  const known = new Set(fields.map((f) => f.id));
  const missing = paintOrder(fields)
    .filter((f) => !named.has(f.id))
    .map((f) => f.id);
  const order = [...missing, ...backToFront.filter((id) => known.has(id))];
  const z = new Map(order.map((id, i) => [id, i]));
  return fields.map((f) => {
    const next = z.get(f.id);
    return next === undefined || next === f.zIndex ? f : { ...f, zIndex: next };
  });
}

// ---------------------------------------------------------------------------
// Clipboard — module-level so it survives step navigation within the session.
// ---------------------------------------------------------------------------

let clipboard: TemplateField[] = [];
let pasteGeneration = 0;

export function copyToClipboard(fields: TemplateField[]): void {
  if (!fields.length) return;
  clipboard = structuredClone(fields);
  pasteGeneration = 0;
}

export function clipboardHasFields(): boolean {
  return clipboard.length > 0;
}

/** A copy's entries with keys of their own, so a copied joined line never
 * shares a value or a merge tag with the line it came from. */
function freshEntryKeys(
  entries: FieldEntry[],
  taken: TemplateField[],
  fieldKey: string,
): FieldEntry[] {
  const own = [fieldKey];
  return entries.map((e) => {
    const key = suggestFieldKey(e.label, taken, own);
    own.push(key);
    return { ...e, key };
  });
}

/** Materialize the clipboard as brand-new fields: fresh ids, unique labels
 * and merge tags (never a duplicate tag), painted on top. Without `at`, each
 * successive paste lands at a growing small offset; with `at` (context-menu
 * paste), the group's top-left lands at that canvas point. */
export function pasteFromClipboard(
  existing: TemplateField[],
  at?: { x: number; y: number },
): TemplateField[] {
  if (!clipboard.length) return [];
  pasteGeneration += 1;
  const offset = 16 * pasteGeneration;
  const minX = Math.min(...clipboard.map((f) => f.x));
  const minY = Math.min(...clipboard.map((f) => f.y));
  let z = maxZ(existing);
  const accumulated = [...existing];
  const copies = clipboard.map((src) => {
    const label = uniqueLabel(src.label, accumulated);
    const fieldKey = suggestFieldKey(label, accumulated);
    const field: TemplateField = {
      ...structuredClone(src),
      id: newId(),
      label,
      fieldKey,
      ...(src.entries ? { entries: freshEntryKeys(src.entries, accumulated, fieldKey) } : {}),
      ...(at
        ? movedPlace(src, at.x - minX, at.y - minY)
        : { x: src.x + offset, y: src.y + offset }),
      zIndex: ++z,
      sourceNodeId: undefined, // a pasted copy is not backed by the Figma node
    };
    accumulated.push(field);
    return field;
  });
  return keepLinesOnEdges(clipboard, copies);
}

/** Duplicate in place (⌘D): copy + paste in one step without touching the
 * persistent clipboard. */
export function duplicateFields(
  targets: TemplateField[],
  existing: TemplateField[],
): TemplateField[] {
  let z = maxZ(existing);
  const accumulated = [...existing];
  return targets.map((src) => {
    const label = uniqueLabel(src.label, accumulated);
    const fieldKey = suggestFieldKey(label, accumulated);
    const field: TemplateField = {
      ...structuredClone(src),
      id: newId(),
      label,
      fieldKey,
      ...(src.entries ? { entries: freshEntryKeys(src.entries, accumulated, fieldKey) } : {}),
      x: src.x + 16,
      y: src.y + 16,
      zIndex: ++z,
      sourceNodeId: undefined,
    };
    accumulated.push(field);
    return field;
  });
}

/** True when a key lands on a focused control (a button, a link, a radio
 * and the like), whose Enter is its own. */
export function isControlTarget(e: KeyboardEvent): boolean {
  return e.target instanceof Element && Boolean(e.target.closest(CONTROL_SELECTOR));
}
const CONTROL_SELECTOR = [
  "button",
  "a[href]",
  "summary",
  ...[
    "button",
    "link",
    "radio",
    "checkbox",
    "switch",
    "tab",
    "menuitem",
    "option",
    "slider",
    "spinbutton",
    "combobox",
    "treeitem",
  ].map((role) => `[role="${role}"]`),
].join(", ");

/** True when a keyboard event originates from a typing context — shortcuts
 * must never fire while the admin is typing in an input. */
export function isTypingTarget(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName?.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || el.isContentEditable;
}

// ---------------------------------------------------------------------------
// Style clipboard — Figma's "copy/paste properties": the LOOK of an element,
// never its content, geometry, or form identity. Module-level like the field
// clipboard, so a style survives step navigation within the session.
// ---------------------------------------------------------------------------

/** Every property that is "style". Copy takes all of these from the source;
 * paste applies the type-appropriate subset and CLEARS what the source lacks
 * — pasting a gradient-free style onto a gradient field removes the gradient,
 * because paste-style means "adopt this look", not "merge looks". */
const TEXT_STYLE_PROPS = [
  "typeStyleKey",
  "fontFamily",
  "fontWeight",
  "fontStyle",
  "fontStretch",
  "fontSizePx",
  "minFontSizePx",
  "minFontScale",
  "uppercase",
  "letterSpacingPx",
  "lineHeight",
  "align",
  "verticalAlign",
  "textSizing",
  "colorHex",
  "textGradient",
  "opacity",
  "blendMode",
  "effects",
] as const;
const IMAGE_STYLE_PROPS = [
  "cornerRadius",
  "opacity",
  "blendMode",
  "objectFit",
  "imageRect",
  "effects",
] as const;
const SHAPE_STYLE_PROPS = [
  "colorHex",
  "textGradient",
  "cornerRadius",
  "opacity",
  "blendMode",
  "effects",
] as const;
/** An icon's look. Its artwork and line weight are content, not style. */
const ICON_STYLE_PROPS = ["colorHex", "textGradient", "opacity", "blendMode", "effects"] as const;

type StyleProp =
  | (typeof TEXT_STYLE_PROPS)[number]
  | (typeof IMAGE_STYLE_PROPS)[number]
  | (typeof SHAPE_STYLE_PROPS)[number]
  | (typeof ICON_STYLE_PROPS)[number];

const ALL_STYLE_PROPS = [
  ...new Set<StyleProp>([
    ...TEXT_STYLE_PROPS,
    ...IMAGE_STYLE_PROPS,
    ...SHAPE_STYLE_PROPS,
    ...ICON_STYLE_PROPS,
  ]),
];

export type FieldStyle = Partial<Pick<TemplateField, StyleProp>>;

const propsForType = (type: FieldType): readonly StyleProp[] =>
  type === "image"
    ? IMAGE_STYLE_PROPS
    : type === "shape"
      ? SHAPE_STYLE_PROPS
      : type === "icon"
        ? ICON_STYLE_PROPS
        : TEXT_STYLE_PROPS;

let styleClipboard: FieldStyle | null = null;

/** Lift the style off a field into the clipboard. */
export function copyStyle(field: TemplateField): void {
  const style: FieldStyle = {};
  for (const p of ALL_STYLE_PROPS) {
    const v = field[p];
    if (v !== undefined) (style as Record<StyleProp, unknown>)[p] = v;
  }
  styleClipboard = structuredClone(style);
}

export const clipboardHasStyle = (): boolean => styleClipboard !== null;

/** A field wearing the clipboard's style: the properties that mean something
 * for its type are set from the clipboard (absent ones clear); everything
 * else — content, geometry, type, form identity — is untouched. Pasting a
 * headline's style onto an image applies just the shared visuals (opacity),
 * exactly like Figma pasting properties across element kinds. */
export function applyClipboardStyle(field: TemplateField): TemplateField {
  if (!styleClipboard) return field;
  const next: TemplateField = { ...field };
  for (const p of propsForType(field.type)) {
    (next as Record<StyleProp, unknown>)[p] = structuredClone(styleClipboard[p]);
  }
  return next;
}

/** Test-only: reset the style clipboard between cases. */
export function clearStyleClipboard(): void {
  styleClipboard = null;
}

/** The longest entry a member could make in a field — what the worst-case
 * preview fills the canvas with. Bounded by maxLength when set; otherwise a
 * long-but-plausible sample so the admin still sees the failure shape. */
export function worstCaseText(field: TemplateField): string {
  return worstCaseSample(field.maxLength ?? (field.type === "multiline" ? 240 : 80));
}

function worstCaseSample(target: number): string {
  const sample = "The quick brown fox jumps over the lazy dog and keeps right on running";
  let out = sample;
  while (out.length < target) out = `${out} ${sample}`;
  return out.slice(0, target).trimEnd();
}

/** The values that fill a field with its longest entry: the worst-case
 * text under its key or, for a joined line, shared out across its entries,
 * so the line they join to is about as long. */
export function worstCaseFieldValues(field: TemplateField): FieldValues {
  const entries = joinedEntries(field);
  if (!entries) return { [field.fieldKey]: worstCaseText(field) };
  const target = worstCaseText(field).length;
  const room = Math.max(entries.length, target - joinerOf(field).length * (entries.length - 1));
  const out: FieldValues = {};
  entries.forEach((e, i) => {
    const share = Math.floor(room / entries.length) + (i < room % entries.length ? 1 : 0);
    out[e.key] = worstCaseSample(share);
  });
  return out;
}

/** Fixed image element from a pasted or dropped file: box at the image's
 * natural aspect ratio, scaled to a hand-sized default and clamped into the
 * canvas — the same landing logoFieldFromAsset gives brand logos, but with
 * the artwork as the fixed content. */
export function imageFieldFromUpload(
  url: string,
  name: string,
  natural: { width: number; height: number } | null,
  at: { x: number; y: number },
  existing: TemplateField[],
  canvas: { width: number; height: number },
): TemplateField {
  const DEFAULT = Math.round(Math.min(canvas.width, canvas.height) * 0.45);
  const ratio =
    natural && natural.width > 0 && natural.height > 0 ? natural.width / natural.height : 1;
  let width = ratio >= 1 ? DEFAULT : Math.round(DEFAULT * ratio);
  let height = ratio >= 1 ? Math.round(DEFAULT / ratio) : DEFAULT;
  const scale = Math.min(1, canvas.width / width, canvas.height / height);
  width = Math.max(1, Math.round(width * scale));
  height = Math.max(1, Math.round(height * scale));
  const x = Math.round(Math.max(0, Math.min(canvas.width - width, at.x - width / 2)));
  const y = Math.round(Math.max(0, Math.min(canvas.height - height, at.y - height / 2)));
  const base = name.replace(/\.[^.]+$/, "").trim() || "Image";
  const label = existing.some((f) => f.label === base) ? `${base} copy` : base;
  return {
    id: newId(),
    label,
    fieldKey: suggestFieldKey(label, existing),
    type: "image",
    x,
    y,
    width,
    height,
    zIndex: maxZ(existing) + 1,
    objectFit: "cover",
    ...(natural ? { aspectRatio: ratio } : {}),
    static: true,
    staticValue: url,
  };
}

/** Fixed text element from pasted plain text — the palette's text defaults
 * with the pasted copy as fixed content. */
export function textFieldFromPaste(
  text: string,
  at: { x: number; y: number },
  existing: TemplateField[],
  kit: BrandKit | null,
  canvas: { width: number; height: number },
): TemplateField {
  const multiline = text.includes("\n") || text.length > 60;
  const item = PALETTE_ITEMS.find((p) => p.id === (multiline ? "multiline" : "text"))!;
  const f = fieldFromPalette(item, at, existing, kit, canvas);
  return {
    ...f,
    label: "Pasted text",
    fieldKey: suggestFieldKey("Pasted text", existing),
    static: true,
    staticValue: text,
  };
}

/** The patch that turns Fixed on or off. The one definition the inspector's
 * switch and the builder's bulk toggle share, so a field comes out the same
 * whichever way the admin flipped it.
 *
 * Text has one copy, and the switch carries all of it across, so the canvas
 * shows the same words either way: a member field's placeholder becomes the
 * fixed content, and the fixed content becomes the placeholder. A fixed
 * field with no content paints its label, so dropping the copy here would
 * put the field's name on the graphic. A joined line's copy is its entries'
 * placeholders, joined as the canvas paints them; it comes back as one value,
 * since a fixed field gives up its entries.
 *
 * On: the member-input keys go (requiredness, optional, placeholder, max
 * chars). Off: the designed content survives as the member-facing preview.
 * Images keep their artwork (the renderer falls back to it). */
export function fixedPatch(field: TemplateField, fixed: boolean): Partial<TemplateField> {
  const isText = field.type === "text" || field.type === "multiline";
  if (fixed) {
    const copy = isText ? joinedPlaceholder(field) || field.placeholder : undefined;
    return {
      static: true,
      required: undefined,
      optional: undefined,
      placeholder: undefined,
      maxLength: undefined,
      entries: undefined,
      joiner: undefined,
      ...(copy ? { staticValue: copy } : {}),
    };
  }
  return {
    static: undefined,
    staticValue: field.type === "image" ? field.staticValue : undefined,
    // Text with no sizing of its own (an import, which lands at its designed
    // size, or an older template; the builder's own text always sets one)
    // shrinks as member input, so longer copy stays in the box the design
    // drew. Keyed on the sizing, not the import's node id, which a save
    // doesn't keep.
    ...(isText && !field.textSizing ? { textSizing: "shrink" as const } : {}),
    ...(isText && field.staticValue ? { placeholder: field.staticValue } : {}),
  };
}

/** The photo's Position rows (brand-system Phase 4): zoom in percent of the
 * box's width, and x and y in percent of the box. Absent rect reads as the
 * plain fit: 100%, 0, 0. */
export function imagePosition(rect: ImageRect | undefined): { zoom: number; x: number; y: number } {
  const r = rect ?? { x: 0, y: 0, width: 1, height: 1 };
  return { zoom: r.width * 100, x: r.x * 100, y: r.y * 100 };
}

/** A new rect from one Position edit. Zoom scales the rect about its centre
 * and keeps its proportions, so an imported crop stays undistorted; x and y
 * move its top-left corner. */
export function withImagePosition(
  rect: ImageRect | undefined,
  edit: { zoom?: number; x?: number; y?: number },
): ImageRect {
  let r = rect ?? { x: 0, y: 0, width: 1, height: 1 };
  if (edit.zoom !== undefined && edit.zoom > 0) {
    // Held inside the span the renderer draws (readImageRect), so a tall
    // crop zoomed far never snaps back to the plain fit.
    const k = Math.min(edit.zoom / 100 / r.width, MAX_SPAN / Math.max(r.width, r.height));
    const cx = r.x + r.width / 2;
    const cy = r.y + r.height / 2;
    const width = r.width * k;
    const height = r.height * k;
    r = { x: cx - width / 2, y: cy - height / 2, width, height };
  }
  if (edit.x !== undefined) r = { ...r, x: edit.x / 100 };
  if (edit.y !== undefined) r = { ...r, y: edit.y / 100 };
  const clamp = (v: number) => Math.max(-MAX_SPAN, Math.min(MAX_SPAN, v));
  return { ...r, x: clamp(r.x), y: clamp(r.y) };
}

// ---------------------------------------------------------------------------
// Joined lines: a text field filled as entries (templates/joinedLine)
// ---------------------------------------------------------------------------

/** A key for an entry named `label`: unique among the template's field
 * keys and entry keys, this field's own included, except the entry at
 * `except` (the one being renamed). */
function mintEntryKey(
  label: string,
  field: TemplateField,
  fields: TemplateField[],
  except?: number,
): string {
  const own = [
    field.fieldKey,
    ...(field.entries ?? []).filter((_, i) => i !== except).map((e) => e.key),
  ];
  return suggestFieldKey(
    label,
    fields.filter((f) => f.id !== field.id),
    own,
  );
}

/** Add entries: the field as it stands becomes the first entry (its name
 * and placeholder), and a second waits to be named. */
export function addEntriesPatch(
  field: TemplateField,
  fields: TemplateField[],
): Partial<TemplateField> {
  const first = { key: mintEntryKey(field.label, field, fields), label: field.label };
  const withFirst: TemplateField = { ...field, entries: [first] };
  const second = { key: mintEntryKey("Entry 2", withFirst, fields), label: "Entry 2" };
  return {
    entries: [
      { ...first, ...(field.placeholder ? { placeholder: field.placeholder } : {}) },
      second,
    ],
    placeholder: undefined,
  };
}

/** One more entry at the end, ready to be named. */
export function addEntryPatch(
  field: TemplateField,
  fields: TemplateField[],
): Partial<TemplateField> {
  const entries = field.entries ?? [];
  const label = `Entry ${entries.length + 1}`;
  return { entries: [...entries, { key: mintEntryKey(label, field, fields), label }] };
}

/** Rename an entry: its key follows the name, as a field's does. */
export function renameEntryPatch(
  field: TemplateField,
  fields: TemplateField[],
  index: number,
  label: string,
): Partial<TemplateField> {
  const entries = (field.entries ?? []).map((e, i) =>
    i === index ? { ...e, label, key: mintEntryKey(label, field, fields, index) } : e,
  );
  return { entries };
}

/** Make a field required or not (the Form tab's Required). A joined line
 * every entry of which is optional can be left empty however the field is
 * set, so making it required makes its entries required again. */
export function requiredPatch(field: TemplateField, required: boolean): Partial<TemplateField> {
  if (!required) return { optional: true };
  const entries = field.entries;
  if (!entries || entries.length < 2 || !entries.every((e) => e.optional)) {
    return { optional: undefined };
  }
  return {
    optional: undefined,
    entries: entries.map((e) => {
      const next = { ...e };
      delete next.optional;
      return next;
    }),
  };
}

/** Change an entry's placeholder or whether it is optional. */
export function setEntryPatch(
  field: TemplateField,
  index: number,
  patch: { placeholder?: string; optional?: boolean },
): Partial<TemplateField> {
  const entries = (field.entries ?? []).map((e, i) => {
    if (i !== index) return e;
    const next = { ...e, ...patch };
    if (!next.placeholder) delete next.placeholder;
    if (!next.optional) delete next.optional;
    return next;
  });
  return { entries };
}

/** Remove an entry. With one left the field takes one value again, and the
 * entries' joiner goes with them. */
export function removeEntryPatch(field: TemplateField, index: number): Partial<TemplateField> {
  const entries = (field.entries ?? []).filter((_, i) => i !== index);
  return entries.length >= 2 ? { entries } : removeEntriesPatch({ ...field, entries });
}

/** Remove the entries: the field takes one value, with the first entry's
 * placeholder as its own. */
export function removeEntriesPatch(field: TemplateField): Partial<TemplateField> {
  const first = field.entries?.[0];
  return {
    entries: undefined,
    joiner: undefined,
    placeholder: field.placeholder ?? first?.placeholder,
  };
}

/** The caption tags an entries patch renames, old key to new, matched by
 * position: a rename keeps the entry in its place. */
export function renamedEntryKeys(
  before: TemplateField,
  patch: Partial<TemplateField>,
): Array<[string, string]> {
  if (!("entries" in patch) || !before.entries || !patch.entries) return [];
  if (before.entries.length !== patch.entries.length) return [];
  const out: Array<[string, string]> = [];
  before.entries.forEach((e, i) => {
    const next = patch.entries![i];
    if (next && next.key !== e.key) out.push([e.key, next.key]);
  });
  return out;
}
