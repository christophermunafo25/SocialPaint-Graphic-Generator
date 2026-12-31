import { describe, expect, it } from "vitest";
import type { ImportedLayoutGroup as ServerGroup } from "../../../supabase/functions/_shared/autoLayout.ts";
import type { FigmaNode } from "../../../supabase/functions/_shared/extract.ts";
import { importFrame } from "../../../supabase/functions/_shared/importFrame.ts";
import {
  at,
  canvas,
  pill,
  pillRow,
  row,
  text,
} from "../../../supabase/functions/_shared/autoLayoutFixtures.ts";
import type { ImportedLayoutGroup, LayoutGroup, TemplateField } from "../types";
import type { LineMeasurer } from "../render/autoFit";
import { computeLayout } from "../render/layout";
import { measureProposal } from "../generate/measureProposal";
import { limitOverflows, limitSample } from "../templates/publishChecks";
import {
  keptStacksNote,
  offsetImportedGroups,
  rekeyGroups,
  resolveImportedGroups,
  settleImportedGroups,
  STACK_MOVED_ISSUE,
} from "./importGroups";
import { measureLimits, prepareImport } from "./importPrepare";

/** Each designed string at its Figma width (Inter Tight 32), anything else
 * at that face's average advance. */
const FIGMA_WIDTHS: Record<string, number> = { "Full Time": 122, "Chicago/Remote": 231 };
const PER_CHAR = 122 / 9;
const measure: LineMeasurer = (text, font) => {
  const size = parseFloat(/(\d+(\.\d+)?)px/.exec(font)![1]);
  const at32 = FIGMA_WIDTHS[text] ?? text.length * PER_CHAR;
  return (at32 * size) / 32;
};

const CANVAS = { canvasWidth: 953, canvasHeight: 267 };

const prepared = (fields: TemplateField[], groups?: ImportedLayoutGroup[]) =>
  prepareImport(fields, {
    kit: null,
    measure,
    faces: () => null,
    ...CANVAS,
    layer: "Base",
    groups,
  });

const box = (over: Partial<TemplateField> & { id: string }): TemplateField => ({
  label: over.id,
  fieldKey: over.id,
  type: "shape",
  shape: "rect",
  x: 0,
  y: 0,
  width: 100,
  height: 40,
  static: true,
  sourceNodeId: `n-${over.id}`,
  ...over,
});

const proposal = (over: Partial<ImportedLayoutGroup>): ImportedLayoutGroup => ({
  id: "g1",
  name: "Row",
  mode: "stack",
  direction: "horizontal",
  gap: 10,
  anchor: "start",
  align: "start",
  x: 0,
  y: 0,
  crossSize: 40,
  children: [{ nodeId: "n-a" }, { nodeId: "n-b" }],
  sourceNodeId: "frame",
  ...over,
});

describe("the import's stack shape", () => {
  it("is declared the same on both sides of the function boundary", () => {
    // The functions can't import from src, so the shape is written twice.
    // These two assignments stop the typecheck when they drift apart.
    const fromServer = (g: ServerGroup): ImportedLayoutGroup => g;
    const toServer = (g: ImportedLayoutGroup): ServerGroup => g;
    expect([fromServer, toServer]).toHaveLength(2);
  });
});

describe("resolveImportedGroups", () => {
  const a = box({ id: "a" });
  const b = box({ id: "b", x: 110 });

  it("names each child by the key of the field its node landed as", () => {
    const { stacks, dropped } = resolveImportedGroups(
      [proposal({ children: [{ nodeId: "n-a", textSizing: "free" }, { nodeId: "n-b" }] })],
      [a, b],
    );
    expect(dropped).toEqual([]);
    expect(stacks).toHaveLength(1);
    expect(stacks[0].group).toEqual({
      id: "g1",
      name: "Row",
      mode: "stack",
      direction: "horizontal",
      gap: 10,
      anchor: "start",
      align: "start",
      x: 0,
      y: 0,
      crossSize: 40,
      children: ["a", "b"],
    });
    expect(stacks[0].freeIds).toEqual(["a"]);
  });

  it("drops a stack with a child that didn't land, and every stack holding it", () => {
    const inner = proposal({ id: "in", children: [{ nodeId: "n-a" }, { nodeId: "n-gone" }] });
    const outer = proposal({ id: "out", children: [{ groupId: "in" }, { nodeId: "n-b" }] });
    const { stacks, dropped } = resolveImportedGroups([inner, outer], [a, b]);
    expect(stacks).toEqual([]);
    expect(dropped.map((g) => g.id)).toEqual(["in", "out"]);
  });

  it("nests a stack by its group ref", () => {
    const c = box({ id: "c", x: 220 });
    const inner = proposal({ id: "in", children: [{ nodeId: "n-b" }, { nodeId: "n-c" }] });
    const outer = proposal({ id: "out", children: [{ nodeId: "n-a" }, { groupId: "in" }] });
    const { stacks } = resolveImportedGroups([inner, outer], [a, b, c]);
    expect(stacks.map((s) => s.group.children)).toEqual([
      ["b", "c"],
      ["a", "group:in"],
    ]);
  });

  it("carries Figma's settings, and keeps where the frame sat to itself", () => {
    const settings = {
      wrap: true,
      lineGap: 8,
      mainSize: 230,
      hugCross: true,
      padding: { top: 4, right: 10, bottom: 4, left: 10 },
      clip: true,
    };
    const { stacks } = resolveImportedGroups(
      [proposal({ ...settings, frame: { x: 0, y: 0, width: 230, height: 48 } })],
      [a, b],
    );
    const { children, sourceNodeId: _source, ...plain } = proposal({});
    expect(children).toHaveLength(2);
    expect(stacks[0].group).toEqual({ ...plain, ...settings, children: ["a", "b"] });
  });

  it("lists the nested stacks that fill the one they sit in", () => {
    const c = box({ id: "c", x: 220 });
    const inner = proposal({ id: "in", children: [{ nodeId: "n-b" }, { nodeId: "n-c" }] });
    const outer = proposal({
      id: "out",
      direction: "vertical",
      children: [{ nodeId: "n-a" }, { groupId: "in", fill: true }],
    });
    const { stacks } = resolveImportedGroups([inner, outer], [a, b, c]);
    expect(stacks.map((s) => s.group.fill)).toEqual([undefined, ["group:in"]]);
  });

  it("lands nothing when the function sent nothing", () => {
    expect(resolveImportedGroups(undefined, [a])).toEqual({ stacks: [], dropped: [] });
  });
});

describe("settleImportedGroups", () => {
  const settle = (fields: TemplateField[], groups: ImportedLayoutGroup[]) =>
    settleImportedGroups(fields, resolveImportedGroups(groups, fields).stacks, {
      kit: null,
      measure,
      ...CANVAS,
    });

  it("keeps a stack whose Figma geometry moves nothing", () => {
    const fields = [box({ id: "a" }), box({ id: "b", x: 110 })];
    const out = settle(fields, [proposal({})]);
    expect(out.groups.map((g) => g.gap)).toEqual([10]);
    expect(out.issues).toEqual([]);
  });

  it("falls back to the gap the painted elements keep", () => {
    // Figma said 10; the elements sit 30 apart.
    const fields = [box({ id: "a" }), box({ id: "b", x: 130 })];
    const out = settle(fields, [proposal({})]);
    expect(out.groups).toHaveLength(1);
    expect(out.groups[0]).toMatchObject({ gap: 30, x: 0, anchor: "start" });
  });

  /** Two single lines 12 apart, each its own box exactly. */
  const line = (id: string, copy: string, x: number, over: Partial<TemplateField> = {}) =>
    ({
      id,
      label: id,
      fieldKey: id,
      type: "text",
      x,
      y: 0,
      width: FIGMA_WIDTHS[copy],
      height: 40,
      fontSizePx: 32,
      lineHeight: 1.25,
      textSizing: "shrink",
      placeholder: copy,
      sourceNodeId: `n-${id}`,
      ...over,
    }) as TemplateField;
  const lines = (over: Partial<TemplateField> = {}) => [
    line("a", "Full Time", 0, over),
    line("b", "Chicago/Remote", 134, over),
  ];
  const freeRow = proposal({
    gap: 12,
    children: [{ nodeId: "n-a", textSizing: "free" }, { nodeId: "n-b" }],
  });

  it("makes auto width text Free in a stack it keeps (D3)", () => {
    const out = settle(lines(), [freeRow]);
    expect(out.groups).toHaveLength(1);
    expect(out.fields.map((f) => f.textSizing)).toEqual(["free", "shrink"]);
  });

  it("leaves the text of a stack it drops as it was", () => {
    const moved = [line("a", "Full Time", 0), line("b", "Chicago/Remote", 134, { y: 30 })];
    const out = settle(moved, [{ ...freeRow, crossSize: 70 }]);
    expect(out.groups).toEqual([]);
    expect(out.fields).toEqual(moved);
  });

  it("keeps fixed positions where a stack's text is in a face that isn't here", () => {
    const fields = lines({ fontFamily: "Unloaded Sans" });
    const out = settleImportedGroups(fields, resolveImportedGroups([freeRow], fields).stacks, {
      kit: null,
      measure,
      ...CANVAS,
      missingFonts: ["Unloaded Sans"],
    });
    expect(out).toEqual({ fields, groups: [], issues: [] });
  });

  it("drops a stack that would move something, and says so", () => {
    // Tops, middles and bottoms all differ: no alignment holds both still.
    const fields = [box({ id: "a", height: 20 }), box({ id: "b", x: 110, y: 10, height: 60 })];
    const out = settle(fields, [proposal({ crossSize: 70 })]);
    expect(out.groups).toEqual([]);
    expect(out.fields).toEqual(fields);
    expect(out.issues).toEqual([
      { layer: "Row", nodeId: "frame", issue: STACK_MOVED_ISSUE, severity: "info" },
    ]);
  });

  describe("with a frame of its own", () => {
    /** A column 240 x 130 at 20, 20 with 20 of padding, both lengths
     * fixed, that clips. */
    const framed = proposal({
      direction: "vertical",
      gap: 10,
      x: 20,
      y: 20,
      crossSize: 240,
      mainSize: 130,
      padding: { top: 20, right: 20, bottom: 20, left: 20 },
      clip: true,
      frame: { x: 20, y: 20, width: 240, height: 130 },
    });
    const a = box({ id: "a", x: 40, y: 40, width: 200 });
    const b = box({ id: "b", x: 40, y: 90, width: 200 });
    const settingsOf = ({
      children: _c,
      sourceNodeId: _s,
      frame: _f,
      ...rest
    }: ImportedLayoutGroup) => rest;

    it("keeps Figma's own numbers where they move nothing", () => {
      const out = settle([a, b], [framed]);
      expect(out.groups).toEqual([{ ...settingsOf(framed), children: ["a", "b"] }]);
    });

    it("fits them to what paints, and still says what each side does", () => {
      // Both paint 6 further above and below than Figma drew them, as text
      // trimmed to its cap height does.
      const tall = [a, b].map((f) => ({ ...f, y: f.y - 6, height: f.height + 12 }));
      const out = settle(tall, [framed]);
      expect(out.groups).toEqual([
        {
          ...settingsOf(framed),
          gap: -2,
          padding: { top: 14, right: 20, bottom: 20, left: 20 },
          children: ["a", "b"],
        },
      ]);
    });

    it("corrects a line gap that nothing at rest shows, in Figma's own numbers too", () => {
      // On one line, centered in a frame that hugs it: 60 tall where Figma's
      // is 50, and still exactly where Figma put it.
      const oneLine = proposal({
        gap: 12,
        align: "center",
        y: 100,
        crossSize: 50,
        wrap: true,
        lineGap: 12,
        mainSize: 400,
        hugCross: true,
        frame: { x: 0, y: 100, width: 400, height: 50, line: 50 },
      });
      const out = settle(
        [box({ id: "a", y: 95, height: 60 }), box({ id: "b", x: 112, y: 95, height: 60 })],
        [oneLine],
      );
      expect(out.groups).toEqual([{ ...settingsOf(oneLine), lineGap: 2, children: ["a", "b"] }]);
    });

    it("lands a stack that fills another at that one's own length", () => {
      const inner = proposal({
        id: "in",
        mainSize: 299.6,
        children: [{ nodeId: "n-a" }, { nodeId: "n-b" }],
      });
      const outer = proposal({
        id: "out",
        direction: "vertical",
        crossSize: 300,
        children: [{ groupId: "in", fill: true }, { nodeId: "n-c" }],
      });
      const row = [box({ id: "a" }), box({ id: "b", x: 110 }), box({ id: "c", y: 50 })];
      expect(settle(row, [inner, outer]).groups[0]).toMatchObject({ id: "in", mainSize: 300 });
    });

    it("comes in as a plain stack from a function that sends no frame", () => {
      const tall = [a, b].map((f) => ({ ...f, y: f.y - 6, height: f.height + 12 }));
      const out = settle(tall, [{ ...framed, frame: undefined }]);
      const { mainSize: _m, padding: _p, clip: _k, ...plain } = settingsOf(framed);
      expect(out.groups).toEqual([
        { ...plain, gap: -2, x: 40, y: 34, crossSize: 200, children: ["a", "b"] },
      ]);
    });

    it("takes the reading that stays on the canvas over one that leaves it", () => {
      // The column Figma drew runs past the right edge, though nothing in it
      // does. A stack that leaves the canvas reads as too long everywhere.
      const wide = proposal({
        direction: "vertical",
        x: 700,
        crossSize: 300,
        frame: { x: 700, y: 0, width: 300, height: 90 },
      });
      const column = (width: number) => [
        box({ id: "a", x: 700, width }),
        box({ id: "b", x: 700, y: 50, width }),
      ];
      expect(settle(column(200), [wide]).groups.map((g) => g.crossSize)).toEqual([200]);
      // With every reading off the canvas, Figma's is as good as any.
      expect(settle(column(280), [wide]).groups.map((g) => g.crossSize)).toEqual([300]);
    });
  });

  it("tries a dropped stack's nested stacks on their own", () => {
    const fields = [
      box({ id: "a", height: 20 }),
      box({ id: "b", x: 110, y: 10, height: 60 }),
      box({ id: "c", x: 220, y: 10, height: 60 }),
    ];
    const inner = proposal({
      id: "in",
      x: 110,
      y: 10,
      crossSize: 60,
      children: [{ nodeId: "n-b" }, { nodeId: "n-c" }],
    });
    const outer = proposal({
      id: "out",
      crossSize: 70,
      children: [{ nodeId: "n-a" }, { groupId: "in" }],
    });
    const out = settle(fields, [inner, outer]);
    expect(out.groups.map((g) => g.id)).toEqual(["in"]);
    expect(out.issues.map((i) => i.issue)).toEqual([STACK_MOVED_ISSUE]);
  });
});

describe("landing helpers", () => {
  it("moves pasted stacks with their layer", () => {
    const frame = { x: 4, y: 5, width: 210, height: 40 };
    expect(offsetImportedGroups([proposal({ x: 4, y: 5, frame })], 100, 200)![0]).toMatchObject({
      x: 104,
      y: 205,
      frame: { x: 104, y: 205, width: 210, height: 40 },
    });
  });

  it("follows the keys the landing gave the fields", () => {
    const before = [box({ id: "a" }), box({ id: "b" })];
    const after = before.map((f) => ({ ...f, fieldKey: `${f.fieldKey}_2` }));
    const [g] = rekeyGroups(
      [{ ...resolveImportedGroups([proposal({})], before).stacks[0].group }],
      before,
      after,
    );
    expect(g.children).toEqual(["a_2", "b_2"]);
  });

  it("counts the auto layouts it kept", () => {
    expect(keptStacksNote([])).toBe("");
    expect(keptStacksNote([{} as never])).toBe(" 1 auto layout kept.");
    expect(keptStacksNote([{} as never, {} as never])).toBe(" 2 auto layouts kept.");
  });
});

describe("CJ's row, from Figma to a stack that pushes", () => {
  const imported = () => {
    const out = importFrame(pillRow());
    return { fields: out.fields as TemplateField[], groups: out.groups };
  };
  /** Both pills filled in by members, as keys would make them. */
  const asMembers = (fields: TemplateField[]) =>
    fields.map((f) => ({
      ...f,
      static: undefined,
      placeholder: f.staticValue,
      staticValue: undefined,
    }));
  const figmaBoxes: Record<string, { x: number; y: number; width: number; height: number }> = {
    "3:1": { x: 123, y: 107, width: 186, height: 54 },
    "3:2": { x: 321, y: 107, width: 296, height: 54 },
  };

  it("lands one stack, every pill within 1px of where Figma put it", () => {
    const { fields, groups } = imported();
    const out = prepared(fields, groups);
    expect(out.groups).toHaveLength(1);
    expect(out.issues).toEqual([]);
    const layout = computeLayout(
      { fields: out.fields, layoutGroups: out.groups, ...CANVAS },
      {},
      null,
      measure,
    );
    for (const f of out.fields) {
      const want = figmaBoxes[f.sourceNodeId!];
      const got = layout.fieldRects.get(f.id)!;
      expect(Math.abs(got.x - want.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(got.y - want.y)).toBeLessThanOrEqual(1);
      expect(Math.abs(got.width - want.width)).toBeLessThanOrEqual(1);
      expect(Math.abs(got.height - want.height)).toBeLessThanOrEqual(1);
    }
  });

  it("pushes the second pill by exactly the first one's growth", () => {
    const { fields, groups } = imported();
    const out = prepared(asMembers(fields), groups);
    const schema = { fields: out.fields, layoutGroups: out.groups, ...CANVAS };
    const [first, second] = ["3:1", "3:2"].map((id) =>
      out.fields.find((f) => f.sourceNodeId === id),
    );
    const rest = computeLayout(schema, {}, null, measure);
    const longer = computeLayout(
      schema,
      { [first!.fieldKey]: "Part time contractor" },
      null,
      measure,
    );
    const growth = longer.fieldRects.get(first!.id)!.width - rest.fieldRects.get(first!.id)!.width;
    expect(growth).toBeGreaterThan(100);
    expect(longer.fieldRects.get(second!.id)!.x - rest.fieldRects.get(second!.id)!.x).toBeCloseTo(
      growth,
      6,
    );
  });

  it("keeps a row with a triangle in it, and centers the triangle on the text", () => {
    // Figma centers the layer, and its triangle stops a quarter short of the
    // layer's bottom. The row shares the 4px between the two.
    const arrow = {
      id: "3:1",
      name: "Arrow",
      type: "REGULAR_POLYGON",
      ...at(20, 104, 32, 32),
      fills: [{ type: "SOLID", color: { r: 1, g: 0, b: 0, a: 1 } }],
      fillGeometry: [{ path: "M16 0L29.8564 24L2.14359 24L16 0Z" }],
      effects: [],
    };
    const label = text("3:2", "Full Time", 64, 100, 122, 40, "WIDTH_AND_HEIGHT");
    const imported = importFrame(canvas([row("2:1", [arrow, label], [20, 100, 166, 40])]));
    const out = prepared(imported.fields as TemplateField[], imported.groups);
    expect(out.groups).toHaveLength(1);
    expect(out.issues).toEqual([]);
    const { fieldRects } = computeLayout(
      { fields: out.fields, layoutGroups: out.groups, ...CANVAS },
      {},
      null,
      measure,
    );
    const [triangle, words] = ["3:1", "3:2"].map((id) =>
      fieldRects.get(out.fields.find((f) => f.sourceNodeId === id)!.id)!,
    );
    expect(triangle).toMatchObject({ width: 27.71, height: 24 });
    expect(triangle.y + triangle.height / 2).toBeCloseTo(words.y + words.height / 2, 1);
    expect(Math.abs(triangle.y - 104)).toBeLessThanOrEqual(2);
    expect(Math.abs(words.y - 100)).toBeLessThanOrEqual(2);
  });

  it("measures the pills' limits together in the stack", () => {
    const { fields, groups } = imported();
    const members = asMembers(fields);
    const loose = prepared(members);
    const stacked = prepared(members, groups);
    const limits = (fs: TemplateField[]) => fs.map((f) => f.maxLength);
    // Alone each pill has little more than its own copy; in the stack both
    // share the room to the canvas edge.
    expect(limits(stacked.fields)[0]).toBeGreaterThan(limits(loose.fields)[0]!);
    expect(limits(stacked.fields)[0]).toBe(limits(stacked.fields)[1]);
    // And both at their limits at once still fit.
    const values = Object.fromEntries(
      stacked.fields.map((f) => [f.fieldKey, limitSample(f, f.maxLength!)]),
    );
    const measured = measureProposal(
      { fields: stacked.fields, layoutGroups: stacked.groups, ...CANVAS },
      values,
      null,
      measure,
    );
    expect(measured.fields).toHaveLength(2);
    expect(measured.fields.map((m) => m.fit)).toEqual(["fits", "fits"]);
  });

  it("lands exactly as before when the function sends no stacks", () => {
    const { fields } = imported();
    const members = asMembers(fields);
    const out = prepared(members);
    expect(out.groups).toEqual([]);
    expect(out.issues).toEqual([]);
    // What the import measured before stacks existed: the limits alone.
    expect(out.fields).toEqual(
      measureLimits(members, { limits: [], kit: null, measure, ...CANVAS }).fields,
    );
    expect(settleImportedGroups(members, [], { kit: null, measure, ...CANVAS }).fields).toBe(
      members,
    );
  });
});

describe("a frame with settings, from Figma to a stack that keeps them", () => {
  const FULL = "Full Time";
  const CITY = "Chicago/Remote";
  /** Three pills in a row 500 wide that wraps: two on the first line, one
   * on the second, 16 below. */
  const wrapping = (props = {}) =>
    row(
      "2:1",
      [
        pill("3:1", FULL, 40, 186, 122, 40),
        pill("3:2", CITY, 238, 296, 231, 40),
        pill("3:3", FULL, 40, 186, 122, 110),
      ],
      [40, 40, 500, 124],
      {
        layoutWrap: "WRAP",
        counterAxisSpacing: 16,
        counterAxisAlignItems: "MIN",
        layoutSizingHorizontal: "FIXED",
        ...props,
      },
    );
  /** A column as wide as it is drawn, with 20 of padding. */
  const cardProps = {
    layoutMode: "VERTICAL",
    counterAxisAlignItems: "MIN",
    itemSpacing: 16,
    paddingTop: 20,
    paddingRight: 20,
    paddingBottom: 20,
    paddingLeft: 20,
    layoutSizingHorizontal: "FIXED",
  };

  const land = (tree: ReturnType<typeof row>, sent = (groups: ServerGroup[]) => groups) => {
    const out = importFrame(canvas([tree]));
    const members = (out.fields as TemplateField[]).map((f) => ({
      ...f,
      static: undefined,
      placeholder: f.staticValue ?? f.placeholder,
      staticValue: undefined,
    }));
    const landed = prepared(members, sent(out.groups));
    const schema = { fields: landed.fields, layoutGroups: landed.groups, ...CANVAS };
    const keyOf = (node: string) => landed.fields.find((f) => f.sourceNodeId === node)!.fieldKey;
    const idOf = (node: string) => landed.fields.find((f) => f.sourceNodeId === node)!.id;
    /** Each node's box, with some of the copy changed. */
    const place = (copy: Record<string, string> = {}) => {
      const values = Object.fromEntries(Object.entries(copy).map(([n, v]) => [keyOf(n), v]));
      const { fieldRects } = computeLayout(schema, values, null, measure);
      return (node: string) => {
        const r = fieldRects.get(idOf(node))!;
        return [r.x, r.y, r.width].map(Math.round);
      };
    };
    return { ...landed, schema, place };
  };

  it("wraps where Figma wraps, and moves a pill to the next line as one grows", () => {
    const { groups, issues, place } = land(wrapping());
    expect(issues).toEqual([]);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ wrap: true, mainSize: 500, gap: 12, lineGap: 16 });
    const rest = place();
    expect(["3:1", "3:2", "3:3"].map(rest)).toEqual([
      [40, 40, 186],
      [238, 40, 297],
      [40, 110, 186],
    ]);
    // 335 wide, "Part time contractor" leaves no room for the 297 beside it.
    const longer = place({ "3:1": "Part time contractor" });
    expect(["3:1", "3:2", "3:3"].map(longer)).toEqual([
      [40, 40, 335],
      [40, 110, 297],
      [349, 110, 186],
    ]);
  });

  it("lands outlined pills as single elements, which wrap the same way", () => {
    const white = { r: 1, g: 1, b: 1, a: 1 };
    const outlined = wrapping();
    for (const p of outlined.children!) {
      p.layoutMode = "HORIZONTAL";
      p.layoutSizingHorizontal = "HUG";
      p.fills = [{ type: "SOLID", color: white, opacity: 0.08 }];
      p.strokes = [{ type: "SOLID", color: white, opacity: 0.16 }];
      p.strokeWeight = 1.5;
      p.strokeAlign = "INSIDE";
    }
    const lined = land(outlined);
    const filled = land(wrapping());
    expect(lined.issues).toEqual([]);
    expect(lined.fields.map((f) => [f.type, f.plateColor, f.strokeColor, f.strokeWidthPx])).toEqual(
      Array(3).fill(["text", "#FFFFFF14", "#FFFFFF29", 1.5]),
    );
    expect(lined.groups).toHaveLength(1);
    expect(lined.groups[0]).toMatchObject({ wrap: true, mainSize: 500, gap: 12, lineGap: 16 });
    // The outline takes no room, so every pill sits where a filled one does,
    // as drawn and after one outgrows its line.
    const nodes = ["3:1", "3:2", "3:3"];
    const copies: Record<string, string>[] = [{}, { "3:1": "Part time contractor" }];
    for (const copy of copies) {
      expect(nodes.map(lined.place(copy))).toEqual(nodes.map(filled.place(copy)));
    }
  });

  it("nests it in a padded column, which grows with every line it takes", () => {
    const below = text("3:4", FULL, 40, 180, 122, 40, "WIDTH_AND_HEIGHT");
    const card = row(
      "4:1",
      [wrapping({ layoutSizingHorizontal: "FILL" }), below],
      [20, 20, 540, 220],
      cardProps,
    );
    const { groups, issues, place, schema } = land(card);
    expect(issues).toEqual([]);
    const [inner, outer] = groups as [LayoutGroup, LayoutGroup];
    expect(outer).toMatchObject({
      direction: "vertical",
      padding: { top: 20, right: 20, bottom: 20, left: 20 },
      crossSize: 540,
      fill: [`group:${inner.id}`],
    });
    // It hugs its height, so there is no length to keep.
    expect(outer.mainSize).toBeUndefined();
    const rest = place();
    expect(rest("3:4")).toEqual([40, 180, 122]);
    // Two long pills in a row of three take a line each.
    const longer = place({ "3:1": "Part time contractor", "3:2": "Anywhere in the United States" });
    expect(["3:1", "3:2", "3:3", "3:4"].map((n) => longer(n)[1])).toEqual([40, 110, 180, 250]);
    const { groupRects } = computeLayout(schema, {}, null, measure);
    expect(groupRects.get(outer.id)).toMatchObject({ x: 20, y: 20, width: 540, height: 220 });
  });

  it("puts a second line where Figma would, in a design drawn with one", () => {
    // A name over a role, in text trimmed to its capitals: 23 tall in Figma,
    // 40 here.
    const trimmed = (id: string, name: string, x: number, y: number) => {
      const node = text(id, FULL, x, y, 122, 23, "WIDTH_AND_HEIGHT");
      return { ...node, name, style: { ...node.style, leadingTrim: "CAP_HEIGHT" } };
    };
    const names = row(
      "2:1",
      [
        trimmed("3:1", "first-name · text · edit=member", 40, 40),
        trimmed("3:2", "last-name · text · edit=member", 174, 40),
      ],
      [40, 40, 500, 23],
      { layoutWrap: "WRAP", counterAxisSpacing: 16, layoutSizingHorizontal: "FILL" },
    );
    const role = trimmed("3:3", "role · text · edit=member", 40, 88);
    const { groups, issues, place } = land(
      row("4:1", [names, role], [40, 40, 500, 71], {
        layoutMode: "VERTICAL",
        counterAxisAlignItems: "MIN",
        itemSpacing: 25,
        layoutSizingHorizontal: "FIXED",
      }),
    );
    expect(issues).toEqual([]);
    expect(groups.map((g) => g.lineGap)).toEqual([-1, undefined]);
    const rest = place();
    const longer = place({ "3:1": "Part time contractor", "3:2": "Anywhere in the States" });
    // Figma's line and its gap are 23 and 16: everything after the first
    // line goes down by that.
    expect(longer("3:1")[1]).toBe(rest("3:1")[1]);
    expect(longer("3:2")[1] - rest("3:2")[1]).toBe(39);
    expect(longer("3:3")[1] - rest("3:3")[1]).toBe(39);
  });

  // Figma gives a line no height in an auto layout and paints it above its
  // path. A stack gives it its own thickness.
  describe("with a line in it", () => {
    const line = (thickness: number, x: number, y: number, width: number) => ({
      id: "3:2",
      name: "Rule",
      type: "LINE",
      strokes: [{ type: "SOLID", color: { r: 0, g: 0, b: 0, a: 1 } }],
      strokeWeight: thickness,
      strokeAlign: "CENTER",
      ...at(x, y, width, 0),
    });
    const title = text("3:1", FULL, 40, 40, 122, 40, "WIDTH_AND_HEIGHT");
    const copy = text("3:3", FULL, 40, 112, 122, 40, "WIDTH_AND_HEIGHT");
    /** A column with 16 between its layers. */
    const column = (kids: FigmaNode[], y: number, height: number) =>
      row("4:1", kids, [40, y, 500, height], {
        layoutMode: "VERTICAL",
        counterAxisAlignItems: "MIN",
        itemSpacing: 16,
        layoutSizingHorizontal: "FIXED",
      });
    /** The top and the bottom of each layer, once every auto layout is kept. */
    const kept = (tree: FigmaNode, sent?: Parameters<typeof land>[1]) => {
      const { fields, groups, issues, schema } = land(tree, sent);
      expect(issues).toEqual([]);
      expect(groups).toHaveLength(importFrame(canvas([tree])).groups.length);
      const { fieldRects } = computeLayout(schema, {}, null, measure);
      return fields.map((f) => fieldRects.get(f.id)!).map((r) => [r.y, r.y + r.height]);
    };

    it("keeps a thin one between two layers, and all of its thickness", () => {
      const tree = column([title, line(1.5, 40, 96, 500), copy], 40, 112);
      expect(land(tree).fields[1]).toMatchObject({ y: 94.5, width: 500, height: 1.5 });
      expect(land(tree).groups).toMatchObject([{ direction: "vertical", gap: 16 }]);
      // It and what follows it sit 1.5 low.
      expect(kept(tree)).toEqual([
        [40, 80],
        [96, 97.5],
        [113.5, 153.5],
      ]);
    });

    it.each([3, 4, 6, 12])("keeps one of %dpx there, half its thickness low", (thickness) => {
      expect(kept(column([title, line(thickness, 40, 96, 500), copy], 40, 112))).toEqual([
        [40, 80],
        [96 - thickness / 2, 96 + thickness / 2],
        [112, 152],
      ]);
    });

    it.each([3, 6, 12])(
      "leaves one of %dpx that ends or opens a column where it is",
      (thickness) => {
        expect(kept(column([title, line(thickness, 40, 96, 500)], 40, 56))).toEqual([
          [40, 80],
          [96 - thickness, 96],
        ]);
        expect(kept(column([line(thickness, 40, 96, 500), copy], 96, 56))).toEqual([
          [96 - thickness, 96],
          [112, 152],
        ]);
      },
    );

    it.each([2, 6, 12])("lines one of %dpx up with the middle of its row", (thickness) => {
      const middle = [
        [40, 80],
        [60 - thickness / 2, 60 + thickness / 2],
      ];
      const beside = (rule: FigmaNode) => row("4:1", [title, rule], [40, 40, 334, 40]);
      expect(kept(beside(line(thickness, 174, 60, 200)))).toEqual(middle);
      // Flipped, it paints under its path in Figma.
      const flipped = [
        [1, 0, 0],
        [0, -1, 0],
      ];
      const under = { ...line(thickness, 174, 60, 200), relativeTransform: flipped };
      expect(kept(beside(under))).toEqual(middle);
    });

    describe("leaves the layers beside it where they are", () => {
      it("in a row that lines up on its bottom edge", () => {
        const tree = row("4:1", [title, line(5, 174, 80, 200)], [40, 40, 334, 40], {
          counterAxisAlignItems: "MAX",
        });
        expect(kept(tree)).toEqual([
          [40, 80],
          [75, 80],
        ]);
      });

      it("between two lines", () => {
        const under = { ...line(2, 40, 96, 500), id: "3:4" };
        expect(kept(column([line(2, 40, 24, 500), title, under], 24, 72))).toEqual([
          [23, 25],
          [40, 80],
          [95, 97],
        ]);
      });

      it("when it ends a column after two of them", () => {
        const under = { ...line(3, 40, 152, 500), id: "3:4" };
        // Its thickness starts where its path is.
        expect(kept(column([title, { ...copy, ...at(40, 96, 122, 40) }, under], 40, 112))).toEqual([
          [40, 80],
          [96, 136],
          [152, 155],
        ]);
      });

      it("as nearly as can be, where no reading does it exactly", () => {
        const first = { ...line(4, 40, 24, 500), id: "3:4" };
        const kids = [first, title, line(1, 40, 96, 500), copy];
        // With their paths in the middle of them, the title would go down by 1.
        expect(kept(column(kids, 24, 128))).toEqual([
          [20, 24],
          [39.67, 79.67],
          [95.34, 96.34],
          [112.01, 152.01],
        ]);
      });

      it("but not where its frame would leave the canvas for that", () => {
        // Its path is the canvas's lower edge. The copy goes up instead, and the
        // line keeps the place it paints in.
        const end = CANVAS.canvasHeight;
        const kids = [
          { ...title, ...at(40, end - 112, 122, 40) },
          { ...copy, ...at(40, end - 56, 122, 40) },
          { ...line(3, 40, end, 500), id: "3:4" },
        ];
        expect(kept(column(kids, end - 112, 112))).toEqual([
          [end - 112, end - 72],
          [end - 57.5, end - 17.5],
          [end - 3, end],
        ]);
      });
    });

    it("reads the line in a row apart from one in the column around it", () => {
      const inner = row("5:0", [title, { ...line(6, 174, 60, 200), id: "5:2" }], [40, 40, 334, 40]);
      expect(kept(column([{ ...line(4, 40, 24, 500), id: "3:4" }, inner], 24, 56))).toEqual([
        [20, 24], // where it paints
        [40, 80],
        [57, 63], // with its path in the middle of it
      ]);
    });

    it("leaves a row of nothing but lines where they paint", () => {
      const next = { ...line(3, 280, 60, 200), id: "3:4" };
      expect(kept(row("4:1", [line(3, 40, 60, 200), next], [40, 60, 440, 0]))).toEqual([
        [57, 60],
        [57, 60],
      ]);
    });

    it("lines one up with its row where Figma's own numbers don't hold", () => {
      // The title is 8 narrower here than in Figma, and the gap 8 wider.
      const wide = text("3:1", FULL, 40, 40, 130, 40, "WIDTH_AND_HEIGHT");
      const tree = row("4:1", [wide, line(6, 182, 60, 200)], [40, 40, 342, 40]);
      const lined = [
        [40, 80],
        [57, 63],
      ];
      expect(kept(tree)).toEqual(lined);
      // As from a function that doesn't say where the frame sat.
      expect(kept(tree, (gs) => gs.map((g) => ({ ...g, frame: undefined })))).toEqual(lined);
    });

    it("keeps a column with one between its layers and a row with one in it", () => {
      const label = text("5:1", FULL, 40, 112, 122, 40, "WIDTH_AND_HEIGHT");
      const dash = { ...line(6, 174, 132, 200), id: "5:2" };
      const inner = row("5:0", [label, dash], [40, 112, 334, 40]);
      expect(kept(column([title, line(6, 40, 96, 500), inner], 40, 112))).toEqual([
        [40, 80],
        [93, 99],
        [112, 152],
        [129, 135],
      ]);
    });
  });

  it("holds the limits of what a frame clips to what it shows", () => {
    // Pills that hug their text, so they grow from the edge their row holds,
    // in a hugging row in a column 540 wide.
    const padded = (id: string, copy: string, x: number, width: number, textWidth: number) => ({
      ...pill(id, copy, x, width, textWidth, 40),
      layoutSizingHorizontal: "HUG",
    });
    const pills = row(
      "2:1",
      [padded("3:1", FULL, 40, 186, 122), padded("3:2", CITY, 238, 296, 231)],
      [40, 40, 494, 54],
    );
    const limitsWith = (clipsContent: boolean) => {
      const below = text("3:4", FULL, 40, 110, 122, 40, "WIDTH_AND_HEIGHT");
      const column = row("4:1", [pills, below], [20, 20, 540, 150], { ...cardProps, clipsContent });
      const { fields, groups, schema } = land(column);
      expect(groups.map((g) => Boolean(g.clip))).toEqual([false, clipsContent]);
      // Every field at its limit at once, and nothing is cut or too long.
      const full = Object.fromEntries(
        fields.map((f) => [f.fieldKey, limitSample(f, f.maxLength!)]),
      );
      expect(limitOverflows(schema, full, null, measure)).toEqual([]);
      return ["3:1", "3:2"].map((n) => fields.find((f) => f.sourceNodeId === n)!.maxLength);
    };
    // To the canvas's edge, or to the frame's.
    expect(limitsWith(false)).toEqual([25, 27]);
    expect(limitsWith(true)).toEqual([9, 14]);
  });
});
