// A rounded box as SVG path data, for the edges drawn round a plate or a
// rect shape.

import type { CornerRadius } from "../types";

type Radii = [tl: number, tr: number, br: number, bl: number];
type Point = [x: number, y: number];

/** Wider than any box: `fitted` cuts it to half the shorter side, so a plate
 * with no corners of its own is a pill. */
const PILL: CornerRadius = { tl: 1e6, tr: 1e6, br: 1e6, bl: 1e6 };

/** How far along its two sides a corner's curve is pulled, as a share of the
 * radius. The curve then stays within a thirtieth of a percent of the arc. */
const PULL = 0.5522847498;

/** Corners too large for their sides shrink together, as CSS shrinks them. */
function fitted([tl, tr, br, bl]: Radii, width: number, height: number): Radii {
  const share = (side: number, a: number, b: number) => (a + b > side ? side / (a + b) : 1);
  const all = Math.min(
    share(width, tl, tr),
    share(height, tr, br),
    share(width, br, bl),
    share(height, bl, tl),
  );
  return [tl * all, tr * all, br * all, bl * all];
}

/** The box's edge, `past` px outside it, or inside it when negative. Its
 * corners follow the box's own at that distance, down to square, and a square
 * one stays square; those that no longer fit their sides that far in shrink
 * together again. Empty when nothing of the box is left.
 *
 * `asIs` is for the inner edge of a line. A corner that shrinks there comes
 * nearer to the outer edge, and the line thins half way round it. Left as it
 * is, it runs past its side and back, by too little to show.
 *
 * Corners are cubic curves, never arcs: WebKit drops or doubles a pixel where
 * the two arcs of a pill's end meet. */
export function roundedBoxPath(
  box: { x: number; y: number; width: number; height: number },
  radius: CornerRadius | undefined,
  past = 0,
  asIs = false,
): string {
  const [left, top] = [box.x - past, box.y - past];
  const [width, height] = [box.width + 2 * past, box.height + 2 * past];
  const [right, bottom] = [left + width, top + height];
  if (width <= 0 || height <= 0) return "";
  const { tl, tr, br, bl } = radius ?? PILL;
  const at = (r: number) => (r > 0 ? Math.max(0, r + past) : 0);
  const [a, b, c, d] = fitted([tl, tr, br, bl], box.width, box.height);
  const corners: Radii = [at(a), at(b), at(c), at(d)];
  const [nw, ne, se, sw] = asIs ? corners : fitted(corners, width, height);
  const n = (v: number) => Math.round(v * 1000) / 1000;
  const turn = (from: Point, corner: Point, to: Point) => {
    const pulled = (p: Point) => p.map((v, i) => v + (corner[i] - v) * PULL);
    return `C${[...pulled(from), ...pulled(to), ...to].map(n).join(" ")}`;
  };
  return [
    `M${n(left + nw)} ${n(top)}H${n(right - ne)}`,
    ne && turn([right - ne, top], [right, top], [right, top + ne]),
    `V${n(bottom - se)}`,
    se && turn([right, bottom - se], [right, bottom], [right - se, bottom]),
    `H${n(left + sw)}`,
    sw && turn([left + sw, bottom], [left, bottom], [left, bottom - sw]),
    `V${n(top + nw)}`,
    nw && turn([left, top + nw], [left, top], [left + nw, top]),
    "Z",
  ]
    .filter(Boolean)
    .join("");
}
