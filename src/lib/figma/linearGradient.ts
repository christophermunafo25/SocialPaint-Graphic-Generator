// Figma's linear gradients on the renderer's line.
//
// A template's linear gradient is an angle and stops from 0 to 1, and the
// renderer runs it from one edge of what it paints to the other. Figma's
// runs between two handles, which can stop short of the layer's edges or go
// past them, and a third handle can slant its bands of color. So at import
// each stop moves to where Figma's lies on the renderer's line, and a
// gradient that goes on past an edge is cut there, with the color it has at
// that point.
//
// No imports, so the edge functions can carry a byte-identical copy in
// supabase/functions/_shared/linearGradient.ts (linearGradient.test.ts
// compares the two). Change both or neither.

export interface Point {
  x: number;
  y: number;
}

interface Size {
  width: number;
  height: number;
}

/** What the renderer lays a gradient over. */
export interface GradientSurface {
  /** The layer in Figma. Its handles are fractions of this. */
  layer: Size;
  /** The box the renderer's line runs across, in the layer's own px. */
  box: Point & Size;
  /** An SVG shape's gradient turns in its box's own units and not in px
   * (GradientDef in SchemaRenderer.tsx, where gradientCss turns in px). */
  svg?: boolean;
}

export interface GradientStop<Color> {
  position: number;
  color: Color;
}

/** A direction as CSS counts angles: 0 points up, clockwise. */
const angleOf = (x: number, y: number) => ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360;

const round = (v: number, steps: number) => Math.round(v * steps) / steps;

/** Where a gradient starts, in the layer's px, and how much of its line one
 * px covers, across and down. Its bands of color run along the third handle,
 * so the color changes square to that one, wherever the line itself points.
 * Null without a line. */
function paceOf(
  handles: Point[] | undefined,
  { width, height }: Size,
): { start: Point; angle: number; x: number; y: number } | null {
  const [start, end, side] = (handles ?? []).map((h) => ({ x: h.x * width, y: h.y * height }));
  if (!start || !end) return null;
  const along = { x: end.x - start.x, y: end.y - start.y };
  const square = { x: -along.y, y: along.x };
  const slanted = side ? { x: side.x - start.x, y: side.y - start.y } : square;
  const areaTo = (v: Point) => along.x * v.y - along.y * v.x;
  // A third handle on the line itself says nothing about the bands.
  const flat =
    Math.abs(areaTo(slanted)) <=
    1e-6 * Math.hypot(along.x, along.y) * Math.hypot(slanted.x, slanted.y);
  const bands = flat ? square : slanted;
  const area = areaTo(bands);
  if (!area) return null;
  return { start, angle: angleOf(along.x, along.y), x: bands.y / area, y: -bands.x / area };
}

/** The renderer's line over `box`: its angle, and where a stop of Figma's
 * lies on it. */
function lineOver(
  pace: NonNullable<ReturnType<typeof paceOf>>,
  box: GradientSurface["box"],
  svg?: boolean,
): { angle: number; at: (position: number) => number } {
  // How much of Figma's line the box covers, across and down.
  const across = pace.x * box.width;
  const down = pace.y * box.height;
  // CSS makes its line just long enough for the end colors to meet the
  // corners. An SVG shape's is one unit long at any angle. An ellipse never
  // reaches past that, but on a slant the tips of a star and the corners of
  // an icon do, and the color out there stays what it is at the end.
  const covered = svg ? Math.hypot(across, down) : Math.abs(across) + Math.abs(down);
  const middle =
    (box.x + box.width / 2 - pace.start.x) * pace.x +
    (box.y + box.height / 2 - pace.start.y) * pace.y;
  return {
    angle: svg ? angleOf(across, down) : angleOf(pace.x, pace.y),
    at: (position) => 0.5 + (position - middle) / covered,
  };
}

/** The stops from 0 to 1, with one added at an edge the gradient goes on
 * past. */
function cutAtEdges<Color>(
  stops: Array<GradientStop<Color>>,
  mix: (from: Color, to: Color, share: number) => Color,
): Array<GradientStop<Color>> {
  const placed = [...stops].sort((a, b) => a.position - b.position);
  const first = placed[0];
  const last = placed[placed.length - 1];
  const colorAt = (edge: number) => {
    const next = placed.findIndex((s) => s.position > edge);
    if (next === 0) return first.color;
    if (next < 0) return last.color;
    const [from, to] = [placed[next - 1], placed[next]];
    return mix(from.color, to.color, (edge - from.position) / (to.position - from.position));
  };
  const kept = placed
    .map((s) => ({ ...s, position: round(s.position, 10000) }))
    .filter((s) => s.position >= 0 && s.position <= 1);
  // With no stop on the line, the box shows the stretch between two of them,
  // or one flat color.
  const bare = !kept.length;
  const start = bare || (first.position < 0 && kept[0].position > 0);
  const end = bare || (last.position > 1 && kept[kept.length - 1].position < 1);
  const cut = [
    ...(start ? [{ position: 0, color: colorAt(0) }] : []),
    ...kept,
    ...(end ? [{ position: 1, color: colorAt(1) }] : []),
  ];
  // One that only comes up to an edge keeps a single stop, which is no
  // gradient. The whole box has that color.
  return cut.length > 1 ? cut : [0, 1].map((position) => ({ ...cut[0], position }));
}

/** The angle and stops that make the renderer paint a linear gradient as
 * Figma does. Null when Figma's line runs from edge to edge of the layer:
 * that one keeps its own, also where the renderer paints a little less than
 * the layer.
 *
 * `mix` gives the color part of the way from one stop's to the next's. Figma
 * mixes red, green, blue and opacity each on their own. */
export function movedGradient<Color>(
  handles: Point[] | undefined,
  stops: Array<GradientStop<Color>>,
  { layer, box, svg }: GradientSurface,
  mix: (from: Color, to: Color, share: number) => Color,
): { angle: number; stops: Array<GradientStop<Color>> } | null {
  const pace = paceOf(handles, layer);
  if (!pace || !stops.length) return null;
  const own = lineOver(pace, { x: 0, y: 0, ...layer }, svg);
  const turn = Math.abs(((own.angle - pace.angle + 540) % 360) - 180);
  if (Math.abs(own.at(0)) < 0.0005 && Math.abs(own.at(1) - 1) < 0.0005 && turn <= 0.5) return null;
  const line = lineOver(pace, box, svg);
  if (!Number.isFinite(line.at(0)) || !Number.isFinite(line.at(1))) return null;
  return {
    angle: round(line.angle, 100) % 360,
    stops: cutAtEdges(
      stops.map((s) => ({ ...s, position: line.at(s.position) })),
      mix,
    ),
  };
}

/** Where a canvas has to end a gradient's line, in the layer's px, for its
 * bands of color to lie as Figma's do: a canvas draws them square to the
 * line. That is the second handle, unless the third one slants them. */
export function canvasLineEnd(handles: Point[] | undefined, layer: Size): Point {
  const end = {
    x: (handles?.[1]?.x ?? 1) * layer.width,
    y: (handles?.[1]?.y ?? 1) * layer.height,
  };
  const pace = paceOf(handles, layer);
  if (!pace) return end;
  const reach = pace.x ** 2 + pace.y ** 2;
  const square = { x: pace.start.x + pace.x / reach, y: pace.start.y + pace.y / reach };
  return Math.hypot(square.x - end.x, square.y - end.y) < 0.01 ? end : square;
}
