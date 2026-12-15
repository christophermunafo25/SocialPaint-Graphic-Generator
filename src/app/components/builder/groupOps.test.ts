import { describe, expect, it } from "vitest";
import type { LayoutGroup, TemplateField } from "@/lib/types";
import type { LineMeasurer } from "@/lib/render/autoFit";
import { computeLayout } from "@/lib/render/layout";
import {
  conversionShift,
  deriveFreeGroup,
  deriveGroup,
  fieldIdsInGroups,
  groupIdsWithin,
  groupMoveTargets,
  newStackShift,
  renameKeyInGroups,
  STACK_ASK_PX,
  stripFieldsFromGroups,
  toFreeGroup,
  toStackGroup,
  ungroup,
} from "./groupOps";

const measure: LineMeasurer = (text, font) => {
  const size = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? "16");
  return text.length * size * 0.5;
};

let n = 0;
const mkField = (over: Partial<TemplateField>): TemplateField => ({
  id: `f${n++}`,
  label: over.label ?? "Field",
  fieldKey: over.fieldKey ?? `k${n}`,
  type: "text",
  x: 100,
  y: 100,
  width: 400,
  height: 60,
  lineHeight: 1,
  fontSizePx: 30,
  verticalAlign: "top",
  ...over,
});

const canvas = { canvasWidth: 1440, canvasHeight: 1440 };
const layoutOf = (fields: TemplateField[], groups?: LayoutGroup[]) =>
  computeLayout({ fields, layoutGroups: groups, ...canvas }, {}, null, measure);

describe("deriveGroup", () => {
  // Two top-aligned text blocks: content tops at y=100 and y=184 (hugged
  // heights: 30px line at the top of each 60px box → visual gap 54... with
  // verticalAlign top, extents are y=100 h=30 and y=184 h=30 → gap 54).
  const a = mkField({ fieldKey: "a", y: 100, label: "A", placeholder: "aa" });
  const b = mkField({ fieldKey: "b", y: 184, label: "B", placeholder: "bb" });

  it("derives order, gap, anchor, and alignment from what is on the canvas", () => {
    const layout = layoutOf([a, b]);
    const g = deriveGroup({
      fields: [a, b],
      groups: [],
      fieldIds: [a.id, b.id],
      groupIds: [],
      layout,
      kit: null,
      measure,
    })!;
    expect(g.children).toEqual(["a", "b"]);
    expect(g.anchor).toBe("start");
    expect(g.y).toBe(100); // first child's visual top
    expect(g.gap).toBe(54); // 184 - (100 + 30)
    expect(g.align).toBe("start"); // both at x=100
    expect(g.crossSize).toBe(400);
  });

  it("grouping is visually lossless: rects before == rects after", () => {
    const before = layoutOf([a, b]);
    const g = deriveGroup({
      fields: [a, b],
      groups: [],
      fieldIds: [a.id, b.id],
      groupIds: [],
      layout: before,
      kit: null,
      measure,
    })!;
    const after = layoutOf([a, b], [g]);
    // Text hugs after grouping: the VISUAL block (content) must not move.
    // With verticalAlign top, content top == box top, so rect.y is directly
    // comparable; height becomes the hugged 30.
    expect(after.fieldRects.get(a.id)!.y).toBe(100);
    expect(after.fieldRects.get(b.id)!.y).toBe(184);
    expect(after.fieldRects.get(a.id)!.x).toBe(100);
  });

  it("refuses fields already in a group and undersized selections", () => {
    const layout = layoutOf([a, b]);
    const existing: LayoutGroup = {
      id: "g1",
      name: "G",
      direction: "vertical",
      gap: 10,
      anchor: "start",
      align: "start",
      x: 0,
      y: 0,
      crossSize: 100,
      children: ["a"],
    };
    expect(
      deriveGroup({
        fields: [a, b],
        groups: [existing],
        fieldIds: [a.id, b.id],
        groupIds: [],
        layout,
        kit: null,
        measure,
      }),
    ).toBeNull();
    expect(
      deriveGroup({
        fields: [a],
        groups: [],
        fieldIds: [a.id],
        groupIds: [],
        layout,
        kit: null,
        measure,
      }),
    ).toBeNull();
  });

  it("nests a selected group as a child", () => {
    const c = mkField({ fieldKey: "c", y: 400 });
    const inner: LayoutGroup = {
      id: "inner",
      name: "Inner",
      direction: "vertical",
      gap: 10,
      anchor: "start",
      align: "start",
      x: 100,
      y: 100,
      crossSize: 400,
      children: ["a", "b"],
    };
    const layout = layoutOf([a, b, c], [inner]);
    const g = deriveGroup({
      fields: [a, b, c],
      groups: [inner],
      fieldIds: [c.id],
      groupIds: ["inner"],
      layout,
      kit: null,
      measure,
    })!;
    expect(g.children).toEqual(["group:inner", "c"]);
  });
});

describe("ungroup", () => {
  it("freezes children at computed rects and drops the group", () => {
    const a = mkField({ fieldKey: "a", placeholder: "aa" });
    const b = mkField({ fieldKey: "b", placeholder: "bb" });
    const g: LayoutGroup = {
      id: "g",
      name: "G",
      direction: "vertical",
      gap: 24,
      anchor: "start",
      align: "start",
      x: 200,
      y: 300,
      crossSize: 400,
      children: ["a", "b"],
    };
    const layout = layoutOf([a, b], [g]);
    const { fields, groups } = ungroup(g, [a, b], [g], layout);
    expect(groups).toEqual([]);
    const fa = fields.find((f) => f.fieldKey === "a")!;
    const fb = fields.find((f) => f.fieldKey === "b")!;
    expect(fa).toMatchObject({ x: 200, y: 300, height: 30 });
    expect(fb.y).toBe(300 + 30 + 24);
    // Re-laying out the ungrouped fields reproduces the same rects.
    const after = layoutOf(fields);
    expect(after.fieldRects.get(fb.id)!.y).toBe(354);
  });

  it("promotes a nested group and re-anchors it in place", () => {
    const a = mkField({ fieldKey: "a", placeholder: "aa" });
    const b = mkField({ fieldKey: "b", placeholder: "bb" });
    const inner: LayoutGroup = {
      id: "inner",
      name: "Inner",
      direction: "vertical",
      gap: 8,
      anchor: "start",
      align: "start",
      x: 0,
      y: 0, // ignored while nested
      crossSize: 400,
      children: ["b"],
    };
    const outer: LayoutGroup = {
      id: "outer",
      name: "Outer",
      direction: "vertical",
      gap: 24,
      anchor: "start",
      align: "start",
      x: 200,
      y: 300,
      crossSize: 400,
      children: ["a", "group:inner"],
    };
    const layout = layoutOf([a, b], [inner, outer]);
    const innerRectBefore = layout.groupRects.get("inner")!;
    const { fields, groups } = ungroup(outer, [a, b], [inner, outer], layout);
    const promoted = groups.find((g) => g.id === "inner")!;
    expect(promoted.y).toBe(innerRectBefore.y);
    expect(promoted.x).toBe(innerRectBefore.x);
    // The promoted group lays out b exactly where it was.
    const after = layoutOf(fields, groups);
    expect(after.fieldRects.get(b.id)!.y).toBe(layout.fieldRects.get(b.id)!.y);
  });
});

describe("reference maintenance", () => {
  const base: LayoutGroup = {
    id: "g1",
    name: "G",
    direction: "vertical",
    gap: 10,
    anchor: "start",
    align: "start",
    x: 0,
    y: 0,
    crossSize: 100,
    children: ["a", "b"],
  };

  it("strips deleted fields and dissolves empty groups transitively", () => {
    const parent: LayoutGroup = { ...base, id: "p", children: ["group:g1", "c"] };
    const afterOne = stripFieldsFromGroups([base, parent], ["a"])!;
    expect(afterOne.find((g) => g.id === "g1")!.children).toEqual(["b"]);
    const afterAll = stripFieldsFromGroups([base, parent], ["a", "b", "c"]);
    expect(afterAll).toBeUndefined();
  });

  it("follows fieldKey renames", () => {
    const out = renameKeyInGroups([base], "a", "headline")!;
    expect(out[0].children).toEqual(["headline", "b"]);
  });

  it("expands group selections to member fields and nested group ids", () => {
    const fa = mkField({ fieldKey: "a" });
    const fb = mkField({ fieldKey: "b" });
    const parent: LayoutGroup = { ...base, id: "p", children: ["group:g1"] };
    expect(fieldIdsInGroups(["p"], [fa, fb], [base, parent]).sort()).toEqual([fa.id, fb.id].sort());
    expect(groupIdsWithin(["p"], [base, parent]).sort()).toEqual(["g1", "p"]);
  });
});

describe("deriveFreeGroup", () => {
  const a = mkField({ fieldKey: "a", x: 100, y: 100, label: "A", placeholder: "aa" });
  const b = mkField({ fieldKey: "b", x: 100, y: 184, label: "B", placeholder: "bb" });

  it("is pure membership: nothing moves, children ordered by position", () => {
    const before = layoutOf([a, b]);
    const g = deriveFreeGroup({
      fields: [a, b],
      groups: [],
      fieldIds: [a.id, b.id],
      groupIds: [],
      layout: before,
      kit: null,
      measure,
    })!;
    expect(g.mode).toBe("free");
    expect(g.children).toEqual(["a", "b"]);
    const after = layoutOf([a, b], [g]);
    expect(after.fieldRects.get(a.id)).toEqual(before.fieldRects.get(a.id));
    expect(after.fieldRects.get(b.id)).toEqual(before.fieldRects.get(b.id));
    expect(after.warnings).toEqual([]);
  });

  it("refuses undersized selections and already-grouped fields", () => {
    const layout = layoutOf([a, b]);
    const base = { fields: [a, b], groups: [], groupIds: [], layout, kit: null, measure };
    expect(deriveFreeGroup({ ...base, fieldIds: [a.id] })).toBeNull();
    const g = deriveFreeGroup({ ...base, fieldIds: [a.id, b.id] })!;
    expect(deriveFreeGroup({ ...base, groups: [g], fieldIds: [a.id, b.id] })).toBeNull();
  });
});

describe("direction inference (deriveGroup)", () => {
  it("side-by-side text derives a horizontal stack anchored at the painted run", () => {
    // 150-wide boxes at x=100 and x=260, same row. The PAINTED runs ("aa" at
    // 30px → 30 wide) separate cleanly on x and overlap fully on y.
    const a = mkField({ fieldKey: "a", x: 100, y: 100, width: 150, placeholder: "aa" });
    const b = mkField({ fieldKey: "b", x: 260, y: 100, width: 150, placeholder: "bb" });
    const before = layoutOf([a, b]);
    const g = deriveGroup({
      fields: [a, b],
      groups: [],
      fieldIds: [a.id, b.id],
      groupIds: [],
      layout: before,
      kit: null,
      measure,
    })!;
    expect(g.direction).toBe("horizontal");
    expect(g.children).toEqual(["a", "b"]);
    expect(g.anchor).toBe("start");
    expect(g.x).toBe(100); // first run's painted left edge
    expect(g.y).toBe(100); // top of the row (verticalAlign top)
    expect(g.gap).toBe(130); // 260 - (100 + 30)
    expect(g.align).toBe("start"); // tops line up
    expect(g.crossSize).toBe(30); // one 30px line
    // Losslessness: the painted runs stay exactly where they were.
    const after = layoutOf([a, b], [g]);
    expect(after.fieldRects.get(a.id)).toMatchObject({ x: 100, y: 100, width: 30 });
    expect(after.fieldRects.get(b.id)).toMatchObject({ x: 260, y: 100, width: 30 });
  });

  it("ambiguous overlap defaults to vertical", () => {
    const a = mkField({ fieldKey: "a", x: 100, y: 100, placeholder: "aaaaaaaaaa" });
    const b = mkField({ fieldKey: "b", x: 120, y: 110, placeholder: "bbbbbbbbbb" });
    const layout = layoutOf([a, b]);
    const g = deriveGroup({
      fields: [a, b],
      groups: [],
      fieldIds: [a.id, b.id],
      groupIds: [],
      layout,
      kit: null,
      measure,
    })!;
    expect(g.direction).toBe("vertical");
  });

  it("refuses a plain group as a stack member", () => {
    const a = mkField({ fieldKey: "a", x: 100, y: 100 });
    const b = mkField({ fieldKey: "b", x: 100, y: 200 });
    const c = mkField({ fieldKey: "c", x: 100, y: 400 });
    let layout = layoutOf([a, b, c]);
    const free = deriveFreeGroup({
      fields: [a, b, c],
      groups: [],
      fieldIds: [a.id, b.id],
      groupIds: [],
      layout,
      kit: null,
      measure,
    })!;
    layout = layoutOf([a, b, c], [free]);
    expect(
      deriveGroup({
        fields: [a, b, c],
        groups: [free],
        fieldIds: [c.id],
        groupIds: [free.id],
        layout,
        kit: null,
        measure,
      }),
    ).toBeNull();
    // …while a plain group can nest it fine.
    expect(
      deriveFreeGroup({
        fields: [a, b, c],
        groups: [free],
        fieldIds: [c.id],
        groupIds: [free.id],
        layout,
        kit: null,
        measure,
      }),
    ).not.toBeNull();
  });
});

describe("mode conversion", () => {
  const a = mkField({ fieldKey: "a", x: 100, y: 100, label: "A", placeholder: "aa" });
  const b = mkField({ fieldKey: "b", x: 100, y: 184, label: "B", placeholder: "bb" });

  it("stack → free freezes children exactly (always lossless)", () => {
    const stack = deriveGroup({
      fields: [a, b],
      groups: [],
      fieldIds: [a.id, b.id],
      groupIds: [],
      layout: layoutOf([a, b]),
      kit: null,
      measure,
    })!;
    const before = layoutOf([a, b], [stack]);
    const res = toFreeGroup(stack, [a, b], [stack], before);
    const freed = res.groups.find((g) => g.id === stack.id)!;
    expect(freed.mode).toBe("free");
    expect(freed.children).toEqual(stack.children);
    const after = layoutOf(res.fields, res.groups);
    for (const f of res.fields) {
      expect(after.fieldRects.get(f.id)).toEqual(before.fieldRects.get(f.id));
    }
  });

  it("free → stack on an already-stacked arrangement converts without movement", () => {
    const layout = layoutOf([a, b]);
    const free = deriveFreeGroup({
      fields: [a, b],
      groups: [],
      fieldIds: [a.id, b.id],
      groupIds: [],
      layout,
      kit: null,
      measure,
    })!;
    const before = layoutOf([a, b], [free]);
    const stacked = toStackGroup(free, [a, b], [free], before, null, measure);
    expect(stacked.mode).toBe("stack");
    expect(stacked.direction).toBe("vertical");
    const after = layoutOf([a, b], [stacked]);
    expect(conversionShift(stacked, [a, b], before, after, null, measure)).toBeLessThanOrEqual(1);
    // The visual blocks hold: content tops at 100 and 184.
    expect(after.fieldRects.get(a.id)!.y).toBe(100);
    expect(after.fieldRects.get(b.id)!.y).toBe(184);
  });

  it("free → stack on a scattered arrangement reports a shift worth warning about", () => {
    const s1 = mkField({ fieldKey: "s1", x: 100, y: 100, placeholder: "aa" });
    const s2 = mkField({ fieldKey: "s2", x: 150, y: 120, placeholder: "bb" });
    const layout = layoutOf([s1, s2]);
    const free = deriveFreeGroup({
      fields: [s1, s2],
      groups: [],
      fieldIds: [s1.id, s2.id],
      groupIds: [],
      layout,
      kit: null,
      measure,
    })!;
    const before = layoutOf([s1, s2], [free]);
    const stacked = toStackGroup(free, [s1, s2], [free], before, null, measure);
    const after = layoutOf([s1, s2], [stacked]);
    expect(conversionShift(stacked, [s1, s2], before, after, null, measure)).toBeGreaterThan(2);
  });
});

describe("adding auto layout to a selection", () => {
  // What ⇧A does with loose elements: derive the stack, then measure how far
  // it would move what it holds before anything is written.
  const box = (fieldKey: string, x: number, y = 100) =>
    mkField({ fieldKey, type: "shape", x, y, width: 100, height: 60 });
  const ask = (fields: TemplateField[]) => {
    const layout = layoutOf(fields);
    const stack = deriveGroup({
      fields,
      groups: [],
      fieldIds: fields.map((f) => f.id),
      groupIds: [],
      layout,
      kit: null,
      measure,
    })!;
    const shift = newStackShift(stack, { fields, ...canvas }, layout, null, measure);
    return { stack, shift };
  };

  it("moves nothing in a row or a column that is already even", () => {
    const row = ask([box("a", 100), box("b", 220), box("c", 340)]);
    expect(row.stack.direction).toBe("horizontal");
    expect(row.shift).toBe(0);
    const column = ask([box("d", 100, 100), box("e", 100, 180), box("f", 100, 260)]);
    expect(column.stack.direction).toBe("vertical");
    expect(column.shift).toBe(0);
  });

  it("stays under the asking point for the rounding of a real row", () => {
    // Gaps of 12 and 13 become one gap of 13 (12.5 rounded), and the last
    // box moves half a pixel: nothing anyone would see.
    const { stack, shift } = ask([box("a", 100), box("b", 212), box("c", 325)]);
    expect(stack.gap).toBe(13);
    expect(shift).toBeGreaterThan(0);
    expect(shift).toBeLessThanOrEqual(STACK_ASK_PX);
  });

  it("says how far an uneven row would move, past the asking point", () => {
    // Gaps of 10 and 50 become one gap of 30, so the middle box moves 20.
    const { stack, shift } = ask([box("a", 100), box("b", 210), box("c", 360)]);
    expect(stack.gap).toBe(30);
    expect(shift).toBe(20);
    expect(shift).toBeGreaterThan(STACK_ASK_PX);
  });

  it("says so for elements that are not lined up at all", () => {
    const { shift } = ask([box("a", 100, 100), box("b", 180, 150), box("c", 420, 400)]);
    expect(shift).toBeGreaterThan(STACK_ASK_PX);
  });

  it("measures against the template with the stack added, beside the groups it has", () => {
    // A stack already in the template stays where it is and is laid out in
    // the simulation too: the new stack's members are the only things that
    // can move.
    const kept = [box("k1", 600, 600), box("k2", 720, 600)];
    const loose = [box("a", 100), box("b", 210), box("c", 360)];
    const all = [...kept, ...loose];
    const existing = deriveGroup({
      fields: all,
      groups: [],
      fieldIds: kept.map((f) => f.id),
      groupIds: [],
      layout: layoutOf(all),
      kit: null,
      measure,
    })!;
    const before = layoutOf(all, [existing]);
    const stack = deriveGroup({
      fields: all,
      groups: [existing],
      fieldIds: loose.map((f) => f.id),
      groupIds: [],
      layout: before,
      kit: null,
      measure,
    })!;
    const schema = { fields: all, layoutGroups: [existing], ...canvas };
    expect(newStackShift(stack, schema, before, null, measure)).toBe(20);
    // The template it was given is not changed.
    expect(schema.layoutGroups).toEqual([existing]);
  });
});

describe("groupMoveTargets", () => {
  const mkGroup = (over: Partial<LayoutGroup> & { id: string }): LayoutGroup => ({
    name: "Group",
    x: 0,
    y: 0,
    children: [],
    direction: "vertical",
    gap: 0,
    anchor: "start",
    align: "start",
    crossSize: 400,
    ...over,
  });

  it("a plain group carries its own fields' coordinates", () => {
    const g = mkGroup({ id: "g1", mode: "free", children: ["a", "b"] });
    const out = groupMoveTargets(["g1"], [g]);
    expect([...out.frameIds]).toEqual(["g1"]);
    expect([...out.fieldKeys].sort()).toEqual(["a", "b"]);
  });

  it("a stack lists only its frame — it re-places its children from the anchor", () => {
    const g = mkGroup({ id: "g1", direction: "vertical", children: ["a", "b"] });
    const out = groupMoveTargets(["g1"], [g]);
    expect([...out.frameIds]).toEqual(["g1"]);
    expect(out.fieldKeys.size).toBe(0);
  });

  it("descends into nested groups, and a nested stack contributes no field keys", () => {
    const inner = mkGroup({ id: "inner", direction: "horizontal", children: ["c", "d"] });
    const outer = mkGroup({ id: "outer", mode: "free", children: ["a", "group:inner"] });
    const out = groupMoveTargets(["outer"], [outer, inner]);
    expect([...out.frameIds].sort()).toEqual(["inner", "outer"]);
    expect([...out.fieldKeys]).toEqual(["a"]);
  });

  it("survives a circular nesting without looping forever", () => {
    const a = mkGroup({ id: "a", mode: "free", children: ["group:b"] });
    const b = mkGroup({ id: "b", mode: "free", children: ["group:a"] });
    const out = groupMoveTargets(["a"], [a, b]);
    expect([...out.frameIds].sort()).toEqual(["a", "b"]);
  });

  it("ignores ids that no longer exist", () => {
    expect(groupMoveTargets(["gone"], []).frameIds.size).toBe(0);
  });
});

describe("making a stack moves nothing", () => {
  const derive = (fields: TemplateField[], layout: ReturnType<typeof layoutOf>) =>
    deriveGroup({
      fields,
      groups: [],
      fieldIds: fields.map((f) => f.id),
      groupIds: [],
      layout,
      kit: null,
      measure,
    })!;
  const viaFree = (fields: TemplateField[], layout: ReturnType<typeof layoutOf>) => {
    const free = deriveFreeGroup({
      fields,
      groups: [],
      fieldIds: fields.map((f) => f.id),
      groupIds: [],
      layout,
      kit: null,
      measure,
    })!;
    const freeLayout = layoutOf(fields, [free]);
    return toStackGroup(free, fields, [free], freeLayout, null, measure);
  };

  // What the admin sees of a field: a single line without a plate paints its
  // glyph run inside the rect (align and verticalAlign place it); everything
  // else paints its whole rect.
  const painted = (f: TemplateField, layout: ReturnType<typeof layoutOf>) => {
    const r = layout.fieldRects.get(f.id)!;
    if ((f.type !== "text" && f.type !== "select") || f.plateColor) return r;
    const size = layout.fontSizes.get(f.id)!;
    const w = (f.placeholder ?? f.label).length * size * 0.5;
    const h = size * (f.lineHeight ?? 1.1);
    const dx = f.align === "center" ? (r.width - w) / 2 : f.align === "right" ? r.width - w : 0;
    const dy =
      f.verticalAlign === "top"
        ? 0
        : f.verticalAlign === "bottom"
          ? r.height - h
          : (r.height - h) / 2;
    return { x: r.x + dx, y: r.y + dy, width: w, height: h };
  };

  const expectUnmoved = (fields: TemplateField[], g: LayoutGroup) => {
    const before = layoutOf(fields);
    const after = layoutOf(fields, [g]);
    for (const f of fields) {
      const a = painted(f, before);
      const b = painted(f, after);
      expect(Math.abs(a.x - b.x), `${f.label} x`).toBeLessThanOrEqual(0.5);
      expect(Math.abs(a.y - b.y), `${f.label} y`).toBeLessThanOrEqual(0.5);
    }
    expect(conversionShift(g, fields, before, after, null, measure)).toBeLessThanOrEqual(0.5);
  };

  // CJ's row (Figma 46:768) as the importer lands pills: the container's box,
  // align center, the fill as the plate, the insets as paddings. Under the
  // fake measurer "Full Time" is 144 wide at 32px and "Chicago/Remote" 224,
  // so the plates are 208 and 290 wide and 72 tall (40 line + 2 x 16), 12px
  // apart once the second plate's half pixel rounds.
  const pill = (over: Partial<TemplateField>) =>
    mkField({
      y: 107,
      height: 54,
      fontSizePx: 32,
      lineHeight: 1.25,
      textSizing: "shrink",
      align: "center",
      verticalAlign: undefined,
      plateColor: "#F2F3F0",
      platePaddingY: 16,
      ...over,
    });
  const fullTime = pill({
    fieldKey: "type",
    label: "Type",
    placeholder: "Full Time",
    x: 123,
    width: 208,
    platePaddingX: 32,
  });
  const where = pill({
    fieldKey: "where",
    label: "Where",
    placeholder: "Chicago/Remote",
    x: 343,
    width: 289,
    platePaddingX: 33,
  });

  it("stacks CJ's two pills 12px apart, where they paint", () => {
    const fields = [fullTime, where];
    const layout = layoutOf(fields);
    for (const g of [derive(fields, layout), viaFree(fields, layout)]) {
      expect(g.direction).toBe("horizontal");
      expect(g.children).toEqual(["type", "where"]);
      expect(g.gap).toBe(12);
      expect(g.x).toBe(123);
      expect(g.y).toBe(98);
      expectUnmoved(fields, g);
    }
  });

  // Three of each kind, as a row and as a column lined up on one edge.
  const kinds: Array<[string, Partial<TemplateField>]> = [
    ["free single left", { textSizing: "free", align: "left" }],
    ["free single center", { textSizing: "free", align: "center" }],
    ["free single right", { textSizing: "free", align: "right" }],
    [
      "free multiline",
      { type: "multiline", textSizing: "free", width: 200, height: 200, verticalAlign: "middle" },
    ],
    ["shrink single", { textSizing: "shrink" }],
    [
      "shrink multiline",
      { type: "multiline", textSizing: "shrink", width: 200, height: 120, verticalAlign: "middle" },
    ],
    [
      "fill multiline",
      { type: "multiline", textSizing: "fill", width: 200, height: 120, verticalAlign: "bottom" },
    ],
    [
      "plated single",
      { textSizing: "shrink", align: "center", plateColor: "#F2F3F0", verticalAlign: "middle" },
    ],
    [
      "plated multiline",
      { type: "multiline", textSizing: "free", width: 300, height: 90, plateColor: "#F2F3F0" },
    ],
    [
      "plated shrink multiline",
      { type: "multiline", textSizing: "shrink", width: 300, height: 90, plateColor: "#F2F3F0" },
    ],
    [
      "plated fill multiline",
      { type: "multiline", textSizing: "fill", width: 300, height: 90, plateColor: "#F2F3F0" },
    ],
    ["image", { type: "image", width: 120, height: 80 }],
    ["shape", { type: "shape", width: 90, height: 140 }],
  ];
  const texts = ["aa bb cc dd", "eeee ff", "gg hhh iiii jj kk"];

  // Translate each field so the extent the stack reproduces lands in a clean
  // row or column: a row lines up what it paints, a column lines up a single
  // line's box column (that is the column a vertical stack places).
  const arrange = (base: Partial<TemplateField>, direction: "horizontal" | "vertical") => {
    const fields = texts.map((t, i) =>
      mkField({ label: `${i}`, placeholder: t, width: 400 - 60 * i, ...base }),
    );
    const at = layoutOf(fields);
    let cursor = 100;
    return fields.map((f) => {
      const p = painted(f, at);
      const r = at.fieldRects.get(f.id)!;
      const singleLine = (f.type === "text" || f.type === "select") && !f.plateColor;
      const ext = direction === "vertical" && singleLine ? { ...p, x: r.x, width: r.width } : p;
      const moved =
        direction === "horizontal"
          ? { ...f, x: f.x + cursor - ext.x, y: f.y + 200 - ext.y }
          : { ...f, x: f.x + 200 - ext.x, y: f.y + cursor - ext.y };
      cursor += (direction === "horizontal" ? ext.width : ext.height) + 20;
      return moved;
    });
  };

  for (const [name, base] of kinds) {
    for (const direction of ["horizontal", "vertical"] as const) {
      it(`${name}, ${direction}: grouping moves nothing`, () => {
        const fields = arrange(base, direction);
        const layout = layoutOf(fields);
        for (const g of [derive(fields, layout), viaFree(fields, layout)]) {
          expect(g.direction).toBe(direction);
          expect(g.gap).toBe(20);
          expectUnmoved(fields, g);
        }
      });
    }
  }
});
