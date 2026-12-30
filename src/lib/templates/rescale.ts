import type {
  CornerRadius,
  LayoutGroup,
  NewTemplateInput,
  TemplateField,
  TemplateVariant,
} from "../types";
import { scaleEffects } from "../render/effects";
import { isFineLine, isThinSide, keepsFraction } from "../render/thinRect";
import { syncFills } from "./stackSizing";

/** One field the rescale could not scale per-axis. The field still landed —
 * proportionally, via min(sx, sy) on both axes — but under a non-uniform
 * scale its box no longer fills the same fraction of the canvas, and the
 * admin should look at it. `fieldId` lets a review surface select it. */
export interface RescaleWarning {
  fieldId: string;
  fieldLabel: string;
  reason: "rotated" | "aspect-locked" | "shaped";
  message: string;
}

/** Rounding shared by rescale and reflow. Positions and box sizes land on
 * whole pixels; tracking and strokes keep two decimals because a fraction of
 * a pixel is meaningful there and a 0.5px value rounded to an integer would
 * double or vanish; an extreme downscale must not round a small font to
 * zero. */
export const roundPx = (v: number): number => Math.round(v);
export const roundTracking = (v: number): number => Math.round(v * 100) / 100;
export const roundFont = (v: number): number => Math.max(1, Math.round(v));

/** A box's new size as it is saved: whole pixels, except that a line's
 * thickness that has a fraction keeps two decimals, as a stroke does, and is
 * never scaled under a pixel. A line is a thin rect (thinRect). */
export function savedSize(
  f: TemplateField,
  now: { width: number; height: number },
): { width: number; height: number } {
  const side = (was: number, px: number) =>
    keepsFraction(f, was) && isThinSide(f, px)
      ? Math.max(Math.min(was, 1), roundTracking(px))
      : roundPx(px);
  return { width: side(f.width, now.width), height: side(f.height, now.height) };
}

/** A box's new place and size as they are saved. A line that comes out with a
 * fraction to keep (isFineLine) keeps two decimals of its place too: from Figma
 * it is often flush with the edge of a card, and so half a pixel off a whole
 * one. */
export function savedBox(
  f: TemplateField,
  now: { x: number; y: number; width: number; height: number },
): { x: number; y: number; width: number; height: number } {
  const size = savedSize(f, now);
  const place = isFineLine(f, size) ? roundTracking : roundPx;
  return { x: place(now.x), y: place(now.y), ...size };
}

/** Where a move by (dx, dy) leaves a box. Such a line goes by whole pixels, as
 * the boxes on whole pixels around it do. */
export const movedPlace = (f: TemplateField, dx: number, dy: number): { x: number; y: number } =>
  isFineLine(f)
    ? { x: roundTracking(f.x + Math.round(dx)), y: roundTracking(f.y + Math.round(dy)) }
    : { x: roundPx(f.x + dx), y: roundPx(f.y + dy) };

/** Two edges this close are one: an import keeps two decimals of each, and a
 * larger canvas scales what that leaves between them. */
const SAME_EDGE_PX = 0.05;

/** Where a box starts and ends along an axis, whatever its anchor mode. */
function edgesOf(f: TemplateField, axis: "x" | "y"): [number, number] {
  const size = axis === "x" ? f.width : f.height;
  const from = f.anchor === "center" ? f[axis] - size / 2 : f[axis];
  return [from, from + size];
}

/** How far each edge of `b` is past each edge of `a`, along an axis. */
const edgesApart = (a: TemplateField, b: TemplateField, axis: "x" | "y"): number[] =>
  edgesOf(b, axis).flatMap((to) => edgesOf(a, axis).map((from) => to - from));

/** `saved`, the boxes of `was` as a move or a resize saves them, with each line
 * that had a fraction back on the edge it was on. The card's place and size and
 * the line's step are each rounded, which left a gap or an overlap of up to
 * 1.5px.
 *
 * `now` is where they went before that, for boxes that didn't all go alike: a
 * line that was moved off its edge stays off it. A box that is the same one in
 * `was` and `saved` stayed where it was, and one that is turned in either has
 * its edges elsewhere. */
export function keepLinesOnEdges(
  was: TemplateField[],
  saved: TemplateField[],
  now: TemplateField[] = was,
): TemplateField[] {
  const turned = (i: number) => Boolean(was[i].rotation || saved[i].rotation);
  return saved.map((line, i) => {
    if (line === was[i] || turned(i) || !isFineLine(was[i])) return line;
    const place = (axis: "x" | "y"): number => {
      const across = axis === "x" ? "y" : "x";
      const [from, to] = edgesOf(now[i], across);
      for (const [j, card] of saved.entries()) {
        if (card === was[j] || turned(j) || isFineLine(was[j])) continue;
        const [start, end] = edgesOf(now[j], across);
        if (from > end + SAME_EDGE_PX || start > to + SAME_EDGE_PX) continue;
        const headed = edgesApart(now[i], now[j], axis);
        const met = edgesApart(was[i], was[j], axis).findIndex(
          (by, k) => Math.abs(by) < SAME_EDGE_PX && Math.abs(headed[k]) < SAME_EDGE_PX,
        );
        if (met >= 0) return roundTracking(line[axis] + edgesApart(line, card, axis)[met]);
      }
      return line[axis];
    };
    return { ...line, x: place("x"), y: place("y") };
  });
}

/** The fields of `was`, put where `now` has them, as they are saved. */
export const savedFields = (was: TemplateField[], now: TemplateField[]): TemplateField[] =>
  keepLinesOnEdges(
    was,
    now.map((f, i) => ({ ...f, ...savedBox(was[i], f) })),
    now,
  );

/** A stack's frame lengths from the auto layout panel, scaled with the
 * canvas: the line gap runs across the stack, a fixed length along it, and
 * padding takes the horizontal factor on its sides and the vertical one on
 * its top and bottom. Only what the stack has is written. The Fill lengths
 * inside are written again afterwards (syncFills), so rounding never leaves
 * a Fill child a pixel off its parent. */
export function scaleStackFrame(g: LayoutGroup, sx: number, sy: number): Partial<LayoutGroup> {
  const [main, cross] = g.direction === "vertical" ? [sy, sx] : [sx, sy];
  return {
    ...(g.lineGap !== undefined && { lineGap: roundPx(g.lineGap * cross) }),
    ...(g.mainSize !== undefined && { mainSize: roundPx(g.mainSize * main) }),
    ...(g.padding && {
      padding: {
        top: roundPx(g.padding.top * sy),
        right: roundPx(g.padding.right * sx),
        bottom: roundPx(g.padding.bottom * sy),
        left: roundPx(g.padding.left * sx),
      },
    }),
  };
}

/** The typography-and-radius patch both transforms apply: everything that
 * scales by the uniform factor `u`, so the two can never drift apart on
 * which properties count. `lineHeight` is a unitless multiplier and is
 * deliberately absent. */
export function scaleFieldType(f: TemplateField, u: number): Partial<TemplateField> {
  return {
    ...(f.fontSizePx != null && { fontSizePx: roundFont(f.fontSizePx * u) }),
    ...(f.minFontSizePx != null && { minFontSizePx: roundFont(f.minFontSizePx * u) }),
    ...(f.letterSpacingPx != null && { letterSpacingPx: roundTracking(f.letterSpacingPx * u) }),
    // A stroke is a px length like a radius, and it paints its fractions, so a
    // 1.5px one stays 1.5px. It is never thinner than a pixel, so an extreme
    // downscale leaves a hairline to see.
    ...(f.strokeWidthPx != null && {
      strokeWidthPx: Math.max(1, roundTracking(f.strokeWidthPx * u)),
    }),
    // Plate paddings are px lengths too; zero is a legitimate padding.
    ...(f.platePaddingX != null && { platePaddingX: roundPx(f.platePaddingX * u) }),
    ...(f.platePaddingY != null && { platePaddingY: roundPx(f.platePaddingY * u) }),
    // Shadow offsets, blur, spread and grain size are px lengths too.
    ...(f.effects && { effects: scaleEffects(f.effects, u) }),
    ...(f.cornerRadius && {
      cornerRadius: {
        tl: roundPx(f.cornerRadius.tl * u),
        tr: roundPx(f.cornerRadius.tr * u),
        br: roundPx(f.cornerRadius.br * u),
        bl: roundPx(f.cornerRadius.bl * u),
      } satisfies CornerRadius,
    }),
  };
}

/** Which fields cannot take a non-uniform scale (rescale) — and, for the
 * same reasons, deserve a placement check after an aspect-changing reflow. */
export function uniformOnlyReason(f: TemplateField): RescaleWarning["reason"] | null {
  if (f.rotation) return "rotated";
  if (f.type === "image" && f.aspectRatio != null) return "aspect-locked";
  if (f.shape === "ellipse" || f.shape === "star") return "shaped";
  return null;
}

/** True when scaling from one canvas to the other is uniform within a 0.5%
 * tolerance — the gate for resizing in place. */
export function sameAspect(
  from: { width: number; height: number },
  to: { width: number; height: number },
): boolean {
  const sx = to.width / from.width;
  const sy = to.height / from.height;
  return Math.abs(sx - sy) <= 0.005 * Math.min(sx, sy);
}

/** Pure canvas rescale: every geometric property multiplied by the axis
 * factors, exactly once, rounded exactly once at the end.
 *
 * Type metrics (font sizes, tracking, corner radii) scale by min(sx, sy)
 * rather than by sx, so a canvas that grows in one axis and shrinks in the
 * other never pushes text past a box that got narrower. Three field shapes
 * cannot take a non-uniform scale at all and use min(sx, sy) on both axes,
 * with a warning naming the field: rotated boxes (a non-uniform scale of a
 * rotated box is a shear the box model cannot represent), image fields with
 * an aspect-ratio guardrail (a promise to the member), and ellipse/star
 * shapes (whose identity is their proportion).
 *
 * `lineHeight` is a unitless multiplier and is deliberately untouched. */
export function rescaleTemplate(
  draft: NewTemplateInput,
  next: { width: number; height: number },
): { draft: NewTemplateInput; warnings: RescaleWarning[] } {
  const sx = next.width / draft.canvasWidth;
  const sy = next.height / draft.canvasHeight;
  const u = Math.min(sx, sy);
  const warnings: RescaleWarning[] = [];

  const now = draft.fields.map((f): TemplateField => {
    const reason = uniformOnlyReason(f);
    // Only worth saying when the scale actually IS non-uniform.
    if (reason && sx !== sy) {
      warnings.push({
        fieldId: f.id,
        fieldLabel: f.label,
        reason,
        message:
          reason === "rotated"
            ? `"${f.label}" is rotated, so it scaled proportionally instead of stretching — check its placement.`
            : reason === "aspect-locked"
              ? `"${f.label}" locks its image aspect ratio, so it scaled proportionally — check its placement.`
              : `"${f.label}" is a ${f.shape}, so it scaled proportionally to keep its shape — check its placement.`,
      });
    }
    const fx = reason ? u : sx;
    const fy = reason ? u : sy;
    return {
      ...f,
      x: f.x * sx,
      y: f.y * sy,
      width: f.width * fx,
      height: f.height * fy,
      ...scaleFieldType(f, u),
    };
  });
  const fields = savedFields(draft.fields, now);

  // gap runs along the stack's main axis and crossSize across it, so each
  // takes the factor of the axis it actually measures.
  const layoutGroups =
    draft.layoutGroups &&
    syncFills(
      draft.layoutGroups.map((g): LayoutGroup => ({
        ...g,
        x: roundPx(g.x * sx),
        y: roundPx(g.y * sy),
        gap: roundPx(g.gap * (g.direction === "vertical" ? sy : sx)),
        crossSize: roundPx(g.crossSize * (g.direction === "vertical" ? sx : sy)),
        ...scaleStackFrame(g, sx, sy),
      })),
    );

  // Effects are the one variation override with px lengths in it, so a
  // colourway's shadows scale with the base's.
  const variants = draft.variants?.map((v): TemplateVariant => {
    const overrides: TemplateVariant["overrides"] = {};
    for (const [key, over] of Object.entries(v.overrides ?? {})) {
      overrides[key] = over.effects ? { ...over, effects: scaleEffects(over.effects, u) } : over;
    }
    return {
      ...v,
      overrides,
      ...(v.canvasEffects && { canvasEffects: scaleEffects(v.canvasEffects, u) }),
    };
  });

  return {
    draft: {
      ...draft,
      canvasWidth: next.width,
      canvasHeight: next.height,
      fields,
      ...(layoutGroups && { layoutGroups }),
      ...(variants && { variants }),
      ...(draft.canvasEffects && { canvasEffects: scaleEffects(draft.canvasEffects, u) }),
    },
    warnings,
  };
}
