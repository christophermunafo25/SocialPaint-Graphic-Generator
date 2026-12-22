// Node trees for the auto layout import tests (auto layout, Phase 2): CJ's
// two pills from test/fidelity/fixtures/pill-row, with the row around them
// rebuilt as horizontal auto layout (in his file it isn't), plus the small
// builders the tests compose variants from. Geometry and type are the saved
// tree's; the copy is the row's own.

import type { FigmaNode } from "./extract.ts";

export const FRAME_X = 6355;
export const FRAME_Y = 3033;

const IDENTITY = [
  [1, 0, 0],
  [0, 1, 0],
];

const solid = (r: number, g: number, b: number) => ({
  type: "SOLID",
  color: { r, g, b, a: 1 },
});

/** A box in canvas coordinates (relative to the imported frame). */
export const at = (x: number, y: number, width: number, height: number) => ({
  absoluteBoundingBox: { x: FRAME_X + x, y: FRAME_Y + y, width, height },
  size: { x: width, y: height },
  relativeTransform: IDENTITY,
});

/** A text layer set like the row's pills (Inter Tight 32/40). */
export function text(
  id: string,
  characters: string,
  x: number,
  y: number,
  width: number,
  height: number,
  textAutoResize?: string,
): FigmaNode {
  return {
    id,
    name: "Details",
    type: "TEXT",
    characters,
    fills: [solid(0.067, 0.114, 0.106)],
    ...at(x, y, width, height),
    layoutSizingHorizontal: textAutoResize === "WIDTH_AND_HEIGHT" ? "HUG" : "FIXED",
    layoutSizingVertical: textAutoResize ? "HUG" : "FIXED",
    style: {
      fontFamily: "Inter Tight",
      fontWeight: 400,
      fontSize: 32,
      lineHeightPx: 40,
      letterSpacing: 0,
      textAlignHorizontal: "LEFT",
      textAlignVertical: "TOP",
      ...(textAutoResize ? { textAutoResize } : {}),
    },
    effects: [],
  };
}

/** A pill: a filled, rounded auto layout frame around one text. */
export function pill(
  id: string,
  copy: string,
  x: number,
  width: number,
  textWidth: number,
  y = 107,
): FigmaNode {
  return {
    id,
    name: `Pill ${copy}`,
    type: "FRAME",
    fills: [solid(0.949, 0.953, 0.941)],
    cornerRadius: 100,
    layoutMode: "VERTICAL",
    primaryAxisAlignItems: "CENTER",
    counterAxisAlignItems: "CENTER",
    primaryAxisSizingMode: "FIXED",
    counterAxisSizingMode: "FIXED",
    paddingLeft: 15,
    itemSpacing: 10,
    layoutSizingHorizontal: "FIXED",
    layoutSizingVertical: "FIXED",
    ...at(x, y, width, 54),
    effects: [],
    children: [
      text(`${id}t`, copy, x + (width - textWidth) / 2, y + 7, textWidth, 40, "WIDTH_AND_HEIGHT"),
    ],
  };
}

/** A horizontal auto layout frame with no paint of its own. */
export function row(
  id: string,
  children: FigmaNode[],
  box: [number, number, number, number],
  props: Partial<FigmaNode> = {},
): FigmaNode {
  return {
    id,
    name: `Row ${id}`,
    type: "FRAME",
    fills: [],
    layoutMode: "HORIZONTAL",
    primaryAxisAlignItems: "MIN",
    counterAxisAlignItems: "CENTER",
    itemSpacing: 12,
    layoutSizingHorizontal: "HUG",
    layoutSizingVertical: "HUG",
    constraints: { horizontal: "LEFT", vertical: "TOP" },
    ...at(...box),
    effects: [],
    children,
    ...props,
  };
}

/** The imported frame: 953 x 267, white, holding `children`. */
export function canvas(children: FigmaNode[]): FigmaNode {
  return {
    id: "1:1",
    name: "Base",
    type: "FRAME",
    fills: [solid(1, 1, 1)],
    ...at(0, 0, 953, 267),
    effects: [],
    children,
  };
}

/** CJ's row as auto layout: "Full Time" (186 wide) then "Chicago/Remote"
 * (296 wide), 12 apart, starting 123 from the frame's left. Figma lists
 * the second pill first, as the saved tree does. */
export function pillRow(props: Partial<FigmaNode> = {}): FigmaNode {
  return canvas([
    row(
      "2:1",
      [pill("3:2", "Chicago/Remote", 321, 296, 231), pill("3:1", "Full Time", 123, 186, 122)],
      [123, 107, 494, 54],
      props,
    ),
  ]);
}
