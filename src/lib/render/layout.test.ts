import { describe, expect, it } from "vitest";
import type { LayoutGroup, TemplateField } from "../types";
import { NO_BREAK_SPACE, type LineMeasurer } from "./autoFit";
import {
  authoredRect,
  computeLayout,
  groupFieldKeys,
  outermostGroupOf,
  plateFontSize,
  renderedText,
  topLevelGroups,
  wrapLines,
} from "./layout";
import { resolveFieldStyle } from "../brand/resolveStyle";

/** Deterministic fake glyphs: every character is half the font size wide.
 * The font size is parsed straight out of the canvas shorthand the engine
 * composes, so fitting and wrapping react to size changes exactly as a real
 * canvas context would. */
const measure: LineMeasurer = (text, font) => {
  const size = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? "16");
  return text.length * size * 0.5;
};

let nextId = 0;
const mkField = (over: Partial<TemplateField>): TemplateField => ({
  id: `f${nextId++}`,
  label: over.label ?? "Field",
  fieldKey: over.fieldKey ?? `field_${nextId}`,
  type: "text",
  x: 0,
  y: 0,
  width: 400,
  height: 100,
  lineHeight: 1, // integer math in fixtures unless a case says otherwise
  fontSizePx: 40,
  ...over,
});

const mkGroup = (over: Partial<LayoutGroup>): LayoutGroup => ({
  id: over.id ?? `g${nextId++}`,
  name: over.name ?? "Group",
  direction: "vertical",
  gap: 24,
  anchor: "start",
  align: "start",
  x: 100,
  y: 100,
  crossSize: 400,
  children: [],
  ...over,
});

const canvas = { canvasWidth: 1440, canvasHeight: 1440 };

const layout = (
  fields: TemplateField[],
  groups?: LayoutGroup[],
  values: Record<string, string> = {},
) => computeLayout({ fields, layoutGroups: groups, ...canvas }, values, null, measure);

describe("passthrough (no groups)", () => {
  it("free text hugs its line box, grown from the middle of the authored rect", () => {
    // Both are single-line Free text at 40px/lineHeight 1: the box height is
    // the one line box (40), centered where verticalAlign middle painted it.
    const plain = mkField({ fieldKey: "a", x: 10, y: 20, width: 300, height: 80 });
    const centered = mkField({
      fieldKey: "b",
      x: 500,
      y: 500,
      width: 200,
      height: 100,
      anchor: "center",
    });
    const r = layout([plain, centered]);
    expect(r.fieldRects.get(plain.id)).toEqual({ x: 10, y: 40, width: 300, height: 40 });
    expect(r.fieldRects.get(centered.id)).toEqual({ x: 400, y: 480, width: 200, height: 40 });
    expect(r.warnings).toEqual([]);
  });

  it("keeps authored rects for non-text and Shrink text fields", () => {
    const image = mkField({ fieldKey: "img", type: "image", x: 10, y: 20, width: 300, height: 80 });
    const shrink = mkField({
      fieldKey: "s",
      x: 50,
      y: 60,
      width: 300,
      height: 80,
      textSizing: "shrink",
    });
    const r = layout([image, shrink]);
    expect(r.fieldRects.get(image.id)).toEqual({ x: 10, y: 20, width: 300, height: 80 });
    expect(r.fieldRects.get(shrink.id)).toEqual({ x: 50, y: 60, width: 300, height: 80 });
  });

  it("computes renderer-identical font sizes (single-line shrink is width-measured)", () => {
    // 20 chars × 0.5 × 40px = 400 wide at base size; box is 300 → shrink.
    const fixed = mkField({ fieldKey: "fw", width: 300, textSizing: "shrink" });
    const r = layout([fixed], undefined, { fw: "abcdefghijklmnopqrst" });
    // floor(40 × 300/400) = 30
    expect(r.fontSizes.get(fixed.id)).toBe(30);
  });
});

describe("vertical stack", () => {
  const eyebrow = mkField({ fieldKey: "eyebrow", fontSizePx: 30, width: 300 });
  const headline = mkField({ fieldKey: "headline", type: "multiline", fontSizePx: 60, width: 400 });
  const group = mkGroup({ children: ["eyebrow", "headline"], x: 100, y: 200 });

  it("anchors top: first child at the anchor, gap exact, text hugged", () => {
    const r = layout([eyebrow, headline], [group], {
      eyebrow: "WE ARE HIRING",
      headline: "Senior Brand Designer", // 21 chars × 30 = 630 wide at 60px → wraps
    });
    const e = r.fieldRects.get(eyebrow.id)!;
    const h = r.fieldRects.get(headline.id)!;
    expect(e).toMatchObject({ x: 100, y: 200, width: 300, height: 30 });
    // gap holds exactly
    expect(h.y - (e.y + e.height)).toBe(24);
    // "Senior Brand Designer" at 60px: candidate widths — "Senior Brand" =
    // 12 × 30 = 360 ≤ 400, +" Designer" = 21 × 30 = 630 > 400 → 2 lines.
    expect(h.height).toBe(120);
  });

  it("a longer headline grows downward under anchor=start; the eyebrow holds", () => {
    const short = layout([eyebrow, headline], [group], { eyebrow: "HI", headline: "One" });
    const long = layout([eyebrow, headline], [group], {
      eyebrow: "HI",
      headline: "Principal Multidisciplinary Experience Designer Lead",
    });
    expect(short.fieldRects.get(eyebrow.id)).toEqual(long.fieldRects.get(eyebrow.id));
    const hs = short.fieldRects.get(headline.id)!;
    const hl = long.fieldRects.get(headline.id)!;
    expect(hs.y).toBe(hl.y); // headline TOP holds; growth is downward
    expect(hl.height).toBeGreaterThan(hs.height);
  });

  it("anchor=end holds the bottom edge; content grows upward", () => {
    const g = mkGroup({ children: ["eyebrow", "headline"], anchor: "end", x: 100, y: 800 });
    const short = layout([eyebrow, headline], [g], { eyebrow: "HI", headline: "One" });
    const long = layout([eyebrow, headline], [g], {
      eyebrow: "HI",
      headline: "Principal Multidisciplinary Experience Designer Lead",
    });
    const bottom = (r: ReturnType<typeof layout>) => {
      const h = r.fieldRects.get(headline.id)!;
      return h.y + h.height;
    };
    expect(bottom(short)).toBe(800);
    expect(bottom(long)).toBe(800);
    expect(long.fieldRects.get(eyebrow.id)!.y).toBeLessThan(short.fieldRects.get(eyebrow.id)!.y);
  });

  it("anchor=center pins the stack center", () => {
    const g = mkGroup({ children: ["eyebrow", "headline"], anchor: "center", x: 100, y: 500 });
    const r = layout([eyebrow, headline], [g], { eyebrow: "HI", headline: "One" });
    const rect = r.groupRects.get(g.id)!;
    expect(rect.y + rect.height / 2).toBe(500);
  });

  it("cross-axis alignment places children against the group box", () => {
    const narrow = mkField({ fieldKey: "n", width: 100, fontSizePx: 20 });
    const g = mkGroup({ children: ["n"], align: "center", x: 100, crossSize: 400 });
    const centered = layout([narrow], [g], { n: "x" }).fieldRects.get(narrow.id)!;
    expect(centered.x).toBe(250); // 100 + (400-100)/2
    const end = mkGroup({ ...g, align: "end" });
    expect(layout([narrow], [end], { n: "x" }).fieldRects.get(narrow.id)!.x).toBe(400);
  });

  it("images keep their authored main size and stack with the same gap", () => {
    const img = mkField({ fieldKey: "img", type: "image", width: 200, height: 150 });
    const g = mkGroup({ children: ["eyebrow", "img", "headline"], x: 0, y: 0, gap: 10 });
    const r = layout([eyebrow, img, headline], [g], { eyebrow: "HI", headline: "One" });
    const e = r.fieldRects.get(eyebrow.id)!;
    const i = r.fieldRects.get(img.id)!;
    const h = r.fieldRects.get(headline.id)!;
    expect(i.y).toBe(e.y + e.height + 10);
    expect(i.height).toBe(150);
    expect(h.y).toBe(i.y + 150 + 10);
  });
});

describe("horizontal stack", () => {
  it("hugs single-line text width on the main axis", () => {
    const a = mkField({ fieldKey: "a", fontSizePx: 20 });
    const b = mkField({ fieldKey: "b", fontSizePx: 20 });
    const g = mkGroup({
      direction: "horizontal",
      children: ["a", "b"],
      x: 50,
      y: 50,
      gap: 12,
      crossSize: 100,
    });
    const r = layout([a, b], [g], { a: "abcd", b: "xy" });
    const ra = r.fieldRects.get(a.id)!;
    const rb = r.fieldRects.get(b.id)!;
    expect(ra).toMatchObject({ x: 50, y: 50, width: 40 }); // 4 × 10
    expect(rb.x).toBe(50 + 40 + 12);
    expect(rb.width).toBe(20);
  });
});

describe("nesting", () => {
  it("lays out a vertical group inside a vertical group with its own gap", () => {
    const a = mkField({ fieldKey: "a", fontSizePx: 20 });
    const b = mkField({ fieldKey: "b", fontSizePx: 20 });
    const c = mkField({ fieldKey: "c", fontSizePx: 20 });
    const inner = mkGroup({ id: "inner", children: ["b", "c"], gap: 4, crossSize: 300 });
    const outer = mkGroup({
      id: "outer",
      children: ["a", "group:inner"],
      gap: 30,
      x: 0,
      y: 0,
      crossSize: 400,
    });
    const r = layout([a, b, c], [inner, outer], { a: "x", b: "x", c: "x" });
    const ra = r.fieldRects.get(a.id)!;
    const rb = r.fieldRects.get(b.id)!;
    const rc = r.fieldRects.get(c.id)!;
    expect(rb.y).toBe(ra.y + 20 + 30); // outer gap into the nested slot
    expect(rc.y).toBe(rb.y + 20 + 4); // inner gap between nested children
    expect(r.groupRects.get("inner")!.height).toBe(44);
    expect(topLevelGroups([inner, outer]).map((g) => g.id)).toEqual(["outer"]);
    expect(groupFieldKeys(outer, [inner, outer])).toEqual(["a", "b", "c"]);
    expect(outermostGroupOf("c", [inner, outer])?.id).toBe("outer");
  });

  it("maps axes for an orthogonal nested stack", () => {
    const a = mkField({ fieldKey: "a", fontSizePx: 20 });
    const b = mkField({ fieldKey: "b", fontSizePx: 20 });
    const row = mkGroup({
      id: "row",
      direction: "horizontal",
      children: ["a", "b"],
      gap: 8,
      crossSize: 60, // the row's HEIGHT
    });
    const col = mkGroup({ id: "col", children: ["group:row"], x: 0, y: 0, crossSize: 400 });
    const r = layout([a, b], [row, col], { a: "ab", b: "cd" });
    // The row occupies its crossSize (60) along the column's main axis.
    expect(r.groupRects.get("col")!.height).toBe(60);
    const ra = r.fieldRects.get(a.id)!;
    const rb = r.fieldRects.get(b.id)!;
    expect(ra.x).toBe(0);
    expect(rb.x).toBe(ra.x + 20 + 8);
    expect(ra.y).toBe(0);
  });

  it("survives a reference cycle with a warning instead of hanging", () => {
    const a = mkField({ fieldKey: "a" });
    const g1 = mkGroup({ id: "g1", children: ["a", "group:g2"] });
    const g2 = mkGroup({ id: "g2", children: ["group:g1"] });
    const r = layout([a], [g1, g2], { a: "x" });
    expect(r.warnings.some((w) => w.includes("circular"))).toBe(true);
  });
});

describe("robustness", () => {
  it("skips dangling field references with one warning", () => {
    const a = mkField({ fieldKey: "a", fontSizePx: 20 });
    const g = mkGroup({ children: ["a", "ghost"], x: 0, y: 0 });
    const r = layout([a], [g], { a: "x" });
    expect(r.fieldRects.get(a.id)!.y).toBe(0);
    expect(r.warnings.filter((w) => w.includes("ghost")).length).toBe(1);
  });

  it("first group wins a doubly-referenced field", () => {
    const a = mkField({ fieldKey: "a", fontSizePx: 20 });
    const g1 = mkGroup({ id: "g1", children: ["a"], x: 0, y: 0 });
    const g2 = mkGroup({ id: "g2", children: ["a"], x: 500, y: 500 });
    const r = layout([a], [g1, g2], { a: "x" });
    expect(r.fieldRects.get(a.id)!.y).toBe(0);
    expect(r.warnings.some((w) => w.includes("already belongs"))).toBe(true);
  });

  it("flags a group that outgrows the canvas", () => {
    const big = mkField({ fieldKey: "big", type: "image", width: 400, height: 900 });
    const g = mkGroup({ children: ["big"], x: 100, y: 1000 });
    const r = layout([big], [g]);
    expect(r.groupRects.get(g.id)!.overflows).toBe(true);
  });

  it("shrinkToFit drives text down to fit, floored at the minimum size", () => {
    const t1 = mkField({
      fieldKey: "t1",
      type: "multiline",
      fontSizePx: 100,
      minFontSizePx: 10,
      width: 400,
    });
    const g = mkGroup({ children: ["t1"], x: 0, y: 1300, shrinkToFit: true });
    // 12 chars at 100px → 600 wide → wraps to 2 lines of 100px = 200 tall;
    // only 140px available below the anchor.
    const r = layout([t1], [g], { t1: "abcdef ghijk" });
    const rect = r.fieldRects.get(t1.id)!;
    expect(rect.y + rect.height).toBeLessThanOrEqual(1440);
    expect(r.fontSizes.get(t1.id)!).toBeLessThan(100);
    expect(r.fontSizes.get(t1.id)!).toBeGreaterThanOrEqual(10);
  });

  it("joins again at the size shrinkToFit lands on", () => {
    const t1 = mkField({ fieldKey: "t1", type: "multiline", fontSizePx: 60, minFontSizePx: 10 });
    const text = "aaaa bbbb cccc dd ee";
    // At 60px (13 chars a line) the text ends on "cccc dd ee": no orphan.
    expect(layout([t1], undefined, { t1: text }).texts.get(t1.id)).toBe(text);
    // 90px below the anchor: two 60px lines shrink to 45px, where a line
    // holds 17 chars and "ee" would sit alone, so dd and ee are joined.
    const g = mkGroup({ children: ["t1"], x: 0, y: 1350, shrinkToFit: true });
    const r = layout([t1], [g], { t1: text });
    expect(r.fontSizes.get(t1.id)).toBe(45);
    expect(r.texts.get(t1.id)).toBe("aaaa bbbb cccc dd\u00A0ee");
    const rect = r.fieldRects.get(t1.id)!;
    expect(rect.height).toBe(90);
    expect(rect.y + rect.height).toBeLessThanOrEqual(1440);
  });
});

describe("text semantics", () => {
  it("renders the exact text the renderer paints (static, placeholder, label)", () => {
    expect(renderedText(mkField({ static: true, staticValue: "Fixed" }), "typed")).toBe("Fixed");
    expect(renderedText(mkField({ static: true, label: "Logo" }), undefined)).toBe("Logo");
    expect(renderedText(mkField({ placeholder: "Type here" }), undefined)).toBe("Type here");
    expect(renderedText(mkField({ label: "Name" }), "Ada")).toBe("Ada");
  });

  it("wraps at explicit newlines and breaks overlong words", () => {
    const style = { lineHeight: 1 };
    expect(wrapLines("a b\nc", 1000, style, 20, measure)).toEqual(["a b", "c"]);
    // 30-char word at 20px → 300px wide, box 100 → chunks of ≤10 chars.
    const lines = wrapLines("abcdefghijklmnopqrstuvwxyzabcd", 100, style, 20, measure);
    expect(lines.length).toBe(3);
    expect(lines.join("")).toBe("abcdefghijklmnopqrstuvwxyzabcd");
  });

  it("letter spacing widens lines and forces earlier wraps", () => {
    const noSpacing = wrapLines("aa bb cc", 60, { lineHeight: 1 }, 20, measure);
    const spaced = wrapLines("aa bb cc", 60, { lineHeight: 1, letterSpacingPx: 10 }, 20, measure);
    expect(spaced.length).toBeGreaterThan(noSpacing.length);
  });

  it("normalizes center-anchored children through authoredRect", () => {
    const f = mkField({ x: 100, y: 100, width: 50, height: 20, anchor: "center" });
    expect(authoredRect(f)).toEqual({ x: 75, y: 90, width: 50, height: 20 });
  });
});

describe("plain (free) groups", () => {
  it("children keep their authored rects and font sizes; the frame is their bounding box", () => {
    const a = mkField({ fieldKey: "a", x: 100, y: 100, width: 400, height: 60, fontSizePx: 20 });
    const b = mkField({ fieldKey: "b", type: "image", x: 300, y: 400, width: 200, height: 50 });
    const none = layout([a, b], undefined, { a: "hi" });
    const g = mkGroup({ id: "free", mode: "free", children: ["a", "b"] });
    const r = layout([a, b], [g], { a: "hi" });
    expect(r.fieldRects.get(a.id)).toEqual(none.fieldRects.get(a.id));
    expect(r.fieldRects.get(b.id)).toEqual(none.fieldRects.get(b.id));
    expect(r.fontSizes.get(a.id)).toBe(none.fontSizes.get(a.id));
    // a hugs its 20px line box (y 120..140); b's image spans to 450.
    expect(r.groupRects.get("free")).toMatchObject({ x: 100, y: 120, width: 400, height: 330 });
    expect(r.warnings).toEqual([]);
  });

  it("claims its children — a later stack can't steal them", () => {
    const a = mkField({ fieldKey: "a", x: 100, y: 100, fontSizePx: 20 });
    const b = mkField({ fieldKey: "b", x: 100, y: 300, fontSizePx: 20 });
    const free = mkGroup({ id: "free", mode: "free", children: ["a"] });
    const stack = mkGroup({ id: "stack", children: ["a", "b"], x: 500, y: 500 });
    const r = layout([a, b], [free, stack], { a: "x", b: "x" });
    // a keeps its ungrouped (hugged) rect — the free group claimed it first.
    expect(r.fieldRects.get(a.id)).toEqual({ x: 100, y: 140, width: 400, height: 20 });
    expect(r.fieldRects.get(b.id)!.y).toBe(500); // the stack still places b
    expect(r.warnings.some((w) => w.includes("already belongs"))).toBe(true);
  });

  it("a stack nested in a plain group places itself and joins the bounds", () => {
    const a = mkField({ fieldKey: "a", type: "image", x: 100, y: 100, width: 100, height: 100 });
    const b = mkField({ fieldKey: "b", fontSizePx: 20 });
    const c = mkField({ fieldKey: "c", fontSizePx: 20 });
    const col = mkGroup({
      id: "col",
      children: ["b", "c"],
      x: 600,
      y: 300,
      gap: 10,
      crossSize: 200,
    });
    const free = mkGroup({ id: "free", mode: "free", children: ["a", "group:col"] });
    const r = layout([a, b, c], [col, free], { b: "x", c: "x" });
    expect(r.fieldRects.get(b.id)).toMatchObject({ x: 600, y: 300, height: 20 });
    expect(r.fieldRects.get(c.id)!.y).toBe(330);
    expect(r.groupRects.get("col")).toMatchObject({ x: 600, y: 300, width: 200, height: 50 });
    expect(r.groupRects.get("free")).toMatchObject({ x: 100, y: 100, width: 700, height: 250 });
    expect(r.warnings).toEqual([]);
  });

  it("a plain group nested in a plain group composes bounds", () => {
    const a = mkField({ fieldKey: "a", type: "image", x: 0, y: 0, width: 50, height: 50 });
    const b = mkField({ fieldKey: "b", type: "image", x: 200, y: 200, width: 50, height: 50 });
    const inner = mkGroup({ id: "inner", mode: "free", children: ["b"] });
    const outer = mkGroup({ id: "outer", mode: "free", children: ["a", "group:inner"] });
    const r = layout([a, b], [inner, outer], {});
    expect(r.groupRects.get("inner")).toMatchObject({ x: 200, y: 200, width: 50, height: 50 });
    expect(r.groupRects.get("outer")).toMatchObject({ x: 0, y: 0, width: 250, height: 250 });
  });

  it("a plain group nested inside a stack is skipped with a warning but keeps a frame", () => {
    const a = mkField({ fieldKey: "a", type: "image", x: 100, y: 100, width: 80, height: 40 });
    const b = mkField({ fieldKey: "b", fontSizePx: 20 });
    const inner = mkGroup({ id: "inner", mode: "free", children: ["a"] });
    const outer = mkGroup({ id: "outer", children: ["group:inner", "b"], x: 500, y: 500, gap: 8 });
    const r = layout([a, b], [inner, outer], { b: "x" });
    expect(r.warnings.some((w) => w.includes("can't sit inside an auto layout"))).toBe(true);
    expect(r.warnings.some((w) => w.includes("circular"))).toBe(false);
    // The stack lays out only b; a keeps its authored rect; the plain group
    // still reports its bounding box for the builder.
    expect(r.fieldRects.get(b.id)!.y).toBe(500);
    expect(r.fieldRects.get(a.id)).toEqual({ x: 100, y: 100, width: 80, height: 40 });
    expect(r.groupRects.get("inner")).toMatchObject({ x: 100, y: 100, width: 80, height: 40 });
  });
});

describe("horizontal stack verification", () => {
  it("applies uppercase and letter spacing to the hug at the resolved size", () => {
    // "ß".toUpperCase() === "SS" — the transform must apply BEFORE measuring,
    // so the hug is 2 glyphs wide, plus one letter-spacing gap.
    const a = mkField({ fieldKey: "a", fontSizePx: 20, uppercase: true, letterSpacingPx: 2 });
    const b = mkField({ fieldKey: "b", fontSizePx: 20 });
    const g = mkGroup({
      direction: "horizontal",
      children: ["a", "b"],
      x: 50,
      y: 50,
      gap: 12,
      crossSize: 100,
    });
    const r = layout([a, b], [g], { a: "ß", b: "x" });
    const ra = r.fieldRects.get(a.id)!;
    expect(ra.width).toBeCloseTo(2 * 20 * 0.5 + 2, 5);
    expect(r.fieldRects.get(b.id)!.x).toBeCloseTo(50 + ra.width + 12, 5);
  });

  it("hugs at the shrunk size, not the authored one", () => {
    const a = mkField({
      fieldKey: "a",
      width: 100,
      fontSizePx: 40,
      minFontSizePx: 8,
      textSizing: "shrink",
    });
    const b = mkField({ fieldKey: "b", type: "image", width: 60, height: 60 });
    const g = mkGroup({
      direction: "horizontal",
      children: ["a", "b"],
      x: 0,
      y: 0,
      gap: 10,
      crossSize: 100,
    });
    const text = "abcdefghij"; // 10 chars → fitted below 40px
    const r = layout([a, b], [g], { a: text });
    const size = r.fontSizes.get(a.id)!;
    expect(size).toBeLessThan(40);
    const ra = r.fieldRects.get(a.id)!;
    expect(ra.width).toBeCloseTo(text.length * size * 0.5, 5);
    expect(r.fieldRects.get(b.id)!.x).toBeCloseTo(ra.width + 10, 5);
  });

  it("anchor end holds the right edge; the row grows leftward", () => {
    const a = mkField({ fieldKey: "a", type: "image", width: 100, height: 40 });
    const b = mkField({ fieldKey: "b", type: "image", width: 50, height: 40 });
    const g = mkGroup({
      direction: "horizontal",
      anchor: "end",
      children: ["a", "b"],
      x: 500,
      y: 50,
      gap: 10,
      crossSize: 60,
    });
    const r = layout([a, b], [g], {});
    expect(r.fieldRects.get(a.id)!.x).toBe(340); // 500 - (100 + 10 + 50)
    expect(r.fieldRects.get(b.id)!.x).toBe(450);
    expect(r.groupRects.get(g.id)).toMatchObject({ x: 340, width: 160 });
  });

  it("maps axes for a vertical stack nested in a horizontal one (the reverse case)", () => {
    const lead = mkField({ fieldKey: "lead", fontSizePx: 20 });
    const a = mkField({ fieldKey: "a", fontSizePx: 20 });
    const b = mkField({ fieldKey: "b", fontSizePx: 20 });
    const col = mkGroup({ id: "col", children: ["a", "b"], gap: 6, crossSize: 350 });
    const row = mkGroup({
      id: "row",
      direction: "horizontal",
      children: ["lead", "group:col"],
      x: 0,
      y: 0,
      gap: 10,
      crossSize: 500,
    });
    const r = layout([lead, a, b], [col, row], { lead: "xx", a: "x", b: "x" });
    // lead hugs to 2 × 10 = 20; the column occupies its crossSize (350)
    // along the row's main axis and its computed height (46) across it.
    expect(r.fieldRects.get(lead.id)).toMatchObject({ x: 0, y: 0, width: 20 });
    expect(r.fieldRects.get(a.id)).toMatchObject({ x: 30, y: 0, height: 20 });
    expect(r.fieldRects.get(b.id)!.y).toBe(26);
    expect(r.groupRects.get("col")).toMatchObject({ x: 30, y: 0, width: 350, height: 46 });
    expect(r.groupRects.get("row")).toMatchObject({ x: 0, y: 0, width: 380, height: 500 });
  });
});

describe("text plates and layout", () => {
  // The plate's contract with sizing: a plated field HUGS — its box is
  // exactly the rendered text plus the plate paddings, so the pill can never
  // overflow it and growing the padding grows the box. The authored rect
  // supplies the growth anchors (align / verticalAlign), and the font renders
  // at its authored size (textSizing is ignored: a box derived from the
  // content leaves shrink nothing to fit into).
  const pill = (over: Partial<TemplateField>) =>
    mkField({
      fieldKey: "t",
      plateColor: "#082E17",
      platePaddingX: 24,
      platePaddingY: 12,
      ...over,
    });

  it("hugs a single-line pill to text + padding on both axes", () => {
    // "Label" = 5 chars × 20px = 100 wide, one 40px line (lineHeight 1).
    const f = pill({});
    const r = layout([f], undefined, { t: "Label" });
    expect(r.fieldRects.get(f.id)).toEqual({
      x: 0, // align left: the authored left edge holds still
      y: 18, // middle: grown both ways from the authored 100-tall center
      width: 148, // 100 + 2×24
      height: 64, // 40 + 2×12
    });
    expect(r.fontSizes.get(f.id)).toBe(40);
  });

  it("grows the box exactly as the paddings grow", () => {
    const f = pill({ platePaddingX: 40, platePaddingY: 20 });
    const r = layout([f], undefined, { t: "Label" });
    expect(r.fieldRects.get(f.id)).toMatchObject({ width: 180, height: 80 });
  });

  it("gives an outline no room: the box and a row's spacing are the same with it", () => {
    const row = mkGroup({ children: ["a", "b"], direction: "horizontal", gap: 8 });
    const rects = (over: Partial<TemplateField>) => {
      const [a, b] = ["a", "b"].map((fieldKey) => pill({ fieldKey, ...over }));
      const r = layout([a, b], [row], { a: "Label", b: "Label" });
      return [r.fieldRects.get(a.id), r.fieldRects.get(b.id), r.groupRects.get(row.id)];
    };
    const plain = rects({});
    for (const strokeAlign of ["inside", "center", "outside"] as const) {
      expect(rects({ strokeColor: "#111111", strokeWidthPx: 12, strokeAlign })).toEqual(plain);
    }
  });

  it("anchors the hug per align and verticalAlign", () => {
    const f = pill({ align: "right", verticalAlign: "bottom" });
    const r = layout([f], undefined, { t: "Label" });
    // Right edge (400) and bottom edge (100) hold still.
    expect(r.fieldRects.get(f.id)).toMatchObject({ x: 252, y: 36 });
  });

  it("ignores shrink on a plated field — the authored size renders", () => {
    const f = pill({ textSizing: "shrink" });
    const r = layout([f], undefined, { t: "A very long label that would shrink" });
    expect(r.fontSizes.get(f.id)).toBe(40);
  });

  it("keeps a multiline plate at its authored width, hugging height", () => {
    // Wrap width 400 − 48 = 352: "aaaaaaaa aaaaaaaa" (340px) fits one line,
    // the third word wraps — two 40px lines plus vertical padding.
    const f = pill({ type: "multiline" });
    const r = layout([f], undefined, { t: "aaaaaaaa aaaaaaaa aaaaaaaa" });
    expect(r.fieldRects.get(f.id)).toMatchObject({ width: 400, height: 104 });
  });

  it("shrinks a plated multiline Shrink field when its stack outgrows the canvas", () => {
    // A plate hugs, so shrinking its text frees space: three 40px lines plus
    // padding (144) from y 1300 overflow the 140 left, and shrinkToFit has
    // to drive the font down. Shrink alone never would (plates ignore it).
    const f = pill({ type: "multiline", textSizing: "shrink", minFontSizePx: 10 });
    const g = mkGroup({ children: ["t"], x: 0, y: 1300, shrinkToFit: true });
    const r = layout([f], [g], { t: "aaaaaaaa aaaaaaaa aaaaaaaa aaaaaaaa aaaaaaaa aaaaaaaa" });
    expect(r.fontSizes.get(f.id)).toBeLessThan(40);
    expect(r.groupRects.get(g.id)!.overflows).toBe(false);
  });

  it("paints a plate at the size grouping measures it at, in every sizing mode", () => {
    // typesetFieldText gives the size the layout paints a plate at, and
    // plateFontSize the size grouping measures it at (memberExtents). Both
    // read one fit style, so a plate ignores Shrink and Fill in both.
    const value = "aaaaaaaa aaaaaaaa aaaaaaaa";
    for (const type of ["text", "multiline"] as const) {
      for (const textSizing of ["free", "shrink", "fill"] as const) {
        const f = pill({ type, textSizing });
        const painted = layout([f], undefined, { t: value }).fontSizes.get(f.id);
        const grouped = plateFontSize(f, resolveFieldStyle(f, null), value, measure);
        expect(painted, `${type} ${textSizing}`).toBe(40);
        expect(grouped, `${type} ${textSizing}`).toBe(40);
      }
    }
  });

  it("keeps a plated multiline's last two words together, and joins again when its stack shrinks it", () => {
    // Member text in a plate follows the line-break rule inside the plate's
    // wrap width (400 - 48 = 352). At 40px "a" would sit alone on line two.
    const f = pill({ type: "multiline", textSizing: "shrink", minFontSizePx: 10 });
    const value = "aaaaaaaa aaaaaaaa a";
    const joined = `aaaaaaaa aaaaaaaa${NO_BREAK_SPACE}a`;
    const loose = layout([f], undefined, { t: value });
    expect(loose.fontSizes.get(f.id)).toBe(40);
    expect(loose.texts.get(f.id)).toBe(joined);
    expect(loose.fieldRects.get(f.id)).toMatchObject({ width: 400, height: 104 });

    // With 100px left, shrinkToFit stops at 38px. The orphan is still there,
    // so the pair is joined at the new size: two 38px lines and the padding.
    const roomy = mkGroup({ children: ["t"], x: 0, y: 1340, shrinkToFit: true });
    const at38 = layout([f], [roomy], { t: value });
    expect(at38.fontSizes.get(f.id)).toBe(38);
    expect(at38.texts.get(f.id)).toBe(joined);
    expect(at38.fieldRects.get(f.id)!.height).toBe(100);
    expect(at38.groupRects.get(roomy.id)!.overflows).toBe(false);

    // With 97px left it goes to 37px, where all 19 characters fit one line
    // (351.5 of 352). The join is taken again from the member's own text, so
    // no no-break space is left behind.
    const tight = mkGroup({ children: ["t"], x: 0, y: 1343, shrinkToFit: true });
    const at37 = layout([f], [tight], { t: value });
    expect(at37.fontSizes.get(f.id)).toBe(37);
    expect(at37.texts.get(f.id)).toBe(value);
    expect(at37.fieldRects.get(f.id)!.height).toBe(61);
    expect(at37.groupRects.get(tight.id)!.overflows).toBe(false);
  });
});

describe("a joined line", () => {
  const role = () =>
    mkField({
      fieldKey: "role",
      width: 936,
      height: 40,
      textSizing: "shrink",
      entries: [
        { key: "title", label: "Title" },
        { key: "organization", label: "Organization", optional: true },
      ],
    });

  it("paints its entries' placeholders, joined, with nothing filled", () => {
    const f = role();
    expect(renderedText(f, undefined)).toBe("Title, Organization");
    expect(layout([f]).texts.get(f.id)).toBe("Title, Organization");
  });

  it("paints the entries that hold text, joined, and never its own key", () => {
    const f = role();
    const values = { title: "Chief Medical Officer", organization: "Mercy Health", role: "x" };
    expect(layout([f], undefined, values).texts.get(f.id)).toBe(
      "Chief Medical Officer, Mercy Health",
    );
    expect(layout([f], undefined, { title: "CEO" }).texts.get(f.id)).toBe("CEO");
  });

  it("fits the whole line as one text: a long line shrinks as one", () => {
    const f = role();
    // 40px glyphs are 20px wide here: 46 characters need 920px and fit at
    // 40; 52 need 1040px, so the line shrinks to fit 936 (36px).
    const fits = layout([f], undefined, { title: "x".repeat(20), organization: "y".repeat(24) });
    expect(fits.fontSizes.get(f.id)).toBe(40);
    const shrinks = layout([f], undefined, { title: "x".repeat(26), organization: "y".repeat(24) });
    expect(shrinks.fontSizes.get(f.id)).toBe(36);
  });

  it("is left off when it is optional and empty", () => {
    const f = { ...role(), optional: true };
    const result = computeLayout({ fields: [f], ...canvas }, {}, null, measure, {
      emptyFields: "hideOptional",
    });
    expect(result.fieldRects.has(f.id)).toBe(false);
    const filled = computeLayout({ fields: [f], ...canvas }, { title: "CEO" }, null, measure, {
      emptyFields: "hideOptional",
    });
    expect(filled.texts.get(f.id)).toBe("CEO");
  });
});
