// How far turning something into a stack would move it, and the stack
// geometry that moves nothing. Shared by the builder's Shift A and Auto
// layout switch (src/app/components/builder/groupOps.ts) and by an import
// settling the stacks Figma's auto layout proposes (../figma/importGroups.ts).
// Pure.

import type {
  BrandKit,
  GroupAxisPoint,
  LayoutGroup,
  TemplateField,
  TemplateSchema,
} from "../types";
import { parseGroupChildRef } from "../types";
import type { LineMeasurer } from "../render/autoFit";
import {
  authoredRect,
  computeLayout,
  isFixedTextBox,
  measuredTextHeight,
  measuredTextWidth,
  platedRect,
  plateFontSize,
  renderedText,
  resolvedFontSize,
  type LayoutResult,
  type Rect,
} from "../render/layout";
import { resolveFieldStyle } from "../brand/resolveStyle";

/** The VISUAL extents of a field as painted today, one per stack axis —
 * because the two stack directions place different rects. Each is exactly
 * the rect a stack in that direction would place for the field (what
 * sizedChildren sizes), positioned where the baseline pass paints it, so
 * grouping and conversion anchor to what the admin SEES and move nothing:
 *  - a plate hugs on both axes, so both are the plated rect;
 *  - a fixed text box (multiline Shrink or Fill, no plate) is its authored
 *    box on both axes;
 *  - Free multiline is its hugged block on both axes (authored width,
 *    wrapped height, placed by verticalAlign);
 *  - a single line is the authored box's column for a vertical stack and
 *    the painted glyph run for a horizontal one;
 *  - images and shapes are their box on both axes. */
export interface MemberExtents {
  /** Extent a VERTICAL stack reproduces. */
  v: Rect;
  /** Extent a HORIZONTAL stack reproduces. */
  h: Rect;
}

export function memberExtents(
  f: TemplateField,
  kit: BrandKit | null,
  measure: LineMeasurer,
): MemberExtents {
  const box = authoredRect(f);
  if (f.type !== "text" && f.type !== "multiline" && f.type !== "select") return { v: box, h: box };
  const style = resolveFieldStyle(f, kit);
  if (isFixedTextBox(f, style)) return { v: box, h: box };
  const text = renderedText(f, undefined);
  if (f.plateColor) {
    const plate = platedRect(f, style, text, plateFontSize(f, style, text, measure), measure);
    return { v: plate, h: plate };
  }
  const size = resolvedFontSize(f, style, text, measure);
  const contentH = measuredTextHeight(f, style, text, size, f.width, measure);
  const offsetY =
    f.verticalAlign === "top"
      ? 0
      : f.verticalAlign === "bottom"
        ? box.height - contentH
        : (box.height - contentH) / 2;
  const v: Rect = { x: box.x, y: box.y + offsetY, width: box.width, height: contentH };
  if (f.type === "multiline") return { v, h: v };
  const textW = measuredTextWidth(style, text, size, measure);
  const offsetX =
    f.align === "center" ? (box.width - textW) / 2 : f.align === "right" ? box.width - textW : 0;
  return { v, h: { x: box.x + offsetX, y: box.y + offsetY, width: textW, height: contentH } };
}

/** Cross-axis alignment inference: whichever of the children's start edges,
 * centers, or end edges varies least is what the admin lined up. For a
 * vertical stack the cross axis is x (left/center/right); for a horizontal
 * one it is y (top/middle/bottom). */
export function inferAlign(extents: Rect[], vertical: boolean): GroupAxisPoint {
  const start = (e: Rect) => (vertical ? e.x : e.y);
  const size = (e: Rect) => (vertical ? e.width : e.height);
  const spread = (xs: number[]) => Math.max(...xs) - Math.min(...xs);
  const starts = spread(extents.map(start));
  const centers = spread(extents.map((e) => start(e) + size(e) / 2));
  const ends = spread(extents.map((e) => start(e) + size(e)));
  const min = Math.min(starts, centers, ends);
  return min === starts ? "start" : min === centers ? "center" : "end";
}

/** Direction inference: elements that separate cleanly side by side read as
 * a row, top-to-bottom as a column. Count the adjacent pairs (sorted along
 * each axis) whose spans do not overlap; more clean breaks along x than y →
 * horizontal. Ties — including fully overlapping scatter — default to
 * vertical. */
function inferDirection(extents: Rect[]): LayoutGroup["direction"] {
  const breaks = (spans: Array<[number, number]>) => {
    const sorted = [...spans].sort((a, b) => a[0] - b[0]);
    let n = 0;
    let end = sorted[0]?.[1] ?? 0;
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i][0] >= end - 0.01) n++;
      end = Math.max(end, sorted[i][1]);
    }
    return n;
  };
  const x = breaks(extents.map((e): [number, number] => [e.x, e.x + e.width]));
  const y = breaks(extents.map((e): [number, number] => [e.y, e.y + e.height]));
  return x > y ? "horizontal" : "vertical";
}

/** Stack geometry derived from where members currently sit, so that turning
 * these members into a stack moves nothing (where they already roughly form
 * one): direction inferred from the painted arrangement, order by main-axis
 * position, gap = mean of current gaps, anchor at the first member's start,
 * alignment inferred. Extents are direction-specific — chosen after the
 * direction is known, so the derivation reproduces exactly what the chosen
 * stack would place. */
export function deriveStackProps(
  members: Array<{ ref: string; ext: MemberExtents }>,
  /** Flow's choice, where the panel names one; otherwise inferred. */
  forced?: LayoutGroup["direction"],
): Pick<
  LayoutGroup,
  "direction" | "gap" | "anchor" | "align" | "x" | "y" | "crossSize" | "children"
> {
  const direction = forced ?? inferDirection(members.map((m) => m.ext.h));
  const vertical = direction === "vertical";
  const picked = members.map((m) => ({ ref: m.ref, extent: vertical ? m.ext.v : m.ext.h }));
  const mainPos = (e: Rect) => (vertical ? e.y : e.x);
  const mainSize = (e: Rect) => (vertical ? e.height : e.width);
  const crossPos = (e: Rect) => (vertical ? e.x : e.y);
  const crossSpan = (e: Rect) => (vertical ? e.width : e.height);
  const sorted = [...picked].sort((a, b) => mainPos(a.extent) - mainPos(b.extent));
  const extents = sorted.map((m) => m.extent);
  const gaps: number[] = [];
  for (let i = 1; i < extents.length; i++) {
    gaps.push(
      Math.max(0, mainPos(extents[i]) - (mainPos(extents[i - 1]) + mainSize(extents[i - 1]))),
    );
  }
  const gap = Math.round(gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length));
  const crossStart = Math.min(...extents.map(crossPos));
  const crossEnd = Math.max(...extents.map((e) => crossPos(e) + crossSpan(e)));
  const main0 = mainPos(extents[0]);
  return {
    direction,
    gap,
    anchor: "start",
    align: inferAlign(extents, vertical),
    x: vertical ? crossStart : main0,
    y: vertical ? main0 : crossStart,
    crossSize: Math.round(crossEnd - crossStart),
    children: sorted.map((m) => m.ref),
  };
}
type Point = { x: number; y: number };

const cornersOf = (r: Rect): Point[] => [
  { x: r.x, y: r.y },
  { x: r.x + r.width, y: r.y },
  { x: r.x, y: r.y + r.height },
  { x: r.x + r.width, y: r.y + r.height },
];

/** Where a point of an element paints. The renderer turns an element about
 * the centre of the rect the layout gives it and mirrors its content inside
 * that rect (boxStyle and contentBaseStyle in SchemaRenderer). So when a
 * stack gives a turned or mirrored line a rect that hugs its text, the text
 * travels with the new centre even where the rect's own corner stays put. */
function paintedAt(
  p: Point,
  held: Rect,
  f: Pick<TemplateField, "rotation" | "flipX" | "flipY">,
): Point {
  if (!f.rotation && !f.flipX && !f.flipY) return p;
  const cx = held.x + held.width / 2;
  const cy = held.y + held.height / 2;
  const dx = (p.x - cx) * (f.flipX ? -1 : 1);
  const dy = (p.y - cy) * (f.flipY ? -1 : 1);
  const turn = ((f.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos };
}

/** The exact displacement turning on auto layout would cause: the furthest
 * any corner of a direct child's visual block travels from where it paints
 * today to where the CONVERTED stack (whose direction picks the comparable
 * extent) would paint it. Text compares painted content blocks, since a
 * stack hugs text and box rects are incomparable; nested groups compare
 * frames, and their descendants travel with them.
 *
 * Every corner counts, so a block that keeps its place and changes size is
 * a move too (a nested stack that no longer shrinks to fit), and each
 * corner is taken where it paints, so a turned or mirrored element is not
 * read as still because its unturned corner is. */
export function conversionShift(
  converted: LayoutGroup,
  fields: TemplateField[],
  before: LayoutResult,
  after: LayoutResult,
  kit: BrandKit | null,
  measure: LineMeasurer,
): number {
  const vertical = converted.direction === "vertical";
  let max = 0;
  const bump = (from: Point[], to: Point[]) => {
    from.forEach((p, i) => {
      max = Math.max(max, Math.abs(p.x - to[i].x), Math.abs(p.y - to[i].y));
    });
  };
  for (const ref of converted.children) {
    const nestedId = parseGroupChildRef(ref);
    if (nestedId !== null) {
      const b = before.groupRects.get(nestedId);
      const a = after.groupRects.get(nestedId);
      if (a && b) bump(cornersOf(b), cornersOf(a));
      continue;
    }
    const f = fields.find((x) => x.fieldKey === ref);
    if (!f) continue;
    const isText = f.type === "text" || f.type === "multiline" || f.type === "select";
    // The rect the element is turned about today, and the one it will be.
    const held = before.fieldRects.get(f.id);
    const placed = after.fieldRects.get(f.id);
    const ext = memberExtents(f, kit, measure);
    const block = isText ? (vertical ? ext.v : ext.h) : held;
    if (!block || !placed) continue;
    bump(
      cornersOf(block).map((p) => paintedAt(p, held ?? block, f)),
      cornersOf(placed).map((p) => paintedAt(p, placed, f)),
    );
  }
  return max;
}

/** How far auto layout may move what a group holds before the builder asks
 * first, in canvas pixels. An arrangement that already reads as a row or a
 * column converts within the rounding of its gap and anchor, well under it. */
export const STACK_ASK_PX = 2;

/** Whether a move that far is one the builder asks about before it makes
 * it. Shift A and Flow in the Auto layout panel both ask through this. */
export const asksBeforeStacking = (shiftPx: number): boolean => shiftPx > STACK_ASK_PX;

/** How far making a selection a stack would move what it holds: the same
 * exact simulation Flow in the Auto layout panel runs for a plain group, for a
 * stack that is not in the template yet. Like Flow, it lays the
 * template out at rest, with no member values, which is what the extents a
 * stack is derived from are measured on. */
export function newStackShift(
  stack: LayoutGroup,
  schema: Pick<TemplateSchema, "fields" | "layoutGroups" | "canvasWidth" | "canvasHeight">,
  before: LayoutResult,
  kit: BrandKit | null,
  measure: LineMeasurer,
): number {
  const after = computeLayout(
    { ...schema, layoutGroups: [...(schema.layoutGroups ?? []), stack] },
    {},
    kit,
    measure,
  );
  return conversionShift(stack, schema.fields, before, after, kit, measure);
}
