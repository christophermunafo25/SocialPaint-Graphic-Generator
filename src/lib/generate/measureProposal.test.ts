import { describe, expect, it } from "vitest";
import type { BrandKit, LayoutGroup, TemplateField, TemplateSchema } from "../types";
import { groupChildRef } from "../types";
import { NO_BREAK_SPACE, type LineMeasurer } from "../render/autoFit";
import { characterBudget, fitsInContext, measureProposal } from "./measureProposal";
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

describe("stacks from the auto layout panel", () => {
  // Nine words wrap to three 40px lines (120px) in a 400px column.
  const story = () => mkField({ fieldKey: "story", type: "multiline", height: 400 });
  const column = (over: Partial<LayoutGroup> = {}) =>
    mkGroup({ children: ["story"], mainSize: 100, ...over });

  it("calls copy a stack cuts off too long, with a budget that fits its frame", () => {
    const value = words(9);
    const out = measureProposal(
      schema([story()], [column({ clip: true })]),
      { story: value },
      null,
      measure,
    );
    expect(out.fields[0].fit).toBe("overflows");
    expect(out.fields[0].characterBudget).toBeGreaterThan(0);
    expect(out.fields[0].characterBudget).toBeLessThan(value.length);
  });

  it("lets the same copy run past a frame that does not clip, while it stays on the canvas", () => {
    const out = measureProposal(schema([story()], [column()]), { story: words(9) }, null, measure);
    expect(out.fields[0].fit).toBe("fits");
  });

  it("lets a clipping row crop a photo beside copy that fits", () => {
    const photo = mkField({ fieldKey: "photo", type: "image", width: 400, height: 500 });
    const row = mkGroup({
      direction: "horizontal",
      align: "center",
      y: 400,
      crossSize: 200,
      children: ["photo", "headline"],
      clip: true,
    });
    const fields = [photo, mkField({ fieldKey: "headline" })];
    const out = measureProposal(schema(fields, [row]), { headline: "Hi" }, null, measure);
    expect(out.ok).toBe(true);
    expect(out.fields[0]).toMatchObject({ fieldKey: "headline", fit: "fits" });
  });

  it("counts fixed text the copy pushes further out, not what the design cuts", () => {
    // Fixed text 400 wide after the headline, in a 300 frame: as designed,
    // after the 100 wide placeholder "Field", the frame cuts 224 of it.
    const deco = mkField({ fieldKey: "deco", static: true, staticValue: "x".repeat(20) });
    const row = mkGroup({
      direction: "horizontal",
      children: ["headline", "deco"],
      mainSize: 300,
      clip: true,
    });
    const fields = [mkField({ fieldKey: "headline" }), deco];
    const at = (headline: string) =>
      measureProposal(schema(fields, [row]), { headline }, null, measure).fields[0];
    expect(at("Hi").fit).toBe("fits");
    const pushed = at("Hello there");
    expect(pushed.fit).toBe("overflows");
    expect(pushed.characterBudget).toBeGreaterThan(0);
    expect(pushed.characterBudget).toBeLessThan("Hello there".length);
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

  it("holds a pill outside a stack to the room it has", () => {
    // Loose, the pill is still measured as it paints: at 32px, with its
    // paddings. It is centred with the second pill 11.5px away, so it has
    // no room but its own plate (208) and the slack, half that space.
    expect(fitOf(card(), "Full Time").fit).toBe("fits");
    // Ten characters need a 224px plate. Nine fit, and 9 x 0.9 is 8.
    const ten = fitOf(card(), "Contractor");
    expect(ten.fit).toBe("overflows");
    expect(ten.characterBudget).toBe(8);
    // "Part time contractor" would paint 384 wide, over the second pill.
    // Its budget counts the space: "Part time " trims to the nine that fit.
    const long = fitOf(card(), "Part time contractor");
    expect(long.fit).toBe("overflows");
    expect(long.characterBudget).toBe(9);
    // The same value in the row fits: the plate pushes the second pill and
    // the row ends at 809 of 953.
    expect(fitOf(card([row]), "Part time contractor").fit).toBe("fits");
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
    // paint where they would with no group at all, and each is held to the
    // room it has there.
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
    expect(fitOf(card([outer, plain]), value).fit).toBe("overflows");
    expect(fitOf(card([plain, outer]), value).fit).toBe("overflows");
    expect(fitOf(card([outer, plain]), value)).toEqual(fitOf(card(), value));
  });

  it("never reports a plated Shrink field as shrinking", () => {
    // Plates ignore Shrink and paint at the set size. In a horizontal stack
    // a value wider than the box pushes its neighbours, and measures as
    // fitting. Outside a stack the same pill grows from its left edge with
    // the canvas to grow into, and fits too. Read as Shrink text in its
    // 400px box, 30 characters would have counted as shrinking.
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
    expect(loose.fields[0].fit).toBe("fits");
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
    // Outside a stack a plate is measured as it paints, at its set size
    // with its paddings, against the room it has (plateRoom): from the edge
    // it holds to the next element in its way or the margin it keeps.
    const looseFit = (fields: TemplateField[], value: string, m: LineMeasurer = measure) =>
      measureProposal(schema(fields), { [fields[0].fieldKey]: value }, null, m).fields[0];

    // "Label" is 100 wide at 40px and its plate 148, the box it is drawn in.
    const tag = (over: Partial<TemplateField> = {}) =>
      mkField({
        fieldKey: "tag",
        placeholder: "Label",
        plateColor: "#F2F3F0",
        x: 100,
        y: 200,
        width: 148,
        height: 64,
        ...over,
      });
    const logo = (x: number) =>
      mkField({ fieldKey: "logo", type: "image", static: true, x, y: 200, width: 120, height: 64 });

    it("lets a pill grow into the room beside it, with its paddings", () => {
      // The logo starts at 700: less 24 of gap and the pill's own 100, the
      // plate may be 576 wide. 26 characters make 568, 27 make 588.
      expect(looseFit([tag(), logo(700)], "x".repeat(26)).fit).toBe("fits");
      const over = looseFit([tag(), logo(700)], "x".repeat(30));
      expect(over.fit).toBe("overflows");
      // 26 fit, and 26 x 0.9 is 23.
      expect(over.characterBudget).toBe(23);
      expect(looseFit([tag(), logo(700)], "x".repeat(27)).fit).toBe("overflows");
      // Wider paddings take from the copy and widen the gap: 60 a side
      // leaves a 540px plate, 420 of copy.
      const padded = tag({ platePaddingX: 60 });
      expect(looseFit([padded, logo(700)], "x".repeat(21)).fit).toBe("fits");
      expect(looseFit([padded, logo(700)], "x".repeat(22)).fit).toBe("overflows");
    });

    it("lets half a pixel of rounding pass", () => {
      // 27 characters make a 588px plate. A room 0.4 short of that holds
      // it, and one 0.6 short does not.
      expect(looseFit([tag(), logo(711.6)], "x".repeat(27)).fit).toBe("fits");
      expect(looseFit([tag(), logo(711.4)], "x".repeat(27)).fit).toBe("overflows");
      // A paragraph the same: seven lines make 304.
      const para = (y: number) => [
        mkField({
          fieldKey: "quote",
          type: "multiline",
          placeholder: words(6),
          plateColor: "#F2F3F0",
          verticalAlign: "top",
          x: 100,
          y: 200,
          width: 400,
          height: 104,
        }),
        mkField({ fieldKey: "under", type: "image", static: true, x: 100, y, height: 40 }),
      ];
      expect(looseFit(para(515.6), words(21)).fit).toBe("fits");
      expect(looseFit(para(515.4), words(21)).fit).toBe("overflows");
    });

    it("keeps the margin it keeps when nothing is in its way", () => {
      // 100 from the left of 1440, so 100 from the right: a 1240px plate.
      expect(looseFit([tag()], "x".repeat(59)).fit).toBe("fits");
      expect(looseFit([tag()], "x".repeat(60)).fit).toBe("overflows");
    });

    it("reads the same in every sizing mode, and never as shrinking", () => {
      for (const textSizing of [undefined, "shrink", "fill"] as const) {
        const field = tag({ textSizing });
        expect(looseFit([field, logo(700)], "x".repeat(26)).fit, String(textSizing)).toBe("fits");
        expect(looseFit([field, logo(700)], "x".repeat(27)).fit, String(textSizing)).toBe(
          "overflows",
        );
      }
    });

    // A face where an m is 4px wider than the other letters, to tell a word
    // a little wider than the sample from one a character longer.
    const wideM: LineMeasurer = (text, font) =>
      measure(text, font) + 4 * (text.split("m").length - 1);
    // Centred on 720 with 646 either side, the pill sits on its own margin
    // and has no room but its plate.
    const centred = (over: Partial<TemplateField> = {}) =>
      tag({ align: "center", x: 646, ...over });

    it("takes a word a little wider than its sample where it has no room", () => {
      // The slack is a quarter of the font size, 10px: up to 158.
      expect(looseFit([centred()], "Label", wideM).fit).toBe("fits");
      expect(looseFit([centred()], "Lamel", wideM).fit).toBe("fits"); // 152
      expect(looseFit([centred()], "mamel", wideM).fit).toBe("fits"); // 156
      expect(looseFit([centred()], "mmmel", wideM).fit).toBe("overflows"); // 160
      expect(looseFit([centred()], "Labels", wideM).fit).toBe("overflows"); // 168
    });

    it("takes less slack next to a neighbour: half the space between them", () => {
      // The plate ends at 794. A logo 6px on leaves 3 of slack, and one
      // 20px on the whole 10.
      expect(looseFit([centred(), logo(800)], "Lamel", wideM).fit).toBe("overflows");
      expect(looseFit([centred(), logo(814)], "Lamel", wideM).fit).toBe("fits");
    });

    it("always fits the plate as the template shows it, past its box", () => {
      // Drawn 100 wide, the plate shows 148: a browser can paint the same
      // words a little wider than a design tool measured them.
      const narrow = centred({ x: 670, width: 100 });
      expect(looseFit([narrow], "Label").fit).toBe("fits");
      expect(looseFit([narrow], "Labels").fit).toBe("overflows");
    });

    // A paragraph on a plate, held at its top: two lines of three words
    // inside the plate's 352, 104 tall with its paddings.
    const quote = (over: Partial<TemplateField> = {}) =>
      mkField({
        fieldKey: "quote",
        type: "multiline",
        placeholder: words(6),
        plateColor: "#F2F3F0",
        verticalAlign: "top",
        x: 100,
        y: 200,
        width: 400,
        height: 104,
        ...over,
      });
    const name = mkField({
      fieldKey: "name",
      static: true,
      staticValue: "Dana",
      x: 100,
      y: 500,
      width: 400,
      height: 40,
    });

    it("lets a plated paragraph grow down the page into the room below it", () => {
      // The name starts at 500: less 12 of gap and the paragraph's own 200,
      // the plate may be 288 tall. Six lines make 264, seven make 304.
      expect(looseFit([quote(), name], words(18)).fit).toBe("fits");
      const over = looseFit([quote(), name], words(21));
      expect(over.fit).toBe("overflows");
      expect(over.characterBudget).toBeGreaterThan(0);
      expect(over.characterBudget).toBeLessThan(words(18).length);
      // In every sizing mode: a plate hugs its lines and never shrinks.
      for (const textSizing of ["shrink", "fill"] as const) {
        const field = quote({ textSizing });
        expect(looseFit([field, name], words(18)).fit, textSizing).toBe("fits");
        expect(looseFit([field, name], words(21)).fit, textSizing).toBe("overflows");
      }
    });

    it("measures a paragraph with the string the layout paints, wrapped inside the plate", () => {
      // At the top of the canvas with an image 12px under it, the plate has
      // exactly its one line: 64. These 18 characters are 360px as typed,
      // two lines inside the plate's 352, and 350px joined, one line.
      const note = mkField({
        fieldKey: "note",
        type: "multiline",
        textSizing: "shrink",
        verticalAlign: "top",
        height: 64,
        plateColor: "#F2F3F0",
        platePaddingX: 24,
        platePaddingY: 12,
      });
      const under = mkField({ fieldKey: "under", type: "image", static: true, y: 76, height: 40 });
      const value = "aaaaaaaa aaaaaaa a";
      const painted = computeLayout(schema([note, under]), { note: value }, null, narrowNoBreak);
      expect(painted.fieldRects.get(note.id)?.height).toBe(64);
      expect(looseFit([note, under], value, narrowNoBreak).fit).toBe("fits");
      // One more letter and the pair no longer saves the line: 104 tall.
      expect(looseFit([note, under], "aaaaaaaa aaaaaaaa a", narrowNoBreak).fit).toBe("overflows");
      // 19 characters are one line at the box's full 400 and two inside the
      // plate, which is where they wrap.
      expect(looseFit([note, under], "aaaaaaaa aaaaaaaa a").fit).toBe("overflows");
    });

    it("reads a plate's room from the template as designed, whatever its neighbours hold", () => {
      // Two pills 52px apart, the second held at its right edge so it grows
      // toward the first.
      const first = tag({ fieldKey: "first" });
      const second = tag({ fieldKey: "second", x: 300, align: "right" });
      const fields = [first, second];
      const firstOf = (values: Record<string, string>) =>
        measureProposal(schema(fields), values, null, measure).fields[0];
      // The first may run to 276, 24 short of the second as designed.
      expect(firstOf({ first: "x".repeat(6), second: "Label" }).fit).toBe("fits");
      expect(firstOf({ first: "x".repeat(7), second: "Label" }).fit).toBe("overflows");
      // A long value in the second paints over that room. The second is too
      // long for it, and the first's answer does not move.
      const crowded = measureProposal(
        schema(fields),
        { first: "x".repeat(6), second: "x".repeat(12) },
        null,
        measure,
      );
      expect(crowded.fields.map((f) => f.fit)).toEqual(["fits", "overflows"]);
      expect(firstOf({ first: "x".repeat(7), second: "x" })).toEqual(
        firstOf({ first: "x".repeat(7), second: "Label" }),
      );
    });

    it("is still held to the canvas by a plain group that holds it", () => {
      // The plate is 148 wide from x 1400, past the 1440 canvas. On its own
      // it fits as the template shows it; a plain group that leaves the
      // canvas marks what it holds.
      const edge = tag({ x: 1400, width: 120 });
      const plain = mkGroup({ mode: "free", children: ["tag"] });
      expect(looseFit([edge], "Label").fit).toBe("fits");
      const grouped = measureProposal(schema([edge], [plain]), { tag: "Label" }, null, measure);
      expect(grouped.fields[0].fit).toBe("overflows");
      // No shorter value brings the group back: its budget is none, and
      // Publish's check says the same.
      expect(grouped.fields[0].characterBudget).toBe(0);
      const style = resolveFieldStyle(edge, null);
      const held = schema([edge], [plain]);
      expect(fitsInContext(held, {}, null, measure, edge, style, "Label", {})).toBe(false);
      expect(fitsInContext(schema([edge]), {}, null, measure, edge, style, "Label", {})).toBe(true);
    });

    it("measures a plate in a plain group exactly as a loose one, whichever way it points", () => {
      const pill = tag();
      const para = quote({ y: 400 });
      const mark = logo(700);
      const values = { tag: "x".repeat(27), quote: words(18) };
      const loose = measureProposal(schema([pill, para, mark]), values, null, measure);
      expect(loose.fields.map((f) => f.fit)).toEqual(["overflows", "fits"]);
      for (const direction of ["horizontal", "vertical"] as const) {
        const plain = mkGroup({ mode: "free", direction, children: ["tag", "quote"] });
        const grouped = measureProposal(schema([pill, para, mark], [plain]), values, null, measure);
        expect(grouped.fields, direction).toEqual(loose.fields);
      }
    });

    // Pills as the builder makes them keep a box wider than the plate that
    // shows, and nobody sees that box: the Pill tile is centred in 220px,
    // and a text element given a plate keeps its 480.
    const tile = (over: Partial<TemplateField> = {}) =>
      tag({ width: 220, align: "center", ...over });
    const headline = mkField({
      fieldKey: "headline",
      type: "multiline",
      static: true,
      staticValue: "We are hiring",
      x: 40,
      y: 400,
      width: 1360,
      height: 200,
    });

    it("stops a pill made in the builder at the pill set beside it, inside its own box", () => {
      // "Label" shows 136 to 284 in a box that runs 100 to 320. The second
      // pill shows from 296, 12px on and inside that box. The first has no
      // room but its plate and half those 12px: 154.
      const pair = [tile({ fieldKey: "type" }), tile({ fieldKey: "where", x: 260 })];
      expect(looseFit(pair, "Label").fit).toBe("fits");
      expect(looseFit(pair, "Lamel", wideM).fit).toBe("fits"); // 152
      expect(looseFit(pair, "mamel", wideM).fit).toBe("overflows"); // 156
      // Seven characters would paint 116 to 304, over the second pill.
      const over = looseFit(pair, "x".repeat(7));
      expect(over.fit).toBe("overflows");
      expect(over.characterBudget).toBe(4);
      // The margin the rest of the template keeps does not change that.
      expect(looseFit([...pair, headline], "Label").fit).toBe("fits");
      expect(looseFit([...pair, headline], "x".repeat(7)).fit).toBe("overflows");
      // Two text elements given plates, 480 wide and held left: the second
      // shows from 260, inside the first one's box.
      const texts = [
        tag({ fieldKey: "type", width: 480 }),
        tag({ fieldKey: "where", x: 260, width: 480 }),
      ];
      expect(looseFit(texts, "Label").fit).toBe("fits");
      expect(looseFit(texts, "x".repeat(7)).fit).toBe("overflows");
    });

    it("stops at a logo set flush against the plate, though it laps it by a pixel or two", () => {
      // The builder snaps to the plate as it shows and commits whole
      // pixels, so a logo set flush can land a fraction of a pixel into
      // the plate, and one set by hand a pixel or two. "Label" shows 100
      // to 248.
      expect(looseFit([tag(), logo(247.6)], "Label").fit).toBe("fits");
      expect(looseFit([tag(), logo(247.6)], "Labels").fit).toBe("overflows");
      expect(looseFit([tag(), logo(248)], "Labels").fit).toBe("overflows");
      expect(looseFit([tag(), logo(246.5)], "Label").fit).toBe("fits");
      expect(looseFit([tag(), logo(246.5)], "Labels").fit).toBe("overflows");
    });

    it("lets a pill made in the builder fill its box where nothing is in its way", () => {
      // Alone and centred on its own margin, the plate has nothing to go
      // by but the 220px box it was given: eight characters make 208.
      expect(looseFit([tile()], "x".repeat(8)).fit).toBe("fits");
      expect(looseFit([tile()], "x".repeat(9)).fit).toBe("overflows");
      // Never past the canvas edge. Set 30 off the left, the plate shows 6
      // to 154 and may reach 0 to 160.
      const edge = tile({ x: -30 });
      expect(looseFit([edge], "mmmel", wideM).fit).toBe("fits"); // 160
      expect(looseFit([edge], "x".repeat(6)).fit).toBe("overflows"); // 168
    });

    it("reads what is in its way as the template paints it, not as it was drawn", () => {
      // A second pill made from a 480px text element and held at its right
      // edge: its box starts at 300 and its plate shows 632 to 780. The
      // first may run to 608, 24 short of that plate.
      const far = tag({ fieldKey: "far", x: 300, width: 480, align: "right" });
      expect(looseFit([tag(), far], "x".repeat(23)).fit).toBe("fits"); // 508
      expect(looseFit([tag(), far], "x".repeat(24)).fit).toBe("overflows");
      // A stack places what it holds: this badge was drawn at 300 and its
      // row paints it at 700.
      const badge = mkField({
        fieldKey: "badge",
        static: true,
        staticValue: "New",
        x: 300,
        y: 200,
        width: 120,
        height: 64,
      });
      const row = mkGroup({
        direction: "horizontal",
        x: 700,
        y: 200,
        crossSize: 64,
        children: ["badge"],
      });
      const beside = (value: string) =>
        measureProposal(schema([tag(), badge], [row]), { tag: value }, null, measure).fields[0].fit;
      expect(beside("x".repeat(26))).toBe("fits"); // 568 of 576
      expect(beside("x".repeat(27))).toBe("overflows");
    });

    it("counts an optional neighbour a value leaves empty, however the surface paints it", () => {
      // The room belongs to the template: the badge may be filled in on the
      // next row, so it is in the way even where an empty one is left off.
      const badge = mkField({
        fieldKey: "badge",
        placeholder: "New",
        optional: true,
        x: 400,
        y: 200,
        width: 200,
        height: 64,
      });
      for (const emptyFields of [undefined, "hideOptional"] as const) {
        const fit = (value: string) =>
          measureProposal(schema([tag(), badge]), { tag: value }, null, measure, { emptyFields })
            .fields[0].fit;
        // 400, less 24 of gap and the pill's own 100: a 276px plate.
        expect(fit("x".repeat(11)), String(emptyFields)).toBe("fits"); // 268
        expect(fit("x".repeat(12)), String(emptyFields)).toBe("overflows");
      }
      // An optional pill's own room is read the same way: drawn narrower
      // than its plate, its sample still fits where empty ones are left off.
      const own = centred({ x: 670, width: 100, optional: true });
      const alone = measureProposal(schema([own]), { tag: "Label" }, null, measure, {
        emptyFields: "hideOptional",
      });
      expect(alone.fields[0].fit).toBe("fits");
    });

    it("measures on a canvas that is not square, a pill across it and a paragraph down it", () => {
      const wide = (fields: TemplateField[]) => ({ fields, canvasWidth: 1440, canvasHeight: 600 });
      const fit = (fields: TemplateField[], value: string) =>
        measureProposal(wide(fields), { [fields[0].fieldKey]: value }, null, measure).fields[0].fit;
      // 100 from the left of 1440, so 100 from the right, as on a square.
      expect(fit([tag()], "x".repeat(59))).toBe("fits");
      expect(fit([tag()], "x".repeat(60))).toBe("overflows");
      // 200 from the top of 600, so 200 from the bottom: four lines make
      // 184 of that 200, and five make 224.
      expect(fit([quote()], words(12))).toBe("fits");
      expect(fit([quote()], words(15))).toBe("overflows");
    });

    it("reads the room with the kit's type styles, as the template paints with them", () => {
      // The kit's Tag style sets 20px where the field says 40: "Label"
      // shows a 98px plate. Centred on its own margin in a box that wide,
      // it has that and 5 of slack.
      const kit: BrandKit = {
        id: "k",
        companyId: "co-1",
        colors: [],
        guidelines: [],
        typeStyles: [{ key: "tag", name: "Tag", fontSizePx: 20 }],
      };
      const bound = centred({ x: 671, width: 98, typeStyleKey: "tag" });
      const s = schema([bound]);
      const fit = (value: string) => measureProposal(s, { tag: value }, kit, measure).fields[0];
      expect(fit("Label").fit).toBe("fits");
      const over = fit("Labels"); // 108
      expect(over.fit).toBe("overflows");
      expect(over.characterBudget).toBe(4);
      // Publish's check and the budget read the same room.
      const style = resolveFieldStyle(bound, kit);
      expect(fitsInContext(s, {}, kit, measure, bound, style, "Label", {})).toBe(true);
      expect(fitsInContext(s, {}, kit, measure, bound, style, "Labels", {})).toBe(false);
      expect(characterBudget(s, {}, kit, measure, bound, style, "Labels and more")).toBe(4);
    });

    it("sizes the slack to the font", () => {
      // At 80px the slack is 20: the plate shows 248 and may be 268.
      const big = centred({ fontSizePx: 80, x: 596, width: 248 });
      expect(looseFit([big], "mmmel", wideM).fit).toBe("fits"); // 260
      expect(looseFit([big], "Labels", wideM).fit).toBe("overflows"); // 288
      // At 20px it is 5: the plate shows 98 and may be 103.
      const small = centred({ fontSizePx: 20, x: 671, width: 98 });
      expect(looseFit([small], "Lamel", wideM).fit).toBe("fits"); // 102
      expect(looseFit([small], "mamel", wideM).fit).toBe("overflows"); // 106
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
