// The room a plate outside a stack has to grow into.
//
// A plate hugs its text, so the box it was drawn in is not what stops it: a
// pill's width and a plated paragraph's height are not something an admin
// can see or set (the builder shows and resizes only the plate, and the
// inspector reads "hugs its text"). An imported pill's box is its plate, a
// pill made in the builder keeps the wider box of the tile it came from,
// and a new design's box is drawn around the copy. So the room is read
// from what shows: the plate as the template shows it, and what is in its
// way. The box still counts as room where nothing is: it stops the same
// gap short of what is in the plate's way, and at the canvas edge.
//
// The measurement holds a plate outside a stack to this room
// (measureProposal.ts), and the import reads a pill's character limit from
// that same measurement (importPrepare.ts).
//
// Pure: rects in, a length out. The caller supplies every element as the
// template paints it as designed.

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

/** Boxes land on whole pixels and a plate hugs its text to a fraction of
 * one, so two edges within half a pixel of each other are the same edge. */
const EDGE_PX = 0.5;

/** How far into a plate's edge a neighbour may reach and still be beside
 * it. The builder snaps a neighbour to the plate at a whole pixel, up to
 * half a pixel into it, and one set by hand can land a pixel or two in
 * without anyone seeing it. Nothing meant to sit under a plate starts that
 * near its far edge: a card or a photo behind a pill reaches well under it. */
const LAP_PX = 2;

/** How far a plate may reach along the axis it grows on, paddings included.
 *
 * A pill (a single line) grows along its line from the edge its `align`
 * holds; a plated paragraph keeps its width and grows up or down from the
 * edge its `verticalAlign` holds. A centred one grows both ways. Either may
 * run to the next element in its way, less a gap as wide as its own padding
 * on that axis so the two never touch. With nothing there, a plate held at
 * one edge keeps the margin it already keeps on that side, and a centred
 * one grows to the margin the template's other text and images keep from
 * the canvas edge.
 *
 * All of that is read from `shown`, the plate as the template shows it (its
 * placeholder at its set size, where the layout paints it), since the box
 * it was drawn in is not something an admin sees.
 *
 * Two more things count as room. The plate as shown always does, with a
 * little slack past it: a quarter of the font size, never more than half
 * the space the design left to the nearest element in its way or to the
 * canvas edge. So a field's own sample always fits, and so does a word a
 * few pixels wider. And the box it was drawn in does, as far as it is on
 * the canvas and the same gap short of what is in the plate's way: a pill
 * alone may fill the box it was given, but one made in the builder never
 * runs over the pill set beside it because its hidden box reaches under
 * that pill.
 *
 * `others` may include the field itself; it is left out by id. Without
 * `shown` the box stands in for the plate. */
export function plateRoom(
  field: TemplateField,
  fontSizePx: number,
  shown: Rect | undefined,
  others: readonly PlacedElement[],
  canvas: { width: number; height: number },
): number {
  const horizontal = field.type !== "multiline";
  const box = authoredRect(field);
  const drawn = along(box, horizontal);
  // The plate sits where its box holds it, so its own edges are the edge it
  // holds and the edges it grows from.
  const plate = along(shown ?? box, horizontal);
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
  // In the plate's way: what lies wholly past the plate as shown. A pill
  // made in the builder has a box wider than its plate, and a neighbour set
  // beside the pill sits inside that box. Where the plate shows wider than
  // its box (a new design's), what starts past the box is in its way too,
  // though the plate already reaches it. What is set flush against the
  // plate may reach a pixel or two into it and is still beside it.
  // Whatever overlaps both by more (a panel it sits on, artwork behind it)
  // is under it, not beside it.
  const nearHi = Math.min(drawn.hi, plate.hi) - LAP_PX;
  const nearLo = Math.max(drawn.lo, plate.lo) + LAP_PX;
  const after = inRow.filter((m) => m.lo >= nearHi);
  const before = inRow.filter((m) => m.hi <= nearLo);
  const afterEdges = after.map((m) => m.lo - gap);
  const beforeEdges = before.map((m) => m.hi + gap);

  // `span` is the room to what is in the way or to the margin. `boxed` is
  // the drawn box, stopped the same gap short of what is in the way and at
  // the canvas edge.
  const boxHi = Math.min(drawn.hi, canvasMain, ...afterEdges);
  const boxLo = Math.max(drawn.lo, 0, ...beforeEdges);
  let span: number;
  let boxed: number;
  if (hold === "start") {
    span = Math.min(canvasMain - Math.max(0, plate.lo), ...afterEdges) - plate.lo;
    boxed = boxHi - plate.lo;
  } else if (hold === "end") {
    span = plate.hi - Math.max(Math.max(0, canvasMain - plate.hi), ...beforeEdges);
    boxed = plate.hi - boxLo;
  } else {
    // The margin the template's content keeps: the narrowest one the plate
    // itself or any other text or image keeps, short of running to the
    // edge. Shapes are left out, as a panel or a background reaches past
    // the content it holds. A plate at or past the edge keeps none, and
    // its span is then no wider than itself.
    const content = rest
      .filter((o) => o.type !== "shape")
      .map((o) => along(o.rect, horizontal))
      .filter((m) => m.lo > EDGE_PX && m.hi < canvasMain - EDGE_PX)
      .map((m) => Math.min(m.lo, canvasMain - m.hi));
    const margin = Math.min(plate.lo, canvasMain - plate.hi, ...content);
    const centre = (plate.lo + plate.hi) / 2;
    const hiEdge = Math.min(canvasMain - margin, ...afterEdges);
    const loEdge = Math.max(margin, ...beforeEdges);
    span = 2 * Math.min(hiEdge - centre, centre - loEdge);
    boxed = 2 * Math.min(boxHi - centre, centre - boxLo);
  }

  // The plate as shown, and a little past it.
  const nearest = Math.min(
    plate.lo,
    canvasMain - plate.hi,
    ...after.map((m) => m.lo - plate.hi),
    ...before.map((m) => plate.lo - m.hi),
  );
  const slack = Math.max(0, Math.min(fontSizePx * ROOM_SLACK_PER_FONT_PX, nearest / 2));
  return Math.max(span, boxed, plate.hi - plate.lo + slack);
}
