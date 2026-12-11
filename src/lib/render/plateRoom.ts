// The room a plate outside a stack has to grow into.
//
// A plate hugs its text, so the box it was drawn in is not what stops it: a
// pill's width and a plated paragraph's height are not something an admin
// can set (the inspector shows both as "hugs its text"). What stops it is
// what is in its way. The measurement holds a plate outside a stack to this
// room (measureProposal.ts), and the import reads a pill's character limit
// from that same measurement (importPrepare.ts), so the two are one answer.
//
// Pure: rects in, a length out. The caller supplies the other elements as
// the template paints them as designed.

import type { TemplateField } from "../types";
import { authoredRect, platePad, type Rect } from "./layout";

/** An element as the template paints it as designed: every field showing
 * its placeholder or its fixed text. */
export interface PlacedElement {
  id: string;
  type: TemplateField["type"];
  rect: Rect;
}

type Span = { lo: number; hi: number };
const along = (r: Rect, horizontal: boolean): Span =>
  horizontal ? { lo: r.x, hi: r.x + r.width } : { lo: r.y, hi: r.y + r.height };

/** How much wider than its sample a value may always paint, as a share of
 * the font size. A plate with no room at all (pills packed in a row, a
 * centred pill sitting on the margin) would otherwise take only words no
 * wider than its sample, and refuse "Part time" where it shows "Full Time". */
export const ROOM_SLACK_PER_FONT_PX = 0.25;

/** How far a plate may reach along the axis it grows on, paddings included.
 *
 * A pill (a single line) grows sideways from the edge its `align` holds; a
 * plated paragraph keeps its width and grows up or down from the edge its
 * `verticalAlign` holds. Either may run to the next element in its way,
 * less a gap as wide as its own padding on that axis so the two never
 * touch. With nothing there, a plate held at one edge keeps the margin it
 * already keeps on that side, and a centred one grows both ways to the
 * margin the template's other text and images keep from the canvas edge.
 *
 * Three things always count as room. The box it was drawn in. The plate as
 * the template shows it (`shown`: its placeholder at its set size), since a
 * browser's text can be a fraction wider than the box a design tool drew
 * around the same words. And a little slack past that: a quarter of the
 * font size, never more than half the space the design left to the nearest
 * element in its way or to the canvas edge.
 *
 * `others` may include the field itself; it is left out by id. */
export function plateRoom(
  field: TemplateField,
  fontSizePx: number,
  shown: Rect | undefined,
  others: readonly PlacedElement[],
  canvas: { width: number; height: number },
): number {
  const horizontal = field.type !== "multiline";
  const box = authoredRect(field);
  const own = along(box, horizontal);
  const plate = shown ? along(shown, horizontal) : own;
  // What sits in the plate's row (or, for a paragraph, its column) is what
  // the plate as it paints would run into.
  const band = along(shown ?? box, !horizontal);
  const canvasMain = horizontal ? canvas.width : canvas.height;
  const pad = platePad(field);
  const gap = (horizontal ? pad.x : pad.y) / 2;
  const hold = horizontal
    ? field.align === "center"
      ? "center"
      : field.align === "right"
        ? "end"
        : "start"
    : field.verticalAlign === "top"
      ? "start"
      : field.verticalAlign === "bottom"
        ? "end"
        : "center";

  const rest = others.filter((o) => o.id !== field.id);
  const inRow = rest
    .filter((o) => {
      const across = along(o.rect, !horizontal);
      return across.lo < band.hi && across.hi > band.lo;
    })
    .map((o) => along(o.rect, horizontal));
  // Only what lies wholly past an edge of the box is in the plate's way.
  // Whatever overlaps the box (a panel it sits on, artwork behind it) is
  // under it, not beside it.
  const after = inRow.filter((m) => m.lo >= own.hi);
  const before = inRow.filter((m) => m.hi <= own.lo);
  const afterEdges = after.map((m) => m.lo - gap);
  const beforeEdges = before.map((m) => m.hi + gap);

  let span: number;
  if (hold === "start") {
    span = Math.min(canvasMain - Math.max(0, own.lo), ...afterEdges) - own.lo;
  } else if (hold === "end") {
    span = own.hi - Math.max(Math.max(0, canvasMain - own.hi), ...beforeEdges);
  } else {
    // The margin the template's content keeps: the narrowest one any other
    // text or image keeps, short of running to the edge. Shapes are left
    // out, as a panel or a background reaches past the content it holds.
    const content = rest
      .filter((o) => o.type !== "shape")
      .map((o) => along(o.rect, horizontal))
      .filter((m) => m.lo > 0.5 && m.hi < canvasMain - 0.5)
      .map((m) => Math.min(m.lo, canvasMain - m.hi));
    const margin = Math.min(Math.max(0, Math.min(own.lo, canvasMain - own.hi)), ...content);
    const centre = (own.lo + own.hi) / 2;
    const hiEdge = Math.min(canvasMain - margin, ...afterEdges);
    const loEdge = Math.max(margin, ...beforeEdges);
    span = 2 * Math.min(hiEdge - centre, centre - loEdge);
  }

  // The plate as shown, and a little past it.
  const reach = { lo: Math.min(own.lo, plate.lo), hi: Math.max(own.hi, plate.hi) };
  const nearest = Math.min(
    reach.lo,
    canvasMain - reach.hi,
    ...after.map((m) => m.lo - reach.hi),
    ...before.map((m) => reach.lo - m.hi),
  );
  const slack = Math.max(0, Math.min(fontSizePx * ROOM_SLACK_PER_FONT_PX, nearest / 2));
  return Math.max(own.hi - own.lo, span, plate.hi - plate.lo + slack);
}
