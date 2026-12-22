// The Auto layout panel's stack abilities (docs/design/auto-layout/PANEL.md):
// padding, a fixed main length, hugging across, wrap with a line gap, and
// clip content. Every key is optional; layout.test.ts holds the stacks that
// use none of them, which must lay out exactly as before.

import { describe, expect, it } from "vitest";
import type { GroupPadding, LayoutGroup, TemplateField } from "../types";
import type { LineMeasurer } from "./autoFit";
import { computeLayout, stackLineIndexes, type Rect } from "./layout";

/** Every character is half the font size wide (as in layout.test.ts). */
const measure: LineMeasurer = (text, font) => {
  const size = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? "16");
  return text.length * size * 0.5;
};

let nextId = 0;
const mkField = (over: Partial<TemplateField>): TemplateField => ({
  id: `f${nextId++}`,
  label: "Field",
  fieldKey: `field_${nextId}`,
  type: "text",
  x: 0,
  y: 0,
  width: 200,
  height: 100,
  lineHeight: 1,
  fontSizePx: 40,
  ...over,
});

const mkGroup = (over: Partial<LayoutGroup>): LayoutGroup => ({
  id: `g${nextId++}`,
  name: "Group",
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

const layout = (
  fields: TemplateField[],
  groups: LayoutGroup[],
  values: Record<string, string>,
  canvas = { canvasWidth: 1440, canvasHeight: 1440 },
) => computeLayout({ fields, layoutGroups: groups, ...canvas }, values, null, measure);

const pad = (top: number, right: number, bottom: number, left: number): GroupPadding => ({
  top,
  right,
  bottom,
  left,
});

const frame = (r: ReturnType<typeof layout>, id: string): Rect => {
  const g = r.groupRects.get(id);
  if (!g) throw new Error(`no frame for ${id}`);
  return { x: g.x, y: g.y, width: g.width, height: g.height };
};

// Two single-line text fields, each 40 tall at 40px with lineHeight 1, and
// 80 wide ("abcd") when a horizontal stack measures them.
const a = mkField({ fieldKey: "a" });
const b = mkField({ fieldKey: "b" });
const ab = { a: "abcd", b: "abcd" };

describe("padding", () => {
  const padded = mkGroup({ id: "p", children: ["a", "b"], padding: pad(10, 30, 20, 50) });

  it("sits inside the frame: the frame hugs the content plus padding", () => {
    const r = layout([a, b], [padded], ab);
    expect(frame(r, "p")).toEqual({ x: 100, y: 100, width: 400, height: 10 + 40 + 24 + 40 + 20 });
    expect(r.fieldRects.get(a.id)).toEqual({ x: 150, y: 110, width: 200, height: 40 });
    expect(r.fieldRects.get(b.id)).toEqual({ x: 150, y: 174, width: 200, height: 40 });
  });

  it("aligns children in the box inside the padding", () => {
    const end = layout([a, b], [{ ...padded, align: "end" }], ab);
    expect(end.fieldRects.get(a.id)?.x).toBe(100 + 400 - 30 - 200);
    const center = layout([a, b], [{ ...padded, align: "center" }], ab);
    expect(center.fieldRects.get(a.id)?.x).toBe(150 + (400 - 80 - 200) / 2);
  });

  it("keeps the anchor on the frame: a centered frame's middle holds still", () => {
    const r = layout([a, b], [{ ...padded, anchor: "center", y: 700 }], ab);
    expect(frame(r, "p")).toEqual({ x: 100, y: 700 - 134 / 2, width: 400, height: 134 });
    expect(r.fieldRects.get(a.id)?.y).toBe(700 - 134 / 2 + 10);
  });

  it("reads a horizontal stack's left and right as its main axis", () => {
    const row = mkGroup({
      id: "row",
      direction: "horizontal",
      children: ["a", "b"],
      gap: 10,
      crossSize: 100,
      padding: pad(5, 30, 15, 20),
    });
    const r = layout([a, b], [row], ab);
    expect(frame(r, "row")).toEqual({ x: 100, y: 100, width: 20 + 80 + 10 + 80 + 30, height: 100 });
    expect(r.fieldRects.get(a.id)).toEqual({ x: 120, y: 105, width: 80, height: 40 });
    expect(r.fieldRects.get(b.id)).toEqual({ x: 210, y: 105, width: 80, height: 40 });
  });

  it("ignores a side that isn't a length of zero or more", () => {
    const odd = mkGroup({
      id: "odd",
      children: ["a"],
      padding: { top: -10, right: Number.NaN, bottom: 0, left: 12 },
    });
    const r = layout([a], [odd], ab);
    expect(r.fieldRects.get(a.id)).toEqual({ x: 112, y: 100, width: 200, height: 40 });
  });
});

describe("a fixed main length", () => {
  const base = mkGroup({ id: "m", children: ["a", "b"], padding: pad(10, 0, 20, 0), y: 700 });

  it("sizes the frame and sits the content at the anchor inside it", () => {
    const r = layout([a, b], [{ ...base, anchor: "center", mainSize: 500 }], ab);
    expect(frame(r, "m")).toEqual({ x: 100, y: 450, width: 400, height: 500 });
    // The inner box runs 460 to 930; the 104 of content is centered in it.
    expect(r.fieldRects.get(a.id)?.y).toBe(460 + (470 - 104) / 2);
  });

  it("never moves a child when the main axis switches between Hug and Fixed", () => {
    for (const anchor of ["start", "center", "end"] as const) {
      const hug = layout([a, b], [{ ...base, anchor }], ab);
      const fixed = layout([a, b], [{ ...base, anchor, mainSize: 500 }], ab);
      expect(fixed.fieldRects.get(a.id)).toEqual(hug.fieldRects.get(a.id));
      expect(fixed.fieldRects.get(b.id)).toEqual(hug.fieldRects.get(b.id));
    }
  });

  it("lets content longer than the frame run past it, and warns when it leaves the canvas", () => {
    const low = { ...base, y: 1400, padding: undefined, mainSize: 30 };
    const r = layout([a, b], [low], ab);
    expect(frame(r, "m")).toEqual({ x: 100, y: 1400, width: 400, height: 30 });
    expect(r.fieldRects.get(b.id)?.y).toBe(1464);
    expect(r.groupRects.get("m")?.overflows).toBe(true);
    // Clipped, nothing paints past the frame, which is on the canvas.
    const clipped = layout([a, b], [{ ...low, clip: true }], ab);
    expect(clipped.groupRects.get("m")?.overflows).toBe(false);
  });

  it("counts only what paints when the frame itself runs past the canvas", () => {
    // The frame runs 1300 to 1700 on a 1440 canvas; the 104 of content sits
    // at the anchor inside it.
    const deep = { ...base, y: 1300, padding: undefined, mainSize: 400 };
    expect(layout([a, b], [deep], ab).groupRects.get("m")?.overflows).toBe(false);
    const atEnd = { ...deep, anchor: "end" as const, y: 1700 };
    expect(frame(layout([a, b], [atEnd], ab), "m").y).toBe(1300);
    expect(layout([a, b], [atEnd], ab).groupRects.get("m")?.overflows).toBe(true);
    // Across, the frame still counts, as it always has.
    expect(layout([a, b], [{ ...deep, x: 1200 }], ab).groupRects.get("m")?.overflows).toBe(true);
  });
});

describe("hugging across", () => {
  const narrow = mkField({ fieldKey: "narrow", width: 200 });
  const wide = mkField({ fieldKey: "wide", width: 300 });
  const values = { narrow: "ab", wide: "ab" };
  const base = mkGroup({
    id: "h",
    children: ["narrow", "wide"],
    crossSize: 600,
    padding: pad(0, 30, 0, 50),
  });

  it("hugs the widest child plus padding", () => {
    const r = layout([narrow, wide], [{ ...base, hugCross: true }], values);
    expect(frame(r, "h")).toMatchObject({ x: 100, width: 380 });
  });

  it("sits the frame at the align point of the crossSize box, so no child moves", () => {
    for (const align of ["start", "center", "end"] as const) {
      const fixed = layout([narrow, wide], [{ ...base, align }], values);
      const hug = layout([narrow, wide], [{ ...base, align, hugCross: true }], values);
      expect(hug.fieldRects.get(narrow.id)).toEqual(fixed.fieldRects.get(narrow.id));
      expect(hug.fieldRects.get(wide.id)).toEqual(fixed.fieldRects.get(wide.id));
      const offset = align === "center" ? (600 - 380) / 2 : align === "end" ? 600 - 380 : 0;
      expect(frame(hug, "h").x).toBe(100 + offset);
    }
  });
});

describe("wrap", () => {
  const kids = ["w1", "w2", "w3", "w4"].map((fieldKey) => mkField({ fieldKey }));
  const values = Object.fromEntries(kids.map((k) => [k.fieldKey, "abcd"]));
  const row = mkGroup({
    id: "wrap",
    direction: "horizontal",
    children: kids.map((k) => k.fieldKey),
    x: 540,
    anchor: "center",
    gap: 10,
    wrap: true,
    mainSize: 300,
    lineGap: 16,
    hugCross: true,
  });
  const at = (r: ReturnType<typeof layout>, i: number) => r.fieldRects.get(kids[i].id);

  it("runs children onto a new line at the fixed length, each line centered", () => {
    const r = layout(kids, [row], values);
    // 80 + 10 + 80 + 10 + 80 = 260 fits in 300; a fourth would make 350.
    expect(frame(r, "wrap")).toEqual({ x: 390, y: 100, width: 300, height: 40 + 16 + 40 });
    expect(at(r, 0)).toEqual({ x: 410, y: 100, width: 80, height: 40 });
    expect(at(r, 2)).toEqual({ x: 590, y: 100, width: 80, height: 40 });
    expect(at(r, 3)).toEqual({ x: 500, y: 156, width: 80, height: 40 });
  });

  it("uses the gap between lines when no line gap is set", () => {
    const r = layout(kids, [{ ...row, lineGap: undefined }], values);
    expect(at(r, 3)?.y).toBe(150);
  });

  it("stays on one line without a fixed length to fill", () => {
    const r = layout(kids, [{ ...row, mainSize: undefined }], values);
    expect(frame(r, "wrap")).toEqual({ x: 540 - 350 / 2, y: 100, width: 350, height: 40 });
    expect(at(r, 3)?.y).toBe(100);
  });

  it("aligns a child in its line, and the lines in the frame", () => {
    const img = mkField({ fieldKey: "img", type: "image", width: 80, height: 60 });
    const fields = [kids[0], img, kids[1]];
    const lines = {
      ...row,
      x: 100,
      anchor: "start" as const,
      align: "end" as const,
      children: ["w1", "img", "w2"],
      mainSize: 180,
      lineGap: undefined,
      // A hugging frame sits at the align point of this box: here, its top.
      crossSize: 110,
    };
    const hug = layout(fields, [lines], values);
    // Line one is as thick as the image (60); line two holds w2 alone.
    expect(frame(hug, "wrap")).toEqual({ x: 100, y: 100, width: 180, height: 60 + 10 + 40 });
    expect(hug.fieldRects.get(kids[0].id)?.y).toBe(120);
    expect(hug.fieldRects.get(img.id)?.y).toBe(100);
    expect(hug.fieldRects.get(kids[1].id)?.y).toBe(170);
    // In a fixed 200 across, the block of lines (110) sits at the end.
    const fixed = layout(fields, [{ ...lines, hugCross: false, crossSize: 200 }], values);
    expect(fixed.fieldRects.get(img.id)?.y).toBe(190);
    expect(fixed.fieldRects.get(kids[0].id)?.y).toBe(210);
    expect(fixed.fieldRects.get(kids[1].id)?.y).toBe(260);
  });

  it("wraps a vertical stack into columns", () => {
    const col = mkGroup({
      id: "col",
      children: ["w1", "w2", "w3"],
      gap: 10,
      wrap: true,
      mainSize: 100,
      lineGap: 20,
      hugCross: true,
    });
    const narrow = kids.slice(0, 3).map((k) => ({ ...k, width: 120 }));
    const r = layout(narrow, [col], values);
    expect(frame(r, "col")).toEqual({ x: 100, y: 100, width: 120 + 20 + 120, height: 100 });
    expect(r.fieldRects.get(narrow[1].id)).toEqual({ x: 100, y: 150, width: 120, height: 40 });
    expect(r.fieldRects.get(narrow[2].id)).toEqual({ x: 240, y: 100, width: 120, height: 40 });
  });

  it("leaves font sizes alone under shrinkToFit", () => {
    const low = { ...row, y: 1420, shrinkToFit: true };
    const r = layout(kids, [low], values);
    for (const k of kids) expect(r.fontSizes.get(k.id)).toBe(40);
  });
});

describe("a stack inside a stack", () => {
  it("places a nested frame by its hugged size, so a wrapping row pushes what follows", () => {
    const names = ["n1", "n2", "n3"].map((fieldKey) => mkField({ fieldKey }));
    const role = mkField({ fieldKey: "role" });
    const values = { n1: "abcdefgh", n2: "abcdefgh", n3: "abcdefgh", role: "ab" };
    const name = mkGroup({
      id: "name",
      direction: "horizontal",
      children: names.map((n) => n.fieldKey),
      gap: 15,
      wrap: true,
      lineGap: 16,
      mainSize: 400,
      hugCross: true,
      anchor: "center",
      align: "center",
    });
    const person = mkGroup({
      id: "person",
      children: ["group:name", "role"],
      x: 72,
      crossSize: 400,
      align: "center",
      gap: 30,
    });
    const r = layout([...names, role], [person, name], values);
    // Each name is 160 wide: two fit in 400 (335), the third wraps.
    expect(frame(r, "name")).toEqual({ x: 72, y: 100, width: 400, height: 40 + 16 + 40 });
    expect(r.fieldRects.get(names[2].id)).toEqual({ x: 72 + 120, y: 156, width: 160, height: 40 });
    expect(r.fieldRects.get(role.id)?.y).toBe(100 + 96 + 30);
  });
});

describe("clip content", () => {
  it("gives each child the frame as its clip box", () => {
    const clipped = mkGroup({ id: "c", children: ["a", "b"], mainSize: 50, clip: true });
    const r = layout([a, b], [clipped], ab);
    const box = { x: 100, y: 100, width: 400, height: 50 };
    expect(r.clipRects.get(a.id)).toEqual(box);
    expect(r.clipRects.get(b.id)).toEqual(box);
  });

  it("clips a nested stack's children to both frames", () => {
    const long = mkField({ fieldKey: "long" });
    const inner = mkGroup({
      id: "inner",
      direction: "horizontal",
      children: ["long"],
      crossSize: 40,
      mainSize: 150,
      clip: true,
    });
    const outer = mkGroup({
      id: "outer",
      children: ["group:inner"],
      crossSize: 120,
      mainSize: 30,
      clip: true,
    });
    const r = layout([long], [outer, inner], { long: "abcdefghijkl" });
    expect(r.clipRects.get(long.id)).toEqual({ x: 100, y: 100, width: 120, height: 30 });
  });

  it("leaves every field whole when nothing clips", () => {
    const r = layout([a, b], [mkGroup({ children: ["a", "b"], mainSize: 50 })], ab);
    expect(r.clipRects.size).toBe(0);
  });
});

describe("shrinkToFit and padding", () => {
  it("counts the padding against the room on the canvas", () => {
    const low = mkGroup({ id: "s", children: ["a", "b"], y: 1240, shrinkToFit: true });
    expect(layout([a, b], [low], ab).fontSizes.get(a.id)).toBe(40);
    const padded = layout([a, b], [{ ...low, padding: pad(60, 0, 60, 0) }], ab);
    expect(padded.fontSizes.get(a.id)).toBeLessThan(40);
  });
});

describe("the lines a stack breaks into", () => {
  it("keeps a stack that does not wrap on one line, whatever its numbers", () => {
    expect(stackLineIndexes(mkGroup({ gap: NaN }), [10, NaN, 20])).toEqual([0, 0, 0]);
    expect(stackLineIndexes(mkGroup({ mainSize: 50 }), [40, 40, 40])).toEqual([0, 0, 0]);
  });

  it("breaks a wrapping stack where its fixed length runs out", () => {
    const g = mkGroup({ wrap: true, mainSize: 100, gap: 10 });
    expect(stackLineIndexes(g, [40, 40, 40, 50, 10])).toEqual([0, 0, 1, 1, 2]);
    // Padding comes off the length, and a child too long for it runs alone.
    const padded = { ...g, padding: pad(10, 0, 10, 0) };
    expect(stackLineIndexes(padded, [40, 40, 200, 30])).toEqual([0, 1, 2, 3]);
  });
});
