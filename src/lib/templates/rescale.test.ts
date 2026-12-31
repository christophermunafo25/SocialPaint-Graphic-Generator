import { describe, expect, it } from "vitest";
import type { LayoutGroup, NewTemplateInput, TemplateField } from "../types";
import { keepLinesOnEdges, movedPlace, rescaleTemplate, sameAspect, savedBox } from "./rescale";

const baseField = (extra: Partial<TemplateField> = {}): TemplateField => ({
  id: "f1",
  label: "Headline",
  type: "text",
  fieldKey: "headline",
  x: 100,
  y: 200,
  width: 400,
  height: 120,
  ...extra,
});

const baseDraft = (extra: Partial<NewTemplateInput> = {}): NewTemplateInput => ({
  companyId: "c1",
  name: "T",
  description: "",
  category: "",
  tags: [],
  status: "draft",
  canvasWidth: 1080,
  canvasHeight: 1080,
  backgroundUrl: "",
  fields: [],
  captionTemplate: "",
  ...extra,
});

describe("sameAspect", () => {
  it("accepts a uniform scale and rejects an aspect change", () => {
    expect(sameAspect({ width: 1080, height: 1080 }, { width: 1440, height: 1440 })).toBe(true);
    expect(sameAspect({ width: 1080, height: 1080 }, { width: 1080, height: 1920 })).toBe(false);
  });

  it("tolerates rounding-sized deviation (0.5%)", () => {
    // 1200×627 → 2400×1251 is off by well under half a percent.
    expect(sameAspect({ width: 1200, height: 627 }, { width: 2400, height: 1251 })).toBe(true);
  });
});

// A save puts boxes on whole pixels and leaves a line its fraction.
describe("keepLinesOnEdges", () => {
  const rect = (id: string, x: number, y: number, width: number, height: number) =>
    baseField({ id, type: "shape", shape: "rect", x, y, width, height });
  /** Where moving them all by this much and saving them leaves each box. */
  const moved = (was: TemplateField[], dx: number, dy: number, still?: TemplateField) => {
    const saved = was.map((f) =>
      f === still ? f : { ...f, ...savedBox(f, { ...f, ...movedPlace(f, dx, dy) }) },
    );
    return keepLinesOnEdges(was, saved).map((f) => [f.x, f.y, f.width, f.height]);
  };
  const card = rect("card", 300.5, 100.5, 200, 150.5);
  const above = rect("above", 300.5, 99, 200, 1.5);

  it("keeps a line on whichever edge of a card between two pixels it is on", () => {
    const below = rect("below", 300.5, 251, 200, 1.5);
    const left = rect("left", 299, 100.5, 1.5, 150);
    const right = rect("right", 500.5, 100.5, 1.5, 150);
    // The card is saved from 111 to 262, which is half a pixel and a whole one
    // further than it was moved.
    expect(moved([above, below, left, right, card], 10, 10)).toEqual([
      [311, 109.5, 200, 1.5],
      [311, 262, 200, 1.5],
      [309.5, 111, 1.5, 150],
      [511, 111, 1.5, 150],
      [311, 111, 200, 151],
    ]);
  });

  it("takes edges a hundredth apart for one, which is as near as an import puts them", () => {
    const thirds = { ...card, y: 100.33 };
    expect(moved([{ ...above, y: 98.84 }, thirds], 10, 10)[0]).toEqual([311, 108.5, 200, 1.5]);
  });

  it("does so for a card that hangs from its middle, and for a line that does", () => {
    const hung = { ...rect("hung", 400.5, 175.5, 200, 150.5), anchor: "center" as const };
    const line = { ...rect("line", 400.5, 99.5, 200, 1.5), anchor: "center" as const };
    // The card comes to 411, 186 and 151 tall: from 110.5 down.
    expect(moved([line, hung], 10, 10)).toEqual([
      [411, 109.75, 200, 1.5],
      [411, 186, 200, 151],
    ]);
  });

  it("keeps two decimals, on a card whose size does too, as it does in a group", () => {
    const was = [rect("line", 100, 22.24, 200, 1.5), rect("card", 100, 0, 200, 22.24)];
    const now = was.map((f) => ({ ...f, ...movedPlace(f, 0, 10) }));
    expect(keepLinesOnEdges(was, now)[0].y).toBe(32.24);
  });

  it("moves a line on no edge by whole pixels", () => {
    const inside = rect("inside", 320.25, 180.5, 100, 1.5);
    const near = rect("near", 320.25, 98.9, 100, 1.5); // a tenth of a pixel off the card
    const before = rect("before", 40, 99, 100, 1.5);
    const after = rect("after", 700, 99, 100, 1.5);
    expect(moved([card, inside, near, before, after], 10.4, 10.4).slice(1)).toEqual([
      [330.25, 190.5, 100, 1.5],
      [330.25, 108.9, 100, 1.5],
      [50, 109, 100, 1.5],
      [710, 109, 100, 1.5],
    ]);
  });

  it("leaves a line alone that moves without its card, or whose card is turned", () => {
    expect(moved([card, above], 1, 1, card)[1]).toEqual([301.5, 100, 200, 1.5]);
    // The card's edges move by half a pixel.
    expect(moved([card, above], 0.4, 0.4, above)[1]).toEqual([300.5, 99, 200, 1.5]);
    expect(moved([{ ...card, rotation: 3 }, above], 10, 10)[1]).toEqual([310.5, 109, 200, 1.5]);
    expect(moved([card, { ...above, rotation: 3 }], 10, 10)[1]).toEqual([310.5, 109, 200, 1.5]);
  });

  it("leaves one alone when the two are turned, or turned back to level", () => {
    // A turned box is drawn apart from the edges it has.
    const turn = (f: TemplateField) => ({ ...f, rotation: 15 });
    const to = { ...above, x: 40, y: 700 };
    for (const [was, saved] of [
      [
        [turn(card), above],
        [{ ...card }, to],
      ],
      [
        [card, turn(above)],
        [{ ...card }, to],
      ],
      [
        [card, above],
        [turn(card), to],
      ],
      [
        [card, above],
        [{ ...card }, turn(to)],
      ],
    ]) {
      expect(keepLinesOnEdges(was, saved)[1]).toEqual(saved[1]);
    }
  });

  it("leaves every other box where it was rounded to", () => {
    // From 250.65: the card's lower edge is saved at 260, and this at 261.
    const under = rect("under", 300.5, 250.65, 200, 50);
    expect(moved([{ ...card, y: 100.25, height: 150.4 }, under], 10, 10)).toEqual([
      [311, 110, 200, 150],
      [311, 261, 200, 50],
    ]);
  });

  it("makes up for all that is rounded: the card's place, its size and the line's step", () => {
    const box = rect("box", 500.5, 300.25, 200, 200.5);
    const under = rect("under", 500.5, 500.75, 200, 1.5);
    // The card ends at 562 where it was to end at 561.15, and the line went by
    // 60 of the 60.4.
    expect(moved([box, under], 40.3, 60.4)).toEqual([
      [541, 361, 200, 201],
      [541, 562, 200, 1.5],
    ]);
  });

  describe("for boxes that didn't all go alike", () => {
    const flat = rect("flat", 300, 300.25, 200, 150);
    const over = rect("over", 300, 298.75, 200, 1.5);
    /** Where the line is saved, with the two of them headed for these places. */
    const line = (cardTo: Partial<TemplateField>, lineTo: Partial<TemplateField>) => {
      const was = [flat, over];
      const now = [
        { ...flat, ...cardTo },
        { ...over, ...lineTo },
      ];
      const saved = now.map((f, i) => ({ ...f, ...savedBox(was[i], f) }));
      const { x, y } = keepLinesOnEdges(was, saved, now)[1];
      return [x, y];
    };

    it("puts a line back that is still on its edge", () => {
      expect(line({ x: 340.4 }, { x: 320.2 })).toEqual([320.2, 298.5]);
    });

    it("leaves one that was moved off it, though it came to another", () => {
      // Lined up on their tops: the card is saved at 101.
      expect(line({ y: 100.5 }, { y: 100.5 })).toEqual([300, 100.5]);
    });

    it("leaves one that is beside the card now, whichever of the two went there", () => {
      expect(line({}, { x: 80 })).toEqual([80, 298.75]);
      expect(line({ x: 700 }, {})).toEqual([300, 298.75]);
    });
  });
});

describe("rescaleTemplate — uniform scale", () => {
  const draft = baseDraft({
    fields: [
      baseField({
        fontSizePx: 48,
        minFontSizePx: 24,
        letterSpacingPx: 1.5,
        lineHeight: 1.2,
        cornerRadius: { tl: 12, tr: 12, br: 12, bl: 12 },
      }),
    ],
  });
  const { draft: out, warnings } = rescaleTemplate(draft, { width: 1440, height: 1440 });
  const f = out.fields[0];

  it("multiplies every geometric property by 4/3 and rounds once", () => {
    expect(out.canvasWidth).toBe(1440);
    expect(out.canvasHeight).toBe(1440);
    expect(f.x).toBe(133); // 100 × 4/3 = 133.33 → rounded once at the end
    expect(f.y).toBe(267);
    expect(f.width).toBe(533);
    expect(f.height).toBe(160);
    expect(f.fontSizePx).toBe(64);
    expect(f.minFontSizePx).toBe(32);
    expect(f.letterSpacingPx).toBe(2);
    expect(f.cornerRadius).toEqual({ tl: 16, tr: 16, br: 16, bl: 16 });
  });

  it("never scales lineHeight — it is a multiplier, not a length", () => {
    expect(f.lineHeight).toBe(1.2);
  });

  it("keeps an outline to the hundredth, a pill's and a shape's", () => {
    const outlined = [
      baseField({ type: "text", plateColor: "#FFFFFF14", strokeWidthPx: 1.5 }),
      baseField({ type: "shape", strokeWidthPx: 1.5 }),
      baseField({ type: "shape", strokeWidthPx: 4 }),
    ];
    const widths = (side: number) =>
      rescaleTemplate(baseDraft({ fields: outlined }), {
        width: side,
        height: side,
      }).draft.fields.map((field) => field.strokeWidthPx);
    expect(widths(1440)).toEqual([2, 2, 5.33]);
    expect(widths(1350)).toEqual([1.88, 1.88, 5]); // 1.5 × 1.25
    expect(widths(540)).toEqual([1, 1, 2]); // never thinner than 1px
  });

  it("keeps a line's thickness to the hundredth too, and rounds every other side", () => {
    const rect = (width: number, height: number) =>
      baseField({ type: "shape", shape: "rect", width, height });
    const fields = [rect(400, 1.5), rect(1.5, 400), rect(400, 2), rect(400, 120.5)];
    const sizes = (side: number) =>
      rescaleTemplate(baseDraft({ fields }), { width: side, height: side }).draft.fields.map(
        ({ width, height }) => [width, height],
      );
    expect(sizes(1080)).toEqual([
      [400, 1.5],
      [1.5, 400],
      [400, 2],
      [400, 121],
    ]);
    expect(sizes(1350)).toEqual([
      [500, 1.88],
      [1.88, 500],
      [500, 3],
      [500, 151],
    ]);
    expect(sizes(540).slice(0, 2)).toEqual([
      [200, 1], // never thinner than 1px
      [1, 200],
    ]);
    expect(sizes(3240)[0]).toEqual([1200, 5]); // 4.5px, no longer a line
  });

  it("keeps such a line on the edge of its card, and rounds the place of a whole one", () => {
    const rect = (y: number, height: number) =>
      baseField({ type: "shape", shape: "rect", y, height });
    // The last is on no card's edge.
    const fields = [rect(298.5, 1.5), rect(300, 200), rect(298.5, 2), rect(700.5, 1.5)];
    const boxes = (side: number) =>
      rescaleTemplate(baseDraft({ fields }), { width: side, height: side }).draft.fields.map(
        (f) => [f.y, f.height],
      );
    expect(boxes(1620)).toEqual([
      [447.75, 2.25],
      [450, 300],
      [448, 3],
      [1050.75, 2.25],
    ]);
    // Half as large it is a whole 1px, so its place is whole as well.
    expect(boxes(540).slice(0, 2)).toEqual([
      [149, 1],
      [150, 100],
    ]);
  });

  it("keeps it there where the card has to be rounded", () => {
    const rect = (y: number, height: number) =>
      baseField({ type: "shape", shape: "rect", y, height });
    // Three quarters as large the card is from 75.75 to 226.5: 76, and 151 tall.
    const fields = [rect(99.5, 1.5), rect(101, 201), rect(302, 2.5)];
    const { draft: out } = rescaleTemplate(baseDraft({ fields }), { width: 810, height: 810 });
    expect(out.fields.map((f) => [f.y, f.height])).toEqual([
      [74.87, 1.13],
      [76, 151],
      [227, 1.88],
    ]);
  });

  it("keeps it there when the line comes out whole", () => {
    const rect = (y: number, height: number) =>
      baseField({ type: "shape", shape: "rect", y, height });
    // Twice as large the card is from 200.6 to 401.2: 201, and 201 tall.
    const fields = [rect(200.6, 1.5), rect(100.3, 100.3), rect(200.6, 2), rect(700.3, 1.5)];
    const { draft: out } = rescaleTemplate(baseDraft({ fields }), { width: 2160, height: 2160 });
    expect(out.fields.map((f) => [f.y, f.height])).toEqual([
      [402, 3],
      [201, 201],
      [401, 4], // whole before as well, so rounded on its own as it always was
      [1401, 3], // on no card, and on a whole pixel now that its thickness is one
    ]);
  });

  it("keeps it there on a much larger canvas, where a hundredth between them is three", () => {
    const rect = (y: number, height: number) =>
      baseField({ type: "shape", shape: "rect", y, height });
    const fields = [rect(99.09, 1.25), rect(100.33, 200)];
    const { draft: out } = rescaleTemplate(baseDraft({ fields }), { width: 3240, height: 3240 });
    expect(out.fields.map((f) => [f.y, f.height])).toEqual([
      [297.25, 3.75],
      [301, 600],
    ]);
  });

  it("emits no warnings for a uniform scale", () => {
    expect(warnings).toEqual([]);
  });

  it("leaves properties that were absent absent", () => {
    expect("textGradient" in f).toBe(false);
    expect(f.fontWeight).toBeUndefined();
  });
});

describe("rescaleTemplate — non-uniform scale", () => {
  it("scales type by min(sx, sy) so text never outgrows a narrowed box", () => {
    // 1080×1080 → 1080×1920: sx = 1, sy ≈ 1.78, min = 1.
    const draft = baseDraft({
      fields: [baseField({ fontSizePx: 48, letterSpacingPx: 1.5 })],
    });
    const { draft: out } = rescaleTemplate(draft, { width: 1080, height: 1920 });
    const f = out.fields[0];
    expect(f.x).toBe(100); // sx = 1
    expect(f.y).toBe(356); // 200 × 1920/1080
    expect(f.width).toBe(400);
    expect(f.height).toBe(213); // 120 × 16/9
    expect(f.fontSizePx).toBe(48); // min(sx, sy) = 1
    expect(f.letterSpacingPx).toBe(1.5);
  });

  it("keeps a rotated field proportional and warns, naming it", () => {
    const draft = baseDraft({ fields: [baseField({ rotation: 15 })] });
    const { draft: out, warnings } = rescaleTemplate(draft, { width: 1080, height: 1920 });
    const f = out.fields[0];
    // Box scaled by min(sx, sy) = 1 on BOTH axes; position still per-axis.
    expect(f.width).toBe(400);
    expect(f.height).toBe(120);
    expect(f.y).toBe(356);
    expect(warnings).toHaveLength(1);
    expect(warnings[0].reason).toBe("rotated");
    expect(warnings[0].message).toContain("Headline");
  });

  it("keeps an aspect-locked image field proportional and warns", () => {
    const draft = baseDraft({
      fields: [baseField({ type: "image", aspectRatio: 1, label: "Headshot" })],
    });
    const { draft: out, warnings } = rescaleTemplate(draft, { width: 1080, height: 1920 });
    expect(out.fields[0].width).toBe(400);
    expect(out.fields[0].height).toBe(120);
    expect(out.fields[0].aspectRatio).toBe(1); // the guardrail itself is untouched
    expect(warnings).toHaveLength(1);
    expect(warnings[0].reason).toBe("aspect-locked");
    expect(warnings[0].message).toContain("Headshot");
  });

  it("leaves a line where it goes when the photo it was under keeps its shape", () => {
    const photo = { ...baseField({ type: "image", y: 100, height: 200 }), aspectRatio: 2 };
    const line = (y: number) => baseField({ type: "shape", shape: "rect", y, height: 1.5 });
    const { draft: out } = rescaleTemplate(baseDraft({ fields: [line(98.5), photo, line(300)] }), {
      width: 1080,
      height: 1350,
    });
    // A quarter taller: the photo starts further down, and is no taller.
    expect(out.fields.map((f) => [f.y, f.height])).toEqual([
      [123.12, 1.88],
      [125, 200],
      [375, 1.88],
    ]);
  });

  it("keeps an ellipse proportional and warns; a rect stretches silently", () => {
    const draft = baseDraft({
      fields: [
        baseField({ id: "e", fieldKey: "e", label: "Dot", type: "shape", shape: "ellipse" }),
        baseField({ id: "r", fieldKey: "r", label: "Bar", type: "shape", shape: "rect" }),
      ],
    });
    const { draft: out, warnings } = rescaleTemplate(draft, { width: 1080, height: 1920 });
    expect(out.fields[0].height).toBe(120); // uniform (min = 1)
    expect(out.fields[1].height).toBe(213); // rects may stretch
    expect(warnings).toHaveLength(1);
    expect(warnings[0].reason).toBe("shaped");
  });

  it("does not warn about rotated fields when the scale is uniform", () => {
    const draft = baseDraft({ fields: [baseField({ rotation: 15 })] });
    const { warnings } = rescaleTemplate(draft, { width: 1440, height: 1440 });
    expect(warnings).toEqual([]);
  });
});

describe("rescaleTemplate — layout groups", () => {
  const group = (extra: Partial<LayoutGroup> = {}): LayoutGroup => ({
    id: "g1",
    name: "Stack",
    direction: "vertical",
    gap: 24,
    anchor: "start",
    align: "center",
    x: 90,
    y: 180,
    crossSize: 600,
    children: ["headline"],
    ...extra,
  });

  it("scales gap on the main axis and crossSize on the cross axis", () => {
    // 1080×1080 → 2160×1080: sx = 2, sy = 1.
    const draft = baseDraft({
      fields: [baseField()],
      layoutGroups: [group(), group({ id: "g2", direction: "horizontal", children: ["group:g1"] })],
    });
    const { draft: out } = rescaleTemplate(draft, { width: 2160, height: 1080 });
    const [v, hz] = out.layoutGroups!;
    // Vertical: gap runs along y (sy = 1), crossSize across x (sx = 2).
    expect(v.gap).toBe(24);
    expect(v.crossSize).toBe(1200);
    expect(v.x).toBe(180);
    expect(v.y).toBe(180);
    // Horizontal, including one nesting another: axes swap.
    expect(hz.gap).toBe(48);
    expect(hz.crossSize).toBe(600);
    // Non-geometry survives verbatim.
    expect(hz.children).toEqual(["group:g1"]);
  });

  it("scales padding, the line gap and a fixed length, and keeps Fill exact", () => {
    // 1080×1080 → 1620×1080: sx = 1.5, sy = 1.
    const draft = baseDraft({
      fields: [baseField()],
      layoutGroups: [
        group({ id: "c", direction: "horizontal", mainSize: 303, wrap: true, lineGap: 7 }),
        group({
          id: "p",
          crossSize: 333,
          padding: { top: 10, right: 15, bottom: 10, left: 15 },
          children: ["group:c"],
          fill: ["group:c"],
        }),
      ],
    });
    const { draft: out } = rescaleTemplate(draft, { width: 1620, height: 1080 });
    const [c, p] = out.layoutGroups!;
    expect(p.padding).toEqual({ top: 10, right: 23, bottom: 10, left: 23 });
    expect(p.crossSize).toBe(500);
    expect(p).not.toHaveProperty("mainSize");
    expect(p).not.toHaveProperty("lineGap");
    // Horizontal: lines stack down (sy = 1).
    expect(c.lineGap).toBe(7);
    // 303 × 1.5 rounds to 455, but Fill holds it to the parent's inner width.
    expect(c.mainSize).toBe(500 - 23 - 23);
    expect(c).not.toHaveProperty("padding");
  });

  it("leaves a draft with no groups without a layoutGroups key", () => {
    const { draft: out } = rescaleTemplate(baseDraft({ fields: [baseField()] }), {
      width: 1440,
      height: 1440,
    });
    expect("layoutGroups" in out).toBe(false);
  });
});

describe("rescaleTemplate — completeness", () => {
  /** EVERY TemplateField property, so adding one without deciding whether it
   * scales fails here at compile time (`Required<TemplateField>` stops
   * compiling) — the next person gets a build error, not a silent bug. */
  const fullField: Required<TemplateField> = {
    id: "f1",
    label: "Everything",
    type: "text",
    fieldKey: "everything",
    x: 100,
    y: 200,
    width: 400,
    height: 120,
    rotation: 0, // 0 keeps the scale per-axis; rotation itself must not scale
    flipX: false,
    flipY: false,
    anchor: "topLeft",
    zIndex: 3,
    static: false,
    staticValue: "",
    cornerRadius: { tl: 8, tr: 8, br: 8, bl: 8 },
    opacity: 80,
    blendMode: "multiply", // a look, not a length
    constraints: { horizontal: "leftRight", vertical: "top" }, // read by reflow only
    shape: "rect",
    strokeColor: "#445566",
    strokeWidthPx: 4,
    strokeAlign: "outside", // where the stroke sits, not a length
    effects: [{ type: "dropShadow", x: 8, y: 8, blur: 32, color: "#0000001A" }],
    // viewBox units: the art fits the box, so nothing in it is a canvas length
    vector: { viewBox: [0, 0, 24, 24], paths: [{ d: "M5 12h14" }], stroke: { width: 2 } },
    plateColor: "#082E17",
    platePaddingX: 24,
    platePaddingY: 12,
    maskUrl: "template-backgrounds/c1/masks/1.png", // stretches with the box — nothing to scale
    imageRect: { x: -0.1, y: 0, width: 1.2, height: 1 }, // box fractions, so it scales with the box
    sourceNodeId: "1:2",
    typeStyleKey: "heading",
    fontFamily: "Inter",
    fontWeight: 700,
    fontStyle: "normal",
    fontStretch: "normal",
    fontSizePx: 48,
    minFontSizePx: 24,
    minFontScale: 0.75, // a fraction of the set size, so it never rescales
    colorHex: "#112233",
    textGradient: { angle: 90, stops: [{ position: 0, color: "#000000" }] },
    align: "left",
    verticalAlign: "top",
    uppercase: false,
    letterSpacingPx: 2,
    lineHeight: 1.4,
    maxLength: 60,
    textSizing: "shrink",
    objectFit: "cover",
    aspectRatio: 1.5,
    options: ["a"],
    placeholder: "Type here",
    entries: [{ key: "title", label: "Title" }], // what the member fills, not a length
    joiner: ", ",
    required: true,
    optional: false,
  };

  /** The px-length properties that MUST change under a 2× scale. */
  const MUST_SCALE: Array<keyof TemplateField> = [
    "x",
    "y",
    "width",
    "height",
    "fontSizePx",
    "minFontSizePx",
    "letterSpacingPx",
    "cornerRadius",
    "strokeWidthPx",
    "platePaddingX",
    "platePaddingY",
    "effects",
  ];

  it("scales every geometric property and nothing else", () => {
    const draft = baseDraft({ fields: [fullField] });
    const { draft: out } = rescaleTemplate(draft, { width: 2160, height: 2160 });
    const f = out.fields[0];
    for (const key of MUST_SCALE) {
      expect(f[key], `expected ${key} to scale`).not.toEqual(fullField[key]);
    }
    for (const key of Object.keys(fullField) as Array<keyof TemplateField>) {
      if (MUST_SCALE.includes(key)) continue;
      expect(f[key], `expected ${key} to survive unchanged`).toEqual(fullField[key]);
    }
    expect(f.cornerRadius).toEqual({ tl: 16, tr: 16, br: 16, bl: 16 });
  });

  it("2.1's exact factors: type and radii by min(sx, sy), boxes per axis", () => {
    // rotation 0, type "text", shape "rect": none of the uniform-only cases
    // apply, so the box scales per axis while type scales by min(sx, sy).
    const draft = baseDraft({ fields: [{ ...fullField }] });
    const { draft: out } = rescaleTemplate(draft, { width: 2160, height: 1080 }); // sx 2, sy 1
    const f = out.fields[0];
    expect(f.x).toBe(200);
    expect(f.y).toBe(200);
    expect(f.width).toBe(800);
    expect(f.height).toBe(120);
    expect(f.fontSizePx).toBe(48); // min(2, 1) = 1
    expect(f.letterSpacingPx).toBe(2);
    expect(f.cornerRadius).toEqual({ tl: 8, tr: 8, br: 8, bl: 8 });
    expect(f.lineHeight).toBe(1.4);
  });
});

describe("rescaleTemplate — effects (brand-system Phase 1)", () => {
  const shadow = { type: "dropShadow", x: 8, y: 8, blur: 32, color: "#0000001A" } as const;
  const grain = { type: "noise", color: "#FFFFFF1A", size: 0.5, density: 1 } as const;

  it("scales the canvas effects and every colourway's effects with the base's", () => {
    const draft = baseDraft({
      fields: [baseField({ fieldKey: "card", effects: [shadow] })],
      canvasEffects: [grain],
      variants: [
        {
          id: "dark",
          name: "Dark",
          overrides: { card: { effects: [shadow], colorHex: "#FFFFFF" } },
          canvasEffects: [grain],
        },
      ],
    });
    const { draft: out } = rescaleTemplate(draft, { width: 2160, height: 2160 });
    const doubled = { ...shadow, x: 16, y: 16, blur: 64 };
    expect(out.fields[0].effects).toEqual([doubled]);
    expect(out.canvasEffects).toEqual([{ ...grain, size: 1 }]);
    expect(out.variants?.[0].overrides.card).toEqual({ effects: [doubled], colorHex: "#FFFFFF" });
    expect(out.variants?.[0].canvasEffects).toEqual([{ ...grain, size: 1 }]);
  });

  it("adds no effects keys to a template that has none", () => {
    const { draft: out } = rescaleTemplate(baseDraft({ fields: [baseField()] }), {
      width: 2160,
      height: 2160,
    });
    expect("canvasEffects" in out).toBe(false);
    expect("effects" in out.fields[0]).toBe(false);
  });
});
