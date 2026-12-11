import { describe, expect, it } from "vitest";
import type { LayoutGroup, TemplateField, TemplateSchema } from "../types";
import { groupChildRef } from "../types";
import { NO_BREAK_SPACE, type LineMeasurer } from "../render/autoFit";
import { characterBudget, measureProposal } from "./measureProposal";
import { repairProposal } from "./repairProposal";
import { resolveFieldStyle } from "../brand/resolveStyle";
import { mergeCaption } from "../caption";
import { computeLayout } from "../render/layout";

/** Deterministic fake glyphs, same convention as layout.test.ts: every
 * character is half the font size wide, with the size parsed straight out of
 * the shorthand the engine composes. */
const measure: LineMeasurer = (text, font) => {
  const size = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? "16");
  return text.length * size * 0.5;
};

/** The same glyphs with a no-break space half as wide as a space, as some
 * faces draw it. Joining a paragraph's last two words can then save a line,
 * which is the one case where the painted string and the typed one measure
 * differently. */
const narrowNoBreak: LineMeasurer = (text, font) => {
  const joins = text.split(NO_BREAK_SPACE).length - 1;
  return measure(text, font) - joins * measure(" ", font) * 0.5;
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
  lineHeight: 1, // integer math in fixtures
  fontSizePx: 40,
  minFontSizePx: 18,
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

const schema = (fields: TemplateField[], layoutGroups?: LayoutGroup[]) => ({
  fields,
  layoutGroups,
  canvasWidth: 1440,
  canvasHeight: 1440,
});

// With 20px glyphs at size 40 in a 400px box: 20 chars fit at the set size,
// 44 fit at the 18px floor.
const shrinkField = (over: Partial<TemplateField> = {}) =>
  mkField({ fieldKey: "headline", textSizing: "shrink", ...over });

const words = (n: number) => Array(n).fill("aaaaa").join(" ");

describe("shrink mode", () => {
  it("classifies fits, shrinks acceptably, and overflows", () => {
    const fits = measureProposal(
      schema([shrinkField()]),
      { headline: "x".repeat(10) },
      null,
      measure,
    );
    expect(fits.fields[0].fit).toBe("fits");
    expect(fits.ok).toBe(true);

    const shrinks = measureProposal(
      schema([shrinkField()]),
      { headline: "x".repeat(30) },
      null,
      measure,
    );
    expect(shrinks.fields[0].fit).toBe("shrinks");
    expect(shrinks.ok).toBe(true);

    const over = measureProposal(
      schema([shrinkField()]),
      { headline: "x".repeat(50) },
      null,
      measure,
    );
    expect(over.fields[0].fit).toBe("overflows");
    expect(over.ok).toBe(false);
  });

  it("derives the character budget from measurement, with the safety margin", () => {
    const field = shrinkField();
    const value = "x".repeat(50);
    // 44 characters fit at the 18px floor; 90% of that is 39.
    const budget = characterBudget(
      schema([field]),
      { headline: value },
      null,
      measure,
      field,
      resolveFieldStyle(field, null),
      value,
    );
    expect(budget).toBe(39);
  });

  it("classifies a multiline box the same way", () => {
    const field = shrinkField({ fieldKey: "body", type: "multiline", height: 80 });
    expect(measureProposal(schema([field]), { body: words(2) }, null, measure).fields[0].fit).toBe(
      "fits",
    );
    expect(measureProposal(schema([field]), { body: words(9) }, null, measure).fields[0].fit).toBe(
      "shrinks",
    );
    const over = measureProposal(schema([field]), { body: words(60) }, null, measure);
    expect(over.fields[0].fit).toBe("overflows");
    expect(over.fields[0].characterBudget).toBeGreaterThan(0);
  });
});

describe("free mode", () => {
  it("flags a multiline box growing past its authored height", () => {
    const field = mkField({ fieldKey: "body", type: "multiline", height: 80 });
    // 2 lines of 40px fill the 80px box exactly; 3 lines grow past it.
    expect(measureProposal(schema([field]), { body: words(2) }, null, measure).fields[0].fit).toBe(
      "fits",
    );
    expect(measureProposal(schema([field]), { body: words(9) }, null, measure).fields[0].fit).toBe(
      "overflows",
    );
  });

  it("lets a line box a fraction of a pixel taller than its box fit", () => {
    // The starter subheads: one 26px line at 1.36 is 35.36 in a 35px box.
    // Growth under half a pixel is rounding; a second line still overflows.
    const field = mkField({
      fieldKey: "subhead",
      type: "multiline",
      height: 35,
      fontSizePx: 26,
      lineHeight: 1.36,
    });
    const fit = (subhead: string) =>
      measureProposal(schema([field]), { subhead }, null, measure).fields[0];
    expect(fit("Short").fit).toBe("fits");
    expect(fit(words(9))).toMatchObject({ fit: "overflows" });
    expect(fit(words(9)).characterBudget).toBeGreaterThan(0);
  });

  it("flags a single line wider than its box", () => {
    const field = mkField({ fieldKey: "name" });
    expect(
      measureProposal(schema([field]), { name: "x".repeat(10) }, null, measure).fields[0].fit,
    ).toBe("fits");
    expect(
      measureProposal(schema([field]), { name: "x".repeat(30) }, null, measure).fields[0].fit,
    ).toBe("overflows");
  });
});

describe("grouped fields", () => {
  it("marks members of a canvas-overflowing stack even when each fits its own box", () => {
    const a = mkField({ fieldKey: "a" });
    const b = mkField({ fieldKey: "b" });
    // Two hugged single lines (40px each) plus the 24px gap from y=1400 runs
    // to 1504 on a 1440 canvas.
    const group = mkGroup({ children: ["a", "b"], y: 1400 });
    const out = measureProposal(schema([a, b], [group]), { a: "aaaa", b: "bbbb" }, null, measure);
    expect(out.fields.map((f) => f.fit)).toEqual(["overflows", "overflows"]);
    // A single line contributes a constant height to the stack, so no prefix
    // of either value can fix it — the honest budget is zero.
    expect(out.fields[0].characterBudget).toBe(0);
    expect(out.ok).toBe(false);
  });

  it("derives a group-aware budget when shortening genuinely frees space", () => {
    // A free multiline that fits its own 200px box at 3 lines (120px), but
    // whose stack starts at y=1340: 3 lines run to 1460, 2 lines to 1420.
    const story = mkField({ fieldKey: "story", type: "multiline", height: 200 });
    const group = mkGroup({ children: ["story"], y: 1340 });
    const value = words(9);
    const out = measureProposal(schema([story], [group]), { story: value }, null, measure);
    expect(out.fields[0].fit).toBe("overflows");
    expect(out.fields[0].characterBudget).toBeGreaterThan(0);
    expect(out.fields[0].characterBudget).toBeLessThan(value.length);
  });
});

describe("coverage boundaries", () => {
  it("measures only filled, member-editable text fields", () => {
    const out = measureProposal(
      schema([
        mkField({ fieldKey: "headline", textSizing: "shrink" }),
        mkField({ fieldKey: "empty" }),
        mkField({ fieldKey: "dept", type: "select", options: ["Nursing"] }),
        mkField({ fieldKey: "photo", type: "image" }),
        mkField({ fieldKey: "footer", static: true, staticValue: "x".repeat(80) }),
      ]),
      { headline: "Now hiring", dept: "Nursing", photo: "data:image/png;base64,AAAA" },
      null,
      measure,
    );
    expect(out.fields.map((f) => f.fieldKey)).toEqual(["headline"]);
  });
});

describe("the repair round", () => {
  const proposalOf = (value: string) => ({ templateId: "t1", values: { headline: value } });

  it("does not call repair when everything fits", async () => {
    let calls = 0;
    const out = await repairProposal(
      proposalOf("x".repeat(10)),
      schema([shrinkField()]),
      null,
      measure,
      async () => {
        calls++;
        return {};
      },
    );
    expect(out).toMatchObject({ ok: true, repaired: false });
    expect(calls).toBe(0);
  });

  it("fixes a synthetic overlong value in one round", async () => {
    const out = await repairProposal(
      proposalOf("x".repeat(50)),
      schema([shrinkField()]),
      null,
      measure,
      async (templateId, fields) => {
        expect(templateId).toBe("t1");
        expect(fields).toEqual([
          { fieldKey: "headline", value: "x".repeat(50), characterBudget: 39 },
        ]);
        return { headline: "x".repeat(20) };
      },
    );
    expect(out.ok).toBe(true);
    expect(out.repaired).toBe(true);
    expect(out.values.headline).toBe("x".repeat(20));
  });

  it("reports failure when the rewrite still overflows", async () => {
    const out = await repairProposal(
      proposalOf("x".repeat(50)),
      schema([shrinkField()]),
      null,
      measure,
      async () => ({ headline: "x".repeat(48) }),
    );
    expect(out.ok).toBe(false);
    expect(out.repaired).toBe(true);
  });

  it("reports failure when the repair call itself fails", async () => {
    const out = await repairProposal(
      proposalOf("x".repeat(50)),
      schema([shrinkField()]),
      null,
      measure,
      async () => {
        throw new Error("network");
      },
    );
    expect(out.ok).toBe(false);
    expect(out.values.headline).toBe("x".repeat(50));
  });
});

describe("plates and stacks", () => {
  // CJ's row (Figma 46:768) as the importer lands pills: the container's box,
  // align center, the fill as the plate, the insets as paddings, Shrink from
  // the import. Under the fake measurer a 32px character is 16 wide, so
  // "Full Time" sits in a 208px plate and "Part time contractor" needs 384.
  const pill = (over: Partial<TemplateField>) =>
    mkField({
      y: 107,
      height: 54,
      fontSizePx: 32,
      lineHeight: 1.25,
      minFontSizePx: undefined,
      textSizing: "shrink",
      align: "center",
      plateColor: "#F2F3F0",
      platePaddingY: 16,
      ...over,
    });
  const type = pill({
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
  const row = mkGroup({
    direction: "horizontal",
    gap: 12,
    x: 123,
    y: 98,
    crossSize: 72,
    children: ["type", "where"],
  });
  const card = (layoutGroups?: LayoutGroup[]) => ({
    fields: [type, where],
    layoutGroups,
    canvasWidth: 953,
    canvasHeight: 267,
  });
  const fitOf = (s: ReturnType<typeof card>, value: string) =>
    measureProposal(s, { type: value }, null, measure).fields[0];

  it("lets a pill in a horizontal stack push its neighbour", () => {
    // 123 + 384 + 12 + 290 = 809, well inside the 953 canvas.
    expect(fitOf(card([row]), "Part time contractor").fit).toBe("fits");
  });

  it("leaves a pill outside a stack on the measure it had before auto layout", () => {
    // The plate rule holds inside stacks only. Loose, the pill is still read
    // as Shrink text in its 208px box with its paddings left out: 20
    // characters fit at 20px, above the 18px floor, so the value reads as
    // shrinking, though the plate paints at 32px and 384 wide.
    const m = fitOf(card(), "Part time contractor");
    expect(m.fit).toBe("shrinks");
    expect(m.characterBudget).toBeUndefined();
    // Past the floor it is too long, with the budget of its own box: 23
    // characters fit 208 at 18px, and 23 x 0.9 is 20.
    const over = fitOf(card(), "Part time contractor, nights");
    expect(over.fit).toBe("overflows");
    expect(over.characterBudget).toBe(20);
    // The same value in the row fits: the plate is 512 wide and the row
    // ends at 937 of 953.
    expect(fitOf(card([row]), "Part time contractor, nights").fit).toBe("fits");
  });

  it("calls a stacked pill too long only once the row leaves the canvas", () => {
    const value = "Part time contractor, nights and weekends";
    const m = fitOf(card([row]), value);
    expect(m.fit).toBe("overflows");
    expect(m.characterBudget).toBeGreaterThan(20);
    expect(m.characterBudget).toBeLessThan(value.length);
  });

  it("goes by the group that holds the pill itself", () => {
    const value = "Part time contractor";
    // The row is still a stack to its pills inside a plain group, and
    // inside a column.
    const around = mkGroup({ mode: "free", children: [groupChildRef(row.id)] });
    expect(fitOf(card([around, row]), value).fit).toBe("fits");
    expect(fitOf(card([row, around]), value).fit).toBe("fits");
    const column = mkGroup({ x: 123, y: 98, crossSize: 600, children: [groupChildRef(row.id)] });
    expect(fitOf(card([column, row]), value).fit).toBe("fits");

    // Pills in a plain group are outside a stack even where a stack holds
    // that group: the layout skips a plain group in a stack, so the pills
    // paint where they would with no group at all.
    const plain = mkGroup({ mode: "free", children: ["type", "where"] });
    const outer = mkGroup({
      direction: "horizontal",
      gap: 12,
      x: 123,
      y: 98,
      crossSize: 72,
      children: [groupChildRef(plain.id)],
    });
    const painted = computeLayout(card([outer, plain]), { type: value }, null, measure);
    const ungrouped = computeLayout(card(), { type: value }, null, measure);
    expect(painted.fieldRects.get(type.id)).toEqual(ungrouped.fieldRects.get(type.id));
    expect(painted.fieldRects.get(where.id)).toEqual(ungrouped.fieldRects.get(where.id));
    expect(fitOf(card([outer, plain]), value).fit).toBe("shrinks");
    expect(fitOf(card([plain, outer]), value).fit).toBe("shrinks");
  });

  it("never reports a plated Shrink field in a stack as shrinking", () => {
    // Plates ignore Shrink and paint at the set size. In a horizontal stack
    // a value wider than the box pushes its neighbours, and measures as
    // fitting. Outside a stack the same field is still read as Shrink text:
    // 30 characters fit 400 at 26px, so it measures "shrinks".
    const tag = mkField({
      fieldKey: "tag",
      textSizing: "shrink",
      plateColor: "#F2F3F0",
      platePaddingX: 24,
      width: 400,
    });
    const row = mkGroup({ direction: "horizontal", crossSize: 64, children: ["tag"], x: 0 });
    const out = measureProposal(schema([tag], [row]), { tag: "x".repeat(30) }, null, measure);
    expect(out.fields[0].fit).toBe("fits");
    const loose = measureProposal(schema([tag]), { tag: "x".repeat(30) }, null, measure);
    expect(loose.fields[0].fit).toBe("shrinks");
  });

  it("checks each branch on the right axis only", () => {
    const row = (key: string) =>
      mkGroup({ direction: "horizontal", crossSize: 100, x: 0, children: [key] });
    const column = (key: string) => mkGroup({ x: 0, children: [key] });
    const fitIn = (field: TemplateField, group: LayoutGroup, value: string) =>
      measureProposal(schema([field], [group]), { [field.fieldKey]: value }, null, measure)
        .fields[0].fit;
    const long = "x".repeat(30); // 600 wide at 40px in a 400px box

    // Single lines: a row owns their width, a column doesn't.
    const shrink = mkField({ fieldKey: "s", textSizing: "shrink" });
    expect(fitIn(shrink, row("s"), "x".repeat(60))).not.toBe("overflows");
    const free = mkField({ fieldKey: "f" });
    expect(fitIn(free, row("f"), long)).toBe("fits");
    const pill = mkField({ fieldKey: "p", plateColor: "#F2F3F0" });
    expect(fitIn(pill, column("p"), long)).toBe("overflows");

    // Plated multiline: a column owns its height, a row doesn't. Nine words
    // wrap to three 40px lines inside 400 less 48 of padding: 120 + 24 > 100.
    const plate = mkField({ fieldKey: "m", type: "multiline", plateColor: "#F2F3F0" });
    expect(fitIn(plate, column("m"), words(9))).toBe("fits");
    expect(fitIn(plate, row("m"), words(9))).toBe("overflows");
  });

  it("lets a Free multiline grow down a vertical stack that stays on the canvas", () => {
    // Nine words wrap to three 40px lines (120) in a 100px box.
    const story = mkField({ fieldKey: "story", type: "multiline" });
    const stack = mkGroup({ children: ["story"], y: 100 });
    const out = measureProposal(schema([story], [stack]), { story: words(9) }, null, measure);
    expect(out.fields[0].fit).toBe("fits");
    const loose = measureProposal(schema([story]), { story: words(9) }, null, measure);
    expect(loose.fields[0].fit).toBe("overflows");
  });

  it("still holds a Free single line in a vertical stack to its width", () => {
    const name = mkField({ fieldKey: "name" });
    const stack = mkGroup({ children: ["name"] });
    const out = measureProposal(schema([name], [stack]), { name: "x".repeat(30) }, null, measure);
    expect(out.fields[0].fit).toBe("overflows");
  });

  it("measures a field in a plain group exactly as a loose one", () => {
    const name = mkField({ fieldKey: "name" });
    const plain = mkGroup({ mode: "free", children: ["name"] });
    const value = "x".repeat(30);
    const grouped = measureProposal(schema([name], [plain]), { name: value }, null, measure);
    const loose = measureProposal(schema([name]), { name: value }, null, measure);
    expect(grouped.fields).toEqual(loose.fields);
    expect(grouped.fields[0].fit).toBe("overflows");
  });

  it("holds a field in a plain group to its own box, whichever way the group points", () => {
    // A plain group keeps a direction it never uses. A single line in one
    // set to horizontal, and a paragraph in one set to vertical, are the
    // pairings a stack would let grow.
    const name = mkField({ fieldKey: "name" });
    const across = mkGroup({ mode: "free", direction: "horizontal", children: ["name"] });
    const wide = { name: "x".repeat(30) };
    const grouped = measureProposal(schema([name], [across]), wide, null, measure);
    expect(grouped.fields).toEqual(measureProposal(schema([name]), wide, null, measure).fields);
    expect(grouped.fields[0].fit).toBe("overflows");

    const story = mkField({ fieldKey: "story", type: "multiline" });
    const down = mkGroup({ mode: "free", children: ["story"] });
    const tall = measureProposal(schema([story], [down]), { story: words(9) }, null, measure);
    expect(tall.fields[0].fit).toBe("overflows");
  });

  it("keeps today's check for a Shrink line down a column, and for a fixed box in any stack", () => {
    const row = (key: string) =>
      mkGroup({ direction: "horizontal", crossSize: 100, x: 0, children: [key] });
    const column = (key: string) => mkGroup({ x: 0, children: [key] });
    const fitIn = (field: TemplateField, group: LayoutGroup, value: string) =>
      measureProposal(schema([field], [group]), { [field.fieldKey]: value }, null, measure)
        .fields[0].fit;

    // A single line under Shrink holds 20 characters at 40px and 44 at its
    // 18px floor. Down a column its width is still its own box's.
    const line = mkField({ fieldKey: "line", textSizing: "shrink" });
    expect(fitIn(line, column("line"), "x".repeat(40))).toBe("shrinks");
    expect(fitIn(line, column("line"), "x".repeat(60))).toBe("overflows");

    // A fixed box (a paragraph under Shrink or Fill, no plate) never grows,
    // so no stack takes its overflow: sixty words are past its floor in a
    // column and in a row alike.
    for (const textSizing of ["shrink", "fill"] as const) {
      const box = mkField({ fieldKey: "box", type: "multiline", textSizing });
      expect(fitIn(box, column("box"), words(60)), `${textSizing} in a column`).toBe("overflows");
      expect(fitIn(box, row("box"), words(60)), `${textSizing} in a row`).toBe("overflows");
    }
  });

  it("still holds a Free paragraph in a horizontal stack to its height", () => {
    // Along a row a paragraph keeps its width and grows down, across the
    // stack: nine words are three 40px lines (120) in a 100px box.
    const story = mkField({ fieldKey: "story", type: "multiline" });
    const row = mkGroup({ direction: "horizontal", crossSize: 100, x: 0, children: ["story"] });
    const fitOf = (value: string) =>
      measureProposal(schema([story], [row]), { story: value }, null, measure).fields[0].fit;
    expect(fitOf(words(2))).toBe("fits");
    expect(fitOf(words(9))).toBe("overflows");
  });

  it("counts a stacked plate's paddings, and lets half a pixel of rounding pass", () => {
    // A paragraph on a plate, along a row, has to fit its box's height: two
    // 40px lines are 80, inside the 100px box, and 104 with the plate's 24
    // of vertical padding, past it.
    const quote = mkField({ fieldKey: "quote", type: "multiline", plateColor: "#F2F3F0" });
    const row = mkGroup({ direction: "horizontal", crossSize: 100, x: 0, children: ["quote"] });
    const fitOfQuote = (value: string) =>
      measureProposal(schema([quote], [row]), { quote: value }, null, measure).fields[0].fit;
    expect(fitOfQuote("aaaaaaaa")).toBe("fits");
    expect(fitOfQuote("aaaaaaaa aaaaaaaa aaaaaaaa")).toBe("overflows");

    // A pill down a column has to fit its box's width: "Label" is 100 wide
    // and its plate 148 with 48 of side padding. A box 0.4 narrower still
    // holds it, and one 0.6 narrower doesn't.
    const fitOfTag = (width: number) => {
      const tag = mkField({ fieldKey: "tag", plateColor: "#F2F3F0", width });
      const column = mkGroup({ x: 0, children: ["tag"] });
      return measureProposal(schema([tag], [column]), { tag: "Label" }, null, measure).fields[0]
        .fit;
    };
    expect(fitOfTag(148)).toBe("fits");
    expect(fitOfTag(147.6)).toBe("fits");
    expect(fitOfTag(147.4)).toBe("overflows");

    // The paragraph gets the same half pixel: one line is 40, and 64 with
    // the paddings.
    const fitOfLine = (height: number) => {
      const line = mkField({ fieldKey: "line", type: "multiline", plateColor: "#F2F3F0", height });
      const along = mkGroup({ direction: "horizontal", crossSize: 100, x: 0, children: ["line"] });
      return measureProposal(schema([line], [along]), { line: "aaaaaaaa" }, null, measure).fields[0]
        .fit;
    };
    expect(fitOfLine(63.6)).toBe("fits");
    expect(fitOfLine(63.4)).toBe("overflows");
  });

  it("measures a stacked plated multiline with the string the layout paints", () => {
    // With a no-break space narrower than a space, joining the last two
    // words can save a line. These 18 characters are 360px as typed, two
    // lines inside the plate's 352, and 350px joined, one line. The plate
    // paints that one line: 40 and 24 of padding in a 70px box. Measured as
    // typed it would be 104 tall and too long.
    const narrow = narrowNoBreak;
    const note = mkField({
      fieldKey: "note",
      type: "multiline",
      textSizing: "shrink",
      height: 70,
      plateColor: "#F2F3F0",
      platePaddingX: 24,
      platePaddingY: 12,
    });
    const row = mkGroup({ direction: "horizontal", crossSize: 70, x: 0, children: ["note"] });
    const inRow = schema([note], [row]);
    const value = "aaaaaaaa aaaaaaa a";
    const painted = computeLayout(inRow, { note: value }, null, narrow);
    expect(painted.texts.get(note.id)).toBe(`aaaaaaaa aaaaaaa${NO_BREAK_SPACE}a`);
    expect(painted.fieldRects.get(note.id)?.height).toBe(64);
    const out = measureProposal(inRow, { note: value }, null, narrow);
    expect(out.fields[0].fit).toBe("fits");
    // One more letter and the pair no longer saves the line: two lines, 104
    // tall, past the box, as painted and as measured.
    const longer = "aaaaaaaa aaaaaaaa a";
    expect(
      computeLayout(inRow, { note: longer }, null, narrow).fieldRects.get(note.id)?.height,
    ).toBe(104);
    expect(measureProposal(inRow, { note: longer }, null, narrow).fields[0].fit).toBe("overflows");
  });

  describe("a plate outside a stack", () => {
    // The plate rule waits on its own decision outside a stack. Until then
    // a plate in no group, or in a plain group, is classified as it was
    // before auto layout: in its set sizing mode, against its box with the
    // paddings left out, with the string as typed.
    const looseFit = (field: TemplateField, value: string, m: LineMeasurer = measure) =>
      measureProposal(schema([field]), { [field.fieldKey]: value }, null, m).fields[0].fit;

    it("holds a Free pill to its text's width, paddings left out", () => {
      // "Label" is 100 wide. Its plate is 148, past a 120px box, and still
      // measures as fitting; only the text itself outgrowing the box counts.
      const tag = (width: number) => mkField({ fieldKey: "tag", plateColor: "#F2F3F0", width });
      expect(looseFit(tag(120), "Label")).toBe("fits");
      expect(looseFit(tag(100), "Label")).toBe("fits");
      // A single line gets no half pixel of rounding on this measure.
      expect(looseFit(tag(99.8), "Label")).toBe("overflows");
    });

    it("wraps a Free paragraph at the box's width, paddings left out", () => {
      // Two lines at the full 400 are 80, inside the 100px box, though the
      // plate wraps at 352 and paints 104 tall. Three lines are past it.
      const quote = (height = 100) =>
        mkField({ fieldKey: "quote", type: "multiline", plateColor: "#F2F3F0", height });
      expect(looseFit(quote(), "aaaaaaaa aaaaaaaa aaaaaaaa")).toBe("fits");
      expect(looseFit(quote(), words(9))).toBe("overflows");
      // 19 characters are one 380px line at the full 400 and two inside the
      // plate's 352, so a 45px box holds them.
      expect(looseFit(quote(45), "aaaaaaaa aaaaaaaa a")).toBe("fits");
      // A paragraph keeps its half pixel of rounding: two lines are 80.
      expect(looseFit(quote(79.6), "aaaaaaaa aaaaaaaa aaaaaaaa")).toBe("fits");
      expect(looseFit(quote(79.4), "aaaaaaaa aaaaaaaa aaaaaaaa")).toBe("overflows");
    });

    it("measures a paragraph as typed, never joined", () => {
      // No paddings, so the wrap width is the box's either way. As typed
      // these 18 characters are 360px, two lines in 352: 80 in a 45px box.
      // The layout paints them joined on one line, 40 tall.
      const note = mkField({
        fieldKey: "note",
        type: "multiline",
        width: 352,
        height: 45,
        plateColor: "#F2F3F0",
        platePaddingX: 0,
        platePaddingY: 0,
      });
      const value = "aaaaaaaa aaaaaaa a";
      const painted = computeLayout(schema([note]), { note: value }, null, narrowNoBreak);
      expect(painted.fieldRects.get(note.id)?.height).toBe(40);
      expect(looseFit(note, value, narrowNoBreak)).toBe("overflows");
      // In a row the same field is measured as it paints.
      const row = mkGroup({ direction: "horizontal", crossSize: 45, x: 0, children: ["note"] });
      const stacked = measureProposal(schema([note], [row]), { note: value }, null, narrowNoBreak);
      expect(stacked.fields[0].fit).toBe("fits");
    });

    it("reads a Shrink or Fill paragraph in its set mode", () => {
      for (const textSizing of ["shrink", "fill"] as const) {
        const note = mkField({
          fieldKey: "note",
          type: "multiline",
          textSizing,
          height: 70,
          plateColor: "#F2F3F0",
        });
        // 19 characters are one 380px line at the full 400, so the box holds
        // them at the set size, though the plate wraps them at 352 into two
        // lines and paints 104 tall in the 70px box.
        expect(looseFit(note, "aaaaaaaa aaaaaaaa a"), textSizing).toBe("fits");
        // Nine words fit the box below the set size, so they read as
        // shrinking, though a plate never shrinks.
        expect(looseFit(note, words(9)), textSizing).toBe("shrinks");
        // Sixty words are past the 18px floor in either mode.
        expect(looseFit(note, words(60)), textSizing).toBe("overflows");
      }
    });

    it("is still held to the canvas by a plain group that holds it", () => {
      // The hugging plate is 148 wide from x 1400, past the 1440 canvas. On
      // its own nothing checks that; a plain group that leaves the canvas
      // marks what it holds.
      const tag = mkField({ fieldKey: "tag", plateColor: "#F2F3F0", x: 1400, y: 200, width: 120 });
      const plain = mkGroup({ mode: "free", children: ["tag"] });
      expect(looseFit(tag, "Label")).toBe("fits");
      const grouped = measureProposal(schema([tag], [plain]), { tag: "Label" }, null, measure);
      expect(grouped.fields[0].fit).toBe("overflows");
    });

    it("measures a plate in a plain group exactly as a loose one, whichever way it points", () => {
      // Both sit clear of the canvas edge, so the plain group stays on it.
      const tag = mkField({
        fieldKey: "tag",
        textSizing: "shrink",
        plateColor: "#F2F3F0",
        x: 200,
        y: 200,
      });
      const quote = mkField({
        fieldKey: "quote",
        type: "multiline",
        plateColor: "#F2F3F0",
        x: 200,
        y: 400,
      });
      const values = { tag: "x".repeat(30), quote: "aaaaaaaa aaaaaaaa aaaaaaaa" };
      const loose = measureProposal(schema([tag, quote]), values, null, measure);
      expect(loose.fields.map((f) => f.fit)).toEqual(["shrinks", "fits"]);
      for (const direction of ["horizontal", "vertical"] as const) {
        const plain = mkGroup({ mode: "free", direction, children: ["tag", "quote"] });
        const grouped = measureProposal(schema([tag, quote], [plain]), values, null, measure);
        expect(grouped.fields, direction).toEqual(loose.fields);
      }
    });
  });
});

describe("line breaks", () => {
  // At 40px a 400px line holds 20 characters; "e" alone ends the paragraph.
  const orphaning = "aaaa bbbb cccc dddd e";

  it("turns fits into shrinks when the extra shrink clears an orphan, never overflows", () => {
    const head = mkField({ fieldKey: "head", type: "multiline", textSizing: "shrink" });
    const m = measureProposal(schema([head]), { head: orphaning }, null, measure);
    expect(m.fields[0].fit).toBe("shrinks");
    expect(m.ok).toBe(true);
    // The same value without the orphan still fits at the set size.
    const plain = measureProposal(schema([head]), { head: "aaaa bbbb cccc dddd" }, null, measure);
    expect(plain.fields[0].fit).toBe("fits");
  });

  it("keeps a fitting value that ends in a space as fits", () => {
    // The last two words fill a line exactly, so the typed space after them
    // has no room beside the pair. Joined, it would measure a third line.
    const body = mkField({ fieldKey: "body", type: "multiline", height: 80 });
    const value = `aaaa bbbb cccc dddd ${"e".repeat(15)} `;
    const m = measureProposal(schema([body]), { body: value }, null, measure);
    expect(m.fields[0].fit).toBe("fits");
    expect(m.ok).toBe(true);
    // In a stack it takes the same room as the value without the space.
    const below = mkField({ fieldKey: "below", height: 40 });
    const stack = mkGroup({ children: ["body", "below"] });
    const heightOf = (v: string) =>
      computeLayout(
        schema([body, below], [stack]),
        { body: v, below: "x" },
        null,
        measure,
      ).groupRects.get(stack.id)?.height;
    expect(heightOf(value)).toBe(heightOf(value.trimEnd()));
  });

  it("measures a Free paragraph with the string the layout paints", () => {
    // With a no-break space narrower than a space the join saves a line:
    // 360px as typed is two lines in 352, and 350px joined is one. The block
    // paints 40 tall in its 45px box. Measured as typed it would be 80.
    const body = mkField({ fieldKey: "body", type: "multiline", width: 352, height: 45 });
    const value = "aaaaaaaa aaaaaaa a";
    const painted = computeLayout(schema([body]), { body: value }, null, narrowNoBreak);
    expect(painted.texts.get(body.id)).toBe(`aaaaaaaa aaaaaaa${NO_BREAK_SPACE}a`);
    expect(painted.fieldRects.get(body.id)?.height).toBe(40);
    const out = measureProposal(schema([body]), { body: value }, null, narrowNoBreak);
    expect(out.fields[0].fit).toBe("fits");
  });

  it("hands repairs the member's own value, never the painted one", () => {
    const head = mkField({
      fieldKey: "head",
      type: "multiline",
      textSizing: "shrink",
      height: 40,
      minFontSizePx: 40,
    });
    const value = `${orphaning} ${orphaning}`;
    const m = measureProposal(schema([head]), { head: value }, null, measure);
    expect(m.fields[0].fit).toBe("overflows");
    expect(m.fields[0].value).toBe(value);
  });

  it("never puts a no-break space in stored values or the caption", () => {
    const body = mkField({ fieldKey: "body", type: "multiline", height: 80 });
    const values = { body: orphaning };
    const template = {
      ...schema([body]),
      captionTemplate: "{body}",
    } as unknown as TemplateSchema;
    const painted = computeLayout(template, values, null, measure).texts.get(body.id);
    expect(painted).toBe("aaaa bbbb cccc dddd\u00A0e");
    measureProposal(template, values, null, measure);
    expect(values.body).toBe(orphaning);
    expect(mergeCaption(template, values)).toBe(orphaning);
    expect(mergeCaption(template, values)).not.toContain("\u00A0");
  });
});
