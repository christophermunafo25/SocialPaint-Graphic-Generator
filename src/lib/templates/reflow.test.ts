import { describe, expect, it } from "vitest";
import type { LayoutGroup, NewTemplateInput, TemplateField } from "../types";
import { reflowTemplate, versionName } from "./reflow";
import { rescaleTemplate } from "./rescale";

const field = (extra: Partial<TemplateField> = {}): TemplateField => ({
  id: "f1",
  label: "Headline",
  type: "text",
  fieldKey: "headline",
  x: 60,
  y: 60,
  width: 300,
  height: 90,
  ...extra,
});

const draft = (extra: Partial<NewTemplateInput> = {}): NewTemplateInput => ({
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

// 1080×1080 → 1080×1920: sx = 1, sy = 16/9, u = 1. Sizes must not change;
// only placement does.
const STORY = { width: 1080, height: 1920 };

describe("reflowTemplate — anchor inference", () => {
  it("keeps a top-left field against the top-left, distance scaled by u", () => {
    // Center (210, 105) → fractions ~0.19, ~0.10 — start/start.
    const { draft: out } = reflowTemplate(draft({ fields: [field()] }), STORY);
    expect(out.fields[0]).toMatchObject({ x: 60, y: 60, width: 300, height: 90 });
  });

  it("keeps a bottom-right field's distance from the bottom-right", () => {
    // Box at (720, 900)–(1020, 990): center fractions ~0.81, ~0.88 — end/end.
    const f = field({ x: 720, y: 900 });
    const { draft: out } = reflowTemplate(draft({ fields: [f] }), STORY);
    // Right gap 60 and bottom gap 90 survive (u = 1); the bottom edge moved.
    expect(out.fields[0].x).toBe(720);
    expect(out.fields[0].y).toBe(1920 - 90 - 90);
  });

  it("keeps a centered field's center fraction", () => {
    const f = field({ x: 390, y: 495 }); // center exactly (540, 540)
    const { draft: out } = reflowTemplate(draft({ fields: [f] }), STORY);
    expect(out.fields[0].x).toBe(390); // horizontal center of 1080 unchanged
    expect(out.fields[0].y).toBe(960 - 45); // vertical center of 1920
  });

  it("honors anchor='center' fields (x/y are the box center)", () => {
    const f = field({ anchor: "center", x: 540, y: 540 });
    const { draft: out } = reflowTemplate(draft({ fields: [f] }), STORY);
    expect(out.fields[0].x).toBe(540);
    expect(out.fields[0].y).toBe(960);
  });

  it("never distorts: sizes scale by min(sx, sy) even for plain rects", () => {
    // 1080×1080 → 2160×1920: sx = 2, sy = 16/9, u = 16/9.
    const { draft: out } = reflowTemplate(draft({ fields: [field()] }), {
      width: 2160,
      height: 1920,
    });
    expect(out.fields[0].width).toBe(Math.round(300 * (16 / 9)));
    expect(out.fields[0].height).toBe(160);
  });

  it("scales type by u and leaves lineHeight alone", () => {
    const f = field({ fontSizePx: 45, letterSpacingPx: 1.5, lineHeight: 1.2 });
    const { draft: out } = reflowTemplate(draft({ fields: [f] }), {
      width: 2160,
      height: 1920, // u = 16/9
    });
    expect(out.fields[0].fontSizePx).toBe(80);
    expect(out.fields[0].letterSpacingPx).toBe(2.67);
    expect(out.fields[0].lineHeight).toBe(1.2);
  });

  it("keeps the fraction of a line's thickness, on its own and in a stack", () => {
    const line = (id: string): TemplateField =>
      field({ id, fieldKey: id, type: "shape", shape: "rect", height: 1.5 });
    const stack: LayoutGroup = {
      id: "g",
      name: "G",
      direction: "vertical",
      gap: 24,
      anchor: "start",
      align: "start",
      x: 60,
      y: 60,
      crossSize: 300,
      children: ["b"],
    };
    const d = draft({ fields: [line("a"), line("b")], layoutGroups: [stack] });
    const heights = (size: typeof STORY) =>
      reflowTemplate(d, size).draft.fields.map((f) => f.height);
    expect(heights(STORY)).toEqual([1.5, 1.5]);
    expect(heights({ width: 2160, height: 1920 })).toEqual([2.67, 2.67]); // u = 16/9
  });

  it("keeps such a line on the edge of its card", () => {
    const rect = (id: string, y: number, height: number): TemplateField =>
      field({ id, fieldKey: id, type: "shape", shape: "rect", y, height });
    const d = draft({ fields: [rect("line", 98.5, 1.5), rect("card", 100, 200)] });
    expect(reflowTemplate(d, STORY).draft.fields.map((f) => f.y)).toEqual([98.5, 100]);
    // Where the card is on a fraction it is rounded, and the line goes along.
    const off = draft({ fields: [rect("line", 98.75, 1.5), rect("card", 100.25, 200)] });
    expect(reflowTemplate(off, STORY).draft.fields.map((f) => f.y)).toEqual([98.5, 100]);
    // This card is in the middle of the canvas and its line at the top of it.
    const apart = draft({ fields: [rect("line", 338.5, 1.5), rect("card", 340, 200)] });
    expect(reflowTemplate(apart, STORY).draft.fields.map((f) => f.y)).toEqual([338.5, 682]);
  });
});

describe("reflowTemplate — warnings", () => {
  it("warns for every rotated and aspect-locked field, naming them", () => {
    const d = draft({
      fields: [
        field({ id: "a", fieldKey: "a", label: "Badge", rotation: 12 }),
        field({ id: "b", fieldKey: "b", label: "Headshot", type: "image", aspectRatio: 1 }),
        field({ id: "c", fieldKey: "c", label: "Plain" }),
      ],
    });
    const { warnings } = reflowTemplate(d, STORY);
    expect(warnings.map((w) => w.reason).sort()).toEqual(["aspect-locked", "rotated"]);
    expect(warnings.map((w) => w.fieldId).sort()).toEqual(["a", "b"]);
    expect(warnings[0].message).toContain("Badge");
  });

  it("emits no warnings for a same-aspect target", () => {
    const d = draft({ fields: [field({ rotation: 12 })] });
    const { warnings } = reflowTemplate(d, { width: 1440, height: 1440 });
    expect(warnings).toEqual([]);
  });
});

describe("reflowTemplate — same-aspect degrades to rescale", () => {
  it("returns exactly what rescaleTemplate returns", () => {
    const d = draft({
      fields: [field({ fontSizePx: 45, cornerRadius: { tl: 8, tr: 8, br: 8, bl: 8 } })],
    });
    const target = { width: 1440, height: 1440 };
    expect(reflowTemplate(d, target)).toEqual(rescaleTemplate(d, target));
  });
});

describe("reflowTemplate — layout groups", () => {
  const group = (extra: Partial<LayoutGroup> = {}): LayoutGroup => ({
    id: "g1",
    name: "Stack",
    direction: "vertical",
    gap: 24,
    anchor: "end",
    align: "center",
    x: 90,
    y: 1020, // bottom edge, 60 from the canvas bottom
    crossSize: 900,
    children: ["headline"],
    ...extra,
  });

  it("places a stack frame by its DECLARED main-axis anchor", () => {
    const d = draft({ fields: [field()], layoutGroups: [group()] });
    const { draft: out } = reflowTemplate(d, STORY);
    const g = out.layoutGroups![0];
    // anchor "end": the bottom-edge distance (60) survives at u = 1.
    expect(g.y).toBe(1920 - 60);
    // Cross axis: centered 900-wide frame stays centered.
    expect(g.x).toBe(90);
    expect(g.crossSize).toBe(900);
    expect(g.gap).toBe(24);
  });

  it("scales stack children's size but leaves placement to the layout", () => {
    const d = draft({ fields: [field()], layoutGroups: [group()] });
    const { draft: out } = reflowTemplate(d, { width: 2160, height: 1920 }); // u = 16/9
    // The child is stack-positioned; its box size scaled uniformly.
    expect(out.fields[0].width).toBe(Math.round(300 * (16 / 9)));
    expect(out.fields[0].height).toBe(160);
  });

  it("scales padding, the line gap and a fixed length by the uniform factor", () => {
    const d = draft({
      fields: [field()],
      layoutGroups: [
        group({
          mainSize: 300,
          wrap: true,
          lineGap: 9,
          padding: { top: 6, right: 12, bottom: 6, left: 12 },
        }),
      ],
    });
    const { draft: out } = reflowTemplate(d, { width: 2160, height: 1920 }); // u = 16/9
    const g = out.layoutGroups![0];
    const u = 16 / 9;
    expect(g.mainSize).toBe(Math.round(300 * u));
    expect(g.lineGap).toBe(Math.round(9 * u));
    expect(g.padding).toEqual({
      top: Math.round(6 * u),
      right: Math.round(12 * u),
      bottom: Math.round(6 * u),
      left: Math.round(12 * u),
    });
    expect(g.wrap).toBe(true);
  });

  it("reflows free-group children individually, like ungrouped fields", () => {
    const d = draft({
      fields: [field({ x: 720, y: 900 })],
      layoutGroups: [group({ mode: "free" })],
    });
    const { draft: out } = reflowTemplate(d, STORY);
    // end/end inference applies — a free group's frame follows its children.
    expect(out.fields[0].y).toBe(1920 - 90 - 90);
  });
});

describe("versionName", () => {
  it("names from the size's meaning, first segment only", () => {
    expect(versionName("Hiring announcement", { width: 1080, height: 1920 })).toBe(
      "Hiring announcement — Story",
    );
    expect(versionName("Hiring announcement", { width: 1080, height: 1350 })).toBe(
      "Hiring announcement — Portrait post",
    );
  });

  it("falls back to dimensions for a size the catalogue doesn't know", () => {
    expect(versionName("Promo", { width: 999, height: 777 })).toBe("Promo — 999×777");
  });
});

describe("reflowTemplate — constraints (J44)", () => {
  // A top-left field (60, 60, 300 x 90) whose guess would be start/start.
  it("pins a top field to the bottom when it says Bottom", () => {
    const f = field({ constraints: { vertical: "bottom" } });
    const { draft: out } = reflowTemplate(draft({ fields: [f] }), STORY);
    // Bottom gap 1080 - 150 = 930 survives at u = 1.
    expect(out.fields[0]).toMatchObject({ x: 60, y: 1920 - 930 - 90, height: 90 });
  });

  it("stretches between both margins on Top and bottom", () => {
    const f = field({ constraints: { vertical: "topBottom" } });
    const { draft: out } = reflowTemplate(draft({ fields: [f] }), STORY);
    expect(out.fields[0]).toMatchObject({ y: 60, height: 1920 - 930 - 60 });
  });

  it("moves and sizes by the axis's own factor on Scale", () => {
    const f = field({ constraints: { vertical: "scale" } });
    const { draft: out } = reflowTemplate(draft({ fields: [f] }), STORY);
    expect(out.fields[0]).toMatchObject({ y: Math.round(60 * (16 / 9)), height: 160 });
  });

  it("keeps the guess on an axis without a constraint", () => {
    const f = field({ x: 720, y: 900, constraints: { horizontal: "left" } });
    const { draft: out } = reflowTemplate(draft({ fields: [f] }), STORY);
    expect(out.fields[0].x).toBe(720);
    expect(out.fields[0].y).toBe(1920 - 90 - 90);
  });

  it("centers on Center whatever third the field sits in", () => {
    const f = field({ constraints: { vertical: "center" } });
    const { draft: out } = reflowTemplate(draft({ fields: [f] }), STORY);
    // Center fraction 105 / 1080 kept on 1920.
    expect(out.fields[0].y).toBe(Math.round((105 / 1080) * 1920 - 45));
  });

  it("keeps an aspect-locked image's size inside a stretched span", () => {
    const f = field({
      type: "image",
      aspectRatio: 300 / 90,
      constraints: { vertical: "topBottom" },
    });
    const { draft: out } = reflowTemplate(draft({ fields: [f] }), STORY);
    const span = 1920 - 930 - 60;
    expect(out.fields[0]).toMatchObject({ height: 90, y: Math.round(60 + (span - 90) / 2) });
  });

  it("ignores an unknown stored value", () => {
    const f = field({
      constraints: { vertical: "sideways" as unknown as "top" },
    });
    const { draft: out } = reflowTemplate(draft({ fields: [f] }), STORY);
    expect(out.fields[0].y).toBe(60);
  });
});

describe("reflowTemplate — constraints off a uniform scale (J44)", () => {
  // 1080 x 1920 → 1080 x 1080: sx = 1, sy = 0.5625, u = 0.5625.
  const SQUARE = { width: 1080, height: 1080 };
  const tall = (extra: Partial<NewTemplateInput>) =>
    draft({ canvasWidth: 1080, canvasHeight: 1920, ...extra });

  it("scales both margins by u on Left and right", () => {
    const f = field({ x: 100, y: 100, width: 600, constraints: { horizontal: "leftRight" } });
    const { draft: out } = reflowTemplate(tall({ fields: [f] }), SQUARE);
    // Left 100 * u = 56; right margin 380 * u = 214; width 1080 - 270.
    expect(out.fields[0]).toMatchObject({ x: 56, width: 1080 - 56 - 214 });
  });

  it("pins the right edge on Right, the gap scaled by u", () => {
    const f = field({ x: 100, y: 100, constraints: { horizontal: "right" } });
    const { draft: out } = reflowTemplate(tall({ fields: [f] }), SQUARE);
    // Right gap 680 * u = 382.5, width 300 * u = 168.75.
    expect(out.fields[0]).toMatchObject({ x: Math.round(1080 - 382.5 - 168.75), width: 169 });
  });

  it("uses the axis's own factor on Scale", () => {
    const f = field({ x: 100, y: 960, height: 400, constraints: { vertical: "scale" } });
    const { draft: out } = reflowTemplate(tall({ fields: [f] }), SQUARE);
    expect(out.fields[0]).toMatchObject({ y: 540, height: 225, width: 169 });
  });

  it("honors a center-anchored field", () => {
    // Box center (540, 300) on x = 540 anchor center; Bottom keeps its gap.
    const f = field({
      anchor: "center",
      x: 540,
      y: 300,
      width: 400,
      height: 200,
      constraints: { vertical: "bottom" },
    });
    const { draft: out } = reflowTemplate(tall({ fields: [f] }), SQUARE);
    // Bottom gap 1520 * u = 855, height 112.5: center y = 1080 - 855 - 56.25.
    expect(out.fields[0].y).toBe(Math.round(1080 - 855 - 56.25));
    expect(out.fields[0].height).toBe(113);
  });

  it("keeps a rotated, aspect-locked image's proportions", () => {
    const f = field({
      type: "image",
      rotation: 10,
      aspectRatio: 2,
      x: 100,
      width: 600,
      height: 300,
      constraints: { horizontal: "leftRight" },
    });
    const { draft: out } = reflowTemplate(tall({ fields: [f] }), SQUARE);
    expect(out.fields[0].width).toBe(Math.round(600 * 0.5625));
  });
});
