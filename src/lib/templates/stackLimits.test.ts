import { describe, expect, it } from "vitest";
import type { BrandKit, LayoutGroup, TemplateField } from "../types";
import type { LineMeasurer } from "../render/autoFit";
import { resolveFieldStyle } from "../brand/resolveStyle";
import { boxLimit, measureLimits, pillLimit } from "../figma/importPrepare";
import { measureProposal } from "../generate/measureProposal";
import { limitOverflows, limitSample } from "./publishChecks";
import { limitsRaisedByStack, raisedLimitsNotice, withRaisedLimits } from "./stackLimits";

/** Every glyph is half its font size wide, so widths are easy to read. */
const measure: LineMeasurer = (text, font) =>
  text.length * 0.5 * parseFloat(/(\d+(\.\d+)?)px/.exec(font)![1]);

const CANVAS = { canvasWidth: 1080, canvasHeight: 1080 };

// CJ's row (Figma 46:768) as the import lands pills: the container's box,
// the fill as the plate, the insets as paddings. At 32px "Full Time" is 144
// wide and "Chicago/Remote" 224, so the plates are 208 and 290 wide, 12
// apart.
const pill = (over: Partial<TemplateField>): TemplateField => ({
  id: over.fieldKey ?? "p",
  label: "Pill",
  fieldKey: "p",
  type: "text",
  x: 123,
  y: 107,
  width: 208,
  height: 54,
  fontSizePx: 32,
  lineHeight: 1.25,
  textSizing: "shrink",
  align: "center",
  plateColor: "#F2F3F0",
  platePaddingX: 32,
  platePaddingY: 16,
  ...over,
});
const fullTime = pill({ fieldKey: "type", label: "Type", placeholder: "Full Time" });
const where = pill({
  fieldKey: "where",
  label: "Where",
  placeholder: "Chicago/Remote",
  x: 343,
  width: 289,
  platePaddingX: 33,
});

/** The row ⇧A derives from those two: where they paint, 12 apart. */
const row: LayoutGroup = {
  id: "row",
  name: "Group",
  mode: "stack",
  direction: "horizontal",
  gap: 12,
  anchor: "start",
  align: "start",
  x: 123,
  y: 98,
  crossSize: 72,
  children: ["type", "where"],
};

/** Fields with the limits an import measures for them. */
const landed = (fields: TemplateField[], kit: BrandKit | null = null) =>
  measureLimits(fields, { limits: [], kit, measure, ...CANVAS }).fields;

describe("limitsRaisedByStack", () => {
  it("lifts the limit of a pill that had no room once its row is a stack", () => {
    const fields = landed([fullTime, where]);
    // With "Chicago/Remote" 12px to its right, "Full Time" has room for
    // little more than itself.
    expect(fields.map((f) => f.maxLength)).toEqual([9, 13]);
    const before = { fields, ...CANVAS };
    const after = { ...before, layoutGroups: [row] };
    const raised = limitsRaisedByStack(before, after, row, null, measure);

    // The row has 957 to the canvas edge. Two plates of n letters, their
    // 130 of padding and the 12 between them fit while n is 25, and the
    // limit backs off a tenth from there, as the import's does.
    expect(raised).toEqual([
      { fieldId: "type", label: "Type", from: 9, to: 22 },
      { fieldId: "where", label: "Where", from: 13, to: 22 },
    ]);

    // "Part time contractor" is 20 characters: it fits in the row, and
    // outside one it is too long for the same pill.
    const lifted = { ...after, fields: withRaisedLimits(fields, raised) };
    expect(lifted.fields.map((f) => f.maxLength)).toEqual([22, 22]);
    const fit = measureProposal(lifted, { type: "Part time contractor" }, null, measure).fields[0];
    expect(fit.fit).toBe("fits");
    const loose = measureProposal(before, { type: "Part time contractor" }, null, measure);
    expect(loose.fields[0].fit).not.toBe("fits");
  });

  it("measures the pills of a row together, so both at their limits still fit", () => {
    const fields = landed([fullTime, where]);
    const before = { fields, ...CANVAS };
    const after = { ...before, layoutGroups: [row] };
    const lifted = {
      ...after,
      fields: withRaisedLimits(fields, limitsRaisedByStack(before, after, row, null, measure)),
    };
    const atLimits = Object.fromEntries(
      lifted.fields.map((f) => [f.fieldKey, limitSample(f, f.maxLength!)]),
    );
    // Every check agrees with the limits: Publish names nothing, with or
    // without the other pill showing its longest entry, and a row with both
    // values at their limits measures as fitting.
    expect(limitOverflows(lifted, {}, null, measure)).toEqual([]);
    expect(limitOverflows(lifted, atLimits, null, measure)).toEqual([]);
    expect(measureProposal(lifted, atLimits, null, measure).fields.map((f) => f.fit)).toEqual([
      "fits",
      "fits",
    ]);

    // Measured one at a time, each with the other at its sample, the row
    // holds 32 and 36, and a member who typed both would run it off the
    // canvas with nothing on the fill page to stop them.
    const alone = lifted.fields.map((f) =>
      pillLimit(after, f, resolveFieldStyle(f, null), null, measure),
    );
    expect(alone).toEqual([32, 36]);
    const each = {
      ...after,
      fields: fields.map((f, i) => ({ ...f, maxLength: alone[i] })),
    };
    const both = Object.fromEntries(
      each.fields.map((f) => [f.fieldKey, limitSample(f, f.maxLength!)]),
    );
    expect(measureProposal(each, both, null, measure).fields.map((f) => f.fit)).not.toEqual([
      "fits",
      "fits",
    ]);
  });

  it("holds the pills of a row that clips to its own width", () => {
    const fields = landed([fullTime, where]);
    const before = { fields, ...CANVAS };
    // Fixed at 600 and clipping: two plates of n letters (16 each), their
    // 130 of padding and the 12 between them fit while n is 14, and the
    // limit backs off a tenth from there.
    const clipped: LayoutGroup = { ...row, mainSize: 600, clip: true };
    const raised = limitsRaisedByStack(
      before,
      { ...before, layoutGroups: [clipped] },
      clipped,
      null,
      measure,
    );
    expect(raised).toEqual([{ fieldId: "type", label: "Type", from: 9, to: 12 }]);
  });

  it("leaves room for what else members type into the row", () => {
    // A note beside the pill, with a limit somebody chose: the pill's new
    // limit is measured with the note at its own.
    const note: TemplateField = {
      id: "note",
      label: "Note",
      fieldKey: "note",
      type: "text",
      x: 343,
      y: 107,
      width: 96,
      height: 54,
      fontSizePx: 32,
      lineHeight: 1.25,
      textSizing: "free",
      placeholder: "Remote",
      maxLength: 30,
    };
    const fields = [...landed([fullTime, { ...note, maxLength: undefined }]).slice(0, 1), note];
    const withNote: LayoutGroup = { ...row, children: ["type", "note"] };
    const before = { fields, ...CANVAS };
    const after = { ...before, layoutGroups: [withNote] };
    const raised = limitsRaisedByStack(before, after, withNote, null, measure);
    expect(raised.map((r) => r.fieldId)).toEqual(["type"]);
    const lifted = { ...after, fields: withRaisedLimits(fields, raised) };
    const atLimits = Object.fromEntries(
      lifted.fields.map((f) => [f.fieldKey, limitSample(f, f.maxLength!)]),
    );
    expect(measureProposal(lifted, atLimits, null, measure).fields.map((f) => f.fit)).toEqual([
      "fits",
      "fits",
    ]);
    // Without the note's 30 characters in the way the pill would get more.
    const short = [fields[0], { ...note, maxLength: 6 }];
    const more = limitsRaisedByStack(
      { fields: short, ...CANVAS },
      { fields: short, ...CANVAS, layoutGroups: [withNote] },
      withNote,
      null,
      measure,
    );
    expect(more[0].to).toBeGreaterThan(raised[0].to);
  });

  it("lifts a measured Free line along with the pill beside it", () => {
    // A line without a plate, Free, as an imported auto width layer lands:
    // its import limit is what its own box holds.
    const line: TemplateField = {
      id: "line",
      label: "Line",
      fieldKey: "line",
      type: "text",
      x: 343,
      y: 107,
      width: 224,
      height: 40,
      fontSizePx: 32,
      lineHeight: 1.25,
      textSizing: "free",
      placeholder: "Chicago/Remote",
    };
    const measured = boxLimit(line, resolveFieldStyle(line, null), null, measure, CANVAS);
    const fields = [...landed([fullTime]), { ...line, maxLength: measured }];
    const withLine: LayoutGroup = { ...row, children: ["type", "line"] };
    const before = { fields, ...CANVAS };
    const after = { ...before, layoutGroups: [withLine] };
    const raised = limitsRaisedByStack(before, after, withLine, null, measure);
    expect(raised.map((r) => r.fieldId)).toEqual(["type", "line"]);
    expect(raised[0].to).toBe(raised[1].to);
    // A line with a limit somebody typed is theirs.
    const chosen = [fields[0], { ...line, maxLength: measured + 1 }];
    const kept = limitsRaisedByStack(
      { fields: chosen, ...CANVAS },
      { fields: chosen, ...CANVAS, layoutGroups: [withLine] },
      withLine,
      null,
      measure,
    );
    expect(kept.map((r) => r.fieldId)).toEqual(["type"]);
  });

  it("never raises a pill past the max its layer was keyed with", () => {
    // The import lowers a key the room cannot hold to the room's number
    // (max=12 lands as 9), which then reads like a measured limit. The
    // editor remembers the key and passes it here.
    const fields = landed([fullTime, where]);
    const before = { fields, ...CANVAS };
    const after = { ...before, layoutGroups: [row] };
    const raised = limitsRaisedByStack(before, after, row, null, measure, {
      ceilings: new Map([["type", 12]]),
    });
    expect(raised.find((r) => r.fieldId === "type")).toMatchObject({ from: 9, to: 12 });
    // The room the capped pill leaves goes to the other one.
    expect(raised.find((r) => r.fieldId === "where")!.to).toBeGreaterThan(22);
    // A key no higher than the limit it already has raises nothing.
    const kept = limitsRaisedByStack(before, after, row, null, measure, {
      ceilings: new Map([["type", 9]]),
    });
    expect(kept.map((r) => r.fieldId)).toEqual(["where"]);
  });

  it("leaves a pill whose face is not here to measure", () => {
    const fields = landed([
      { ...fullTime, fontFamily: "Inter Tight" },
      { ...where, fontFamily: "Newsreader" },
    ]);
    const before = { fields, ...CANVAS };
    const after = { ...before, layoutGroups: [row] };
    const raised = limitsRaisedByStack(before, after, row, null, measure, {
      canMeasure: (style) => style.fontFamily !== "Newsreader",
    });
    // "Where" keeps its 13 and takes its share of the row at that length.
    expect(raised.map((r) => r.fieldId)).toEqual(["type"]);
    expect(raised[0].to).toBeGreaterThan(22);
  });

  it("leaves a stack that shrinks its text to fit the canvas", () => {
    const fields = landed([fullTime, where]);
    const shrinking: LayoutGroup = { ...row, shrinkToFit: true };
    const before = { fields, ...CANVAS };
    const after = { ...before, layoutGroups: [shrinking] };
    expect(limitsRaisedByStack(before, after, shrinking, null, measure)).toEqual([]);
  });

  it("takes the import's reading of a pill pasted beside a stack's drawn box", () => {
    // A mark drawn 12px right of the pill belongs to a stack that paints
    // it further along. A pasted layer is measured without the template's
    // groups, so the pill landed with the 9 the drawn box leaves it.
    const mark = (fieldKey: string, y: number): TemplateField => ({
      id: fieldKey,
      label: "Mark",
      fieldKey,
      type: "shape",
      x: 343,
      y,
      width: 60,
      height: 54,
      static: true,
    });
    const column: LayoutGroup = {
      ...row,
      id: "column",
      direction: "vertical",
      gap: 239,
      x: 800,
      y: 107,
      crossSize: 60,
      children: ["m1", "m2"],
    };
    const held = { ...fullTime, align: "left" as const };
    const other = { ...where, x: 500, align: "left" as const };
    const marks = [mark("m1", 107), mark("m2", 400)];
    const [type, place] = measureLimits([held, other], {
      limits: [],
      kit: null,
      measure,
      ...CANVAS,
      context: marks,
    }).fields;
    expect(type.maxLength).toBe(9);
    const fields = [type, place, ...marks];
    const before = { fields, ...CANVAS, layoutGroups: [column] };
    // As the template lays out, the pill has room to the next pill instead.
    expect(pillLimit(before, type, resolveFieldStyle(type, null), null, measure)).toBeGreaterThan(
      9,
    );
    const pills: LayoutGroup = { ...row, gap: 169, children: ["type", "where"] };
    const after = { ...before, layoutGroups: [column, pills] };
    const raised = limitsRaisedByStack(before, after, pills, null, measure);
    expect(raised.map((r) => r.fieldId)).toContain("type");

    // A limit that is what the template holds as it lays out counts as
    // measured too (an import that lands stacks measures in them).
    const laidOut = pillLimit(before, type, resolveFieldStyle(type, null), null, measure);
    const inPlace = [{ ...type, maxLength: laidOut }, place, ...marks];
    const again = limitsRaisedByStack(
      { ...before, fields: inPlace },
      { ...after, fields: inPlace },
      pills,
      null,
      measure,
    );
    expect(again.find((r) => r.fieldId === "type")).toMatchObject({ from: laidOut });
  });

  it("lifts them the same way when a plain group's auto layout is switched on", () => {
    const fields = landed([fullTime, where]);
    const plain: LayoutGroup = { ...row, mode: "free" };
    const before = { fields, ...CANVAS, layoutGroups: [plain] };
    const after = { ...before, layoutGroups: [row] };
    const raised = limitsRaisedByStack(before, after, row, null, measure);
    expect(raised.map((r) => r.fieldId)).toContain("type");
    expect(raised.find((r) => r.fieldId === "type")!.to).toBeGreaterThanOrEqual(20);
  });

  it("leaves a limit somebody chose", () => {
    const [type, place] = landed([fullTime, where]);
    // A layer's max key, or a number typed in the editor: not what the
    // room held, so not a measured one.
    for (const chosen of [type.maxLength! - 2, type.maxLength! + 3]) {
      const fields = [{ ...type, maxLength: chosen }, place];
      const before = { fields, ...CANVAS };
      const raised = limitsRaisedByStack(
        before,
        { ...before, layoutGroups: [row] },
        row,
        null,
        measure,
      );
      expect(raised.map((r) => r.fieldId)).not.toContain("type");
    }
    // And a pill with no limit gets none.
    const open = [{ ...type, maxLength: undefined }, place];
    const before = { fields: open, ...CANVAS };
    const raised = limitsRaisedByStack(
      before,
      { ...before, layoutGroups: [row] },
      row,
      null,
      measure,
    );
    expect(raised.map((r) => r.fieldId)).not.toContain("type");
  });

  it("leaves a pill whose type style sets the limit", () => {
    const kit: BrandKit = {
      id: "k",
      companyId: "co-1",
      colors: [],
      guidelines: [],
      typeStyles: [{ key: "tag", name: "Tag", maxLength: 8 }],
    };
    const [type, place] = landed([fullTime, where]);
    // The field's own limit is still the measured one, but the style's is
    // the one the fill page enforces.
    const bound = { ...type, typeStyleKey: "tag" };
    const before = { fields: [bound, place], ...CANVAS };
    const raised = limitsRaisedByStack(
      before,
      { ...before, layoutGroups: [row] },
      row,
      kit,
      measure,
    );
    expect(raised.map((r) => r.fieldId)).not.toContain("type");
  });

  describe("reads only the stack's own pills that members fill in", () => {
    const budget = (scene: Parameters<typeof pillLimit>[0], f: TemplateField) =>
      pillLimit(scene, f, resolveFieldStyle(f, null), null, measure);
    /** `first` beside "Chicago/Remote", each with the limit its room holds
     * (as a measured one is), loose and then in the row. */
    const inRow = (first: TemplateField) => {
      const loose = { fields: [first, where], ...CANVAS };
      const fields = loose.fields.map((f) => ({ ...f, maxLength: budget(loose, f) }));
      const before = { fields, ...CANVAS };
      const after = { ...before, layoutGroups: [row] };
      return { field: fields[0], before, after };
    };
    const raisedIds = (s: ReturnType<typeof inRow>) =>
      limitsRaisedByStack(s.before, s.after, row, null, measure).map((r) => r.fieldId);

    it("a pill members fill in", () => {
      const s = inRow(fullTime);
      expect(budget(s.after, s.field)).toBeGreaterThan(s.field.maxLength!);
      expect(raisedIds(s)).toContain("type");
    });

    it("not fixed text, which is never typed into", () => {
      const s = inRow({ ...fullTime, static: true });
      // The row would hold more of it, so only its being fixed keeps it.
      expect(budget(s.after, s.field)).toBeGreaterThan(s.field.maxLength!);
      expect(raisedIds(s)).not.toContain("type");
    });

    it("not Shrink text without a plate, which its own box bounds", () => {
      const s = inRow({ ...fullTime, plateColor: undefined, align: "left" });
      expect(budget(s.after, s.field)).toBeGreaterThan(s.field.maxLength!);
      expect(raisedIds(s)).not.toContain("type");
    });

    it("not a pill outside the stack, even when the stack gives it room", () => {
      // A mark 12px right of a pill that holds its left edge is pulled into
      // a column further along, so the pill's own room grows. Its limit is
      // still its own.
      const held = { ...fullTime, align: "left" as const };
      const mark = (fieldKey: string, y: number): TemplateField => ({
        id: fieldKey,
        label: "Mark",
        fieldKey,
        type: "shape",
        x: 343,
        y,
        width: 60,
        height: 54,
        static: true,
      });
      const loose = { fields: [held, mark("m1", 107), mark("m2", 400)], ...CANVAS };
      const fields = loose.fields.map((f) =>
        f.type === "text" ? { ...f, maxLength: budget(loose, f) } : f,
      );
      const column: LayoutGroup = {
        ...row,
        id: "column",
        direction: "vertical",
        gap: 239,
        x: 700,
        y: 107,
        crossSize: 60,
        children: ["m1", "m2"],
      };
      const before = { fields, ...CANVAS };
      const after = { ...before, layoutGroups: [column] };
      expect(budget(after, fields[0])).toBeGreaterThan(fields[0].maxLength!);
      expect(limitsRaisedByStack(before, after, column, null, measure)).toEqual([]);
    });
  });

  it("never lowers a limit", () => {
    // In a column a pill is held to its own width across the stack, which
    // is less than the room "Chicago/Remote" had to the margin.
    const fields = landed([fullTime, { ...where, x: 123, y: 200 }]);
    const column: LayoutGroup = {
      ...row,
      direction: "vertical",
      gap: 21,
      crossSize: 290,
      children: ["type", "where"],
    };
    const before = { fields, ...CANVAS };
    const after = { ...before, layoutGroups: [column] };
    const place = fields[1];
    const inColumn = pillLimit(after, place, resolveFieldStyle(place, null), null, measure);
    expect(inColumn).toBeLessThan(place.maxLength!);
    expect(limitsRaisedByStack(before, after, column, null, measure)).toEqual([]);
    expect(withRaisedLimits(fields, [])).toBe(fields);
  });

  describe("on import, where nobody has seen the limits yet", () => {
    // Held at their left, so alone each may grow to the right margin.
    const type = { ...fullTime, align: "left" as const };
    const place = { ...where, align: "left" as const };
    const read = (fields: TemplateField[], stack: LayoutGroup, lower: boolean) => {
      const before = { fields, ...CANVAS };
      const after = { ...before, layoutGroups: [stack] };
      const changed = limitsRaisedByStack(before, after, stack, null, measure, { lower });
      const settled = { ...after, fields: withRaisedLimits(fields, changed) };
      const full = Object.fromEntries(
        settled.fields.map((f) => [f.fieldKey, limitSample(f, f.maxLength!)]),
      );
      // With the rest at their limits, and with the rest as designed.
      const tooLong = [full, {}].flatMap((values) =>
        limitOverflows(settled, values, null, measure).map((o) => o.fieldId),
      );
      return {
        limits: settled.fields.map((f) => f.maxLength),
        tooLong: [...new Set(tooLong)],
      };
    };

    it("brings a row's limits down to what its clip shows, all of them at once", () => {
      const fields = landed([type, place]);
      expect(fields.map((f) => f.maxLength)).toEqual([9, 18]);
      // 560 holds the two plates while "Full Time" is 12 long and
      // "Chicago/Remote" is itself. The limit backs off a tenth.
      const clipped: LayoutGroup = { ...row, mainSize: 560, clip: true };
      expect(read(fields, clipped, true)).toEqual({ limits: [10, 14], tooLong: [] });
      // The editor leaves them, and Publish names the one that is cut.
      expect(read(fields, clipped, false)).toEqual({ limits: [9, 18], tooLong: ["type", "where"] });
    });

    it("brings them down where together they would leave the canvas", () => {
      const fields = landed([type, { ...place, x: 123, y: 200 }]);
      expect(fields.map((f) => f.maxLength)).toEqual([43, 43]);
      expect(read(fields, row, true)).toEqual({ limits: [22, 22], tooLong: [] });
      expect(read(fields, row, false).limits).toEqual([43, 43]);
    });

    it("goes no shorter than the design's own copy, even where that is cut", () => {
      const fields = landed([type, place]);
      const tight: LayoutGroup = { ...row, mainSize: 500, clip: true };
      expect(read(fields, tight, true)).toEqual({ limits: [9, 14], tooLong: [] });
    });

    it("leaves room for copy that is longer than its own limit", () => {
      // Free lines in the boxes Figma drew them in. A limit backs off a tenth
      // from the box, so it lands shorter than the design's own copy.
      const line = (over: Partial<TemplateField>) =>
        pill({
          plateColor: undefined,
          platePaddingX: undefined,
          platePaddingY: undefined,
          textSizing: "free",
          align: "left",
          height: 40,
          ...over,
        });
      const fields = landed([
        line({ fieldKey: "change", placeholder: "+12", width: 48 }),
        line({
          fieldKey: "since",
          placeholder: "compared with the previous 30 days",
          x: 183,
          width: 544,
        }),
      ]);
      expect(fields.map((f) => f.maxLength)).toEqual([3, 31]);
      const stack: LayoutGroup = {
        ...row,
        y: 107,
        crossSize: 40,
        mainSize: 652,
        clip: true,
        children: ["change", "since"],
      };
      // Beside all 34 characters 652 has room for six, less a tenth. Beside
      // 31 it would look like nine.
      expect(read(fields, stack, true)).toEqual({ limits: [5, 31], tooLong: [] });
      // A limit somebody chose can be shorter still.
      const chosen = [fields[0], { ...fields[1], maxLength: 5 }];
      expect(read(chosen, stack, true)).toEqual({ limits: [5, 5], tooLong: [] });
      // The editor reads limits as they are, and Publish names the one cut.
      expect(read(fields, stack, false)).toEqual({ limits: [8, 31], tooLong: ["change"] });
    });

    it("measures each pill of a column on its own", () => {
      const wide = { ...place, x: 123, y: 200, width: 424, platePaddingX: 100 };
      const fields = landed([type, wide]);
      expect(fields.map((f) => f.maxLength)).toEqual([43, 35]);
      const column: LayoutGroup = {
        ...row,
        direction: "vertical",
        gap: 21,
        crossSize: 500,
        clip: true,
      };
      expect(read(fields, column, true).limits).toEqual([24, 16]);
      // With no clip nothing is cut. They only outgrow their own boxes,
      // which Publish has always named and the import leaves to it.
      const open = { ...column, clip: undefined };
      expect(read(fields, open, true)).toEqual({ limits: [43, 35], tooLong: ["type", "where"] });
    });

    it("lifts what has room exactly as the editor does", () => {
      const fields = landed([type, place]);
      const roomy: LayoutGroup = { ...row, mainSize: 800, clip: true };
      expect(read(fields, roomy, true)).toEqual(read(fields, roomy, false));
      expect(read(fields, roomy, true).limits).toEqual([18, 18]);
    });
  });
});

describe("raisedLimitsNotice", () => {
  const raised = (label: string, to: number) => ({ fieldId: label, label, from: 9, to });

  it("says nothing when no limit changed", () => {
    expect(raisedLimitsNotice([])).toBe("");
  });

  it("gives the new limit of one pill", () => {
    expect(raisedLimitsNotice([raised("Type", 32)])).toBe("Type now takes up to 32 characters.");
  });

  it("names several", () => {
    expect(raisedLimitsNotice([raised("Type", 32), raised("Where", 36)])).toBe(
      "Type and Where now take longer text.",
    );
  });
});
