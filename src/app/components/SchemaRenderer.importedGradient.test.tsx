// A linear gradient from Figma, through the import and the renderer. Figma
// says where its line runs with three handles; the renderer says it with an
// angle and stops, from edge to edge of what it paints. The two have to come
// out the same color all over the layer.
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

interface Point {
  x: number;
  y: number;
}
interface Box extends Point {
  width: number;
  height: number;
}
type Color = number[];
type Stop = { position: number; color: Color };
/** The color at a point, or null where nothing is painted or claimed. */
type Paint = (p: Point) => Color | null;

const FRAME = { x: 100, y: 200, width: 1080, height: 1080 };
/** Where every layer here sits in the frame. */
const AT = { x: 80, y: 120 };

/** Uneven, so a stop out of place shows. */
const STOPS = [
  { position: 0, color: { r: 0.1, g: 0.9, b: 0.4 } },
  { position: 0.35, color: { r: 0.95, g: 0.2, b: 0.1 } },
  { position: 1, color: { r: 0.05, g: 0.1, b: 0.8 } },
];

/** The color at a place on a gradient's line, each channel mixed on its own. */
function colorAt(stops: Stop[], at: number): Color {
  const next = stops.findIndex((s) => s.position > at);
  if (next === 0) return stops[0].color;
  if (next < 0) return stops[stops.length - 1].color;
  const [from, to] = [stops[next - 1], stops[next]];
  const share = (at - from.position) / (to.position - from.position);
  return from.color.map((c, i) => c + (to.color[i] - c) * share);
}

/** Figma's color at a point of the layer: how far along the line it lies when
 * the way there is split between the line and the third handle. */
function inFigma(handles: Point[], size: { width: number; height: number }): Paint {
  const [start, end, side] = handles.map((h) => ({ x: h.x * size.width, y: h.y * size.height }));
  const along = { x: end.x - start.x, y: end.y - start.y };
  const across = { x: side.x - start.x, y: side.y - start.y };
  const whole = along.x * across.y - along.y * across.x;
  const stops = STOPS.map((s) => ({
    position: s.position,
    color: [s.color.r, s.color.g, s.color.b].map((c) => c * 255),
  }));
  return (p) => colorAt(stops, ((p.x - start.x) * across.y - (p.y - start.y) * across.x) / whole);
}

const hex = (color: string): Color =>
  (color.match(/[0-9a-f]{2}/gi) ?? []).map((pair) => parseInt(pair, 16));

/** The color of a CSS linear gradient `boxes` times the size of `box` and
 * centered on it. */
function inCss(css: string, box: Box, boxes = 1): Paint {
  const [, degrees] = /linear-gradient\(([\d.]+)deg/.exec(css)!;
  const angle = (Number(degrees) * Math.PI) / 180;
  const way = { x: Math.sin(angle), y: -Math.cos(angle) };
  const length = boxes * (Math.abs(way.x) * box.width + Math.abs(way.y) * box.height);
  const stops = [...css.matchAll(/(#[0-9a-f]{6}) ([-\d.]+)%/gi)].map(([, color, at]) => ({
    position: Number(at) / 100,
    color: hex(color),
  }));
  return (p) => {
    const from = { x: p.x - box.x - box.width / 2, y: p.y - box.y - box.height / 2 };
    return colorAt(stops, 0.5 + (from.x * way.x + from.y * way.y) / length);
  };
}

/** The box of the shape an SVG paints its gradient into. */
function filledBox(shape: Element): Box {
  const [x, y, width, height, cx, cy, rx, ry] = "x y width height cx cy rx ry"
    .split(" ")
    .map((name) => Number(shape.getAttribute(name)));
  if (shape.tagName === "ellipse") return { x: cx - rx, y: cy - ry, width: rx * 2, height: ry * 2 };
  if (shape.tagName === "rect") return { x, y, width, height };
  const corners = shape
    .getAttribute("points")!
    .split(" ")
    .map((corner) => corner.split(",").map(Number));
  const [left, top] = [0, 1].map((i) => Math.min(...corners.map((c) => c[i])));
  const [right, bottom] = [0, 1].map((i) => Math.max(...corners.map((c) => c[i])));
  return { x: left, y: top, width: right - left, height: bottom - top };
}

const stopsOf = (gradient: Element): Stop[] =>
  [...gradient.querySelectorAll("stop")].map((s) => ({
    position: parseFloat(s.getAttribute("offset")!) / 100,
    color: hex(s.getAttribute("stop-color")!),
  }));

/** The color of an SVG gradient, whose line is one unit of its shape's box
 * long at any angle. That is as far as an ellipse reaches. On a slant, the
 * tips of a star and the corners of an icon lie past its ends, where the
 * color stays what it is there and no stop can say more. */
function inSvg(svg: Element, offset: Point): Paint {
  const shape = svg.querySelector('[fill^="url("]')!;
  const box = filledBox(shape);
  const gradient = svg.querySelector("linearGradient")!;
  const turn = /rotate\(([-\d.]+), 0.5, 0.5\)/.exec(gradient.getAttribute("gradientTransform")!)!;
  const angle = (Number(turn[1]) * Math.PI) / 180;
  const stops = stopsOf(gradient);
  return (p) => {
    const x = (p.x - offset.x - box.x) / box.width - 0.5;
    const y = (p.y - offset.y - box.y) / box.height - 0.5;
    const along = x * Math.cos(angle) + y * Math.sin(angle);
    const outside = shape.tagName === "ellipse" ? Math.hypot(x, y) > 0.5 : Math.abs(along) > 0.5;
    return outside ? null : colorAt(stops, 0.5 + along);
  };
}

/** The color of a gradient an SVG lays over a box in its own px, along a line
 * from one point to another. */
function inOwnPx(svg: SVGElement, box: Box): Paint {
  const gradient = svg.querySelector("linearGradient")!;
  const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map((end) =>
    Number(gradient.getAttribute(end)),
  );
  const from = {
    x: box.x + parseFloat(svg.style.left) + x1,
    y: box.y + parseFloat(svg.style.top) + y1,
  };
  const way = { x: x2 - x1, y: y2 - y1 };
  const stops = stopsOf(gradient);
  return (p) =>
    colorAt(
      stops,
      ((p.x - from.x) * way.x + (p.y - from.y) * way.y) / (way.x * way.x + way.y * way.y),
    );
}

interface Kind {
  size: { width: number; height: number };
  node: Partial<FigmaNode>;
  /** The words of a text, as a browser lays them out: how wide the longest
   * line is, and how many there are. */
  words?: { width: number; lines: number };
  /** The room a filled box leaves round the layer. The two land as one text. */
  boxed?: Point;
}

const LINE = 60;
const TYPE = { fontFamily: "Inter", fontSize: 50, lineHeightPx: LINE, textAlignVertical: "TOP" };
const CAPITALS = 36;
const words = (width: number, lines = 1) => ({ width, lines });
const BORDER: Partial<FigmaNode> = {
  strokes: [{ type: "SOLID", color: { r: 0, g: 0, b: 0 } }],
  strokeWeight: 6,
  strokeAlign: "INSIDE",
};
/** What the words of a text paint, inside the layer. */
const ink = (x: number, y: number, width: number, height: number) => ({
  absoluteRenderBounds: { x: FRAME.x + AT.x + x, y: FRAME.y + AT.y + y, width, height },
});

const STAR =
  "M100 0L122.4514 34.5492L195.1057 34.5492L136.3271 55.9017L158.7785 90.4508L100 69.0983L41.2215 90.4508L63.6729 55.9017L4.8943 34.5492L77.5486 34.5492L100 0Z";

const KINDS: Record<string, Kind> = {
  "a box": { size: { width: 400, height: 160 }, node: { type: "RECTANGLE" } },
  "a box with a border": {
    size: { width: 60, height: 40 },
    node: { type: "RECTANGLE", ...BORDER },
  },
  "a box with a border around it": {
    size: { width: 60, height: 40 },
    node: { type: "RECTANGLE", ...BORDER, strokeAlign: "OUTSIDE" },
  },
  "a box with a border of 1.5px": {
    size: { width: 60, height: 40 },
    node: { type: "RECTANGLE", ...BORDER, strokeWeight: 1.5 },
  },
  "a box with a border of 1.5px around it": {
    size: { width: 60, height: 40 },
    node: { type: "RECTANGLE", ...BORDER, strokeWeight: 1.5, strokeAlign: "OUTSIDE" },
  },
  "a line of 1.5px": { size: { width: 300, height: 1.5 }, node: { type: "RECTANGLE" } },
  "an upright line of 1.5px": { size: { width: 1.5, height: 300 }, node: { type: "RECTANGLE" } },
  "a frame with a border behind other layers": {
    size: { width: 300, height: 500 },
    node: {
      type: "FRAME",
      ...BORDER,
      children: [
        {
          id: "1:2",
          name: "Label",
          type: "TEXT",
          characters: "Label",
          absoluteBoundingBox: { x: 200, y: 340, width: 90, height: LINE },
          style: TYPE,
          fills: [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }],
        },
      ],
    },
  },
  "an ellipse": { size: { width: 400, height: 160 }, node: { type: "ELLIPSE" } },
  "a circle": { size: { width: 200, height: 200 }, node: { type: "ELLIPSE" } },
  "a star": {
    size: { width: 200, height: 100 },
    node: { type: "STAR", fillGeometry: [{ path: STAR }] },
  },
  "an icon": {
    size: { width: 24, height: 32 },
    node: { type: "VECTOR", fillGeometry: [{ path: "M0 0L24 0L24 32L0 20Z" }] },
  },
  "a text as wide as its words": {
    size: { width: 430, height: LINE },
    node: {
      type: "TEXT",
      characters: "Evangeline",
      style: { ...TYPE, textAutoResize: "WIDTH_AND_HEIGHT" },
      // Swashes that reach past the layer make it no larger.
      ...ink(-20, -30, 470, 120),
    },
    words: words(430),
  },
  "a text on two lines": {
    size: { width: 430, height: LINE * 2 },
    node: {
      type: "TEXT",
      characters: "Evangeline\nand Theodora",
      style: { ...TYPE, textAutoResize: "WIDTH_AND_HEIGHT" },
    },
    words: words(430, 2),
  },
  "the text of a filled box": {
    size: { width: 430, height: LINE },
    node: {
      type: "TEXT",
      characters: "Evangeline",
      style: { ...TYPE, textAutoResize: "WIDTH_AND_HEIGHT" },
    },
    words: words(430),
    boxed: { x: 48, y: 20 },
  },
  "a text trimmed to its capitals": {
    size: { width: 430, height: LINE + CAPITALS },
    node: {
      type: "TEXT",
      characters: "Evangeline\nand Theodora",
      style: { ...TYPE, textAutoResize: "WIDTH_AND_HEIGHT", leadingTrim: "CAP_HEIGHT" },
    },
    words: words(430, 2),
  },
  "a text in a wider layer": {
    size: { width: 900, height: LINE },
    node: {
      type: "TEXT",
      characters: "Evangeline",
      style: { ...TYPE, textAutoResize: "HEIGHT" },
      // A letter paints a little in from where it starts.
      ...ink(4, 12, 426, 48),
    },
    words: words(430),
  },
  "a centered text in a wider layer": {
    size: { width: 900, height: LINE },
    node: {
      type: "TEXT",
      characters: "Evangeline",
      style: { ...TYPE, textAutoResize: "HEIGHT", textAlignHorizontal: "CENTER" },
      ...ink(235, 12, 430, 48),
    },
    words: words(430),
  },
  "a text at the right of a wider layer": {
    size: { width: 900, height: LINE },
    node: {
      type: "TEXT",
      characters: "Evangeline",
      style: { ...TYPE, textAutoResize: "HEIGHT", textAlignHorizontal: "RIGHT" },
      ...ink(470, 12, 426, 48),
    },
    words: words(430),
  },
  "a text in a taller layer": {
    size: { width: 430, height: LINE * 6 },
    node: { type: "TEXT", characters: "Evangeline", style: TYPE, ...ink(0, 12, 430, 48) },
    words: words(430),
  },
  "a text at the foot of a taller layer": {
    size: { width: 430, height: LINE * 6 },
    node: {
      type: "TEXT",
      characters: "Evangeline",
      style: { ...TYPE, textAlignVertical: "BOTTOM" },
      ...ink(0, LINE * 5 + 12, 430, 48),
    },
    words: words(430),
  },
  "two lines in the middle of a larger layer": {
    size: { width: 600, height: LINE * 6 },
    node: {
      type: "TEXT",
      characters: "Evangeline\nand Theodora",
      style: { ...TYPE, textAlignVertical: "CENTER" },
      ...ink(0, LINE * 2 + 12, 430, LINE + 36),
    },
    words: words(430, 2),
  },
};

const at = (x: number, y: number): Point => ({ x, y });

/** Where the first two handles are, as fractions of the layer. The third is
 * square to their line, as Figma puts it, unless it is here too. */
const LINES: Record<string, Point[]> = {
  "stops short of both edges": [at(0.2, 0.5), at(0.7, 0.5)],
  "runs past both edges": [at(-0.4, 0.5), at(1.7, 0.5)],
  "runs down from inside the layer to below it": [at(0.5, 0.3), at(0.5, 1.5)],
  "crosses a corner at an angle": [at(0.9, 0.1), at(0.5, 0.8)],
  // Stretching a layer in Figma slants the bands of its gradient.
  "has slanted bands": [at(0.1, 0.2), at(0.9, 0.7), at(-0.4, 1)],
};

function handlesOf([start, end, side]: Point[], { width, height }: Kind["size"]): Point[] {
  const along = { x: (end.x - start.x) * width, y: (end.y - start.y) * height };
  const square = at(start.x - along.y / width, start.y + along.x / height);
  return [start, end, side ?? square];
}

/** The layer as an import lands it. */
function imported({ size, node, boxed }: Kind, line: Point[]): SuggestedField {
  const out: SuggestedField[] = [];
  const layer: FigmaNode = {
    id: "1:1",
    name: "Layer",
    type: "RECTANGLE",
    absoluteBoundingBox: { x: FRAME.x + AT.x, y: FRAME.y + AT.y, ...size },
    fills: [
      {
        type: "GRADIENT_LINEAR",
        gradientStops: STOPS,
        gradientHandlePositions: handlesOf(line, size),
      },
    ],
    ...node,
  };
  const holder: FigmaNode | undefined = boxed && {
    id: "1:0",
    name: "Badge",
    type: "FRAME",
    layoutMode: "HORIZONTAL",
    layoutSizingHorizontal: "HUG",
    cornerRadius: 30,
    absoluteBoundingBox: {
      x: FRAME.x + AT.x - boxed.x,
      y: FRAME.y + AT.y - boxed.y,
      width: size.width + boxed.x * 2,
      height: size.height + boxed.y * 2,
    },
    fills: [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }],
    children: [layer],
  };
  walk(holder ?? layer, FRAME, out, [], new Set(), new Set());
  expect(out).toHaveLength("children" in node ? 2 : 1);
  return out[0];
}

/** The box a text's lines take, in the layer's px, as a browser lays them out
 * in the field, inside the padding of its plate. */
function linesBox(field: SuggestedField, words: NonNullable<Kind["words"]>, box: Box): Box {
  const width = field.type === "multiline" ? box.width : words.width;
  const height = words.lines * field.fontSizePx! * field.lineHeight!;
  const inset = field.platePaddingX ?? 0;
  const beside = { left: 0, center: 0.5, right: 1 }[field.align ?? "left"];
  const above = { top: 0, middle: 0.5, bottom: 1 }[field.verticalAlign ?? "middle"];
  return {
    x: box.x + inset + (box.width - inset * 2 - width) * beside,
    y: box.y + (box.height - height) * above,
    width,
    height,
  };
}

const within = (box: Box, by: number): Box => ({
  x: box.x + by,
  y: box.y + by,
  width: box.width - by * 2,
  height: box.height - by * 2,
});

/** The part of the layer the element paints on, in the layer's px, and its
 * color there. */
function painted(kind: Kind, field: SuggestedField): { area: Box; paint: Paint } {
  const { container } = render(
    <FieldBoxContent
      field={{ ...field, zIndex: 1 } as TemplateField}
      value={undefined}
      brandKit={null}
    />,
  );
  const box = {
    x: field.x - AT.x,
    y: field.y - AT.y,
    width: field.width,
    height: field.height,
  };
  const svg = container.querySelector("svg");
  if (svg?.querySelector('[gradientUnits="userSpaceOnUse"]')) {
    // What lies under a line inside the box doesn't show.
    const line = field.strokeColor && !field.strokeAlign ? field.strokeWidthPx! : 0;
    return { area: within(box, line), paint: inOwnPx(svg, box) };
  }
  if (svg) return { area: box, paint: inSvg(svg, box) };
  if (kind.words) {
    const area = linesBox(field, kind.words, box);
    const { backgroundImage, backgroundSize } = container.querySelector("p")!.style;
    return { area, paint: inCss(backgroundImage, area, parseFloat(backgroundSize) / 100) };
  }
  // A background starts inside the border.
  const { background, border } = (container.firstElementChild as HTMLElement).style;
  const area = within(box, parseFloat(border) || 0);
  return { area, paint: inCss(background, area) };
}

/** The furthest the element's color is from Figma's, in levels of 255. */
function furthest(kind: Kind, line: Point[]): number {
  const figma = inFigma(handlesOf(line, kind.size), kind.size);
  const { area, paint } = painted(kind, imported(kind, line));
  let compared = 0;
  let worst = 0;
  for (let i = 0; i <= 20; i++) {
    for (let j = 0; j <= 20; j++) {
      const p = at(area.x + (area.width * i) / 20, area.y + (area.height * j) / 20);
      const [ours, theirs] = [paint(p), figma(p)!];
      if (!ours) continue;
      compared++;
      worst = Math.max(worst, ...ours.map((c, k) => Math.abs(c - theirs[k])));
    }
  }
  expect(compared).toBeGreaterThan(300);
  return worst;
}

describe("a linear gradient imported from Figma", () => {
  describe.each(Object.entries(KINDS))("on %s", (_name, kind) => {
    it.each(Object.entries(LINES))("has Figma's colors where its line %s", (_line, line) => {
      expect(furthest(kind, line)).toBeLessThan(2);
    });

    it("lands as it is where its line runs from edge to edge", () => {
      const stops = [
        { position: 0, color: "#1AE666" },
        { position: 0.35, color: "#F2331A" },
        { position: 1, color: "#0D1ACC" },
      ];
      expect(imported(kind, [at(0, 0.5), at(1, 0.5)]).textGradient).toEqual({ angle: 90, stops });
      expect(imported(kind, [at(0.5, 1), at(0.5, 0)]).textGradient).toEqual({ angle: 0, stops });
    });
  });
});

describe("the gradient of an SVG shape", () => {
  it("keeps a stop to a hundredth of a percent, and a whole percent as it was", () => {
    const field: TemplateField = {
      id: "f1",
      fieldKey: "dot",
      label: "Dot",
      type: "shape",
      shape: "ellipse",
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      textGradient: {
        angle: 90,
        stops: [0, 0.29, 5 / 12, 1].map((position) => ({ position, color: "#17FF7E" })),
      },
    };
    const { container } = render(
      <FieldBoxContent field={field} value={undefined} brandKit={null} />,
    );
    const offsets = [...container.querySelectorAll("stop")].map((s) => s.getAttribute("offset"));
    expect(offsets).toEqual(["0%", "29%", "41.67%", "100%"]);
  });
});
