import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { TemplateField } from "@/lib/types";
import { roundedBoxPath } from "@/lib/render/roundedBox";
import { FieldBox, FieldBoxContent } from "./SchemaRenderer";

const INK = "#111213";
const SQUARE = { tl: 0, tr: 0, br: 0, bl: 0 };
const STOPS = [
  { position: 0, color: "#17FF7E" },
  { position: 1, color: "#082A23" },
];

const line = (over: Partial<TemplateField> = {}): TemplateField => ({
  id: "l1",
  label: "Rule",
  fieldKey: "rule",
  type: "shape",
  shape: "rect",
  static: true,
  x: 0,
  y: 0,
  width: 300,
  height: 1.5,
  colorHex: INK,
  ...over,
});

/** The field where the layout puts it: its box, and what the box holds. */
function placed(over: Partial<TemplateField> = {}, at = { x: 40, y: 80 }) {
  const field = line(over);
  const { width, height } = field;
  const { container } = render(
    <FieldBox field={field} value={undefined} brandKit={null} rect={{ ...at, width, height }} />,
  );
  const box = container.firstElementChild as HTMLElement;
  const shape = box.firstElementChild as HTMLElement;
  return { box, shape, svg: shape.querySelector("svg"), path: shape.querySelector("path") };
}
const where = ({ style }: HTMLElement) => [style.left, style.top, style.transform];

// A browser paints a box's background on whole pixels, so 1.5px would export
// as 2px or 1px. A path keeps the fraction, one pixel in from its layer's edge.
// It ends in two parts that paint nothing, at the layer's two far corners:
// without them Firefox thins a line that a stack clips, and Safari rounds a
// gradient.
describe("a line with a fraction of a pixel", () => {
  const box = { x: 1, y: 1, width: 300, height: 1.5 };

  it.each([
    [300, 1.5, 302, 4],
    [1.5, 300, 4, 302],
  ])("is a path of its own size, %d by %d", (width, height, across, down) => {
    const { shape, svg, path } = placed({ width, height });
    const edge = roundedBoxPath({ ...box, width, height }, SQUARE);
    expect(path!.getAttribute("d")).toBe(`${edge}M0 0ZM${across} ${down}Z`);
    expect(path!.getAttribute("fill")).toBe(INK);
    expect(shape.style.background).toBe("");
    const { left, top, width: w, height: h } = svg!.style;
    expect([left, top, w, h]).toEqual(["-1px", "-1px", `${across}px`, `${down}px`]);
  });

  it("keeps its round ends", () => {
    const cornerRadius = { tl: 1, tr: 1, br: 1, bl: 1 };
    const { path } = placed({ cornerRadius });
    expect(path!.getAttribute("d")).toBe(`${roundedBoxPath(box, cornerRadius)}M0 0ZM302 4Z`);
  });

  // A box starts at the nearest whole pixel; a transform is never rounded.
  it("sits on a whole pixel, and is moved the rest of the way", () => {
    expect(where(placed().box)).toEqual(["40px", "80px", ""]);
    expect(where(placed({}, { x: 40.25, y: 80.75 }).box)).toEqual([
      "40px",
      "80px",
      "translate(0.25px, 0.75px)",
    ]);
    expect(where(placed({}, { x: -3.5, y: 80 }).box)).toEqual([
      "-4px",
      "80px",
      "translate(0.5px, 0px)",
    ]);
  });

  it("turns about its own middle after that", () => {
    const turned = placed({ rotation: 45 }, { x: 40.5, y: 80.5 });
    expect(where(turned.box)).toEqual(["40px", "80px", "translate(0.5px, 0.5px) rotate(45deg)"]);
  });

  it("keeps its opacity, its flip and its shadow", () => {
    const { shape } = placed({
      opacity: 50,
      flipX: true,
      effects: [{ type: "dropShadow", x: 0, y: 4, blur: 8, color: INK }],
    });
    expect([shape.style.opacity, shape.style.transform]).toEqual(["0.5", "scale(-1, 1)"]);
    expect(shape.style.filter).toContain("drop-shadow(");
  });

  it("lays a gradient over the line, and names it for itself alone", () => {
    const field = line({ textGradient: { angle: 90, stops: STOPS } });
    const { container } = render(
      <>
        <FieldBoxContent field={field} value={undefined} brandKit={null} />
        <FieldBoxContent field={field} value={undefined} brandKit={null} />
      </>,
    );
    const gradients = [...container.querySelectorAll("linearGradient")];
    const paths = [...container.querySelectorAll("path")];
    expect(gradients).toHaveLength(2);
    expect(paths.map((p) => p.getAttribute("fill"))).toEqual(gradients.map((g) => `url(#${g.id})`));
    expect(gradients[0].id).not.toBe(gradients[1].id);
    expect(["x1", "x2"].map((end) => Number(gradients[0].getAttribute(end)))).toEqual([1, 301]);
    expect(paths[0].getAttribute("d")).toBe(`${roundedBoxPath(box, SQUARE)}M0 0ZM302 4Z`);
  });
});

// The browser would start one on the nearest whole pixel, up to half a pixel off
// the photo it goes round.
describe("an outline with a fraction of a pixel", () => {
  const outlined = (over: Partial<TemplateField> = {}) =>
    where(
      placed(
        { height: 200, colorHex: undefined, strokeColor: INK, strokeWidthPx: 1.5, ...over },
        { x: 40.25, y: 80.75 },
      ).box,
    );

  it("is moved the rest of the way too, with nothing in it", () => {
    expect(outlined()).toEqual(["40px", "80px", "translate(0.25px, 0.75px)"]);
  });

  it.each<[string, Partial<TemplateField>]>([
    ["a fill in it", { colorHex: INK }],
    ["a gradient in it", { textGradient: { angle: 90, stops: STOPS } }],
    ["a whole number of pixels", { strokeWidthPx: 2 }],
    ["another shape", { shape: "ellipse" }],
    ["text in it", { type: "text", shape: undefined, plateColor: INK }],
  ])("stays where the browser puts it with %s", (_case, over) => {
    expect(outlined(over)).toEqual(["40.25px", "80.75px", ""]);
  });
});

// A browser paints these right, or as near as a card needs, so they keep the
// element they had, and the pixels.
describe("a rect the browser can paint", () => {
  it.each<[string, Partial<TemplateField>]>([
    ["a line of whole pixels", { height: 2 }],
    ["a card with a fraction", { height: 40.5 }],
    [
      "a line with an inner shadow",
      { effects: [{ type: "innerShadow", x: 0, y: 1, blur: 1, color: INK }] },
    ],
  ])("is still one element with a background, where it was: %s", (_case, over) => {
    const { box, shape, svg } = placed(over, { x: 40.25, y: 80.75 });
    expect(svg).toBeNull();
    expect(shape.style.background).toBe(INK);
    expect(where(box)).toEqual(["40.25px", "80.75px", ""]);
  });
});
