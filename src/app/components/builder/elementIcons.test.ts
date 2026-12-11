import { describe, expect, it } from "vitest";
import {
  CircleIcon,
  ImageIcon,
  ListIcon,
  MinusIcon,
  ParagraphIcon,
  PillIcon,
  RectIcon,
  SmileIcon,
  StarIcon,
  StickerIcon,
  TextIcon,
  TriangleIcon,
} from "@/app/components/icons";
import type { TemplateField } from "@/lib/types";
import { elementIcon, elementKind } from "./elementIcons";

const field = (over: Partial<TemplateField>) =>
  ({
    id: "f",
    label: "F",
    fieldKey: "f",
    type: "text",
    x: 0,
    y: 0,
    width: 400,
    height: 80,
    ...over,
  }) as TemplateField;

describe("elementIcon", () => {
  it("gives text, a paragraph, a dropdown and a pill their glyphs", () => {
    expect(elementIcon(field({ type: "text" }))).toBe(TextIcon);
    expect(elementIcon(field({ type: "text", plateColor: "#000000" }))).toBe(PillIcon);
    expect(elementIcon(field({ type: "multiline" }))).toBe(ParagraphIcon);
    expect(elementIcon(field({ type: "select" }))).toBe(ListIcon);
  });

  it("tells a logo from an image", () => {
    expect(elementIcon(field({ type: "image" }))).toBe(ImageIcon);
    expect(elementIcon(field({ type: "image" }), true)).toBe(StickerIcon);
  });

  it("draws a shape's own outline, and a thin rectangle as a rule", () => {
    expect(elementIcon(field({ type: "shape", shape: "ellipse" }))).toBe(CircleIcon);
    expect(elementIcon(field({ type: "shape", shape: "triangle" }))).toBe(TriangleIcon);
    expect(elementIcon(field({ type: "shape", shape: "star" }))).toBe(StarIcon);
    expect(elementIcon(field({ type: "shape", shape: "rect" }))).toBe(RectIcon);
    expect(elementIcon(field({ type: "shape", width: 480, height: 8 }))).toBe(MinusIcon);
    expect(elementIcon(field({ type: "icon" }))).toBe(SmileIcon);
  });
});

describe("elementKind", () => {
  it("names an element as the palette does", () => {
    expect(elementKind(field({ type: "text" }))).toBe("Text");
    expect(elementKind(field({ type: "text", plateColor: "#000000" }))).toBe("Pill");
    expect(elementKind(field({ type: "multiline" }))).toBe("Paragraph");
    expect(elementKind(field({ type: "select" }))).toBe("Dropdown");
    expect(elementKind(field({ type: "icon" }))).toBe("Icon");
    expect(elementKind(field({ type: "image" }))).toBe("Image");
    expect(elementKind(field({ type: "shape", shape: "ellipse" }))).toBe("Ellipse");
    expect(elementKind(field({ type: "shape", shape: "triangle" }))).toBe("Triangle");
    expect(elementKind(field({ type: "shape", shape: "star" }))).toBe("Star");
    expect(elementKind(field({ type: "image" }), true)).toBe("Logo");
    expect(elementKind(field({ type: "shape", shape: "rect", width: 400, height: 4 }))).toBe(
      "Line",
    );
    expect(elementKind(field({ type: "shape", shape: "rect", width: 400, height: 40 }))).toBe(
      "Rectangle",
    );
  });
});
