import { describe, expect, it } from "vitest";
import {
  cornerRadiusOf,
  cropRectOf,
  opacityOf,
  transformOf,
  walk,
  warningStrings,
  type FigmaNode,
  type ImportWarning,
  type SuggestedField,
} from "./extract.ts";
import { turned } from "./turnedFixtures.ts";

const frame = { x: 100, y: 200, width: 1080, height: 1350 };

const run = (node: FigmaNode) => {
  const out: SuggestedField[] = [];
  const warnings: ImportWarning[] = [];
  walk(node, frame, out, warnings, new Set(), new Set());
  return { out, warnings, strings: warningStrings(warnings) };
};

// A node Figma shows tilted 8° CLOCKWISE (Figma rotation -8, CCW-positive):
// its matrix maps local right (1,0) to (cos8, sin8) in y-down parent space,
// so m10 = +sin(8°). The importer must land rotation +8 — the CSS/canvas
// clockwise-positive convention the renderer and the Canva path use.
const DEG8: number[][] = [
  [Math.cos((8 * Math.PI) / 180), -Math.sin((8 * Math.PI) / 180), 250],
  [Math.sin((8 * Math.PI) / 180), Math.cos((8 * Math.PI) / 180), 400],
];

describe("image field extraction", () => {
  const photo: FigmaNode = {
    id: "1:1",
    name: "Portrait",
    type: "RECTANGLE",
    cornerRadius: 10,
    opacity: 0.8,
    effects: [{ type: "DROP_SHADOW" }],
    absoluteBoundingBox: { x: 184, y: 759, width: 515, height: 724 },
    fills: [{ type: "IMAGE" }],
  };

  it("imports rounded corners, opacity, and its shadow as an effect", () => {
    const { out, warnings } = run({
      ...photo,
      effects: [
        {
          type: "DROP_SHADOW",
          color: { r: 0, g: 0, b: 0, a: 0.25 },
          offset: { x: 0, y: 4 },
          radius: 12,
        },
      ],
      fills: [{ type: "IMAGE", imageRef: "photo-ref" }],
    });
    expect(out[0]).toMatchObject({
      type: "image",
      x: 84,
      y: 559,
      cornerRadius: { tl: 10, tr: 10, br: 10, bl: 10 },
      opacity: 80,
      effects: [{ type: "dropShadow", x: 0, y: 4, blur: 12, color: "#00000040" }],
      // The shadow is a property now, so the artwork is the bare fill: a node
      // render would paint the shadow twice.
      fillImageRef: "photo-ref",
      static: true,
    });
    expect(warnings).toHaveLength(0);
  });

  it("maps per-corner radii and omits the property when square", () => {
    expect(
      cornerRadiusOf({ ...photo, cornerRadius: undefined, rectangleCornerRadii: [10, 0, 10, 0] }),
    ).toEqual({ tl: 10, tr: 0, br: 10, bl: 0 });
    expect(cornerRadiusOf({ ...photo, cornerRadius: 0 })).toBeUndefined();
    expect(cornerRadiusOf({ ...photo, cornerRadius: undefined })).toBeUndefined();
  });

  it("imports opacity only when actually translucent", () => {
    expect(opacityOf({ ...photo, opacity: 1 })).toBeUndefined();
    expect(opacityOf({ ...photo, opacity: undefined })).toBeUndefined();
    expect(opacityOf({ ...photo, opacity: 0.455 })).toBe(46);
  });

  it("lifts nested text out of an image-filled card instead of baking it", () => {
    const { out } = run({
      id: "5:1",
      name: "Photo Card",
      type: "FRAME",
      absoluteBoundingBox: { x: 200, y: 300, width: 400, height: 500 },
      fills: [{ type: "IMAGE", imageRef: "card-photo", scaleMode: "FILL" }],
      children: [
        {
          id: "5:2",
          name: "Card Headline",
          type: "TEXT",
          characters: "Meet the team",
          absoluteBoundingBox: { x: 220, y: 700, width: 360, height: 40 },
          style: { fontFamily: "Inter", fontSize: 32 },
          fills: [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }],
        },
      ],
    });
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ type: "image", label: "Photo Card" });
    // The card's artwork must be the bare fill — a node render would bake
    // the lifted headline into the pixels twice.
    expect(out[0].fillImageRef).toBe("card-photo");
    expect(out[1]).toMatchObject({
      type: "text",
      label: "Card Headline",
      staticValue: "Meet the team",
    });
  });

  it("keeps an image container atomic when a mask child makes it a raster leaf", () => {
    const { out } = run({
      id: "6:1",
      name: "Masked Card",
      type: "FRAME",
      absoluteBoundingBox: { x: 200, y: 300, width: 400, height: 500 },
      fills: [{ type: "IMAGE", imageRef: "card-photo" }],
      children: [
        {
          id: "6:2",
          name: "Mask",
          type: "ELLIPSE",
          isMask: true,
          absoluteBoundingBox: { x: 200, y: 300, width: 400, height: 400 },
        },
        {
          id: "6:3",
          name: "Inside",
          type: "TEXT",
          characters: "hidden",
          absoluteBoundingBox: { x: 220, y: 700, width: 100, height: 20 },
        },
      ],
    });
    expect(out).toHaveLength(1);
    expect(out[0].fillImageRef).toBeUndefined();
  });
});

describe("text field extraction", () => {
  const headline: FigmaNode = {
    id: "2:1",
    name: "Headline",
    type: "TEXT",
    opacity: 0.5,
    characters: "I'm Attending!",
    absoluteBoundingBox: { x: 206, y: 417, width: 868, height: 165 },
    style: { fontFamily: "GC VANK", fontSize: 165, textAlignHorizontal: "CENTER" },
    fills: [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }],
  };

  it("lands fixed text at its designed size and carries opacity", () => {
    const { out } = run(headline);
    // No sizing mode: fixed text keeps the size it was drawn at. Turning
    // Fixed off makes it shrink (fixedPatch).
    expect(out[0].textSizing).toBeUndefined();
    expect(out[0]).toMatchObject({
      type: "text",
      fontSizePx: 165,
      align: "center",
      colorHex: "#FFFFFF",
      opacity: 50,
      // Everything lands FIXED with its designed copy — the admin opts
      // elements IN to being member fields.
      static: true,
      staticValue: "I'm Attending!",
    });
  });

  it("lands rotated text at its true size, center-anchored, with the angle", () => {
    // The AABB of the rotated box — deliberately NOT the true 400×60.
    const { out } = run({
      ...headline,
      opacity: undefined,
      absoluteBoundingBox: { x: 250, y: 400, width: 404.5, height: 115.1 },
      relativeTransform: DEG8,
      size: { x: 400, y: 60 },
    });
    expect(out[0]).toMatchObject({
      rotation: 8,
      anchor: "center",
      width: 400,
      height: 60,
      // Center of the AABB, frame-relative — the rotation origin, kept to
      // two decimals.
      x: 352.25,
      y: 257.55,
    });
  });

  it("reads italics, vertical alignment, pixel line height, and the PostScript name", () => {
    const { out } = run({
      ...headline,
      style: {
        fontFamily: "Raveo Display",
        fontPostScriptName: "RaveoDisplay-SemiBold",
        fontSize: 40,
        italic: true,
        textAlignVertical: "TOP",
        lineHeightPx: 48,
        lineHeightPercentFontSize: 999, // px form must win
      },
    });
    expect(out[0]).toMatchObject({
      fontStyle: "italic",
      verticalAlign: "top",
      lineHeight: 1.2,
      fontPostScriptName: "RaveoDisplay-SemiBold",
    });
  });

  it("bakes LOWER text case into the content", () => {
    const { out } = run({
      ...headline,
      characters: "SHOUTY THING",
      style: { fontSize: 40, textCase: "LOWER" },
    });
    expect(out[0].staticValue).toBe("shouty thing");
    expect(out[0].uppercase).toBeUndefined();
  });

  it("imports a linear-gradient text fill as textGradient", () => {
    const { out } = run({
      ...headline,
      fills: [
        {
          type: "GRADIENT_LINEAR",
          gradientStops: [
            { position: 0, color: { r: 1, g: 0, b: 0 } },
            { position: 1, color: { r: 0, g: 0, b: 1 } },
          ],
          gradientHandlePositions: [
            { x: 0, y: 0.5 },
            { x: 1, y: 0.5 },
          ],
        },
      ],
    });
    expect(out[0].colorHex).toBeUndefined();
    expect(out[0].textGradient).toMatchObject({
      angle: 90,
      stops: [
        { position: 0, color: "#FF0000" },
        { position: 1, color: "#0000FF" },
      ],
    });
  });

  it("folds a translucent ink's alpha into the element opacity", () => {
    const { out } = run({
      ...headline,
      opacity: undefined,
      fills: [{ type: "SOLID", color: { r: 0, g: 0, b: 0, a: 0.4 } }],
    });
    expect(out[0]).toMatchObject({ colorHex: "#000000", opacity: 40 });
  });

  it("warns (naming the layer) when character styling is mixed", () => {
    const { warnings } = run({
      ...headline,
      characterStyleOverrides: [0, 0, 0, 1, 1, 1],
    });
    expect(
      warnings.some((w) => w.layer === "Headline" && w.issue.includes("mixed text styling")),
    ).toBe(true);
  });

  describe("multiline classification (line count from real line height)", () => {
    it("classifies a two-line wrapped headline (no \\n, tight leading) as multiline", () => {
      const { out } = run({
        ...headline,
        characters: "Grow your brand with SocialPaint",
        absoluteBoundingBox: { x: 206, y: 417, width: 868, height: 132 },
        style: { fontFamily: "GC VANK", fontSize: 64, lineHeightPx: 66 },
      });
      expect(out[0].type).toBe("multiline");
    });

    it("classifies a single line as text", () => {
      const { out } = run({
        ...headline,
        characters: "One line",
        absoluteBoundingBox: { x: 206, y: 417, width: 868, height: 66 },
        style: { fontFamily: "GC VANK", fontSize: 64, lineHeightPx: 66 },
      });
      expect(out[0].type).toBe("text");
    });

    it("classifies a roomy single line (150% leading, no px value) as text", () => {
      const { out } = run({
        ...headline,
        characters: "One roomy line",
        absoluteBoundingBox: { x: 206, y: 417, width: 868, height: 60 },
        style: { fontFamily: "GC VANK", fontSize: 40, lineHeightPercentFontSize: 150 },
      });
      expect(out[0].type).toBe("text");
    });

    it("keeps an explicit \\n multiline even in a short box", () => {
      const { out } = run({
        ...headline,
        characters: "Two\nlines",
        absoluteBoundingBox: { x: 206, y: 417, width: 868, height: 40 },
        style: { fontFamily: "GC VANK", fontSize: 40, lineHeightPx: 44 },
      });
      expect(out[0].type).toBe("multiline");
    });

    it("uses the true unrotated height for rotated text (inflated AABB stays text)", () => {
      // Rotated 8°: the AABB height (140) is well past 2× the font size, but
      // the true size (400×60) holds one line at lineHeightPx 66.
      const { out } = run({
        ...headline,
        characters: "Tilted single line",
        absoluteBoundingBox: { x: 250, y: 400, width: 404.5, height: 140 },
        relativeTransform: DEG8,
        size: { x: 400, y: 60 },
        style: { fontFamily: "GC VANK", fontSize: 64, lineHeightPx: 66 },
      });
      expect(out[0].type).toBe("text");
    });
  });
});

describe("shape field extraction", () => {
  it("lifts a rounded solid card as a shape field", () => {
    const { out } = run({
      id: "3:1",
      name: "Card",
      type: "RECTANGLE",
      cornerRadius: 24,
      absoluteBoundingBox: { x: 150, y: 250, width: 300, height: 180 },
      fills: [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }],
    });
    expect(out[0]).toMatchObject({
      type: "shape",
      shape: "rect",
      x: 50,
      y: 50,
      width: 300,
      height: 180,
      colorHex: "#FFFFFF",
      cornerRadius: { tl: 24, tr: 24, br: 24, bl: 24 },
      static: true,
    });
  });

  it("lifts ellipses, gradient fills, and folds alpha into opacity", () => {
    const { out } = run({
      id: "3:2",
      name: "Badge",
      type: "ELLIPSE",
      opacity: 0.5,
      absoluteBoundingBox: { x: 100, y: 200, width: 80, height: 80 },
      fills: [{ type: "SOLID", color: { r: 0, g: 0, b: 0, a: 0.5 }, opacity: 0.8 }],
    });
    expect(out[0]).toMatchObject({
      type: "shape",
      shape: "ellipse",
      colorHex: "#000000",
      opacity: 20,
    });
  });

  describe("a LINE", () => {
    const line = (weight: number, extra: Partial<FigmaNode> = {}): FigmaNode => ({
      id: "3:3",
      name: "Divider",
      type: "LINE",
      strokeWeight: weight,
      strokeAlign: "CENTER",
      // Its path alone, with no height: 300 down the frame.
      absoluteBoundingBox: { x: 100, y: 500, width: 400, height: 0 },
      strokes: [{ type: "SOLID", color: { r: 1, g: 0, b: 0 } }],
      ...extra,
    });

    it("lands as a thin rect on the side of its path that Figma paints", () => {
      expect(run(line(4)).out[0]).toMatchObject({
        type: "shape",
        shape: "rect",
        x: 0,
        y: 296,
        width: 400,
        height: 4,
        colorHex: "#FF0000",
      });
    });

    it("keeps a fraction of its thickness, and of where it sits", () => {
      expect(run(line(1.5)).out[0]).toMatchObject({ y: 298.5, height: 1.5 });
      // Figma's numbers are 32-bit, so 1.2 comes as 1.2000000476837158.
      expect(run(line(1.2000000476837158)).out[0]).toMatchObject({ y: 298.8, height: 1.2 });
      const between = { x: 100.4, y: 500.25, width: 400, height: 0 };
      expect(run(line(1.5, { absoluteBoundingBox: between })).out[0]).toMatchObject({
        x: 0.4,
        y: 298.75,
        height: 1.5,
      });
    });

    it("is never thinner than 1px", () => {
      expect(run(line(0.5)).out[0]).toMatchObject({ y: 299, height: 1 });
    });

    it("comes without its inner shadow, which would paint it in whole pixels", () => {
      const color = { r: 0, g: 0, b: 0, a: 0.5 };
      const inner = { type: "INNER_SHADOW", color, offset: { x: 0, y: 4 }, radius: 8 };
      const { out, warnings } = run(line(1.5, { effects: [inner] }));
      expect(out[0]).toMatchObject({ height: 1.5, effects: undefined });
      expect(warnings.map((w) => w.issue)).toEqual([
        "inner shadows on this layer aren't reproduced.",
      ]);
    });

    describe("turned or flipped", () => {
      /** One 200 long with its middle at 300, 300 in the frame. Its axes are
       * as Figma sends them: where `along` and `down` it point. */
      const landed = (
        weight: number,
        along: [number, number],
        down: [number, number],
        extra: Partial<FigmaNode> = {},
      ) => {
        const [width, height] = [Math.abs(along[0]) * 200, Math.abs(along[1]) * 200];
        const { out } = run(
          line(weight, {
            relativeTransform: [
              [along[0], down[0], 0],
              [along[1], down[1], 0],
            ],
            size: { x: 200, y: 0 },
            absoluteBoundingBox: { x: 400 - width / 2, y: 500 - height / 2, width, height },
            ...extra,
          }),
        );
        const { x, y, width: across, height: thick, rotation, anchor, effects } = out[0];
        return { box: [x, y, across, thick], rotation, anchor, effects };
      };
      const level = (weight: number, y: number) => ({ box: [200, y, 200, weight] });
      const upright = (weight: number, x: number) => ({ box: [x, 200, weight, 200] });

      it.each([1.5, 1, 2])("paints on the same side of itself, with no turn: %d px", (weight) => {
        expect(landed(weight, [1, 0], [0, 1])).toEqual(level(weight, 300 - weight));
        expect(landed(weight, [0, 1], [-1, 0])).toEqual(upright(weight, 300));
        expect(landed(weight, [-1, 0], [0, -1])).toEqual(level(weight, 300));
        expect(landed(weight, [0, -1], [1, 0])).toEqual(upright(weight, 300 - weight));
        // Flipped top to bottom, then left to right.
        expect(landed(weight, [1, 0], [0, -1])).toEqual(level(weight, 300));
        expect(landed(weight, [-1, 0], [0, 1])).toEqual(level(weight, 300 - weight));
      });

      it("keeps the turn of a slanted one, about the middle of what it paints", () => {
        const r = Math.SQRT1_2;
        const slanted = (rotation: number, x: number, y: number) => ({
          box: [x, y, 200, 1.5],
          rotation,
          anchor: "center",
        });
        expect(landed(1.5, [r, r], [-r, r])).toEqual(slanted(45, 300.53, 299.47));
        expect(landed(1.5, [-r, -r], [r, -r])).toEqual(slanted(-135, 299.47, 300.53));
      });

      const black = { r: 0, g: 0, b: 0, a: 0.5 };
      const shadow = { type: "DROP_SHADOW", color: black, offset: { x: 0, y: 4 }, radius: 8 };

      it("has no turn with a shadow either, which falls down the page", () => {
        expect(landed(2, [0, 1], [-1, 0], { effects: [shadow] })).toEqual({
          ...upright(2, 300),
          effects: [{ type: "dropShadow", x: 0, y: 4, blur: 8, color: "#00000080" }],
        });
      });

      it("has the shadow of a box turned as far when it is slanted by itself", () => {
        const r = Math.SQRT1_2;
        const slanted = landed(2, [r, r], [-r, r], { effects: [shadow] });
        const box = landed(2, [r, r], [-r, r], {
          type: "RECTANGLE",
          fills: [{ type: "SOLID", color: black }],
          strokes: [],
          size: { x: 200, y: 100 },
          effects: [shadow],
        });
        expect([slanted.rotation, box.rotation]).toEqual([45, 45]);
        expect(slanted.effects).toEqual(box.effects);
      });
    });
  });

  const stroked: FigmaNode = {
    id: "3:4",
    name: "Outlined",
    type: "RECTANGLE",
    absoluteBoundingBox: { x: 150, y: 250, width: 200, height: 100 },
    fills: [{ type: "SOLID", color: { r: 0, g: 0, b: 0 } }],
    strokes: [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }],
    strokeWeight: 4,
    strokeAlign: "INSIDE",
  };

  it("lifts a single solid inside stroke with the shape, box untouched", () => {
    const { out, warnings } = run(stroked);
    expect(out[0]).toMatchObject({
      type: "shape",
      shape: "rect",
      x: 50,
      y: 50,
      width: 200,
      height: 100,
      colorHex: "#000000",
      strokeColor: "#FFFFFF",
      strokeWidthPx: 4,
    });
    expect(warnings).toHaveLength(0);
  });

  it("keeps a CENTER or OUTSIDE stroke's alignment, box untouched", () => {
    const center = run({ ...stroked, strokeAlign: "CENTER" });
    expect(center.out[0]).toMatchObject({
      x: 50,
      y: 50,
      width: 200,
      height: 100,
      strokeColor: "#FFFFFF",
      strokeWidthPx: 4,
      strokeAlign: "center",
    });
    expect(center.warnings).toHaveLength(0);
    const outside = run({ ...stroked, strokeAlign: "OUTSIDE" });
    expect(outside.out[0]).toMatchObject({ x: 50, width: 200, strokeAlign: "outside" });
  });

  it("keeps a translucent stroke's alpha", () => {
    const { out } = run({
      ...stroked,
      strokes: [{ type: "SOLID", opacity: 0.25, color: { r: 1, g: 1, b: 1 } }],
    });
    expect(out[0].strokeColor).toBe("#FFFFFF40");
  });

  it("lifts a shape with its effects; inner shadows only on rects", () => {
    const shadow = {
      type: "DROP_SHADOW",
      color: { r: 0, g: 0, b: 0, a: 0.1 },
      offset: { x: 8, y: 8 },
      radius: 32,
    };
    const inner = { type: "INNER_SHADOW", color: { r: 1, g: 1, b: 1, a: 0.5 }, radius: 2 };
    const rect = run({ ...stroked, effects: [shadow, inner] }).out[0];
    expect(rect.effects?.map((e) => e.type)).toEqual(["dropShadow", "innerShadow"]);
    const ellipse = run({ ...stroked, type: "ELLIPSE", effects: [shadow, inner] });
    expect(ellipse.out[0].effects?.map((e) => e.type)).toEqual(["dropShadow"]);
    expect(ellipse.warnings.some((w) => w.issue.includes("inner shadows"))).toBe(true);
    // A shadow nobody can see is no effect at all.
    const invisible = { ...shadow, color: { r: 0, g: 0, b: 0, a: 0 } };
    expect(run({ ...stroked, effects: [invisible] }).out[0].effects).toBeUndefined();
  });

  it("still leaves multi-stroked shapes, and effects it can't draw, in the plate", () => {
    expect(run({ ...stroked, effects: [{ type: "TEXTURE" }] }).out).toHaveLength(0);
    expect(
      run({
        ...stroked,
        strokes: [
          { type: "SOLID", color: { r: 1, g: 1, b: 1 } },
          { type: "SOLID", color: { r: 1, g: 0, b: 0 } },
        ],
      }).out,
    ).toHaveLength(0);
  });

  it("carries rotation on shape fields", () => {
    const { out } = run({
      id: "3:5",
      name: "Tilted",
      type: "RECTANGLE",
      absoluteBoundingBox: { x: 200, y: 300, width: 120, height: 70 },
      relativeTransform: DEG8,
      size: { x: 110, y: 55 },
      fills: [{ type: "SOLID", color: { r: 0, g: 0, b: 0 } }],
    });
    expect(out[0]).toMatchObject({ rotation: 8, anchor: "center", width: 110, height: 55 });
  });
});

// Figma sends a polygon or a star no corner count and no inner radius, only
// its outline. The ones here are from real answers, but for the hexagon and
// the star with six points.
describe("polygons and stars", () => {
  const shape = (type: string, width: number, height: number, path?: string): FigmaNode => ({
    id: "4:1",
    name: "Shape",
    type,
    absoluteBoundingBox: { x: 100, y: 200, width, height },
    size: { x: width, y: height },
    relativeTransform: [
      [1, 0, 0],
      [0, 1, 0],
    ],
    fills: [{ type: "SOLID", color: { r: 1, g: 0, b: 0 } }],
    ...(path ? { fillGeometry: [{ path, windingRule: "NONZERO" }] } : {}),
  });
  const triangle = shape("REGULAR_POLYGON", 64, 58, "M32 0L59.7128 43.5L4.28719 43.5L32 0Z");
  const star = shape(
    "STAR",
    22.7296,
    22.7296,
    "M11.3648 0L13.9164 7.85288L22.1734 7.85288L15.4933 12.7062L18.0449 20.5591L11.3648 15.7058L4.68474 20.5591L7.23629 12.7062L0.556232 7.85288L8.81324 7.85288L11.3648 0Z",
  );
  const gradient = {
    fills: [
      {
        type: "GRADIENT_LINEAR",
        gradientStops: [
          { position: 0, color: { r: 1, g: 0, b: 0, a: 1 } },
          { position: 1, color: { r: 0, g: 0, b: 1, a: 1 } },
        ],
      },
    ],
  };
  const mirrored = {
    relativeTransform: [
      [-1, 0, 64],
      [0, 1, 0],
    ],
  };

  it("lifts a triangle where its outline is, inside the layer's box", () => {
    const place = { shape: "triangle", x: 4.29, y: 0, width: 55.43, height: 43.5 };
    const { out } = run(triangle);
    expect(out).toMatchObject([{ type: "shape", colorHex: "#FF0000", ...place }]);
    expect(out[0].rotation).toBeUndefined();
    // It looks the same from behind.
    expect(run({ ...triangle, ...mirrored }).out).toMatchObject([place]);
    expect(run({ ...triangle, ...mirrored }).out[0].rotation).toBeUndefined();
  });

  it("takes a polygon with no turn or size of its own as it lies", () => {
    const { relativeTransform: _t, size: _s, ...plain } = triangle;
    expect(run(plain).out).toEqual(
      run(triangle).out.map((f) => ({ ...f, id: expect.any(String) })),
    );
  });

  it("turns a triangle with its layer, and one flipped upside down all the way", () => {
    const turned = run({
      ...triangle,
      relativeTransform: [
        [-4.371138828673793e-8, -1, 127],
        [1, -4.371138828673793e-8, 65],
      ],
      absoluteBoundingBox: { x: 186, y: 433, width: 58, height: 64 },
    });
    // Figma draws it from 200.5 to 244 and from 437.29 to 492.71.
    expect(turned.out).toMatchObject([
      { x: 122.25, y: 265, width: 55.43, height: 43.5, rotation: 90, anchor: "center" },
    ]);
    const flipped = run({
      ...shape("REGULAR_POLYGON", 42, 33, "M21 0L39.1865 24.75L2.81347 24.75L21 0Z"),
      relativeTransform: [
        [1, 0, 268],
        [0, -1, 48],
      ],
    });
    // Its base is a quarter of the way down the layer, and its tip at the bottom.
    expect(flipped.out).toMatchObject([
      { x: 21, y: 20.63, width: 36.37, height: 24.75, rotation: 180, anchor: "center" },
    ]);
  });

  it("lifts a star with five points in the layer's box, its gradient included", () => {
    const place = { shape: "star", x: 0, y: 0, width: 22.73, height: 22.73 };
    expect(run(star).out).toMatchObject([{ type: "shape", colorHex: "#FF0000", ...place }]);
    const [faded] = run({ ...star, ...gradient }).out;
    expect(faded).toMatchObject(place);
    expect(faded.textGradient?.stops).toHaveLength(2);
  });

  it("lifts a star that is stretched", () => {
    const wide = shape(
      "STAR",
      200,
      100,
      "M100 0L122.4514 34.5492L195.1057 34.5492L136.3271 55.9017L158.7785 90.4508L100 69.0983L41.2215 90.4508L63.6729 55.9017L4.8943 34.5492L77.5486 34.5492L100 0Z",
    );
    expect(run(wide).out).toMatchObject([{ shape: "star", x: 0, y: 0, width: 200, height: 100 }]);
  });

  it.each<[string, FigmaNode]>([
    [
      "a hexagon",
      shape(
        "REGULAR_POLYGON",
        100,
        100,
        "M50 0L93.3013 25L93.3013 75L50 100L6.69873 75L6.69873 25L50 0Z",
      ),
    ],
    [
      "a triangle with rounded corners",
      shape(
        "REGULAR_POLYGON",
        70,
        70,
        "M33.2679 3C34.0377 1.66667 35.9622 1.66667 36.732 3L63.5788 49.5C64.3486 50.8333 63.3864 52.5 61.8468 52.5L8.15321 52.5C6.61361 52.5 5.65136 50.8333 6.42116 49.5L33.2679 3Z",
      ),
    ],
    [
      "a star with six points",
      shape(
        "STAR",
        100,
        100,
        "M50 0L59.5492 33.4604L93.3013 25L69.0983 50L93.3013 75L59.5492 66.5396L50 100L40.4508 66.5396L6.69873 75L30.9017 50L6.69873 25L40.4508 33.4604L50 0Z",
      ),
    ],
    [
      "a star with its inner radius changed",
      shape(
        "STAR",
        15,
        15,
        "M7.5 0L9.95973 4.11447L14.6329 5.18237L11.4799 8.79316L11.9084 13.5676L7.5 11.6847L3.09161 13.5676L3.52007 8.79316L0.367076 5.18237L5.04027 4.11447L7.5 0Z",
      ),
    ],
    [
      "a star a little less deep than a new one",
      shape(
        "STAR",
        100,
        100,
        "M50 0L61.7557 33.8197L97.5528 34.5492L69.0211 56.1803L79.3893 90.4508L50 70L20.6107 90.4508L30.9789 56.1803L2.4472 34.5492L38.2443 33.8197L50 0Z",
      ),
    ],
    ["a polygon that came without its outline", shape("REGULAR_POLYGON", 64, 58)],
    // Figma runs the gradient over the whole layer, and a field over the
    // triangle alone.
    ["a triangle with a gradient", { ...triangle, ...gradient }],
    // The import has no way to say the gradient is flipped.
    ["a flipped star with a gradient", { ...star, ...gradient, ...mirrored }],
  ])("leaves %s to Figma's own render", (_, node) => {
    expect(run(node).out).toEqual([]);
  });
});

// That what lands is the color Figma has, on every kind of element, is in
// SchemaRenderer.importedGradient.test.tsx.
describe("gradients with a line of their own", () => {
  const red = { r: 1, g: 0, b: 0, a: 1 };
  const clearBlue = { r: 0, g: 0, b: 1, a: 0 };
  /** From 40px inside a 200px wide layer to 40px past its right edge. */
  const handles = [
    { x: 0.2, y: 0.5 },
    { x: 1.2, y: 0.5 },
    { x: 0.2, y: 2.5 },
  ];
  const fill = (type: string) => ({
    type,
    gradientStops: [
      { position: 0, color: red },
      { position: 1, color: clearBlue },
    ],
    gradientHandlePositions: handles,
  });
  const box: FigmaNode = {
    id: "6:1",
    name: "Panel",
    type: "RECTANGLE",
    absoluteBoundingBox: { x: 100, y: 200, width: 200, height: 100 },
    fills: [fill("GRADIENT_LINEAR")],
  };
  const text: FigmaNode = {
    ...box,
    type: "TEXT",
    characters: "Evangeline",
    style: { fontSize: 80, lineHeightPx: 100, textAutoResize: "WIDTH_AND_HEIGHT" },
  };
  const landed = {
    angle: 90,
    stops: [
      { position: 0.2, color: "#FF0000" },
      { position: 1, color: "rgba(51, 0, 204, 0.200)" },
    ],
  };
  const DEG90 = [
    [0, -1, 300],
    [1, 0, 200],
  ];

  it("cuts a see-through one with each channel mixed on its own", () => {
    expect(run(box).out[0].textGradient).toEqual(landed);
    expect(run(text).out[0].textGradient).toEqual(landed);
  });

  it("measures a turned layer along its own sides", () => {
    const { out } = run({
      ...box,
      size: { x: 200, y: 100 },
      relativeTransform: DEG90,
      absoluteBoundingBox: { x: 200, y: 200, width: 100, height: 200 },
    });
    expect(out[0]).toMatchObject({ width: 200, height: 100, rotation: 90, textGradient: landed });
  });

  it("starts inside a border as thick as a browser draws it", () => {
    const strokes = [{ type: "SOLID", color: { r: 0, g: 0, b: 0 } }];
    const start = (strokeWeight: number) =>
      run({ ...box, strokes, strokeWeight, strokeAlign: "INSIDE" }).out[0].textGradient!.stops[0];
    // 1px at least, and whole px: 39 of 198px in, and 38 of 196.
    expect(start(0.4).position).toBe(0.197);
    expect(start(2.5).position).toBe(0.1939);
  });

  it("reads no width off what a turned text paints, or one with an effect", () => {
    const wide = { ...text, style: { ...text.style, textAutoResize: "NONE" } };
    const paints = (x: number, y: number, width: number, height: number) => ({
      absoluteRenderBounds: { x, y, width, height },
    });
    const gradient = (change: Partial<FigmaNode>) =>
      run({ ...wide, ...change }).out[0].textGradient;
    expect(gradient(paints(100, 215, 120, 70))).not.toEqual(landed);
    const blurred = { effects: [{ type: "LAYER_BLUR", radius: 20 }] };
    expect(gradient({ ...blurred, ...paints(80, 195, 160, 110) })).toEqual(landed);
    const turned = {
      size: { x: 200, y: 100 },
      relativeTransform: DEG90,
      absoluteBoundingBox: { x: 200, y: 200, width: 100, height: 200 },
    };
    expect(gradient({ ...turned, ...paints(215, 200, 70, 120) })).toEqual(landed);
  });

  it("counts the lines in a taller layer, whatever letters they hold", () => {
    // 60px words on 48px lines, with a gradient down the first 96px.
    const down = [0, 96 / 300].map((y) => ({ x: 0.5, y }));
    const end = (ink: number) =>
      run({
        ...text,
        absoluteBoundingBox: { x: 100, y: 200, width: 420, height: 300 },
        absoluteRenderBounds: { x: 100, y: 205, width: 300, height: ink },
        fills: [{ ...fill("GRADIENT_LINEAR"), gradientHandlePositions: down }],
        style: { fontSize: 60, lineHeightPx: 48, textAutoResize: "NONE" },
      }).out[0].textGradient!.stops[1].color;
    // One line ends halfway down it, two where it ends. Small letters alone
    // paint half the size, accents over capitals and tails 1.2 of it.
    for (const ink of [30, 44, 72]) expect(end(ink)).toBe("rgba(128, 0, 128, 0.500)");
    for (const ink of [78, 92, 120]) expect(end(ink)).toBe("rgba(0, 0, 255, 0.000)");
  });

  it("reads no width off what a turned box's words paint", () => {
    const { out } = run({
      id: "6:2",
      name: "Badge",
      type: "FRAME",
      cornerRadius: 20,
      size: { x: 240, y: 140 },
      relativeTransform: DEG90,
      absoluteBoundingBox: { x: 200, y: 200, width: 140, height: 240 },
      fills: [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }],
      children: [
        {
          ...text,
          style: { ...text.style, textAutoResize: "NONE" },
          size: { x: 200, y: 100 },
          relativeTransform: [
            [1, 0, 20],
            [0, 1, 20],
          ],
          absoluteBoundingBox: { x: 220, y: 220, width: 100, height: 200 },
          absoluteRenderBounds: { x: 240, y: 224, width: 70, height: 150 },
        },
      ],
    });
    // The box is wider than its words, so the two land apart, turned alike.
    expect(out).toHaveLength(2);
    expect(out[1]).toMatchObject({ type: "text", rotation: 90, textGradient: landed });
  });

  it("moves no stop of a radial one, or of one on text no field can draw", () => {
    const stops = [
      { position: 0, color: "#FF0000" },
      { position: 1, color: "rgba(0, 0, 255, 0.000)" },
    ];
    const [round] = run({ ...box, fills: [fill("GRADIENT_RADIAL")] }).out;
    expect(round.textGradient).toMatchObject({ kind: "radial", center: { x: 0.2, y: 0.5 }, stops });
    const swept = run({ ...text, fills: [fill("GRADIENT_ANGULAR")] });
    expect(swept.out[0].textGradient).toEqual({ angle: 90, stops });
    expect(swept.strings.join()).toContain("approximated as a linear gradient");
  });
});

describe("mask-group image lifting", () => {
  const maskGroup: FigmaNode = {
    id: "9:1",
    name: "Photo mask",
    type: "GROUP",
    absoluteBoundingBox: { x: 354, y: 682, width: 826, height: 787 },
    children: [
      {
        id: "9:2",
        name: "Mask shape",
        type: "RECTANGLE",
        isMask: true,
        maskType: "VECTOR",
        cornerRadius: 40,
        absoluteBoundingBox: { x: 354, y: 682, width: 826, height: 787 },
      },
      {
        id: "9:3",
        name: "photo",
        type: "RECTANGLE",
        absoluteBoundingBox: { x: 200, y: 500, width: 1200, height: 1100 },
        fills: [{ type: "IMAGE", imageRef: "photo-ref" }],
      },
    ],
  };

  it("lifts a rounded-rect outline mask group as ONE image field at the mask's box", () => {
    const { out, warnings } = run(maskGroup);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      type: "image",
      label: "Photo mask",
      sourceNodeId: "9:1", // the GROUP — its render carries the mask-applied crop
      x: 254,
      y: 482,
      width: 826,
      height: 787,
      cornerRadius: { tl: 40, tr: 40, br: 40, bl: 40 },
      objectFit: "cover",
      static: true,
    });
    expect(warnings).toHaveLength(0);
  });

  it("lifts a plain (square) rect mask too, with no radius", () => {
    const { out } = run({
      ...maskGroup,
      children: [{ ...maskGroup.children![0], cornerRadius: undefined }, maskGroup.children![1]],
    });
    expect(out).toHaveLength(1);
    expect(out[0].type).toBe("image");
    expect(out[0].cornerRadius).toBeUndefined();
  });

  it("lifts an alpha-image mask group with a real mask, not a faked radius", () => {
    // The Feature Highlight template's real mask: a RECTANGLE whose IMAGE
    // fill's alpha channel does the masking — no radius can fake that shape,
    // so the field asks for the mask node's own render as its alpha mask.
    const { out, warnings } = run({
      ...maskGroup,
      children: [
        {
          ...maskGroup.children![0],
          maskType: "ALPHA",
          fills: [{ type: "IMAGE", imageRef: "mask-shape-png" }],
        },
        maskGroup.children![1],
      ],
    });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      type: "image",
      sourceNodeId: "9:1", // artwork: the GROUP's masked render
      maskNodeId: "9:2", // mask: the mask child rendered ALONE
      x: 254,
      y: 482,
      width: 826,
      height: 787,
      static: true,
    });
    expect(out[0].cornerRadius).toBeUndefined();
    expect(warnings).toHaveLength(0);
  });

  it("treats an image-filled mask with NO maskType as alpha (mask lift, no radius)", () => {
    const { out } = run({
      ...maskGroup,
      children: [
        {
          ...maskGroup.children![0],
          maskType: undefined,
          fills: [{ type: "IMAGE", imageRef: "mask-shape-png" }],
        },
        maskGroup.children![1],
      ],
    });
    expect(out).toHaveLength(1);
    expect(out[0].maskNodeId).toBe("9:2");
    expect(out[0].cornerRadius).toBeUndefined();
  });

  it("bakes a LUMINANCE mask, with the degraded warning", () => {
    // White-shows semantics the alpha channel can't carry.
    const { out, warnings } = run({
      ...maskGroup,
      children: [{ ...maskGroup.children![0], maskType: "LUMINANCE" }, maskGroup.children![1]],
    });
    expect(out).toHaveLength(0);
    expect(
      warnings.some(
        (w) =>
          w.layer === "Photo mask" &&
          w.severity === "degraded" &&
          w.issue.includes("masked image is baked"),
      ),
    ).toBe(true);
  });

  it("does not lift a mask group holding text (both warnings fire)", () => {
    const { out, warnings, strings } = run({
      ...maskGroup,
      children: [
        ...maskGroup.children!,
        {
          id: "9:4",
          name: "Caption",
          type: "TEXT",
          characters: "hello",
          absoluteBoundingBox: { x: 400, y: 700, width: 100, height: 30 },
          style: { fontSize: 24 },
        },
      ],
    });
    expect(out).toHaveLength(0);
    expect(strings.some((s) => s.includes("can't become a field"))).toBe(true);
    expect(warnings.some((w) => w.issue.includes("masked image is baked"))).toBe(true);
  });

  it("lifts an ellipse-masked group with a real mask", () => {
    const { out, warnings } = run({
      ...maskGroup,
      children: [{ ...maskGroup.children![0], type: "ELLIPSE" }, maskGroup.children![1]],
    });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ type: "image", maskNodeId: "9:2" });
    expect(out[0].cornerRadius).toBeUndefined();
    expect(warnings).toHaveLength(0);
  });
});

describe("raster leaves", () => {
  it("warns when a flattened group swallows text", () => {
    const { out, warnings } = run({
      id: "4:0",
      name: "Masked Badge",
      type: "GROUP",
      absoluteBoundingBox: { x: 0, y: 0, width: 100, height: 100 },
      children: [
        {
          id: "4:0m",
          name: "Mask",
          type: "ELLIPSE",
          isMask: true,
          absoluteBoundingBox: { x: 0, y: 0, width: 100, height: 100 },
        },
        {
          id: "4:0t",
          name: "Label",
          type: "TEXT",
          characters: "NEW",
          absoluteBoundingBox: { x: 10, y: 10, width: 80, height: 20 },
        },
      ],
    });
    expect(out).toHaveLength(0);
    expect(
      warnings.some((w) => w.layer === "Masked Badge" && w.issue.includes("can't become a field")),
    ).toBe(true);
  });

  it("lifts a boolean operation whole as one image object, never its operands", () => {
    const { out } = run({
      id: "4:1",
      name: "Cutout",
      type: "BOOLEAN_OPERATION",
      absoluteBoundingBox: { x: 0, y: 0, width: 100, height: 100 },
      children: [
        {
          id: "4:2",
          name: "operand",
          type: "TEXT",
          characters: "HOLE",
          absoluteBoundingBox: { x: 0, y: 0, width: 100, height: 100 },
        },
      ],
    });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ type: "image", sourceNodeId: "4:1", static: true });
  });
});

describe("container and vector object extraction", () => {
  const pillFrame: FigmaNode = {
    // The SocialPaint job-post pill: a FRAME with one solid fill and a full
    // corner radius holding exactly one skill name.
    id: "7:1",
    name: "Pill",
    type: "FRAME",
    cornerRadius: 999,
    absoluteBoundingBox: { x: 229, y: 1158, width: 293, height: 74 },
    fills: [{ type: "SOLID", color: { r: 0.03, g: 0.18, b: 0.09 } }],
    children: [
      {
        id: "7:2",
        name: "Typescript",
        type: "TEXT",
        characters: "Typescript",
        absoluteBoundingBox: { x: 286, y: 1180, width: 178, height: 30 },
        style: { fontSize: 24, lineHeightPx: 30, textAutoResize: "WIDTH_AND_HEIGHT" },
        fills: [{ type: "SOLID", color: { r: 0.61, g: 1, b: 0.29 } }],
      },
    ],
  };

  it("fuses a solid pill frame into ONE plated text field", () => {
    const { out } = run(pillFrame);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      type: "text",
      label: "Pill",
      sourceNodeId: "7:1",
      // The CONTAINER's box, frame-relative.
      x: 129,
      y: 958,
      width: 293,
      height: 74,
      // Plate from the container's fill; paddings from the child's inset.
      plateColor: "#082E17",
      platePaddingX: 57,
      platePaddingY: 22,
      cornerRadius: { tl: 999, tr: 999, br: 999, bl: 999 },
      align: "center",
      colorHex: "#9CFF4A",
      staticValue: "Typescript",
      static: true,
    });
  });

  it("keeps the split for a card with heading plus body", () => {
    const { out } = run({
      ...pillFrame,
      id: "7:5",
      name: "Card",
      children: [
        { ...pillFrame.children![0], id: "7:6", name: "Heading" },
        {
          id: "7:7",
          name: "Body",
          type: "TEXT",
          characters: "Body copy",
          absoluteBoundingBox: { x: 286, y: 1214, width: 178, height: 30 },
          style: { fontSize: 24 },
        },
      ],
    });
    expect(out).toHaveLength(3);
    expect(out[0]).toMatchObject({ type: "shape", shape: "rect", colorHex: "#082E17" });
    expect(out[0].plateColor).toBeUndefined();
    expect(out[1].type).toBe("text");
    expect(out[2].type).toBe("text");
  });

  it("keeps the split for a single-text container with per-corner radii", () => {
    const { out } = run({
      ...pillFrame,
      id: "7:8",
      cornerRadius: undefined,
      rectangleCornerRadii: [24, 0, 24, 0],
    });
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ type: "shape", shape: "rect" });
  });

  it("lifts a stroked container's backdrop as a stroked shape, and its text", () => {
    const { out } = run({
      id: "7:3",
      name: "Outlined Pill",
      type: "FRAME",
      absoluteBoundingBox: { x: 100, y: 200, width: 200, height: 60 },
      fills: [{ type: "SOLID", color: { r: 0, g: 0, b: 0 } }],
      strokes: [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }],
      strokeWeight: 2,
      children: [
        {
          id: "7:4",
          name: "Label",
          type: "TEXT",
          characters: "MySQL",
          absoluteBoundingBox: { x: 120, y: 215, width: 89, height: 30 },
          style: { fontSize: 24 },
        },
      ],
    });
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ type: "shape", strokeColor: "#FFFFFF", strokeWidthPx: 2 });
    expect(out[1]).toMatchObject({ type: "text", staticValue: "MySQL" });
  });

  // An outlined pill as Figma sends one: a frame that hugs its auto width
  // label, a faint fill, and a faint line inside the edge.
  const outlined: FigmaNode = {
    ...pillFrame,
    id: "7:20",
    layoutMode: "HORIZONTAL",
    layoutSizingHorizontal: "HUG",
    layoutSizingVertical: "HUG",
    fills: [{ type: "SOLID", opacity: 0.08, color: { r: 1, g: 1, b: 1 } }],
    strokes: [{ type: "SOLID", opacity: 0.16, color: { r: 1, g: 1, b: 1 } }],
    strokeWeight: 1.5,
    strokeAlign: "INSIDE",
    absoluteBoundingBox: { x: 229, y: 1158, width: 292, height: 74 },
    children: [{ ...pillFrame.children![0], id: "7:21" }],
  };
  const label = outlined.children![0];

  it("fuses an outlined pill into ONE plated field, fill and line as drawn", () => {
    const { out, warnings } = run(outlined);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      type: "text",
      sourceNodeId: "7:20",
      x: 129,
      y: 958,
      width: 292,
      height: 74,
      plateColor: "#FFFFFF14",
      platePaddingX: 57,
      platePaddingY: 22,
      strokeColor: "#FFFFFF29",
      strokeWidthPx: 1.5,
      colorHex: "#9CFF4A",
      staticValue: "Typescript",
    });
    // Inside is what absent means.
    expect(out[0].strokeAlign).toBeUndefined();
    expect(out[0].opacity).toBeUndefined();
    expect(warnings).toEqual([]);
  });

  it("keeps where the line sits, and says a dashed one came in solid", () => {
    for (const [drawn, stored] of [
      ["CENTER", "center"],
      ["OUTSIDE", "outside"],
    ]) {
      expect(run({ ...outlined, strokeAlign: drawn }).out[0].strokeAlign).toBe(stored);
    }
    const { out, strings } = run({ ...outlined, strokeDashes: [4, 4] });
    expect(out).toHaveLength(1);
    expect(strings.join(" ")).toContain("dashed border approximated as solid");
  });

  it("fuses an outline with no fill onto a plate that paints nothing", () => {
    const { out } = run({ ...outlined, fills: [] });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      sourceNodeId: "7:20",
      plateColor: "#FFFFFF00",
      strokeColor: "#FFFFFF29",
    });
  });

  it("reads a line nobody can see as no outline", () => {
    const unseen: Array<Partial<FigmaNode>> = [
      { strokeWeight: 0 },
      { strokes: [{ type: "SOLID", opacity: 0, color: { r: 1, g: 1, b: 1 } }] },
      { strokes: [{ type: "SOLID", visible: false, color: { r: 1, g: 1, b: 1 } }] },
    ];
    for (const line of unseen) {
      const pill = run({ ...outlined, ...line }).out;
      expect(pill).toHaveLength(1);
      expect(pill[0].plateColor).toBe("#FFFFFF14");
      expect(pill[0].strokeColor).toBeUndefined();
      expect(pill[0].strokeWidthPx).toBeUndefined();
      // Nothing drawn at all: a frame round plain text, not a pill.
      const bare = run({ ...outlined, ...line, fills: [] }).out;
      expect(bare).toHaveLength(1);
      expect(bare[0]).toMatchObject({ type: "text", sourceNodeId: "7:21" });
      expect(bare[0].plateColor).toBeUndefined();
    }
  });

  it("keeps each opacity where it was drawn", () => {
    const { out, warnings } = run({
      ...outlined,
      opacity: 0.5,
      children: [
        {
          ...label,
          opacity: 0.8,
          fills: [{ type: "SOLID", opacity: 0.5, color: { r: 0.61, g: 1, b: 0.29 } }],
        },
      ],
    });
    expect(out[0]).toMatchObject({
      // The frame's own, over everything in it.
      opacity: 50,
      // The label's: 80% of 50%, on the ink alone.
      colorHex: "#9CFF4A66",
      plateColor: "#FFFFFF14",
      strokeColor: "#FFFFFF29",
    });
    expect(warnings).toEqual([]);
    // A filled pill without an outline reads the same way.
    const plain = run({ ...outlined, strokes: [], opacity: 0.5 }).out[0];
    expect(plain).toMatchObject({ opacity: 50, plateColor: "#FFFFFF14", colorHex: "#9CFF4A" });
    expect(plain.strokeColor).toBeUndefined();
  });

  it("folds a gradient label's opacity into the pill's, having no ink to keep it in", () => {
    const { out } = run({
      ...outlined,
      opacity: 0.5,
      children: [
        {
          ...label,
          opacity: 0.8,
          fills: [
            {
              type: "GRADIENT_LINEAR",
              gradientStops: [
                { position: 0, color: { r: 1, g: 0, b: 0 } },
                { position: 1, color: { r: 0, g: 0, b: 1 } },
              ],
            },
          ],
        },
      ],
    });
    expect(out).toHaveLength(1);
    expect(out[0].textGradient?.stops).toHaveLength(2);
    expect(out[0].opacity).toBe(40);
  });

  it("keeps the split for an outlined box a hugging plate would resize", () => {
    const box = outlined.absoluteBoundingBox!;
    const inner = label.absoluteBoundingBox!;
    const style = label.style!;
    const resized: Record<string, FigmaNode> = {
      "text at the left of a wide field": {
        ...outlined,
        absoluteBoundingBox: { ...box, width: 600 },
      },
      "text at the top of a tall one": {
        ...outlined,
        absoluteBoundingBox: { ...box, height: 200 },
      },
      "a label stretched to the box's width": {
        ...outlined,
        children: [{ ...label, style: { ...style, textAutoResize: "HEIGHT" } }],
      },
      "a label of a fixed size": {
        ...outlined,
        children: [{ ...label, style: { ...style, textAutoResize: undefined } }],
      },
      "a label bigger than its box": {
        ...outlined,
        children: [
          {
            ...label,
            absoluteBoundingBox: { ...inner, x: inner.x - 100, width: inner.width + 200 },
          },
        ],
      },
      "a button of a set width, its label in the middle": {
        ...outlined,
        layoutSizingHorizontal: "FIXED",
      },
      "a box as wide as the row it is in": { ...outlined, layoutSizingHorizontal: "FILL" },
      "a set width, as Figma says it on its own axis": {
        ...outlined,
        layoutSizingHorizontal: undefined,
        primaryAxisSizingMode: "FIXED",
      },
      "the same for a column": {
        ...outlined,
        layoutMode: "VERTICAL",
        layoutSizingHorizontal: undefined,
        counterAxisSizingMode: "FIXED",
      },
      "a label that doesn't say how it sizes": {
        ...outlined,
        children: [{ ...label, style: undefined }],
      },
      "a box with no auto layout": {
        ...outlined,
        layoutMode: undefined,
        layoutSizingHorizontal: undefined,
      },
    };
    for (const [what, node] of Object.entries(resized)) {
      const { out } = run(node);
      expect(out, what).toHaveLength(2);
      expect(out[0], what).toMatchObject({ type: "shape", strokeWidthPx: 1.5 });
      expect(out[1].plateColor, what).toBeUndefined();
    }
  });

  it("fuses a pill that hugs its words, whatever sets its height", () => {
    const hugging: Array<Partial<FigmaNode>> = [
      // Taller than its label: the padding above and below takes it up.
      {
        layoutSizingVertical: "FIXED",
        absoluteBoundingBox: { x: 229, y: 1128, width: 292, height: 134 },
      },
      { layoutSizingHorizontal: undefined, primaryAxisSizingMode: "AUTO" },
      { layoutMode: "VERTICAL", layoutSizingHorizontal: undefined },
    ];
    expect(hugging.map((as) => run({ ...outlined, ...as }).out.length)).toEqual([1, 1, 1]);
    expect(run({ ...outlined, ...hugging[0] }).out[0]).toMatchObject({
      height: 134,
      platePaddingX: 57,
      platePaddingY: 52,
    });
  });

  // The same box with a fill and no line, drawn at a size of its own.
  const filled: FigmaNode = {
    ...outlined,
    strokes: [],
    layoutSizingHorizontal: "FIXED",
    layoutSizingVertical: "FIXED",
  };
  const words = label.absoluteBoundingBox!;
  const holding = (
    box: Partial<typeof words>,
    text: Partial<FigmaNode> = {},
    style: FigmaNode["style"] = {},
  ): FigmaNode => ({
    ...filled,
    absoluteBoundingBox: { ...filled.absoluteBoundingBox!, ...box },
    children: [{ ...label, ...text, style: { ...label.style, ...style } }],
  });
  const twoLines = {
    characters: "Type\nscript",
    absoluteBoundingBox: { ...words, height: 60 },
  };
  // The same height, broken where the layer ends.
  const wrapped = { ...twoLines, characters: "Type script" };
  const hugsUpTo = { ...wrapped, maxWidth: words.width };
  const sameBox = (at: typeof words) => ({
    x: at.x - 100,
    y: at.y - 200,
    width: at.width,
    height: at.height,
  });

  it("splits a filled box a plate would draw at another size, each part where it was drawn", () => {
    // The layer is 244 wide, whatever its words are.
    const stretched = { absoluteBoundingBox: { ...words, x: words.x - 33, width: 244 } };
    const resized: Record<string, FigmaNode> = {
      "a label stretched to the box's width": holding({}, stretched, { textAutoResize: "HEIGHT" }),
      "a label of a fixed size": holding({}, stretched, { textAutoResize: undefined }),
      "a label cut off at its layer's edge": holding({}, stretched, { textAutoResize: "TRUNCATE" }),
      "a label at the left of a wide button": holding({ width: 600 }),
      "a label wider than its box": holding({ x: words.x + 39, width: 100 }),
      "lines wider than their box": holding({ x: words.x + 39, width: 100, height: 104 }, twoLines),
      "a number taller than its badge": holding({ y: words.y + 5, height: 20 }),
      "a label at the left of a box held at its least width": {
        ...holding({ x: words.x - 24 }),
        layoutSizingHorizontal: "HUG",
        paddingLeft: 24,
        paddingRight: 24,
      },
      "lines the gap on their left would break again": holding(
        { x: words.x - 58, height: 104 },
        twoLines,
      ),
      "lines in a layer narrower than the gaps leave them": holding(
        { width: 600, height: 104 },
        wrapped,
        { textAutoResize: "HEIGHT" },
      ),
      "wrapped lines with a tenth of a pixel more on their right": holding(
        { width: 292.1, height: 104 },
        wrapped,
        { textAutoResize: "HEIGHT" },
      ),
      "lines that wrap at their most, at the left of a wide box": holding(
        { width: 600, height: 104 },
        hugsUpTo,
      ),
      "a gap too wide on the right for one line": holding({ width: 294 }),
      "a gap too narrow on the right for one line": holding({ width: 289 }),
      "lines in a layer taller than they are": holding(
        { height: 164 },
        { ...twoLines, absoluteBoundingBox: { ...words, height: 120 } },
        { textAutoResize: undefined },
      ),
      "a second line set smaller than the first": holding(
        { height: 92 },
        { ...twoLines, absoluteBoundingBox: { ...words, height: 48 } },
      ),
      "paragraphs with room between them": holding(
        { height: 120 },
        { ...twoLines, absoluteBoundingBox: { ...words, height: 76 } },
        { textAutoResize: "HEIGHT", paragraphSpacing: 16 },
      ),
      "a line in a layer stretched to the box's height": holding(
        { height: 134 },
        { absoluteBoundingBox: { ...words, height: 90 } },
      ),
      "more lines than their layer is tall": holding(
        { height: 104 },
        { ...twoLines, characters: "Type\nscript\nface" },
        { textAutoResize: "HEIGHT" },
      ),
      "lines that end at their limit": holding({ height: 104 }, wrapped, {
        textAutoResize: "HEIGHT",
        maxLines: 2,
      }),
      "a line cut off where its layer stops growing": holding(
        {},
        { maxWidth: words.width },
        { maxLines: 1 },
      ),
      // Its words can be shorter than that.
      "a line in a layer at its least width": holding({}, { minWidth: words.width }),
      // Two lines tall with one in it, and four lines with two showing.
      "a line in a layer at its least height": holding(
        { height: 104 },
        { absoluteBoundingBox: { ...words, height: 60 }, minHeight: 60 },
        { textAutoResize: "HEIGHT" },
      ),
      "lines cut off at their layer's greatest height": holding(
        { height: 104 },
        { ...wrapped, maxHeight: 60 },
        { textAutoResize: "HEIGHT" },
      ),
      // Three of them, with half a line between two, are as tall as four.
      "a list with room between its lines": holding(
        { height: 164 },
        {
          characters: "Type\nscript\nface",
          lineTypes: ["UNORDERED", "UNORDERED", "UNORDERED"],
          absoluteBoundingBox: { ...words, height: 120 },
        },
        { textAutoResize: "HEIGHT" },
      ),
      "an indented line": holding({}, {}, { paragraphIndent: 20 }),
      "lines broken inside a paragraph": holding(
        { height: 104 },
        { ...twoLines, characters: "Type\u{2028}script" },
        { textAutoResize: "HEIGHT" },
      ),
      "a price with a smaller word beside it": holding(
        {},
        {
          characterStyleOverrides: [0, 0, 0, 2, 2],
          styleOverrideTable: { 2: { fontSize: 12 } },
        },
      ),
      "a word in a style the file leaves out": holding(
        {},
        { characterStyleOverrides: [0, 0, 0, 2, 2] },
      ),
      "small capitals": holding({}, {}, { textCase: "SMALL_CAPS" }),
      "small capitals for every letter": holding({}, {}, { textCase: "SMALL_CAPS_FORCED" }),
    };
    for (const [what, node] of Object.entries(resized)) {
      const { out } = run(node);
      expect(out, what).toHaveLength(2);
      expect(out[0], what).toMatchObject({
        type: "shape",
        sourceNodeId: "7:20",
        ...sameBox(node.absoluteBoundingBox!),
      });
      expect(out[1], what).toMatchObject({
        sourceNodeId: "7:21",
        ...sameBox(node.children![0].absoluteBoundingBox!),
      });
      expect(out[1].plateColor, what).toBeUndefined();
    }
  });

  it.each([
    { fontFamily: "Lora" },
    { fontSize: 12 },
    { fontWeight: 800 },
    { italic: true },
    { letterSpacing: 3 },
    { lineHeightPx: 60 },
    { paragraphIndent: 20 },
    { paragraphSpacing: 30 },
    { textCase: "UPPER" },
  ])("splits a filled box whose words change on the way to %o", (change) => {
    const words = { characterStyleOverrides: [0, 0, 0, 2, 2], styleOverrideTable: { 2: change } };
    expect(run(holding({}, words)).out.map((f) => f.type)).toEqual(["shape", "text"]);
  });

  it("counts the whole line of a trimmed label, which a plate would make room for", () => {
    // 17 tall in Figma, trimmed to its capitals; its line is 30.
    const trimmed = (height: number) =>
      run(
        holding(
          { y: words.y + 8.5 - height / 2, height },
          { absoluteBoundingBox: { ...words, height: 17 } },
          { leadingTrim: "CAP_HEIGHT" },
        ),
      ).out.map((f) => f.type);
    expect(trimmed(24)).toEqual(["shape", "text"]);
    expect(trimmed(28)).toEqual(["text"]);
  });

  it("counts lines at the line height a field keeps, which is rounded", () => {
    // 69.29 over 60 is 1.1548 and a field keeps 1.15, which is 0.29 less for
    // every line. Eight of them come out more than 2 short.
    for (const trim of [0, 26]) {
      const lines = (count: number) => {
        const height = 69.29 * count - trim;
        const text = {
          characters: Array(count).fill("Type").join("\n"),
          absoluteBoundingBox: { ...words, height },
        };
        const style = { fontSize: 60, lineHeightPx: 69.29 };
        const trimmed = trim ? { leadingTrim: "CAP_HEIGHT" } : {};
        const box = holding({ height: 69.29 * count + 44 }, text, { ...style, ...trimmed });
        return run(box).out.map((f) => f.type);
      };
      expect(lines(6)).toEqual(["multiline"]);
      expect(lines(8)).toEqual(["shape", "multiline"]);
    }
  });

  it("splits a filled box from a label turned inside it, which keeps its turn", () => {
    const side: Partial<FigmaNode> = {
      relativeTransform: [
        [0, 1, 0],
        [-1, 0, 0],
      ],
      size: { x: 178, y: 30 },
      absoluteBoundingBox: { x: 242, y: 1200, width: 30, height: 178 },
    };
    const box = { x: 229, y: 1158, width: 56, height: 262 };
    // However the box sizes: a plate can't turn what it holds.
    for (const layoutSizingHorizontal of ["FIXED", "HUG"]) {
      const { out } = run({ ...holding(box, side), layoutSizingHorizontal });
      expect(out.map((f) => f.type)).toEqual(["shape", "text"]);
      expect(out[0]).toMatchObject(sameBox(box));
      expect(out[1]).toMatchObject({ rotation: -90, width: 178, height: 30 });
    }
    // Upside down, it takes the room it would upright.
    const over: Partial<FigmaNode> = {
      relativeTransform: [
        [-1, 0, 0],
        [0, -1, 0],
      ],
      size: { x: 178, y: 30 },
    };
    const { out } = run(holding({}, over));
    expect(out.map((f) => f.type)).toEqual(["shape", "text"]);
    expect(out[1]).toMatchObject({ rotation: 180, width: 178, height: 30 });
  });

  it("keeps a filled box whole when its label is mirrored: on its own it would land upside down", () => {
    const flipped: Partial<FigmaNode> = {
      relativeTransform: [
        [-1, 0, 235],
        [0, 1, 22],
      ],
      size: { x: 178, y: 30 },
    };
    for (const box of [{}, { width: 600 }]) {
      const { out } = run(holding(box, flipped));
      expect(out).toHaveLength(1);
      expect(out[0].plateColor).toBe("#FFFFFF14");
      expect(out[0].rotation).toBeUndefined();
    }
  });

  it("keeps a filled box one pill where a plate comes out at its size", () => {
    // filledBoxLanding.test.ts lays these out and measures them.
    const whole: Record<string, FigmaNode> = {
      "a button of a set width, its label in the middle": filled,
      "a pixel more on its right": holding({ width: 293 }),
      "two pixels less, as its words can be one short of their layer": holding({ width: 290 }),
      "a box as wide as the row it is in": { ...filled, layoutSizingHorizontal: "FILL" },
      "a box with no auto layout": {
        ...filled,
        layoutMode: undefined,
        layoutSizingHorizontal: undefined,
      },
      "a badge as tall as its number": holding({ y: words.y, height: 30 }),
      "lines that wrap in the middle": holding({ height: 104 }, wrapped, {
        textAutoResize: "HEIGHT",
      }),
      "lines that wrap at their most, in the middle": holding({ height: 104 }, hugsUpTo),
      "lines with room left under their limit": holding({ height: 104 }, wrapped, {
        textAutoResize: "HEIGHT",
        maxLines: 3,
      }),
      "a line that grows with its words, whatever its limit": holding({}, {}, { maxLines: 1 }),
      "a line with room to grow before it is cut off": holding(
        {},
        { minWidth: 20, maxWidth: 880, minHeight: 20, maxHeight: 60, lineTypes: ["NONE"] },
        { maxLines: 1 },
      ),
      "lines that wrap at their layer's least width": holding(
        { height: 104 },
        { ...wrapped, minWidth: words.width },
        { textAutoResize: "HEIGHT" },
      ),
      "words in another color, and a style no letter has": holding(
        {},
        {
          characterStyleOverrides: [0, 0, 0, 2, 2, 4, 4],
          styleOverrideTable: { 2: {}, 3: { fontSize: 12 }, 4: { fontSize: 24 } },
        },
        { fontWeight: 600 },
      ),
      "lines broken by hand": holding({ height: 104 }, twoLines),
      // The size is right in these, and the plate puts the words in the
      // middle, as it always has.
      "a label at the top of a tall box": holding({ height: 200 }),
      "lines broken by hand at the left of a wide one": holding(
        { width: 600, height: 104 },
        twoLines,
      ),
      "the same in a layer of a set width": holding({ width: 600, height: 104 }, twoLines, {
        textAutoResize: "HEIGHT",
      }),
    };
    for (const [what, node] of Object.entries(whole)) {
      const { out } = run(node);
      expect(out, what).toHaveLength(1);
      expect(out[0], what).toMatchObject({
        plateColor: "#FFFFFF14",
        ...sameBox(node.absoluteBoundingBox!),
      });
    }
  });

  it("leaves a filled pill that hugs its words whole, uneven padding and all", () => {
    const uneven: FigmaNode = {
      ...holding({ x: words.x - 58, width: 178 + 58 + 54 }),
      paddingLeft: 58,
      paddingRight: 54,
    };
    expect(run(uneven).out).toHaveLength(2);
    const { out } = run({ ...uneven, layoutSizingHorizontal: "HUG" });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ width: 290, platePaddingX: 58 });
  });

  it("judges a turned box by its own size, not by the larger box round it", () => {
    const inFrame = (node: FigmaNode): FigmaNode => ({
      id: "7:0",
      name: "Frame",
      type: "FRAME",
      absoluteBoundingBox: { x: 200, y: 1000, width: 800, height: 400 },
      children: [node],
    });
    for (const angle of [8, -30, 90, 180]) {
      // Turned by itself, and with the frame it is in.
      for (const id of ["7:20", "7:0"]) {
        const landed = (node: FigmaNode) => run(turned(inFrame(node), { [id]: angle })).out;
        const turn = { rotation: angle, anchor: "center" };
        expect(landed(filled)).toMatchObject([{ ...turn, width: 292, height: 74 }]);
        expect(landed(holding({ width: 600 }))).toMatchObject([
          { type: "shape", ...turn, width: 600, height: 74 },
          { type: "text", ...turn, width: 178, height: 30 },
        ]);
      }
    }
  });

  it("leaves a turned box whole when nothing says where its text sits in it", () => {
    // 292 by 74, eight degrees round by itself or with the frame it is in.
    const box = holding({ width: 299.5, height: 113.9 }, {}, { textAutoResize: "HEIGHT" });
    for (const relativeTransform of [DEG8, undefined]) {
      const { out } = run({ ...box, relativeTransform, size: { x: 292, y: 74 } });
      expect(out).toHaveLength(1);
      expect(out[0].plateColor).toBe("#FFFFFF14");
    }
    // A text that is mirrored in it sits where nothing else would.
    const mirrored = turned(holding({ width: 600 }), { "7:20": 8, "7:21": 180 }, ["7:21"]);
    expect(run(mirrored).out).toHaveLength(1);
    // Upright, it is the size it was drawn.
    expect(run({ ...holding({ width: 600 }), size: { x: 600, y: 74 } }).out).toHaveLength(2);
  });

  it("leaves a faded box whole: its text would land at full strength", () => {
    const stretched = holding({}, {}, { textAutoResize: "HEIGHT" });
    expect(run(stretched).out).toHaveLength(2);
    const { out } = run({ ...stretched, opacity: 0.5 });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ plateColor: "#FFFFFF14", opacity: 50 });
  });

  it("leaves a border round a headline alone, however well it is centered", () => {
    // A plate would shrink it to the words. With no fill to lift, the border
    // stays in the background and only the headline is an element.
    const border: FigmaNode = {
      ...outlined,
      fills: [],
      layoutMode: "VERTICAL",
      layoutSizingHorizontal: "FIXED",
      layoutSizingVertical: "FIXED",
      absoluteBoundingBox: { x: 140, y: 240, width: 1000, height: 1000 },
      children: [{ ...label, absoluteBoundingBox: { x: 551, y: 725, width: 178, height: 30 } }],
    };
    const { out } = run(border);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ type: "text", sourceNodeId: "7:21", width: 178 });
    expect(out[0].plateColor).toBeUndefined();
  });

  it("keeps the split when the label has a turn or an effect of its own", () => {
    const own: Array<Partial<FigmaNode>> = [
      { relativeTransform: DEG8 },
      {
        effects: [
          { type: "DROP_SHADOW", color: { r: 0, g: 0, b: 0, a: 0.5 }, offset: { x: 0, y: 2 } },
        ],
      },
    ];
    for (const extra of own) {
      const { out } = run({ ...outlined, children: [{ ...label, ...extra }] });
      expect(out.map((f) => f.type)).toEqual(["shape", "text"]);
    }
  });

  it("keeps the split for a stroke a plate can't draw", () => {
    const line = outlined.strokes![0];
    const rich: Array<Partial<FigmaNode>> = [
      { strokes: [line, line] },
      {
        strokes: [
          {
            type: "GRADIENT_LINEAR",
            gradientStops: [{ position: 0, color: { r: 1, g: 1, b: 1 } }],
          },
        ],
      },
      { individualStrokeWeights: { top: 0, right: 0, bottom: 1.5, left: 0 } },
      { effects: [{ type: "DROP_SHADOW", color: { r: 0, g: 0, b: 0, a: 0.5 } }] },
    ];
    for (const extra of rich) {
      for (const fills of [outlined.fills!, []]) {
        const { out } = run({ ...outlined, ...extra, fills });
        expect(out.some((f) => f.plateColor)).toBe(false);
        expect(out.at(-1)).toMatchObject({ type: "text", sourceNodeId: "7:21" });
      }
    }
  });

  it("leaves lines in a pill the width they were drawn at", () => {
    const [pad, words] = [28.746, 178];
    const at = { x: 229, y: 1158, width: words + 2 * pad, height: 104 };
    const node: FigmaNode = {
      ...outlined,
      absoluteBoundingBox: at,
      children: [
        {
          ...label,
          characters: "Type\nscript",
          absoluteBoundingBox: { x: at.x + pad, y: 1180, width: words, height: 60 },
        },
      ],
    };
    for (const strokes of [outlined.strokes, []]) {
      const { width, platePaddingX } = run({ ...node, strokes }).out[0];
      expect(platePaddingX).toBeCloseTo(pad, 1);
      expect(width - 2 * platePaddingX!).toBeGreaterThanOrEqual(words);
    }
  });

  it("gives back a hundredth of a pill's padding where rounding leaves its lines short", () => {
    const padding = (left: number, width: number, right = left) => {
      const at = { x: 229, y: 1158, width: left + width + right, height: 104 };
      const layer = { x: at.x + left, y: 1180, width, height: 60 };
      const text = { ...label, characters: "Type\nscript", absoluteBoundingBox: layer };
      const hugs = { layoutSizingHorizontal: "HUG", paddingLeft: left, paddingRight: right };
      return run({ ...filled, ...hugs, absoluteBoundingBox: at, children: [text] }).out[0]
        .platePaddingX;
    };
    // 227.92 less 52.46 twice is a hair under 123, and a line that wide breaks.
    expect(padding(52.4609375, 123)).toBe(52.45);
    // The rest keep theirs: with room left, in whole pixels, and uneven.
    expect(padding(52.46875, 123)).toBe(52.46);
    expect(padding(24, 244.33)).toBe(24);
    expect(padding(28.5, 178, 24)).toBe(28.5);
  });

  it("keeps the side that lines in an outlined box sit on", () => {
    const lines = (align: string): FigmaNode => ({
      ...outlined,
      absoluteBoundingBox: { x: 229, y: 1158, width: 292, height: 104 },
      children: [
        {
          ...label,
          characters: "Type\nscript",
          absoluteBoundingBox: { x: 286, y: 1180, width: 178, height: 60 },
          style: { ...label.style, textAlignHorizontal: align },
        },
      ],
    });
    for (const [drawn, stored] of [
      ["LEFT", "left"],
      ["CENTER", "center"],
      ["RIGHT", "right"],
    ]) {
      const { out } = run(lines(drawn));
      expect(out).toHaveLength(1);
      expect(out[0]).toMatchObject({ type: "multiline", align: stored, platePaddingY: 22 });
    }
  });

  it("measures a turned pill's padding along the pill, not its bounding box", () => {
    const turn = (deg: number) => {
      const r = (deg * Math.PI) / 180;
      const box = (w: number, h: number) => {
        const width = Math.abs(w * Math.cos(r)) + Math.abs(h * Math.sin(r));
        const height = Math.abs(w * Math.sin(r)) + Math.abs(h * Math.cos(r));
        return { x: 600 - width / 2, y: 800 - height / 2, width, height };
      };
      return run({
        ...outlined,
        relativeTransform: [
          [Math.cos(r), -Math.sin(r), 0],
          [Math.sin(r), Math.cos(r), 0],
        ],
        size: { x: 292, y: 74 },
        absoluteBoundingBox: box(292, 74),
        children: [{ ...label, size: { x: 178, y: 30 }, absoluteBoundingBox: box(178, 30) }],
      }).out;
    };
    for (const deg of [8, -30, 90]) {
      const out = turn(deg);
      expect(out).toHaveLength(1);
      expect(out[0]).toMatchObject({
        type: "text",
        rotation: deg,
        width: 292,
        height: 74,
        platePaddingX: 57,
        platePaddingY: 22,
      });
    }
  });

  it("lifts an all-vector group as a single image object", () => {
    // The SocialPaint logo: a group of two vectors (mark + wordmark). One
    // movable object, not pixels frozen into the plate.
    const { out } = run({
      id: "8:1",
      name: "Logo",
      type: "GROUP",
      absoluteBoundingBox: { x: 172, y: 358, width: 299, height: 52 },
      children: [
        {
          id: "8:2",
          name: "Union",
          type: "VECTOR",
          absoluteBoundingBox: { x: 172, y: 358, width: 48, height: 48 },
          fillGeometry: [{ path: "M0 0L48 48Z" }],
        },
        {
          id: "8:3",
          name: "socialpaint",
          type: "VECTOR",
          absoluteBoundingBox: { x: 232, y: 363, width: 239, height: 47 },
          fillGeometry: [{ path: "M0 0L239 47Z" }],
        },
      ],
    });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      type: "image",
      sourceNodeId: "8:1",
      label: "Logo",
      x: 72,
      y: 158,
      width: 299,
      height: 52,
      static: true,
    });
    expect(out[0].fillImageRef).toBeUndefined();
  });

  it("does not object-lift subtrees containing text or images", () => {
    const { out } = run({
      id: "8:4",
      name: "Card",
      type: "GROUP",
      absoluteBoundingBox: { x: 100, y: 200, width: 200, height: 100 },
      children: [
        {
          id: "8:5",
          name: "mark",
          type: "VECTOR",
          absoluteBoundingBox: { x: 100, y: 200, width: 40, height: 40 },
          fillGeometry: [{ path: "M0 0Z" }],
        },
        {
          id: "8:6",
          name: "Caption",
          type: "TEXT",
          characters: "hello",
          absoluteBoundingBox: { x: 150, y: 210, width: 80, height: 20 },
        },
      ],
    });
    // The group is NOT one object — the vector lifts alone, the text lifts
    // as its own field.
    expect(out).toHaveLength(2);
    expect(out.map((f) => f.sourceNodeId).sort()).toEqual(["8:5", "8:6"]);
  });
});

describe("transformOf", () => {
  it("reads rotation from the matrix and true size from the node", () => {
    const t = transformOf({ relativeTransform: DEG8, size: { x: 400, y: 60 } });
    expect(t.rotation).toBeCloseTo(8, 5);
    expect(t.size).toEqual({ x: 400, y: 60 });
  });

  it("treats near-zero rotation as unrotated", () => {
    expect(
      transformOf({
        relativeTransform: [
          [1, 0, 10],
          [0, 1, 20],
        ],
        size: { x: 5, y: 5 },
      }).rotation,
    ).toBeUndefined();
    expect(transformOf({}).rotation).toBeUndefined();
  });
});

describe("cap-trimmed text", () => {
  const frame0 = { x: 0, y: 0, width: 1080, height: 1350 };
  const trimmed = (height: number): FigmaNode => ({
    id: "9:1",
    name: "Prompt",
    type: "TEXT",
    characters: "Make a post",
    absoluteBoundingBox: { x: 80, y: 100, width: 528, height },
    style: { fontSize: 16, lineHeightPx: 24, leadingTrim: "CAP_HEIGHT" },
  });

  it("grows a one-line cap-trimmed box back to its line, split evenly", () => {
    const out: SuggestedField[] = [];
    walk(trimmed(12), frame0, out, [], new Set(), new Set());
    expect(out[0]).toMatchObject({ type: "text", y: 94, height: 24 });
  });

  it("counts lines from a trimmed box as whole lines plus a cap", () => {
    const out: SuggestedField[] = [];
    walk(trimmed(36), frame0, out, [], new Set(), new Set());
    expect(out[0]).toMatchObject({ type: "multiline", y: 94, height: 48 });
  });
});

describe("cropRectOf", () => {
  it("turns a crop window inside out into the image's rect in the layer", () => {
    // The layer shows the middle half of the image, horizontally.
    expect(
      cropRectOf({
        type: "IMAGE",
        scaleMode: "CROP",
        imageTransform: [
          [0.5, 0, 0.25],
          [0, 1, 0],
        ],
      }),
    ).toEqual({ x: -0.5, y: 0, width: 2, height: 1 });
  });

  it("is undefined for a plain cover, null for what a rect can't say", () => {
    expect(cropRectOf({ type: "IMAGE", scaleMode: "FILL" })).toBeUndefined();
    expect(cropRectOf({ type: "IMAGE", scaleMode: "TILE" })).toBeNull();
    expect(
      cropRectOf({
        type: "IMAGE",
        scaleMode: "CROP",
        imageTransform: [
          [0.5, 0.2, 0],
          [0, 1, 0],
        ],
      }),
    ).toBeNull();
  });
});
