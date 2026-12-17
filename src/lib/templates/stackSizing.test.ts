import { describe, expect, it } from "vitest";
import type { GroupAxisPoint, LayoutGroup, TemplateField } from "../types";
import { groupChildRef } from "../types";
import type { LineMeasurer } from "../render/autoFit";
import { computeLayout, type Rect } from "../render/layout";
import {
  alignmentCellOf,
  alignmentPatch,
  flipPatch,
  holdStill,
  paddingPatch,
  parentStackOf,
  setSizing,
  sizingOf,
  syncFills,
  withPatch,
  wrapPatch,
} from "./stackSizing";

/** Every character is half the font size wide (as in layout.test.ts). */
const measure: LineMeasurer = (text, font) => {
  const size = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? "16");
  return text.length * size * 0.5;
};

const mkField = (over: Partial<TemplateField>): TemplateField => ({
  id: `f-${over.fieldKey}`,
  label: "Field",
  fieldKey: "k",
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
  id: "g",
  name: "Group",
  mode: "stack",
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

// A wide and a narrow line, so alignment across shows.
const a = mkField({ fieldKey: "a", width: 200 });
const b = mkField({ fieldKey: "b", width: 120 });
const fields = [a, b];
const values = { a: "abcd", b: "ab" };

const lay = (groups: LayoutGroup[]) =>
  computeLayout(
    { fields, layoutGroups: groups, canvasWidth: 1440, canvasHeight: 1440 },
    values,
    null,
    measure,
  );

const rectsOf = (groups: LayoutGroup[]): Map<string, Rect> => lay(groups).groupRects;

const childRects = (groups: LayoutGroup[]) => {
  const r = lay(groups);
  return fields.map((f) => r.fieldRects.get(f.id));
};

const frameOfLaid = (groups: LayoutGroup[], id: string): Rect => {
  const g = lay(groups).groupRects.get(id);
  if (!g) throw new Error(`no frame for ${id}`);
  return { x: g.x, y: g.y, width: g.width, height: g.height };
};

const expectSameRects = (before: Array<Rect | undefined>, after: Array<Rect | undefined>) => {
  expect(after.length).toBe(before.length);
  after.forEach((r, i) => {
    const was = before[i] as Rect;
    expect(r).toBeDefined();
    expect((r as Rect).x).toBeCloseTo(was.x, 6);
    expect((r as Rect).y).toBeCloseTo(was.y, 6);
    expect((r as Rect).width).toBeCloseTo(was.width, 6);
    expect((r as Rect).height).toBeCloseTo(was.height, 6);
  });
};

const POINTS: GroupAxisPoint[] = ["start", "center", "end"];
const CELLS = POINTS.flatMap((row) => POINTS.map((col) => ({ row, col })));

describe("sizingOf", () => {
  it("reads the main axis as Hug unless mainSize fixes it, and across as Fixed unless it hugs", () => {
    const g = mkGroup({});
    expect(sizingOf(g, "height")).toBe("hug");
    expect(sizingOf(g, "width")).toBe("fixed");
    const h = mkGroup({ direction: "horizontal", mainSize: 300, hugCross: true });
    expect(sizingOf(h, "width")).toBe("fixed");
    expect(sizingOf(h, "height")).toBe("hug");
  });

  it("reads Fill from the parent, only across the parent", () => {
    const child = mkGroup({ id: "c", direction: "horizontal" });
    const parent = mkGroup({ id: "p", children: [groupChildRef("c")], fill: [groupChildRef("c")] });
    expect(sizingOf(child, "width", parent)).toBe("fill");
    expect(sizingOf(child, "height", parent)).toBe("fixed");
    expect(parentStackOf([parent, child], "c")).toBe(parent);
  });
});

describe("switching never moves a child", () => {
  for (const vertical of [true, false]) {
    for (const { row, col } of CELLS) {
      const direction = vertical ? "vertical" : "horizontal";
      const base = mkGroup({
        direction,
        anchor: vertical ? row : col,
        align: vertical ? col : row,
        children: ["a", "b"],
        padding: { top: 10, right: 30, bottom: 20, left: 50 },
      });
      const cross = vertical ? "width" : "height";
      const main = vertical ? "height" : "width";

      it(`${direction} ${row} ${col}: across, Fixed to Hug and back`, () => {
        const before = childRects([base]);
        const hugged = setSizing([base], "g", cross, "hug", rectsOf([base]));
        expect(hugged[0].hugCross).toBe(true);
        expectSameRects(before, childRects(hugged));
        const fixed = setSizing(hugged, "g", cross, "fixed", rectsOf(hugged));
        expect(fixed[0].hugCross).toBeUndefined();
        expectSameRects(before, childRects(fixed));
      });

      it(`${direction} ${row} ${col}: along, Hug to Fixed and back`, () => {
        const before = childRects([base]);
        const fixed = setSizing([base], "g", main, "fixed", rectsOf([base]));
        expect(Number.isFinite(fixed[0].mainSize)).toBe(true);
        expectSameRects(before, childRects(fixed));
        const hugged = setSizing(fixed, "g", main, "hug", rectsOf(fixed));
        expect(hugged[0].mainSize).toBeUndefined();
        expectSameRects(before, childRects(hugged));
      });

      it(`${direction} ${row} ${col}: Wrap on fixes the length where it is`, () => {
        const before = childRects([base]);
        const wrapped = [withPatch(base, wrapPatch(base, true, rectsOf([base])))];
        expect(wrapped[0].wrap).toBe(true);
        expectSameRects(before, childRects(wrapped));
      });
    }
  }
});

describe("the alignment grid", () => {
  it("reads a vertical stack's rows as its anchor and a horizontal one's as its alignment", () => {
    expect(alignmentCellOf(mkGroup({ anchor: "end", align: "center" }))).toEqual({
      row: "end",
      col: "center",
    });
    expect(
      alignmentCellOf(mkGroup({ direction: "horizontal", anchor: "end", align: "center" })),
    ).toEqual({ row: "center", col: "end" });
  });

  for (const hugCross of [false, true]) {
    for (const { row, col } of CELLS) {
      it(`holds the frame still picking ${row} ${col}${hugCross ? " while it hugs across" : ""}`, () => {
        const base = mkGroup({
          anchor: "center",
          align: "end",
          hugCross: hugCross || undefined,
          children: ["a", "b"],
        });
        const before = frameOfLaid([base], "g");
        const next = withPatch(base, alignmentPatch(base, row, col, rectsOf([base])));
        expect(alignmentCellOf(next)).toEqual({ row, col });
        const after = frameOfLaid([next], "g");
        expect(after.x).toBeCloseTo(before.x, 6);
        expect(after.y).toBeCloseTo(before.y, 6);
        expect(after.width).toBeCloseTo(before.width, 6);
        expect(after.height).toBeCloseTo(before.height, 6);
      });
    }
  }

  it("centres CJ's Person block both ways once the middle cell is picked", () => {
    // 936 wide at x 72 on a 1080 canvas, children centred across.
    const person = mkGroup({
      x: 72,
      y: 400,
      crossSize: 936,
      align: "center",
      children: ["a", "b"],
    });
    const centred = withPatch(
      person,
      alignmentPatch(person, "center", "center", rectsOf([person])),
    );
    const short = lay([centred]).groupRects.get("g") as Rect;
    const midY = short.y + short.height / 2;
    const longer = computeLayout(
      { fields, layoutGroups: [centred], canvasWidth: 1080, canvasHeight: 1350 },
      { a: "abcdefghijklmnop", b: "ab" },
      null,
      measure,
    );
    const grown = longer.groupRects.get("g") as Rect;
    expect(grown.y + grown.height / 2).toBeCloseTo(midY, 6);
    expect(grown.x + grown.width / 2).toBeCloseTo(540, 6);
  });

  it("keeps the Person block centred up and down as the name runs onto a second line", () => {
    // A name that wraps at 400 (twenty letters a line) over a one-line role.
    const name = mkField({ fieldKey: "name", type: "multiline", width: 400 });
    const role = mkField({ fieldKey: "role", width: 400 });
    const person = mkGroup({
      x: 72,
      y: 400,
      crossSize: 936,
      align: "center",
      children: ["name", "role"],
    });
    const frameAt = (g: LayoutGroup, nameText: string) =>
      computeLayout(
        { fields: [name, role], layoutGroups: [g], canvasWidth: 1080, canvasHeight: 1350 },
        { name: nameText, role: "Role" },
        null,
        measure,
      ).groupRects.get("g") as Rect;
    const shortName = "Ada";
    const longName = "abcde abcde abcde abcde";
    const drawn = new Map([["g", frameAt(person, shortName)]]);

    const centred = withPatch(person, alignmentPatch(person, "center", "center", drawn));
    const one = frameAt(centred, shortName);
    const two = frameAt(centred, longName);
    expect(two.height).toBe(one.height + 40);
    expect(two.y + two.height / 2).toBeCloseTo(one.y + one.height / 2, 6);
    expect(two.x + two.width / 2).toBeCloseTo(540, 6);

    // Held at the top instead, the same name grows the block down.
    const top = withPatch(person, alignmentPatch(person, "start", "center", drawn));
    expect(frameAt(top, longName).y).toBe(frameAt(top, shortName).y);
    expect(frameAt(top, longName).y + frameAt(top, longName).height / 2).toBeGreaterThan(
      one.y + one.height / 2,
    );
  });
});

describe("Fill", () => {
  const row = mkGroup({
    id: "row",
    direction: "horizontal",
    x: 0,
    y: 0,
    crossSize: 40,
    children: ["a"],
  });
  const person = mkGroup({
    id: "person",
    x: 72,
    y: 100,
    crossSize: 936,
    align: "center",
    padding: { top: 0, right: 24, bottom: 0, left: 24 },
    children: [groupChildRef("row"), "b"],
  });

  it("fills the stack it sits in, across, at its inner length", () => {
    const groups = setSizing([person, row], "row", "width", "fill", rectsOf([person, row]));
    const [p, r] = groups;
    expect(p.fill).toEqual([groupChildRef("row")]);
    expect(r.mainSize).toBe(936 - 48);
    expect(sizingOf(r, "width", p)).toBe("fill");
  });

  it("is not offered along the stack it sits in", () => {
    const groups = [person, row];
    expect(setSizing(groups, "row", "height", "fill", rectsOf(groups))).toBe(groups);
  });

  it("turns a parent that hugs that way Fixed, where it was drawn", () => {
    const hugging = withPatch(person, { hugCross: true });
    const before = frameOfLaid([hugging, row], "person");
    const groups = setSizing([hugging, row], "row", "width", "fill", rectsOf([hugging, row]));
    expect(groups[0].hugCross).toBeUndefined();
    expect(groups[0].crossSize).toBeCloseTo(before.width, 6);
    const after = frameOfLaid(groups, "person");
    expect(after.x).toBeCloseTo(before.x, 6);
    expect(groups[1].mainSize).toBeCloseTo(before.width - 48, 6);
  });

  it("follows the parent's width and padding, and leaves with Fixed or Hug", () => {
    let groups = setSizing([person, row], "row", "width", "fill", rectsOf([person, row]));
    groups = syncFills(
      groups.map((g) => (g.id === "person" ? withPatch(g, { crossSize: 600 }) : g)),
    );
    expect(groups[1].mainSize).toBe(600 - 48);
    groups = syncFills(
      groups.map((g) =>
        g.id === "person"
          ? withPatch(g, paddingPatch({ top: 0, right: 0, bottom: 0, left: 0 }))
          : g,
      ),
    );
    expect(groups[1].mainSize).toBe(600);
    const fixed = setSizing(groups, "row", "width", 320, rectsOf(groups));
    expect(fixed[0].fill).toBeUndefined();
    expect(fixed[1].mainSize).toBe(320);
  });

  it("goes when the parent hugs across, loses the child or has no auto layout", () => {
    const groups = setSizing([person, row], "row", "width", "fill", rectsOf([person, row]));
    const hugged = setSizing(groups, "person", "width", "hug", rectsOf(groups));
    expect(hugged[0].fill).toBeUndefined();
    expect(hugged[1].mainSize).toBe(888);
    const orphan = syncFills(
      groups.map((g) => (g.id === "person" ? { ...g, children: ["b"] } : g)),
    );
    expect(orphan[0].fill).toBeUndefined();
    const free = syncFills(
      groups.map((g) => (g.id === "person" ? { ...g, mode: "free" as const } : g)),
    );
    expect(free[0].fill).toBeUndefined();
  });

  it("reaches a Fill inside a Fill, top-down", () => {
    const inner = mkGroup({ id: "inner", crossSize: 10, children: ["a"] });
    const mid = mkGroup({
      id: "mid",
      crossSize: 10,
      children: [groupChildRef("inner")],
      fill: [groupChildRef("inner")],
    });
    const top = mkGroup({
      id: "top",
      crossSize: 500,
      children: [groupChildRef("mid"), "b"],
      fill: [groupChildRef("mid")],
    });
    // Listed child-first, so one pass is not enough.
    const synced = syncFills([inner, mid, top]);
    expect(synced.find((g) => g.id === "mid")?.crossSize).toBe(500);
    expect(synced.find((g) => g.id === "inner")?.crossSize).toBe(500);
  });
});

describe("a typed length", () => {
  it("fixes that side at the length", () => {
    const g = mkGroup({ hugCross: true, children: ["a", "b"] });
    const [next] = setSizing([g], "g", "width", 640, rectsOf([g]));
    expect(next.hugCross).toBeUndefined();
    expect(next.crossSize).toBe(640);
    const [tall] = setSizing([g], "g", "height", 300, rectsOf([g]));
    expect(tall.mainSize).toBe(300);
  });

  it("ignores a length that isn't one", () => {
    const groups = [mkGroup({ children: ["a"] })];
    expect(setSizing(groups, "g", "width", -1, rectsOf(groups))).toBe(groups);
    expect(setSizing(groups, "g", "width", Number.NaN, rectsOf(groups))).toBe(groups);
  });
});

describe("Hug along a stack that wraps", () => {
  it("turns Wrap off, since a stack wraps at a fixed length", () => {
    const g = mkGroup({ direction: "horizontal", wrap: true, mainSize: 300, children: ["a", "b"] });
    const [next] = setSizing([g], "g", "width", "hug", rectsOf([g]));
    expect(next.wrap).toBeUndefined();
    expect(next.mainSize).toBeUndefined();
  });
});

describe("a change of flow", () => {
  it("keeps the frame's corner, each side's sizing and the grid's cell", () => {
    const g = mkGroup({
      anchor: "end",
      align: "center",
      hugCross: true,
      x: 300,
      y: 900,
      children: ["a", "b"],
      fill: ["x"],
    });
    const before = frameOfLaid([g], "g");
    const patch = flipPatch(g, "horizontal", rectsOf([g]));
    const next = withPatch(g, patch);
    expect(next.direction).toBe("horizontal");
    expect(alignmentCellOf(next)).toEqual(alignmentCellOf(g));
    // Width hugged and height hugged before; both still hug.
    expect(sizingOf(next, "width")).toBe("hug");
    expect(sizingOf(next, "height")).toBe("hug");
    expect(next.fill).toBeUndefined();
    const after = frameOfLaid([next], "g");
    // The anchor (bottom) and the alignment (centre) hold their points.
    expect(after.y + after.height).toBeCloseTo(before.y + before.height, 6);
    expect(after.x + after.width / 2).toBeCloseTo(before.x + before.width / 2, 6);
  });

  it("keeps a fixed side fixed at the length it was drawn", () => {
    const g = mkGroup({ crossSize: 400, children: ["a", "b"] });
    const next = withPatch(g, flipPatch(g, "horizontal", rectsOf([g])));
    expect(next.mainSize).toBe(400);
    expect(sizingOf(next, "height")).toBe("hug");
  });
});

describe("holdStill and padding", () => {
  it("puts the anchor's point on the frame and the cross box on the frame", () => {
    const frame = { x: 10, y: 20, width: 300, height: 100 };
    expect(holdStill({ direction: "vertical", anchor: "center" }, frame)).toEqual({
      x: 10,
      y: 70,
      crossSize: 300,
    });
    expect(holdStill({ direction: "horizontal", anchor: "end" }, frame)).toEqual({
      x: 310,
      y: 20,
      crossSize: 100,
    });
  });

  it("stores no padding when every side is none, and reads a negative as none", () => {
    expect(paddingPatch({ top: 0, right: 0, bottom: 0, left: 0 })).toEqual({ padding: undefined });
    expect(paddingPatch({ top: -4, right: 8, bottom: Number.NaN, left: 0 })).toEqual({
      padding: { top: 0, right: 8, bottom: 0, left: 0 },
    });
  });

  it("drops the keys a patch clears", () => {
    const g = withPatch(mkGroup({ hugCross: true, wrap: true }), { hugCross: undefined });
    expect("hugCross" in g).toBe(false);
    expect(g.wrap).toBe(true);
  });
});
