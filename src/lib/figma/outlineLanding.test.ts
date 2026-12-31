// An outline with no fill, from Figma's tree to what lands, through both
// halves of an import: over a photo, painted into the background, and pasted
// on its own. Whatever its weight, its side and its corners, it lands on the
// pixels Figma draws it on.
import { describe, expect, it } from "vitest";
import type { FigmaNode } from "../../../supabase/functions/_shared/extract.ts";
import {
  decomposeFrame,
  pruneTree,
  type LayerNode,
} from "../../../supabase/functions/_shared/figmaLayers.ts";
import { importFrame } from "../../../supabase/functions/_shared/importFrame.ts";
import type { FigmaLayerUnit, TemplateField } from "../types";
import { assembleElementFields, mergeOverlayFields } from "./overlayFields";

const solid = (v: number) => [{ type: "SOLID", color: { r: v, g: v, b: v, a: 1 } }];
/** Where the frame sits on Figma's page. */
const PAGE = { x: 4000.5, y: -2000 };

interface Outline {
  weight: number;
  align: "INSIDE" | "CENTER" | "OUTSIDE";
  /** From the top left, clockwise. */
  corners: number[];
  /** Past the whole pixel, both ways. */
  at: number;
  /** Degrees clockwise. */
  turn: number;
}

/** Every weight, side, corner and place an outline can have here. */
const OUTLINES: Outline[] = [0.5, 1, 1.5, 2, 2.5, 3, 12, 24].flatMap((weight) =>
  (["INSIDE", "CENTER", "OUTSIDE"] as const).flatMap((align) =>
    [
      [0, 0, 0, 0],
      [6, 6, 6, 6],
      [20, 20, 20, 20],
      [20, 0, 6, 0],
    ].flatMap((corners) =>
      [0, 0.25, 0.5].flatMap((at) => [0, 30].map((turn) => ({ weight, align, corners, at, turn }))),
    ),
  ),
);

const SIZE = { x: 300, y: 200 };

/** The outline as a frame with one small layer in it, which lifts and leaves
 * the outline behind. */
function outlined(o: Outline, extra: Partial<FigmaNode> = {}): FigmaNode {
  const t = (o.turn * Math.PI) / 180;
  const [cos, sin] = [Math.cos(t), Math.sin(t)];
  const width = SIZE.x * cos + SIZE.y * sin;
  const height = SIZE.x * sin + SIZE.y * cos;
  const middle = { x: PAGE.x + 400 + o.at, y: PAGE.y + 300 + o.at };
  return {
    id: "1:3",
    name: "Outline",
    type: "FRAME",
    size: SIZE,
    relativeTransform: [
      [cos, -sin, 0],
      [sin, cos, 0],
    ],
    absoluteBoundingBox: {
      x: middle.x - width / 2,
      y: middle.y - height / 2,
      width,
      height,
    },
    fills: [],
    strokes: solid(0),
    strokeWeight: o.weight,
    strokeAlign: o.align,
    rectangleCornerRadii: o.corners,
    children: [
      {
        id: "1:4",
        name: "Chip",
        type: "RECTANGLE",
        absoluteBoundingBox: { x: middle.x - 20, y: middle.y - 10, width: 40, height: 20 },
        fills: solid(1),
      },
    ],
    ...extra,
  };
}

/** The outer edge Figma draws: its top left, its size, its turn, its weight,
 * which is never under 1px here, and its corners. A square one stays square
 * however far out the edge is. */
function drawn({ weight, align, corners, at, turn }: Outline): number[] {
  const past = { INSIDE: 0, CENTER: weight / 2, OUTSIDE: weight }[align];
  return [
    400 + at - SIZE.x / 2 - past,
    300 + at - SIZE.y / 2 - past,
    SIZE.x + past * 2,
    SIZE.y + past * 2,
    turn,
    Math.max(1, weight),
    ...corners.map((v) => v && v + past),
  ];
}

const around = (r?: TemplateField["cornerRadius"]) =>
  (["tl", "tr", "br", "bl"] as const).map((k) => r?.[k] ?? 0);
const edgeOf = (f: TemplateField): number[] => [
  f.x,
  f.y,
  f.width,
  f.height,
  f.rotation ?? 0,
  f.strokeWidthPx!,
  ...around(f.cornerRadius),
];

/** The outlines that don't land within a hundredth of a pixel. */
const astray = (landed: (o: Outline) => number[]) =>
  OUTLINES.filter((o) => {
    const [at, figma] = [landed(o), drawn(o)];
    return at.length !== figma.length || !at.every((v, i) => Math.abs(v - figma[i]) < 0.0101);
  });

const post = (children: FigmaNode[]): FigmaNode => ({
  id: "0:1",
  name: "Post",
  type: "FRAME",
  absoluteBoundingBox: { ...PAGE, width: 1080, height: 1080 },
  fills: solid(1),
  children,
});
const PHOTO: FigmaNode = {
  id: "1:2",
  name: "Photo",
  type: "RECTANGLE",
  absoluteBoundingBox: { x: PAGE.x + 100, y: PAGE.y + 100, width: 600, height: 400 },
  fills: [{ type: "IMAGE", imageRef: "photo", scaleMode: "FILL" }],
};

/** A frame's elements, and what is left for its background. */
function imported(root: FigmaNode) {
  const fields = importFrame(root).fields as TemplateField[];
  fields.forEach((f, i) => (f.zIndex = i));
  // The browser gets the tree back without the paths, as here.
  const { units } = decomposeFrame(
    pruneTree(root as LayerNode),
    fields.map((f) => f.sourceNodeId!),
  );
  return { all: mergeOverlayFields(units as FigmaLayerUnit[], fields, fields), units };
}

describe("an outline with no fill", () => {
  it("lands over a photo where Figma draws it", () => {
    expect(OUTLINES).toHaveLength(576);
    expect(
      astray((o) => {
        const { all } = imported(post([PHOTO, outlined(o)]));
        const lines = all.filter((f) => f.strokeColor);
        expect(lines).toHaveLength(1);
        return edgeOf(lines[0]);
      }),
    ).toEqual([]);
  });

  it("is painted into the background where Figma draws it", () => {
    expect(
      astray((o) => {
        const { all, units } = imported(post([outlined(o)]));
        expect(all.some((f) => f.strokeColor)).toBe(false);
        const u = units.find((unit) => unit.kind === "stroke")!;
        const half = u.strokeWeight! / 2;
        return [
          u.x - half,
          u.y - half,
          u.width + half * 2,
          u.height + half * 2,
          u.rotation ?? 0,
          Math.max(1, u.strokeWeight!),
          ...around(u.cornerRadius).map((v) => v && v + half),
        ];
      }),
    ).toEqual([]);
  });

  it("keeps its size, corners and weight when it is pasted on its own", () => {
    expect(
      astray((o) => {
        const pasted = outlined(o);
        const { fields, leftover } = importFrame(pasted, "elements");
        const box = pasted.absoluteBoundingBox!;
        const landed = assembleElementFields(
          {
            elementWidth: box.width,
            elementHeight: box.height,
            fields: fields as TemplateField[],
            units: leftover!.units as FigmaLayerUnit[],
          },
          { x: 500, y: 500 },
          [],
          { width: 1080, height: 1080 },
        );
        const line = landed.find((f) => f.strokeColor)!;
        const chip = landed.find((f) => f.label === "Chip")!;
        const [, , ...rest] = edgeOf(line);
        // The paste drops the layer on whole pixels, so its place is read
        // against the layer inside it.
        const [dx, dy] = [chip.x - (380 + o.at), chip.y - (290 + o.at)];
        return [line.x - dx, line.y - dy, ...rest];
      }),
    ).toEqual([]);
  });

  it("sits on the edge of a fill that lands with it", () => {
    for (const at of [0, 0.25, 0.5]) {
      const o: Outline = { weight: 1.5, align: "INSIDE", corners: [20, 0, 6, 0], at, turn: 0 };
      // Two fills are more than one shape holds, so both land on their own.
      const { all } = imported(
        post([PHOTO, outlined(o, { fills: [...solid(0.5), ...solid(0.7)] })]),
      );
      const [under, over, line] = all.slice(-3);
      expect([under, over].map((f) => f.colorHex)).toEqual(["#808080", "#B3B3B3"]);
      expect(line.strokeWidthPx).toBe(1.5);
      expect(edgeOf({ ...over, strokeWidthPx: 1.5 })).toEqual(edgeOf(line));
    }
  });

  it("is saved to a hundredth of a pixel", () => {
    // Figma's numbers are 32-bit, so 1.2 comes as 1.2000000476837158.
    const long = Math.fround(1.2);
    const corners = [20 + long, 20 + long, 20 + long, 20 + long];
    const o: Outline = { weight: long, align: "OUTSIDE", corners, at: long, turn: 0 };
    const { all } = imported(post([PHOTO, outlined(o)]));
    expect(edgeOf(all.find((f) => f.strokeColor)!)).toEqual([
      250, 200, 302.4, 202.4, 0, 1.2, 22.4, 22.4, 22.4, 22.4,
    ]);
  });
});
