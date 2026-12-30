import { afterEach, describe, expect, it, vi } from "vitest";
import type { FigmaLayerUnit } from "../types";
import { composeFigmaBackground } from "./composeLayers";

const unit: FigmaLayerUnit = {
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
 * the frame. The canvas is drawn at twice that. */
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
  vi.stubGlobal("document", {
    createElement: () => ({
      getContext: () => context,
      toBlob: (done: (png: Blob) => void) => done(new Blob()),
    }),
  });
  await composeFigmaBackground({
    canvasWidth: 1080,
    canvasHeight: 1080,
    units: [{ ...unit, handles: handles.map(([x, y]) => ({ x, y })) }],
    warnings: [],
  });
  expect(lines).toHaveLength(1);
  return lines[0].map((v) => v / 2);
}

afterEach(() => vi.unstubAllGlobals());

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
