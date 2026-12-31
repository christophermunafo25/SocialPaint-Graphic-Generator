import { afterEach, describe, expect, it, vi } from "vitest";
import type { FigmaLayerUnit } from "../types";
import { composeFigmaBackground } from "./composeLayers";

/** Paint one unit into a background, on a stand-in for its canvas. The canvas
 * is drawn at twice the frame's size. */
async function paintOn(context: object, unit: FigmaLayerUnit): Promise<void> {
  vi.stubGlobal("document", {
    createElement: () => ({
      getContext: () => context,
      toBlob: (done: (png: Blob) => void) => done(new Blob()),
    }),
  });
  await composeFigmaBackground({
    canvasWidth: 1080,
    canvasHeight: 1080,
    units: [unit],
    warnings: [],
  });
}

afterEach(() => vi.unstubAllGlobals());

const gradient: FigmaLayerUnit = {
  kind: "gradient",
  gradientType: "linear",
  x: 30,
  y: 20,
  width: 200,
  height: 100,
  stops: [
    { position: 0, color: "rgba(255, 0, 0, 1.000)" },
    { position: 1, color: "rgba(0, 0, 255, 1.000)" },
  ],
};

/** The line the canvas is given for a gradient with these handles, in px of
 * the frame. */
async function lineOf(...handles: number[][]): Promise<number[]> {
  const lines: number[][] = [];
  const createLinearGradient = (...line: number[]) => {
    lines.push(line);
    return { addColorStop: () => undefined };
  };
  const context = new Proxy(
    { createLinearGradient },
    {
      get: (own, name) => (name in own ? own[name as keyof typeof own] : () => undefined),
      set: () => true,
    },
  );
  await paintOn(context, { ...gradient, handles: handles.map(([x, y]) => ({ x, y })) });
  expect(lines).toHaveLength(1);
  return lines[0].map((v) => v / 2);
}

describe("a linear gradient in the background", () => {
  it("runs from the first handle to the second", async () => {
    expect(await lineOf([0.1, 0.5], [0.6, 0.5], [0.1, 1.5])).toEqual([50, 70, 150, 70]);
    expect(await lineOf([0, 0], [1, 1])).toEqual([30, 20, 230, 120]);
    expect(await lineOf()).toEqual([30, 20, 230, 120]);
  });

  it("turns with the bands of color where the third handle slants them", async () => {
    // 100px right, with bands that lean 100px left on the way down 100px.
    // They lie square to a line that goes down as far as it goes right.
    const [x0, y0, x1, y1] = await lineOf([0, 0], [0.5, 0], [-0.5, 1]);
    expect([x0, y0]).toEqual([30, 20]);
    expect(x1).toBeCloseTo(80, 8);
    expect(y1).toBeCloseTo(70, 8);
  });
});

const outline: FigmaLayerUnit = {
  kind: "stroke",
  x: 100,
  y: 100,
  width: 60,
  height: 40,
  color: "rgba(0, 0, 0, 1)",
  strokeWeight: 2,
};

/** What the canvas is asked to draw for an outline, in its own px. */
async function drawn(over: Partial<FigmaLayerUnit>): Promise<unknown[][]> {
  const calls: unknown[][] = [];
  const note =
    (name: string) =>
    (...args: unknown[]) =>
      void calls.push([name, ...args]);
  const context = {
    save: () => {},
    restore: () => {},
    beginPath: note("path"),
    rect: note("rect"),
    roundRect: note("roundRect"),
    fill: note("fill"),
    stroke: () => calls.push(["stroke", context.lineWidth]),
    lineWidth: 1,
  };
  await paintOn(context, { ...outline, ...over });
  return calls;
}

const round = (v: number) => ({ tl: v, tr: v, br: v, bl: v });

describe("an outline in the background", () => {
  it("is stroked along its path", async () => {
    expect(await drawn({})).toEqual([["path"], ["rect", 200, 200, 120, 80], ["stroke", 4]]);
    expect(await drawn({ cornerRadius: { ...round(5), bl: 0 } })).toEqual([
      ["path"],
      ["roundRect", 200, 200, 120, 80, [10, 10, 10, 0]],
      ["stroke", 4],
    ]);
  });

  it("is a ring where it is more than twice as thick as its corners are round", async () => {
    // Figma's corners are 4 and 20, and the line inside them 12: its path is 6 in.
    const cornerRadius = { tl: -2, tr: 14, br: -2, bl: 0 };
    expect(await drawn({ strokeWeight: 12, cornerRadius })).toEqual([
      ["path"],
      ["roundRect", 188, 188, 144, 104, [8, 40, 8, 0]],
      ["roundRect", 212, 212, 96, 56, [0, 16, 0, 0]],
      ["fill", "evenodd"],
    ]);
    // Thicker than the box is wide, it leaves no hole.
    expect(await drawn({ strokeWeight: 40, cornerRadius: round(-2) })).toEqual([
      ["path"],
      ["roundRect", 160, 160, 200, 160, [36, 36, 36, 36]],
      ["fill", "evenodd"],
    ]);
  });
});
