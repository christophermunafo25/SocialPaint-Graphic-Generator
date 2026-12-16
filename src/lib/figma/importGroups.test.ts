import { describe, expect, it } from "vitest";
import type { ImportedLayoutGroup as ServerGroup } from "../../../supabase/functions/_shared/autoLayout.ts";
import { importFrame } from "../../../supabase/functions/_shared/importFrame.ts";
import { pillRow } from "../../../supabase/functions/_shared/autoLayoutFixtures.ts";
import type { ImportedLayoutGroup, TemplateField } from "../types";
import type { LineMeasurer } from "../render/autoFit";
import { computeLayout } from "../render/layout";
import { measureProposal } from "../generate/measureProposal";
import { limitSample } from "../templates/publishChecks";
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
    expect(offsetImportedGroups([proposal({ x: 4, y: 5 })], 100, 200)![0]).toMatchObject({
      x: 104,
      y: 205,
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
