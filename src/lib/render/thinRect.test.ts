import { describe, expect, it } from "vitest";
import type { TemplateField } from "../types";
import { drawsAsThinRect, isFineLine, isThinSide } from "./thinRect";

const INK = "#111213";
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

describe("the thickness of a line", () => {
  it("is a rectangle's side under 4px, whole or not", () => {
    expect([0.5, 1.5, 3, 3.99, 4, 40].map((px) => isThinSide(line(), px))).toEqual([
      true,
      true,
      true,
      true,
      false,
      false,
    ]);
    expect(isThinSide(line({ shape: undefined }), 1.5)).toBe(true);
    expect(isThinSide(line({ shape: "ellipse" }), 1.5)).toBe(false);
    expect(isThinSide(line({ type: "image", shape: undefined }), 1.5)).toBe(false);
  });
});

describe("a line with a fraction to keep", () => {
  const slanted = { x: 300.53, y: 299.47, height: 2, rotation: 45, anchor: "center" } as const;
  it.each<[string, Partial<TemplateField>, boolean]>([
    ["1.5px thick", {}, true],
    ["whole, on a fraction", { x: 100.5, y: 98.5, height: 2 }, false],
    ["whole and turned, its middle on a fraction", slanted, true],
    ["whole and turned, across alone", { ...slanted, y: 299 }, true],
    ["whole and turned, on whole pixels", { ...slanted, x: 300, y: 299 }, false],
    ["a turned card on a fraction", { ...slanted, height: 200 }, false],
    ["a turned ellipse", { ...slanted, shape: "ellipse" }, false],
  ])("%s", (_case, over, fine) => {
    expect(isFineLine(line(over))).toBe(fine);
  });
});

describe("what is drawn as a thin rect", () => {
  it.each<[string, Partial<TemplateField>, boolean]>([
    ["1.5px tall", {}, true],
    ["1.5px wide", { width: 1.5, height: 300 }, true],
    ["a hairline", { height: 0.5 }, true],
    ["a dot with a fraction both ways", { width: 1.5 }, true],
    ["whole", { height: 2 }, false],
    ["whole, and a length with a fraction", { width: 300.5, height: 2 }, false],
    ["whole and turned, on a fraction", { x: 0.5, y: 0.5, height: 2, rotation: 45 }, false],
    ["4.5px tall", { height: 4.5 }, false],
    ["a card with a fraction", { width: 300.5, height: 200.5 }, false],
    ["an ellipse", { shape: "ellipse" }, false],
    ["outlined", { strokeColor: INK, strokeWidthPx: 1.5 }, false],
    ["an outline's width with no color", { strokeWidthPx: 1.5 }, true],
    ["under a drop shadow", { effects: [shadow("dropShadow")] }, true],
    ["with an inner shadow", { effects: [shadow("innerShadow")] }, false],
    ["with grain", { effects: [{ type: "noise", size: 1, density: 0.5, color: INK }] }, false],
  ])("%s", (_case, over, thin) => {
    const field = line(over);
    expect(drawsAsThinRect(field, field)).toBe(thin);
  });

  it("goes by the size it is painted at, not the one it was saved with", () => {
    expect(drawsAsThinRect(line({ height: 2 }), { width: 300, height: 1.5 })).toBe(true);
    expect(drawsAsThinRect(line(), { width: 300, height: 2 })).toBe(false);
  });
});

function shadow(type: "dropShadow" | "innerShadow") {
  return { type, x: 0, y: 4, blur: 8, color: INK } as const;
}
