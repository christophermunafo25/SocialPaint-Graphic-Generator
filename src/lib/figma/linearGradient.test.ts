import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { canvasLineEnd, movedGradient, type GradientSurface, type Point } from "./linearGradient";

const at = (x: number, y: number): Point => ({ x, y });
const mix = (from: number, to: number, share: number) => from + (to - from) * share;

/** The whole of a layer, as gradientCss runs over it. */
const over = (width: number, height: number): GradientSurface => ({
  layer: { width, height },
  box: { x: 0, y: 0, width, height },
});
const square = over(100, 100);

/** A gradient from 0 to 100, so a color says how far along it is. */
const FADE = [
  { position: 0, color: 0 },
  { position: 1, color: 100 },
];
/** From left to right, between two shares of the layer's width. */
const across = (from: number, to: number) => [at(from, 0.5), at(to, 0.5)];

const stopsOf = (handles: Point[], stops = FADE, surface = square) =>
  movedGradient(handles, stops, surface, mix)?.stops.map((s) => [s.position, s.color]);

describe("the edge functions' copy", () => {
  it("is the same file", () => {
    const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)));
    const copy = read("../../../supabase/functions/_shared/linearGradient.ts");
    expect(copy.equals(read("./linearGradient.ts"))).toBe(true);
  });
});

describe("movedGradient", () => {
  it("has nothing to move where the line runs from edge to edge", () => {
    expect(movedGradient(across(0, 1), FADE, square, mix)).toBeNull();
    // From corner to corner, which is where CSS starts and ends a slanted one.
    expect(movedGradient([at(0, 0), at(1, 1)], FADE, square, mix)).toBeNull();
    // Figma's numbers are off by a hair: these are from a real answer.
    const real = [at(0.5, -3.0616171314629196e-17), at(0.5, 0.9999999999999999), at(0, 0)];
    expect(movedGradient(real, FADE, over(640, 360), mix)).toBeNull();
    // Straight up, but for a hair to the left that its bands don't lean.
    const up = [at(0.5, 1), at(0.4999999, 0), at(1, 1)];
    expect(movedGradient(up, FADE, square, mix)).toBeNull();
  });

  it("leaves a line alone that is a hair off the edges, and no more than that", () => {
    expect(movedGradient(across(0.0004, 0.9996), FADE, square, mix)).toBeNull();
    expect(stopsOf(across(0.002, 1))).toEqual([
      [0.002, 0],
      [1, 100],
    ]);
    expect(stopsOf(across(0, 0.998))).toEqual([
      [0, 0],
      [0.998, 100],
    ]);
    // From corner to corner, with its bands square to another angle than the
    // line's own 135 degrees.
    const turned = (angle: number) => {
      const turn = (angle * Math.PI) / 180;
      const bands = at(Math.cos(turn), Math.sin(turn));
      return movedGradient([at(0, 0), at(1, 1), bands], FADE, square, mix);
    };
    expect(turned(135.4)).toBeNull();
    expect(turned(136)).toEqual({ angle: 136, stops: FADE });
  });

  it("has nothing to move without a line", () => {
    expect(movedGradient(undefined, FADE, square, mix)).toBeNull();
    expect(movedGradient([at(0.2, 0.5)], FADE, square, mix)).toBeNull();
    expect(movedGradient([at(0.2, 0.5), at(0.2, 0.5)], FADE, square, mix)).toBeNull();
    expect(movedGradient(across(0.2, 0.8), [], square, mix)).toBeNull();
    expect(movedGradient(across(0.2, 0.8), FADE, over(0, 0), mix)).toBeNull();
  });

  it("has nothing to move over a box with no width, as when its border fills it", () => {
    const filled = { ...square, box: { x: 50, y: 0, width: 0, height: 100 } };
    expect(movedGradient(across(0.2, 0.8), FADE, filled, mix)).toBeNull();
  });

  it("brings the stops in where the line stops short of the edges", () => {
    expect(movedGradient(across(0.2, 0.7), FADE, square, mix)).toEqual({
      angle: 90,
      stops: [
        { position: 0.2, color: 0 },
        { position: 0.7, color: 100 },
      ],
    });
    // Where it reaches one of them, only the other end moves.
    expect(stopsOf(across(0, 0.7))).toEqual([
      [0, 0],
      [0.7, 100],
    ]);
    expect(stopsOf(across(0.2, 1))).toEqual([
      [0.2, 0],
      [1, 100],
    ]);
  });

  it("cuts it at an edge it goes on past, in the color it has there", () => {
    expect(stopsOf(across(-0.5, 1.5))).toEqual([
      [0, 25],
      [1, 75],
    ]);
    // Only at the edge it goes past.
    expect(stopsOf(across(0.5, 1.5))).toEqual([
      [0.5, 0],
      [1, 50],
    ]);
    // Between the stops on each side of the edge, with the rest kept.
    const three = [FADE[0], { position: 0.5, color: 80 }, FADE[1]];
    expect(stopsOf(across(-0.25, 0.75), three)).toEqual([
      [0, 40],
      [0.25, 80],
      [0.75, 100],
    ]);
  });

  it("shows the stretch between two stops where neither is in the layer", () => {
    expect(stopsOf(across(-2, 3))).toEqual([
      [0, 40],
      [1, 60],
    ]);
  });

  it("is one flat color where the whole line is to one side", () => {
    expect(stopsOf(across(1.2, 2))).toEqual([
      [0, 0],
      [1, 0],
    ]);
    expect(stopsOf(across(-2, -1))).toEqual([
      [0, 100],
      [1, 100],
    ]);
    // Up against the layer too, where one of its stops lies on the edge. A
    // gradient with a single stop is none: Generate drops it.
    expect(stopsOf(across(1, 2))).toEqual([
      [0, 0],
      [1, 0],
    ]);
    expect(stopsOf(across(-1, 0.00004))).toEqual([
      [0, 100],
      [1, 100],
    ]);
  });

  it("keeps a stop that lands on an edge, and adds none beside it", () => {
    const hard = [FADE[0], { position: 0.5, color: 30 }, { position: 0.5, color: 60 }, FADE[1]];
    expect(stopsOf(across(-1, 1), hard)).toEqual([
      [0, 30],
      [0, 60],
      [1, 100],
    ]);
    expect(stopsOf(across(0, 2), hard)).toEqual([
      [0, 0],
      [1, 30],
      [1, 60],
    ]);
  });

  it("takes stops in any order", () => {
    expect(stopsOf(across(0.2, 0.7), [...FADE].reverse())).toEqual([
      [0.2, 0],
      [0.7, 100],
    ]);
  });

  it("turns with the bands, which the third handle slants", () => {
    // The line points right. Its bands lean 45 degrees to the left on the way
    // down, so the color changes down and to the right.
    const slanted = [at(0, 0), at(1, 0), at(-1, 1)];
    expect(movedGradient(slanted, FADE, square, mix)).toEqual({
      angle: 135,
      stops: [
        { position: 0, color: 0 },
        { position: 0.5, color: 100 },
      ],
    });
    // From corner to corner its stops stay, and only the angle is the bands'.
    expect(movedGradient([at(0, 0), at(1, 1), at(1, 0)], FADE, square, mix)).toEqual({
      angle: 180,
      stops: FADE,
    });
    // One on the line itself slants nothing.
    const flat = [at(0.2, 0.5), at(0.7, 0.5), at(0.4, 0.5)];
    expect(stopsOf(flat)).toEqual(stopsOf(across(0.2, 0.7)));
  });

  it("turns an SVG shape's in the box's own units", () => {
    // Down and to the right at 45 degrees, on a box twice as wide as it is
    // tall. In that box's units the line covers twice as much down as across.
    const line = [at(0, 0), at(0.5, 1)];
    const wide = over(200, 100);
    expect(movedGradient(line, FADE, wide, mix)).toMatchObject({ angle: 135 });
    expect(movedGradient(line, FADE, { ...wide, svg: true }, mix)).toMatchObject({
      angle: 116.57,
    });
  });

  it("ends an SVG shape's one unit apart at any angle, short of the corners", () => {
    const ends = { ...square, svg: true };
    const half = Math.SQRT1_2 / 2;
    const unit = [at(0.5 - half, 0.5 - half), at(0.5 + half, 0.5 + half)];
    expect(movedGradient(unit, FADE, ends, mix)).toBeNull();
    const [start, end] = movedGradient([at(0, 0), at(1, 1)], FADE, ends, mix)!.stops;
    expect([start.position, end.position]).toEqual([0, 1]);
    expect(start.color).toBeCloseTo(50 - 50 * Math.SQRT1_2, 8);
    expect(end.color).toBeCloseTo(50 + 50 * Math.SQRT1_2, 8);
  });

  it("counts an angle that rounds to a whole turn as none", () => {
    const up = [at(0.5, 0.8), at(0.49999, 0.2)];
    expect(movedGradient(up, FADE, square, mix)).toMatchObject({ angle: 0 });
  });

  it("measures from what the renderer lays the gradient over", () => {
    // The left half of the layer, which a line over it all has half its way in.
    const half = { layer: { width: 100, height: 100 }, box: { x: 0, y: 0, width: 50, height: 50 } };
    expect(stopsOf(across(0.1, 0.9), FADE, half)).toEqual([
      [0.2, 0],
      [1, 50],
    ]);
  });
});

describe("canvasLineEnd", () => {
  const layer = { width: 200, height: 100 };

  it("is the second handle", () => {
    expect(canvasLineEnd([at(0.1, 0.2), at(0.7, 0.9)], layer)).toEqual({ x: 0.7 * 200, y: 90 });
    // A third one square to the line, 100px from the first like the second.
    expect(canvasLineEnd([at(0, 0), at(0.5, 0), at(0, 1)], layer)).toEqual(at(100, 0));
    expect(canvasLineEnd(undefined, layer)).toEqual(at(200, 100));
    // With the first handle in the same place there is no line to turn.
    expect(canvasLineEnd([at(0.5, 0.5), at(0.5, 0.5)], layer)).toEqual(at(100, 50));
  });

  it("is where the last band crosses a line square to it, when the third handle slants them", () => {
    const end = canvasLineEnd([at(0, 0), at(0.5, 0), at(-0.5, 1)], layer);
    expect(end.x).toBeCloseTo(50, 10);
    expect(end.y).toBeCloseTo(50, 10);
  });
});
