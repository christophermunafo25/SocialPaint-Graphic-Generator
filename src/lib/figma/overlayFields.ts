// Overlay units → static fields. A decomposed frame can contain layers that
// paint ABOVE the elements lifted into editable fields (a fade gradient over
// a photo, a badge across a headline). Those can't go into the background —
// it sits under every field — so they land as static (Fixed) fields instead,
// z-interleaved exactly where they painted in the source frame.

import type { FigmaLayerUnit, TemplateField, TextGradient } from "../types";
import { newId } from "../stores/local/db";
import { suggestFieldKey } from "../caption";
import { landedEntries } from "./importLanding";
import { movedGradient } from "./linearGradient";

/** rgba(r, g, b, a) → { hex, alpha 0..1 }. Falls back to opaque black-ish
 * ink on anything unparsable, matching the renderer's default fill. */
export function parseRgba(color: string): { hex: string; alpha: number } {
  const m = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/);
  if (!m) return { hex: "#111111", alpha: 1 };
  const hex =
    "#" +
    [m[1], m[2], m[3]]
      .map((v) => Math.min(255, parseInt(v, 10)).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase();
  return { hex, alpha: m[4] === undefined ? 1 : Math.max(0, Math.min(1, parseFloat(m[4]))) };
}

/** Figma gradient handles (normalized to the unit's box) → the CSS
 * linear-gradient angle convention (0deg points up, clockwise positive). */
export function gradientAngle(
  handles: Array<{ x: number; y: number }> | undefined,
  width: number,
  height: number,
): number {
  const [h0, h1] = handles ?? [];
  const dx = ((h1?.x ?? 1) - (h0?.x ?? 0)) * width;
  const dy = ((h1?.y ?? 1) - (h0?.y ?? 0)) * height;
  const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return Math.round(((deg % 360) + 360) % 360);
}

/** A radial unit's handles (its centre and the ends of its two radii,
 * normalized to the unit's box) as a radial gradient's centre and radii,
 * fractions of the box. Mirrors gradientOf in
 * supabase/functions/_shared/extract.ts. */
export function radialGeometryOf(
  handles: Array<{ x: number; y: number }> | undefined,
  width: number,
  height: number,
): Pick<TextGradient, "center" | "radius"> {
  const [h0, h1, h2] = handles ?? [];
  const c = h0 ?? { x: 0.5, y: 0.5 };
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  const ax = h1 ? { x: (h1.x - c.x) * w, y: (h1.y - c.y) * h } : { x: w / 2, y: 0 };
  const ay = h2 ? { x: (h2.x - c.x) * w, y: (h2.y - c.y) * h } : { x: 0, y: h / 2 };
  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  return {
    center: { x: r3(c.x), y: r3(c.y) },
    radius: { x: r3(Math.hypot(ax.x, ax.y) / w), y: r3(Math.hypot(ay.x, ay.y) / h) },
  };
}

/** The color part of the way from one of a unit's stops to the next: they are
 * all rgba(r, g, b, a). */
function mixRgba(from: string, to: string, share: number): string {
  const [a, b] = [from, to].map((color) => (color.match(/[\d.]+/g) ?? []).map(Number));
  const [red, green, blue, alpha] = a.map((v, i) => v + (b[i] - v) * share);
  return `rgba(${[red, green, blue].map(Math.round).join(", ")}, ${alpha.toFixed(3)})`;
}

const unitGradient = (u: FigmaLayerUnit): TextGradient => {
  const stops = (u.stops ?? []).map((s) => ({ position: s.position, color: s.color }));
  if (u.gradientType === "radial") {
    return { angle: 0, stops, kind: "radial", ...radialGeometryOf(u.handles, u.width, u.height) };
  }
  const layer = { width: u.width, height: u.height };
  const moved =
    u.gradientType !== "angular" &&
    movedGradient(u.handles, stops, { layer, box: { x: 0, y: 0, ...layer } }, mixRgba);
  return moved || { angle: gradientAngle(u.handles, u.width, u.height), stops };
};

/** Canvas px kept to two decimals, as the import keeps them. */
const px = (v: number) => Math.round(v * 100) / 100;

/** One unit as a static field at the unit's own (frame-relative) geometry:
 * node renders and image fills become fixed images, solid and gradient
 * fills become fixed rects. Null when the unit has nothing paintable. */
function unitField(u: FigmaLayerUnit, label: string): TemplateField | null {
  const base: TemplateField = {
    id: newId(),
    label,
    fieldKey: label,
    type: "shape",
    shape: "rect",
    static: true,
    x: u.x,
    y: u.y,
    width: u.width,
    height: u.height,
    // Fill units of a rotated node carry the rotation (about the box
    // center — the renderer's convention); node renders never do, since
    // Figma bakes their rotation into the PNG.
    rotation: u.rotation,
    cornerRadius: u.cornerRadius,
  };
  if ((u.kind === "node" || u.kind === "imageFill") && u.url) {
    return {
      ...base,
      type: "image",
      shape: undefined,
      staticValue: u.url,
      // The render is an exact capture of the unit's box, so cover === 1:1.
      objectFit: "cover",
      opacity: u.opacity !== undefined ? Math.round(u.opacity * 100) : undefined,
    };
  }
  if (u.kind === "solid" && u.color) {
    const { hex, alpha } = parseRgba(u.color);
    return { ...base, colorHex: hex, opacity: alpha < 1 ? Math.round(alpha * 100) : undefined };
  }
  if (u.kind === "gradient" && u.stops?.length) {
    // Angular gradients approximate as linear here; linear and radial map
    // exactly. The plate path draws all three.
    return {
      ...base,
      textGradient: unitGradient(u),
      opacity: u.opacity !== undefined && u.opacity < 1 ? Math.round(u.opacity * 100) : undefined,
    };
  }
  if (u.kind === "stroke" && u.color && u.strokeWeight) {
    // The unit rect is the stroked PATH (the canvas paints the stroke
    // centered on it); the field stores an INNER stroke, so the box is the
    // path grown by half the weight per side, and rounded corners grow with
    // it (outer radius = path radius + half the weight). No fill: a
    // stroke-only shape renders transparent inside the outline.
    const { hex, alpha } = parseRgba(u.color);
    const half = u.strokeWeight / 2;
    const r = u.cornerRadius;
    const outer = (v: number) => (v ? px(v + half) : 0);
    return {
      ...base,
      x: px(u.x - half),
      y: px(u.y - half),
      width: px(u.width + half * 2),
      height: px(u.height + half * 2),
      cornerRadius: r && { tl: outer(r.tl), tr: outer(r.tr), br: outer(r.br), bl: outer(r.bl) },
      strokeColor: hex,
      strokeWidthPx: Math.max(1, px(u.strokeWeight)),
      opacity: alpha < 1 ? Math.round(alpha * 100) : undefined,
    };
  }
  return null;
}

/**
 * Merge static fields built from the units marked `afterExcluded` into the
 * draft's field list, z-placed directly above the imported field each unit
 * painted over. Returns the COMPLETE field array: originals in their array
 * (form) order with renumbered z-indexes, overlays appended.
 *
 * z-indexes are renumbered 0..n-1 over the interleaved paint order — the
 * z_index column is an integer, so slotting between two consecutive values
 * must renumber, exactly like setLayerOrder does. `afterExcluded` counts
 * excluded nodes in walk order, which is paint order: `imported` (the
 * lifted fields) is read in that order by its zIndex, so a caller holding
 * the fields in form order still gets each overlay above the right field.
 */
export function mergeOverlayFields(
  units: FigmaLayerUnit[],
  imported: TemplateField[],
  existingFields: TemplateField[],
): TemplateField[] {
  const overlays: Array<{ anchorId: string; field: TemplateField }> = [];
  const taken = [...existingFields];
  const walked = imported
    .map((f, i) => ({ f, i }))
    .sort((a, b) => (a.f.zIndex ?? 0) - (b.f.zIndex ?? 0) || a.i - b.i)
    .map((e) => e.f);
  for (const u of units) {
    if (!u.afterExcluded || u.afterExcluded <= 0) continue;
    const anchor = walked[Math.min(u.afterExcluded, walked.length) - 1];
    if (!anchor) continue;
    const mapped = unitField(u, u.name?.trim() || "Background detail");
    if (!mapped) continue;
    const field = { ...mapped, fieldKey: suggestFieldKey(mapped.label, taken) };
    overlays.push({ anchorId: anchor.id, field });
    taken.push(field);
  }
  if (!overlays.length) return existingFields;

  // Interleave into paint order (zIndex ascending, ties by array order —
  // the renderer's convention), then renumber every z to an integer.
  const painted = existingFields
    .map((f, i) => ({ f, i }))
    .sort((a, b) => (a.f.zIndex ?? 0) - (b.f.zIndex ?? 0) || a.i - b.i)
    .map((e) => e.f);
  const sequence: TemplateField[] = [];
  for (const f of painted) {
    sequence.push(f);
    for (const o of overlays) if (o.anchorId === f.id) sequence.push(o.field);
  }
  const z = new Map(sequence.map((f, i) => [f.id, i]));
  return [
    ...existingFields.map((f) => ({ ...f, zIndex: z.get(f.id) ?? 0 })),
    ...overlays.map((o) => ({ ...o.field, zIndex: z.get(o.field.id) ?? 0 })),
  ];
}

/** Server payload for an element-level import (a pasted Figma layer link):
 * the walk's fields plus every leftover unit, both relative to the
 * element's own box. */
export interface ElementImportPayload {
  elementWidth: number;
  elementHeight: number;
  fields: TemplateField[];
  units: FigmaLayerUnit[];
}

/** Where a pasted layer's top-left lands: centred on the drop point and
 * kept on the canvas. Its fields and its stacks move by this much. */
export function pasteOrigin(
  payload: Pick<ElementImportPayload, "elementWidth" | "elementHeight">,
  at: { x: number; y: number },
  canvas: { width: number; height: number },
): { x: number; y: number } {
  const w = Math.max(1, payload.elementWidth);
  const h = Math.max(1, payload.elementHeight);
  return {
    x: Math.round(Math.max(0, Math.min(canvas.width - w, at.x - w / 2))),
    y: Math.round(Math.max(0, Math.min(canvas.height - h, at.y - h / 2))),
  };
}

/** Build the fields a pasted Figma layer lands as: text/image fields and
 * leftover units interleaved back into EXACT paint order (a unit with
 * afterExcluded k paints between the k-th and k+1-th claimed field), the
 * whole element centered on the paste point, clamped into the canvas,
 * keyed against the draft, and z-stacked above everything existing. */
export function assembleElementFields(
  payload: ElementImportPayload,
  at: { x: number; y: number },
  existingFields: TemplateField[],
  canvas: { width: number; height: number },
): TemplateField[] {
  const { fields: claimed, units } = payload;
  const { x: x0, y: y0 } = pasteOrigin(payload, at, canvas);

  const taken = [...existingFields];
  let z = existingFields.reduce((m, f) => Math.max(m, f.zIndex ?? 0), 0);
  const out: TemplateField[] = [];
  const place = (f: TemplateField) => {
    const fieldKey = suggestFieldKey(f.label, taken);
    const placed: TemplateField = {
      ...f,
      x: f.x + x0,
      y: f.y + y0,
      fieldKey,
      ...(f.entries ? { entries: landedEntries({ ...f, fieldKey }, taken) } : {}),
      zIndex: ++z,
    };
    out.push(placed);
    taken.push(placed);
  };

  for (let k = 0; k <= claimed.length; k++) {
    for (const u of units) {
      if ((u.afterExcluded ?? 0) !== k) continue;
      const f = unitField(u, u.name?.trim() || "Element");
      if (f) place(f);
    }
    if (k < claimed.length) place(claimed[k]);
  }
  return out;
}
