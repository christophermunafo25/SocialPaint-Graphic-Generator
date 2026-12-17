// Auto-build validation — the safety layer between the model's proposal and
// the draft. Pure functions: no I/O, no Deno globals, so the same code runs
// in the Edge Function and under vitest.
//
// The dividing line it enforces (Rule 1): Claude decides SEMANTICS, the
// extractor owns GEOMETRY. Every x/y/width/height/rotation/fontSize/color/
// align on a geometry path is copied verbatim from the extraction after the
// model responds; the model contributes only the semantic properties. Character limits are not among them: the browser measures those from real glyphs (import intent, Phase 1).
// The one exception is the flat-image path, where no geometry exists and the
// model's proposed boxes are clamped hard.

import type { ExtractedElement, ExtractionResult, ImportedEffect } from "./extract.ts";
import { plainCaption } from "./captionCopy.ts";

export type AutobuildSourceKind = "figma" | "canva" | "image";

/** What the model proposes per field. Geometry paths reference elements by
 * sourceId only; the image path proposes a box instead. */
export interface ProposedField {
  sourceId?: string;
  box?: { x: number; y: number; width: number; height: number };
  label: string;
  fieldKey: string;
  type: "text" | "multiline" | "image" | "select";
  options?: string[];
  static?: boolean;
  placeholder?: string;
  typeStyleKey?: string;
  colorKey?: string;
  /** Flat Canva imports only: the solid colour behind this editable text in
   * the picture. The validator paints a Fixed rect of it under the field so
   * the baked text does not show through. */
  plateHex?: string;
}

export interface ValidateOptions {
  /** The background is a flat export with the original text baked in, and
   * there is no recompose to lift it. Every editable text field that
   * proposes a plateHex gets a Fixed rect of that colour beneath it. */
  platesBehindText?: boolean;
}

export interface ProposedTemplate {
  name: string;
  description: string;
  category: string;
  tags: string[];
  captionTemplate: string;
}

export interface ModelProposal {
  fields: ProposedField[];
  template: ProposedTemplate;
  rationale: Array<{ fieldKey: string; why: string }>;
}

/** Structural subset of the app's TemplateField — kept local so the Edge
 * bundle never imports from src/. Shapes must stay assignable. */
export interface ValidatedField {
  id: string;
  label: string;
  fieldKey: string;
  type: "text" | "multiline" | "image" | "select" | "shape";
  /** Shape fields only (always Fixed, synthesized by coverage — the model
   * never proposes them). */
  shape?: "rect" | "ellipse" | "triangle" | "star";
  cornerRadius?: { tl: number; tr: number; br: number; bl: number };
  /** Passed through whole, so a radial gradient keeps its kind, centre and
   * radii (brand-system Phase 1). */
  textGradient?: {
    angle: number;
    stops: Array<{ position: number; color: string }>;
    kind?: "linear" | "radial";
    center?: { x: number; y: number };
    radius?: { x: number; y: number };
  };
  /** Shape fields: the stroke and depth the importer lifted with the node
   * (brand-system Phase 4), copied from the extraction. */
  strokeColor?: string;
  strokeWidthPx?: number;
  strokeAlign?: "center" | "outside";
  effects?: ImportedEffect[];
  sourceNodeId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  anchor?: "topLeft" | "center";
  opacity?: number;
  static?: boolean;
  staticValue?: string;
  maxLength?: number;
  placeholder?: string;
  typeStyleKey?: string;
  options?: string[];
  fontFamily?: string;
  fontWeight?: number;
  fontSizePx?: number;
  colorHex?: string;
  align?: "left" | "center" | "right";
  uppercase?: boolean;
  letterSpacingPx?: number;
  lineHeight?: number;
  textSizing?: "free" | "shrink";
  /** Relative shrink floor, matching TemplateField.minFontScale. */
  minFontScale?: number;
  objectFit?: "cover";
}

export interface BrandContext {
  typeStyleKeys: string[];
  /** The palette with hexes: a proposed colorKey COPIES its hex onto the
   * field (fields carry no live palette binding). */
  colors: Array<{ key: string; hex: string }>;
}

export interface ValidationOutput {
  fields: ValidatedField[];
  template: ProposedTemplate;
  rationale: Array<{ fieldKey: string; why: string }>;
  warnings: string[];
}

/** Hard failure — nothing usable survived. The engine retries once with these
 * errors appended, then answers 502. */
export class AutobuildValidationError extends Error {
  readonly errors: string[];
  constructor(errors: string[]) {
    super(errors.join(" "));
    this.name = "AutobuildValidationError";
    this.errors = errors;
  }
}

const FIELD_KEY_RE = /^[a-z][a-z0-9_]{0,39}$/;
const FIELD_TYPES = new Set(["text", "multiline", "image", "select"]);
const MAX_ELEMENTS = 40;

/** Slug a string into a valid, unique fieldKey, and take it. */
export function reslug(raw: string, taken: Set<string>): string {
  const base =
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 32) || "field";
  const rooted = /^[a-z]/.test(base) ? base : `f_${base}`;
  let key = rooted;
  let n = 2;
  while (taken.has(key)) key = `${rooted}_${n++}`;
  taken.add(key);
  return key;
}

/** The template's own details, cleaned: lengths held, caption tags that name
 * no field removed, and the caption held to the house copy rules. Shared by
 * every route that asks the model. */
export function sanitizeTemplate(
  raw: unknown,
  validKeys: Set<string>,
  warnings: string[],
): ProposedTemplate {
  const t = (raw && typeof raw === "object" ? raw : {}) as Partial<ProposedTemplate>;
  const caption = plainCaption(
    (typeof t.captionTemplate === "string" ? t.captionTemplate : "").replace(
      /\{([a-z][a-z0-9_]*)\}/g,
      (tag, key: string) => {
        if (validKeys.has(key)) return tag;
        warnings.push(`Caption tag {${key}} doesn't match any field, so it was removed.`);
        return "";
      },
    ),
  );
  return {
    name: (typeof t.name === "string" && t.name.trim() ? t.name.trim() : "Untitled template").slice(
      0,
      80,
    ),
    description: typeof t.description === "string" ? t.description.trim().slice(0, 300) : "",
    category: typeof t.category === "string" ? t.category.trim().slice(0, 60) : "",
    tags: (Array.isArray(t.tags) ? t.tags : [])
      .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
      .map((x) => x.trim().slice(0, 40))
      .slice(0, 8),
    captionTemplate: caption,
  };
}

/** The model's reasons, kept only for fields that landed. */
export function sanitizeRationale(
  raw: unknown,
  validKeys: Set<string>,
): Array<{ fieldKey: string; why: string }> {
  return (Array.isArray(raw) ? raw : [])
    .filter(
      (r) =>
        r &&
        typeof r.fieldKey === "string" &&
        typeof r.why === "string" &&
        validKeys.has(r.fieldKey),
    )
    .map((r) => ({ fieldKey: r.fieldKey, why: r.why.slice(0, 200) }));
}

// ---------------------------------------------------------------------------
// Joined lines: one text field a member fills in parts (templates/joinedLine).
// A Figma import reads them from the layers (joinedLineImport.ts); the model
// may only rename their entries, and what it says is checked here first.
// ---------------------------------------------------------------------------

/** The longest joiner a joined line takes. The builder's own are three
 * characters at most (" · "). */
export const MAX_JOINER = 5;
/** The longest name an entry takes, as for a field's label. */
export const MAX_ENTRY_LABEL = 60;

/** One entry of a joined line (FieldEntry in src/lib/types.ts). */
export interface LineEntry {
  key: string;
  label: string;
  placeholder?: string;
  optional?: boolean;
}

/** Why a joined line can't land as it stands, or nothing when it can. It
 * needs two or more entries, each with a name of 1 to MAX_ENTRY_LABEL
 * characters and a key a merge tag can use that no other entry, its own
 * line or anything in `taken` holds, and a joiner of at most MAX_JOINER
 * characters on one line. */
export function joinedLineProblems(
  line: { fieldKey: string; entries?: unknown; joiner?: unknown },
  taken: ReadonlySet<string>,
): string[] {
  const problems: string[] = [];
  const entries: unknown[] = Array.isArray(line.entries) ? line.entries : [];
  if (entries.length < 2) problems.push("a joined line needs two or more entries.");
  const keys = new Set<string>([line.fieldKey]);
  for (const raw of entries) {
    const entry = (raw && typeof raw === "object" ? raw : {}) as { key?: unknown; label?: unknown };
    const label = typeof entry.label === "string" ? entry.label.trim() : "";
    if (!label || label.length > MAX_ENTRY_LABEL) {
      problems.push(`an entry needs a name of 1 to ${MAX_ENTRY_LABEL} characters.`);
    }
    const key = typeof entry.key === "string" ? entry.key : "";
    if (!FIELD_KEY_RE.test(key)) problems.push(`entry key "${key}" can't be a merge tag.`);
    else if (keys.has(key) || taken.has(key)) problems.push(`entry key "${key}" is taken.`);
    keys.add(key);
  }
  const joiner = line.joiner;
  if (
    joiner !== undefined &&
    (typeof joiner !== "string" ||
      joiner.length < 1 ||
      joiner.length > MAX_JOINER ||
      /[\r\n]/.test(joiner))
  ) {
    problems.push(`the joiner has to be 1 to ${MAX_JOINER} characters on one line.`);
  }
  return problems;
}

/** The model's names for a joined line's entries, applied where they pass.
 * The answer names every entry, in order, or none of it is read: the model
 * never adds, drops or reorders entries, and never changes the joiner or the
 * copy. A name is cut to MAX_ENTRY_LABEL characters, and an empty one keeps
 * the entry's own. A key is taken when a merge tag can use it and nothing in
 * `taken` holds it; otherwise the entry keeps its own while that is free,
 * and a clash is slugged afresh from the name. Every key given is added to
 * `taken`. */
export function renameLineEntries(
  raw: unknown,
  entries: readonly LineEntry[],
  taken: Set<string>,
): LineEntry[] {
  const named: unknown[] = Array.isArray(raw) && raw.length === entries.length ? raw : [];
  return entries.map((entry, i) => {
    const said = (named[i] && typeof named[i] === "object" ? named[i] : {}) as {
      label?: unknown;
      key?: unknown;
    };
    const proposed = typeof said.label === "string" ? said.label.trim() : "";
    const label = proposed ? proposed.slice(0, MAX_ENTRY_LABEL).trim() : entry.label;
    const asked = typeof said.key === "string" ? said.key : "";
    let key: string;
    if (FIELD_KEY_RE.test(asked) && !taken.has(asked)) {
      key = asked;
      taken.add(key);
    } else if (FIELD_KEY_RE.test(entry.key) && !taken.has(entry.key)) {
      key = entry.key;
      taken.add(key);
    } else {
      key = reslug(label, taken);
    }
    return { ...entry, label, key };
  });
}

/** Copy geometry + typography from the extraction — never from the model. */
function geometryFrom(
  el: ExtractedElement,
): Omit<ValidatedField, "id" | "label" | "fieldKey" | "type"> {
  return {
    sourceNodeId: el.sourceId,
    x: el.x,
    y: el.y,
    width: el.width,
    height: el.height,
    rotation: el.rotation,
    // Rotated elements are center-anchored; without this the renderer
    // treats their center point as the top-left corner.
    anchor: el.anchor,
    opacity: el.opacity,
    shape: el.shape,
    cornerRadius: el.cornerRadius,
    textGradient: el.textGradient,
    strokeColor: el.strokeColor,
    strokeWidthPx: el.strokeWidthPx,
    strokeAlign: el.strokeAlign,
    effects: el.effects,
    fontFamily: el.fontFamily,
    fontWeight: el.fontWeight,
    fontSizePx: el.fontSizePx,
    colorHex: el.colorHex,
    align: el.align,
    uppercase: el.uppercase,
    letterSpacingPx: el.letterSpacingPx,
    lineHeight: el.lineHeight,
  };
}

export function validateProposal(
  proposal: ModelProposal,
  extraction: ExtractionResult,
  brand: BrandContext,
  sourceKind: AutobuildSourceKind,
  validateOptions: ValidateOptions = {},
): ValidationOutput {
  const warnings: string[] = [];
  const errors: string[] = [];
  const isImagePath = sourceKind === "image";
  let unplated = 0;

  const byId = new Map(extraction.elements.map((el) => [el.sourceId, el]));
  const typeStyles = new Set(brand.typeStyleKeys);
  const colorHexByKey = new Map(brand.colors.map((c) => [c.key, c.hex]));
  const takenKeys = new Set<string>();
  const claimed = new Set<string>();
  const fields: ValidatedField[] = [];

  const proposals = Array.isArray(proposal.fields) ? proposal.fields : [];

  for (const p of proposals) {
    // ---- element resolution ------------------------------------------------
    let element: ExtractedElement | undefined;
    if (!isImagePath) {
      if (!p.sourceId || !byId.has(p.sourceId)) {
        warnings.push(
          `Dropped "${p.label ?? p.fieldKey ?? "?"}": sourceId ${p.sourceId ?? "(none)"} is not in the extraction.`,
        );
        continue;
      }
      if (claimed.has(p.sourceId)) {
        warnings.push(
          `Dropped "${p.label}": element ${p.sourceId} was already claimed by an earlier field.`,
        );
        continue;
      }
      element = byId.get(p.sourceId)!;
      if (element.kind === "shape") {
        // Shapes are never MEMBER-field candidates — a shape has no content
        // for a member to fill in. On the Figma path the coverage pass below
        // lands it as a Fixed shape field (the recompose lifts it off the
        // background); on the Canva path (no recompose) a shape field would
        // paint an approximation over the real artwork, so it stays baked.
        warnings.push(
          sourceKind === "figma"
            ? `"${p.label}": shapes can't be member fields — it landed Fixed instead.`
            : `Dropped "${p.label}": ${p.sourceId} is a shape — shapes stay in the artwork.`,
        );
        continue;
      }
      claimed.add(p.sourceId);
    }

    // ---- semantics ---------------------------------------------------------
    const label = typeof p.label === "string" ? p.label.trim().slice(0, 60) : "";
    if (!label) {
      warnings.push(`Dropped a field with an empty label (sourceId ${p.sourceId ?? "?"}).`);
      if (p.sourceId) claimed.delete(p.sourceId);
      continue;
    }

    if (!FIELD_TYPES.has(p.type)) {
      warnings.push(`Dropped "${label}": unknown field type "${String(p.type)}".`);
      if (p.sourceId) claimed.delete(p.sourceId);
      continue;
    }

    let type = p.type;
    let options: string[] | undefined;
    if (type === "select") {
      const clean = (Array.isArray(p.options) ? p.options : [])
        .filter((o): o is string => typeof o === "string" && o.trim().length > 0)
        .map((o) => o.trim())
        .slice(0, 12);
      if (clean.length < 1) {
        warnings.push(`"${label}": select without options — demoted to text.`);
        type = "text";
      } else {
        options = clean;
      }
    }

    const key =
      typeof p.fieldKey === "string" && FIELD_KEY_RE.test(p.fieldKey) && !takenKeys.has(p.fieldKey)
        ? (takenKeys.add(p.fieldKey), p.fieldKey)
        : reslug(typeof p.fieldKey === "string" && p.fieldKey ? p.fieldKey : label, takenKeys);
    if (key !== p.fieldKey) {
      warnings.push(`"${label}": fieldKey "${String(p.fieldKey)}" re-slugged to "${key}".`);
    }

    let typeStyleKey = p.typeStyleKey;
    if (typeStyleKey !== undefined && !typeStyles.has(typeStyleKey)) {
      warnings.push(`"${label}": type style "${typeStyleKey}" is not in the brand kit — unbound.`);
      typeStyleKey = undefined;
    }
    // A palette mapping COPIES the brand hex onto the field — templates
    // carry no live palette binding.
    let brandHex: string | undefined;
    if (p.colorKey !== undefined) {
      brandHex = colorHexByKey.get(p.colorKey);
      if (brandHex === undefined) {
        warnings.push(
          `"${label}": palette key "${p.colorKey}" is not in the brand kit — keeping the extracted color.`,
        );
      }
    }

    const isStatic = p.static === true;

    // ---- geometry ----------------------------------------------------------
    let geometry: ReturnType<typeof geometryFrom> | null = null;
    if (element) {
      geometry = geometryFrom(element);
    } else {
      // Image path only: the model proposes boxes; clamp hard.
      const b = p.box;
      if (
        !b ||
        ![b.x, b.y, b.width, b.height].every((v) => typeof v === "number" && Number.isFinite(v))
      ) {
        warnings.push(`Dropped "${label}": no usable box on the image path.`);
        continue;
      }
      const W = extraction.canvasWidth;
      const H = extraction.canvasHeight;
      const x = Math.min(Math.max(0, Math.round(b.x)), W);
      const y = Math.min(Math.max(0, Math.round(b.y)), H);
      const width = Math.min(Math.round(b.width), W - x);
      const height = Math.min(Math.round(b.height), H - y);
      if (width < 8 || height < 8) {
        warnings.push(`Dropped "${label}": box under 8px after clamping.`);
        continue;
      }
      if (width * height > 0.9 * W * H) {
        warnings.push(`Dropped "${label}": box covers over 90% of the canvas.`);
        continue;
      }
      geometry = { x, y, width, height };
    }

    // ---- plate ---------------------------------------------------------------
    // On a flat export the source text is baked into the background under
    // every editable field. A Fixed rect of the backdrop colour, pushed BEFORE
    // the field so it paints beneath it, hides the baked twin. The model
    // names the colour because it is looking at the picture; the geometry is
    // the field's own.
    if (validateOptions.platesBehindText && !isStatic && type !== "image") {
      const raw = typeof p.plateHex === "string" ? p.plateHex.trim() : "";
      if (/^#[0-9a-f]{6}$/i.test(raw)) {
        fields.push({
          id: crypto.randomUUID(),
          label: `${label} plate`,
          fieldKey: reslug(`${key}_plate`, takenKeys),
          type: "shape",
          shape: "rect",
          x: geometry.x,
          y: geometry.y,
          width: geometry.width,
          height: geometry.height,
          rotation: geometry.rotation,
          anchor: geometry.anchor,
          static: true,
          colorHex: raw.toUpperCase(),
        });
      } else if (raw) {
        warnings.push(`"${label}": plate colour was not a hex value — no plate added.`);
      } else {
        unplated += 1;
      }
    }

    fields.push({
      id: crypto.randomUUID(),
      label,
      fieldKey: key,
      type,
      options,
      ...geometry,
      // Fixed text keeps the source content as its baked value; editable text
      // keeps it as the placeholder. Static fields carry no member-input
      // guardrails.
      static: isStatic || undefined,
      staticValue: isStatic && element?.text ? element.text : undefined,
      placeholder: !isStatic
        ? typeof p.placeholder === "string" && p.placeholder.trim()
          ? p.placeholder.trim().slice(0, 120)
          : element?.text?.slice(0, 80)
        : undefined,
      // No required flag: requiredness is derived (see fieldRules.ts), so
      // the draft carries nothing for the legacy column to store.
      typeStyleKey,
      ...(brandHex !== undefined ? { colorHex: brandHex } : {}),
      textSizing: type === "text" || type === "multiline" ? ("shrink" as const) : undefined,
      objectFit: type === "image" ? "cover" : undefined,
    });
  }

  // ---- coverage: unclaimed elements become Fixed fields --------------------
  // "Fixed is a property of a live field, not an absence." The recompose
  // excludes every imported element, so an element the model skipped must
  // still land as a field or it vanishes from the design entirely.
  if (!isImagePath) {
    for (const el of extraction.elements) {
      if (claimed.has(el.sourceId)) continue;
      if (el.kind === "shape") {
        // Figma shapes are faithful primitives the recompose lifts off the
        // background — land them Fixed so pills, cards, and dividers are
        // objects, not plate pixels. Canva has no recompose: a shape field
        // there would paint over its own baked artwork, so it stays.
        // No warning either way — shapes were never proposal candidates.
        if (sourceKind !== "figma") continue;
        const label = el.label?.trim().slice(0, 40) || "Shape";
        fields.push({
          id: crypto.randomUUID(),
          label,
          fieldKey: reslug(label, takenKeys),
          type: "shape",
          ...geometryFrom(el),
          shape: el.shape ?? "rect",
          static: true,
        });
        continue;
      }
      const label =
        el.text?.trim().slice(0, 40) ||
        el.label?.trim().slice(0, 40) ||
        (el.kind === "image" ? "Image" : "Text");
      fields.push({
        id: crypto.randomUUID(),
        label,
        fieldKey: reslug(label, takenKeys),
        type: el.kind === "image" ? "image" : "text",
        ...geometryFrom(el),
        static: true,
        staticValue: el.kind === "text" ? el.text : undefined,
        textSizing: el.kind === "text" ? ("shrink" as const) : undefined,
        objectFit: el.kind === "image" ? "cover" : undefined,
      });
      warnings.push(
        `"${label}": not in the proposal — imported as Fixed so it stays on the canvas.`,
      );
    }
  }

  if (unplated > 0) {
    warnings.push(
      `${unplated} editable text field${unplated === 1 ? "" : "s"} came without a plate colour — the artwork behind ${unplated === 1 ? "it" : "them"} stays visible.`,
    );
  }

  // ---- totals --------------------------------------------------------------
  if (fields.length === 0) {
    errors.push("No usable fields survived validation.");
  }
  if (fields.length > MAX_ELEMENTS) {
    warnings.push(`Proposal had ${fields.length} elements — keeping the first ${MAX_ELEMENTS}.`);
    fields.length = MAX_ELEMENTS;
  }

  if (errors.length > 0) throw new AutobuildValidationError(errors);

  // ---- template + caption --------------------------------------------------
  const validKeys = new Set(fields.map((f) => f.fieldKey));
  const template = sanitizeTemplate(proposal.template, validKeys, warnings);
  const rationale = sanitizeRationale(proposal.rationale, validKeys);

  return { fields, template, rationale, warnings };
}
