// What the browser adds to an import before it lands (import intent, Phase
// 1): the three things only real glyphs and the live kit can answer. Text
// on a cap-trimmed layer is re-placed from the face's own metrics, every
// member text field gets a measured character limit, and colours the kit
// would repaint are named. The stacks Figma's auto layout proposes are
// settled, and kept only where they move nothing (./importGroups.ts). Pure
// apart from the injected measurers, so the builder, the fidelity replay
// and vitest run the same code.

import type {
  BrandKit,
  ImportedLayoutGroup,
  ImportIntentReport,
  ImportIssue,
  LayoutGroup,
  TemplateField,
} from "../types";
import { clampToPalette, resolveFieldStyle } from "../brand/resolveStyle";
import { DEFAULT_FONT_SIZE, canvasFontShorthand, type LineMeasurer } from "../render/autoFit";
import { boxLimit, nameList, pillLimit } from "./importLimits";
import { resolveImportedGroups, settleImportedGroups } from "./importGroups";
import { limitsRaisedByStack, withRaisedLimits } from "../templates/stackLimits";

export { boxLimit, LIMIT_FLOOR_SCALE, nameList, pillLimit } from "./importLimits";

/** A face's vertical metrics as fractions of its font size. */
export interface FaceMetrics {
  ascent: number;
  descent: number;
}

/** Metrics for a face, or null when it isn't loaded (a fallback's metrics
 * would move the text to the wrong place). */
export type FaceMeasurer = (face: {
  fontFamily?: string;
  fontWeight?: number;
  fontStyle?: string;
  fontStretch?: string;
}) => FaceMetrics | null;

/** Engines round a face's metrics to whole pixels at the size they draw,
 * each a little differently. A field's place can't depend on the engine
 * that imported it, so the face is measured large and scaled down. */
const METRICS_PX = 1000;

/** The real measurer: a canvas context, answering only for loaded faces. */
export function createFaceMeasurer(): FaceMeasurer {
  let ctx: CanvasRenderingContext2D | null = null;
  return (face) => {
    if (!face.fontFamily) return null;
    try {
      if (!document.fonts.check(canvasFontShorthand({ ...face, fontSizePx: 16 }))) return null;
    } catch {
      return null;
    }
    ctx ??= document.createElement("canvas").getContext("2d");
    if (!ctx) return null;
    ctx.font = canvasFontShorthand({ ...face, fontSizePx: METRICS_PX });
    const m = ctx.measureText("H");
    const ascent = m.fontBoundingBoxAscent / METRICS_PX;
    const descent = m.fontBoundingBoxDescent / METRICS_PX;
    if (![ascent, descent].every((v) => Number.isFinite(v) && v > 0)) return null;
    return { ascent, descent };
  };
}

const round2 = (v: number) => Math.round(v * 100) / 100;
const isText = (f: TemplateField) => f.type === "text" || f.type === "multiline";
const isMember = (f: TemplateField) => !f.static && f.type !== "shape" && f.type !== "icon";

/** A move smaller than this is the rounding of the numbers behind it, and
 * a design that was exact stays exactly where it was. */
const MIN_SHIFT_PX = 1;

/** Re-place text the import grew back from a cap trim.
 *
 * Figma's box started at the first line's cap height. The import grew it to
 * whole lines by splitting the trim evenly above and below, which is exact
 * only for a face whose rise above its capitals equals its descent (Inter
 * is one). A browser centres the face's ascent plus descent in the line, so
 * the baseline sits half the leading plus the ascent below the line's top.
 * Putting that baseline where Figma had it moves the box by
 * (cap height + descent - ascent) / 2. A box that took a band keeps the
 * band's far edge where the layout put it. */
export function correctCapTrim(
  fields: TemplateField[],
  capTrim: ImportIntentReport["capTrim"],
  kit: BrandKit | null,
  faces: FaceMeasurer,
  missingFonts: string[] = [],
): TemplateField[] {
  const byId = new Map(capTrim.map((c) => [c.fieldId, c]));
  const missing = new Set(missingFonts);
  return fields.map((field) => {
    const entry = byId.get(field.id);
    if (!entry || !isText(field)) return field;
    const style = resolveFieldStyle(field, kit);
    // A face this workspace can't draw would be measured as its fallback.
    if (style.fontFamily && missing.has(style.fontFamily)) return field;
    const metrics = faces(style);
    if (!metrics) return field;
    const size = style.fontSizePx ?? DEFAULT_FONT_SIZE;
    const shift = round2((entry.capHeight + metrics.descent * size - metrics.ascent * size) / 2);
    if (Math.abs(shift) < MIN_SHIFT_PX) return field;
    if (entry.band === "up") return { ...field, height: round2(field.height + shift) };
    if (entry.band === "down") {
      return { ...field, y: round2(field.y + shift), height: round2(field.height - shift) };
    }
    return { ...field, y: round2(field.y + shift) };
  });
}

/** The `max` keys the import couldn't hold to, each with the number that
 * landed. */
function loweredKeys(fields: TemplateField[], limits: ImportIntentReport["limits"]): ImportIssue[] {
  const declared = new Map(limits.map((l) => [l.fieldId, l]));
  return fields.flatMap((field) => {
    const { max, lines } = declared.get(field.id) ?? {};
    if (max === undefined || field.static || (field.maxLength ?? max) >= max) return [];
    const where = lines !== undefined ? `${lines} line${lines === 1 ? "" : "s"} here` : "here";
    return [
      {
        layer: field.label,
        nodeId: field.sourceNodeId ?? "",
        issue: `max=${max} doesn't fit ${where}; ${field.maxLength} does.`,
        severity: "info" as const,
      },
    ];
  });
}

/** Give every member text field its measured character limit.
 *
 * The limit is the most of the designer's own copy that fits the box at the
 * field's shrink floor (LIMIT_FLOOR_SCALE when it has none), inside `lines`
 * when the layer names them. A keyed `max` that is lower wins; one that
 * can't fit is lowered, and the import says so. A field in a face this
 * workspace can't draw keeps what its keys gave it, since a fallback's
 * glyphs measure nothing.
 *
 * A pill has no box to fit. It hugs its copy at the designed size and grows
 * from the edge it holds, so its limit is the most of its own copy that
 * fits the room it has (plateRoom) among everything the import lands and
 * the fields already on the canvas. That is the measurement every surface
 * runs, so the limit and the checks on a value agree about the room: copy
 * as long as the limit, in the sample's own letters, is copy bulk fill,
 * Edit details and Publish accept. A limit counts characters and the room
 * is in pixels, so a value inside it in wider letters can still measure
 * too long.
 *
 * The fields already on the canvas come without the template's groups, so
 * one that a stack has moved is read where it was drawn. */
export function measureLimits(
  fields: TemplateField[],
  opts: {
    limits: ImportIntentReport["limits"];
    kit: BrandKit | null;
    measure: LineMeasurer;
    canvasWidth: number;
    canvasHeight: number;
    /** Families that can't be drawn here. */
    missingFonts?: string[];
    /** Fields already on the canvas, which a pasted pill can't grow into. */
    context?: TemplateField[];
  },
): { fields: TemplateField[]; issues: ImportIssue[] } {
  // Everything a pill could grow into.
  const scene = {
    fields: [...fields, ...(opts.context ?? [])],
    canvasWidth: opts.canvasWidth,
    canvasHeight: opts.canvasHeight,
  };
  const declaredById = new Map(opts.limits.map((l) => [l.fieldId, l]));
  const missing = new Set(opts.missingFonts ?? []);
  const out = fields.map((field) => {
    if (!isText(field) || field.static) return field;
    const declared = declaredById.get(field.id);
    const style = resolveFieldStyle(field, opts.kit);
    if (style.fontFamily && missing.has(style.fontFamily)) return field;

    let budget: number;
    if (field.plateColor) {
      // A multiline plate hugs its height, so only its keys bound it.
      if (field.type === "multiline") return field;
      // A pill never shrinks: measured where it stands, as it paints.
      budget = pillLimit(scene, field, style, opts.kit, opts.measure);
    } else {
      budget = boxLimit(field, style, opts.kit, opts.measure, opts, declared?.lines);
    }
    if (budget < 1) return field;
    return { ...field, maxLength: Math.min(budget, declared?.max ?? budget) };
  });
  return { fields: out, issues: loweredKeys(out, opts.limits) };
}

/** The colours an import carries that the kit will repaint, said once. Only
 * a kit that holds fills to its palette repaints anything. */
export function offPaletteIssue(
  fields: TemplateField[],
  kit: BrandKit | null,
  layer: string,
): ImportIssue | null {
  if (!kit || kit.allowOffPalette !== false) return null;
  const off = new Set<string>();
  const check = (hex: string | undefined) => {
    if (!hex || !/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(hex.trim())) return;
    if (clampToPalette(hex, kit) !== hex) off.add(hex.trim().slice(0, 7).toUpperCase());
  };
  for (const f of fields) {
    if (f.type === "image") continue;
    check(f.colorHex);
    check(f.strokeColor);
    check(f.plateColor);
    for (const stop of f.textGradient?.stops ?? []) check(stop.color);
    for (const path of f.vector?.paths ?? []) check(path.colorHex);
  }
  if (!off.size) return null;
  const list = [...off];
  return {
    layer,
    nodeId: "",
    issue:
      list.length === 1
        ? `this color isn't in your palette and will show as the nearest one: ${list[0]}.`
        : `these colors aren't in your palette and will show as the nearest one: ${list.join(", ")}.`,
    severity: "degraded",
  };
}

/** Everything the browser adds, in the order it has to happen: the boxes
 * move first, since the limits are measured in them. */
export function prepareImport(
  fields: TemplateField[],
  opts: {
    intent?: ImportIntentReport;
    kit: BrandKit | null;
    measure: LineMeasurer;
    faces: FaceMeasurer;
    canvasWidth: number;
    canvasHeight: number;
    /** The frame's name, for an issue about the import as a whole. */
    layer: string;
    missingFonts?: string[];
    /** Fields already on the canvas, for a pasted layer. */
    context?: TemplateField[];
    /** The stacks the import proposes (auto layout, Phase 2). */
    groups?: ImportedLayoutGroup[];
  },
): { fields: TemplateField[]; issues: ImportIssue[]; groups: LayoutGroup[] } {
  const placed = correctCapTrim(
    fields,
    opts.intent?.capTrim ?? [],
    opts.kit,
    opts.faces,
    opts.missingFonts,
  );
  // The stacks settle on the boxes as they will paint, and their text goes
  // Free before any limit is measured in it.
  const canvas = { canvasWidth: opts.canvasWidth, canvasHeight: opts.canvasHeight };
  const resolved = resolveImportedGroups(opts.groups, placed);
  const settled = settleImportedGroups(placed, resolved.stacks, {
    kit: opts.kit,
    measure: opts.measure,
    ...canvas,
    missingFonts: opts.missingFonts,
  });
  const limits = opts.intent?.limits ?? [];
  const measured = measureLimits(settled.fields, {
    limits,
    kit: opts.kit,
    measure: opts.measure,
    ...canvas,
    missingFonts: opts.missingFonts,
    context: opts.context,
  });
  const stacked = limitsInStacks(measured.fields, settled.groups, { ...opts, limits });
  const palette = offPaletteIssue(stacked, opts.kit, opts.layer);
  return {
    fields: stacked,
    // A stack can hold less than a layer had room for alone, or more.
    issues: [...settled.issues, ...loweredKeys(stacked, limits), ...(palette ? [palette] : [])],
    groups: settled.groups,
  };
}

/** The limits as the kept stacks hold them, innermost first: the pills and
 * Free lines of one stack measured together in it, each capped at its
 * layer's own `max`, the way a stack made in the editor lifts them. The
 * stacks around it are in place while they are measured, since one that
 * clips, or sits near the canvas's edge, has a say in how far they grow. */
function limitsInStacks(
  fields: TemplateField[],
  groups: LayoutGroup[],
  opts: {
    kit: BrandKit | null;
    measure: LineMeasurer;
    canvasWidth: number;
    canvasHeight: number;
    limits: ImportIntentReport["limits"];
    missingFonts?: string[];
    context?: TemplateField[];
  },
): TemplateField[] {
  if (!groups.length) return fields;
  const ceilings = new Map(
    opts.limits.flatMap((l) => (l.max !== undefined ? [[l.fieldId, l.max] as const] : [])),
  );
  const missing = new Set(opts.missingFonts ?? []);
  const canMeasure = (style: { fontFamily?: string }) =>
    !style.fontFamily || !missing.has(style.fontFamily);
  let current = fields;
  const placed: LayoutGroup[] = [];
  for (const stack of groups) {
    const scene = (layoutGroups: LayoutGroup[]) => ({
      fields: [...current, ...(opts.context ?? [])],
      layoutGroups,
      canvasWidth: opts.canvasWidth,
      canvasHeight: opts.canvasHeight,
    });
    const raised = limitsRaisedByStack(
      scene(placed),
      scene(groups),
      stack,
      opts.kit,
      opts.measure,
      { ceilings, canMeasure, lower: true },
    );
    current = withRaisedLimits(current, raised);
    placed.push(stack);
  }
  return current;
}

/** The notice after an import: how many elements landed and which of them
 * members fill in, in form order. */
export function importSummary(imported: TemplateField[], how: "imported" | "pasted"): string {
  const count = `${imported.length} element${imported.length === 1 ? "" : "s"}`;
  const landed = how === "imported" ? `${count} imported` : `${count} pasted from Figma`;
  const members = imported.filter(isMember);
  if (!members.length) return `${landed}, all fixed.`;
  return `${landed}. Members fill in ${members.length}: ${nameList(members.map((f) => f.label))}.`;
}

/** A template's name from its frame's, when no model named it. A library
 * frame is often named "P15 · Doctor topic · Portrait with plate": its code
 * and the layout it describes are left out. */
export function templateNameFromFrame(frameName: string): string {
  const parts = frameName
    .split("·")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2 && /^[A-Za-z]{0,3}\d{1,4}[a-z]?$/.test(parts[0])) return parts[1];
  return frameName.trim();
}

/** An issue as a sentence of its own, for a message with no layer to put
 * it under. */
export const asSentence = (issue: string): string =>
  issue ? issue.charAt(0).toUpperCase() + issue.slice(1) : issue;
