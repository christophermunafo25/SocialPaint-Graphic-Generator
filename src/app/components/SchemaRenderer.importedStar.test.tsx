// A star from Figma, through the import and the renderer. Its points are
// Figma's, and so is where a gradient on it starts and ends.
import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { TemplateField } from "@/lib/types";
import {
  walk,
  type FigmaNode,
  type SuggestedField,
} from "../../../supabase/functions/_shared/extract.ts";
import { FieldBoxContent } from "./SchemaRenderer";

/** The outline Figma sent for a star 22.7296px wide and tall. */
const SIDE = 22.7296;
const OUTLINE =
  "M11.3648 0L13.9164 7.85288L22.1734 7.85288L15.4933 12.7062L18.0449 20.5591L11.3648 15.7058L4.68474 20.5591L7.23629 12.7062L0.556232 7.85288L8.81324 7.85288L11.3648 0Z";
/** Its five tips and the five points between them, from the top one round, as
 * fractions of the layer. The last is the first again. */
const POINTS = [...OUTLINE.matchAll(/[ML]([\d.]+) ([\d.]+)/g)]
  .slice(0, 10)
  .map(([, x, y]) => ({ x: Number(x) / SIDE, y: Number(y) / SIDE }));

const SIZES = [
  { width: SIDE, height: SIDE },
  { width: 500, height: 500 },
  { width: 640, height: 200 },
];

type Size = (typeof SIZES)[number];

/** The star as an import lands it. */
function imported({ width, height }: Size, fills?: FigmaNode["fills"]): SuggestedField {
  const path = POINTS.map((p, i) => `${i ? "L" : "M"}${p.x * width} ${p.y * height}`).join("");
  const out: SuggestedField[] = [];
  const star: FigmaNode = {
    id: "1:1",
    name: "Star",
    type: "STAR",
    absoluteBoundingBox: { x: 180, y: 320, width, height },
    fills: fills ?? [{ type: "SOLID", color: { r: 1, g: 0.8, b: 0 } }],
    fillGeometry: [{ path: `${path}Z` }],
  };
  walk(star, { x: 100, y: 200, width: 1080, height: 1080 }, out, [], new Set(), new Set());
  expect(out).toMatchObject([{ type: "shape", shape: "star" }]);
  return out[0];
}

describe("a star from Figma", () => {
  it.each(SIZES)("is drawn on Figma's outline at $width by $height", (size) => {
    const { container } = render(
      <FieldBoxContent
        field={{ ...imported(size), zIndex: 1 } as TemplateField}
        value={undefined}
        brandKit={null}
      />,
    );
    const drawn = container.querySelector("polygon")!.getAttribute("points")!.split(" ");
    const furthest = drawn.map((point, i) => {
      const [x, y] = point.split(",").map(Number);
      return Math.hypot(x - POINTS[i].x * size.width, y - POINTS[i].y * size.height);
    });
    expect(furthest).toHaveLength(10);
    expect(Math.max(...furthest)).toBeLessThan(0.01);
  });

  it.each(SIZES)("keeps a gradient that runs from tip to tip at $width by $height", (size) => {
    const xs = POINTS.map((p) => p.x);
    const [left, right, foot] = [
      Math.min(...xs),
      Math.max(...xs),
      Math.max(...POINTS.map((p) => p.y)),
    ];
    const lines = [
      {
        angle: 90,
        handles: [
          { x: left, y: 0.5 },
          { x: right, y: 0.5 },
        ],
      },
      {
        angle: 180,
        handles: [
          { x: 0.5, y: 0 },
          { x: 0.5, y: foot },
        ],
      },
    ];
    for (const { angle, handles } of lines) {
      const { textGradient } = imported(size, [
        {
          type: "GRADIENT_LINEAR",
          gradientHandlePositions: handles,
          gradientStops: [
            { position: 0, color: { r: 1, g: 0, b: 0 } },
            { position: 1, color: { r: 0, g: 0, b: 1 } },
          ],
        },
      ]);
      expect(textGradient?.angle).toBe(angle);
      expect(textGradient?.stops.map((stop) => stop.position)).toEqual([
        expect.closeTo(0, 4),
        expect.closeTo(1, 4),
      ]);
    }
  });
});
