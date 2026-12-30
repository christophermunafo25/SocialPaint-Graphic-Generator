import { describe, expect, it } from "vitest";
import type { TemplateField } from "../types";
import type { LineMeasurer } from "../render/autoFit";
import { checkRows } from "./validate";

/** Deterministic fake glyphs, same convention as layout.test.ts and
 * measureProposal.test.ts: every character is half the font size wide, with
 * the size parsed straight out of the shorthand the engine composes. */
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
  lineHeight: 1,
  fontSizePx: 40,
  minFontSizePx: 18,
  ...over,
});

const schema = (fields: TemplateField[]) => ({
  fields,
  layoutGroups: undefined,
  canvasWidth: 1440,
  canvasHeight: 1440,
});

// With 20px glyphs at size 40 in a 400px box: 20 chars fit at the set size,
// 44 fit at the 18px floor.
const headline = (over: Partial<TemplateField> = {}) =>
  mkField({ fieldKey: "headline", label: "Headline", textSizing: "shrink", ...over });
const name = (over: Partial<TemplateField> = {}) =>
  mkField({ fieldKey: "name", label: "Name", ...over });

describe("checkRows", () => {
  it("passes a row with nothing wrong", () => {
    const out = checkRows(
      schema([name(), headline()]),
      null,
      [["Ada", "Short"]],
      ["name", "headline"],
      measure,
    );
    expect(out).toEqual([
      { index: 0, values: { name: "Ada", headline: "Short" }, problems: [], ok: true },
    ]);
  });

  it("reports a required field that is empty or whitespace", () => {
    const out = checkRows(
      schema([name({ required: true })]),
      null,
      [[""], ["   "], ["Ada"]],
      ["name"],
      measure,
    );
    expect(out.map((r) => r.ok)).toEqual([false, false, true]);
    expect(out[0].problems).toEqual([
      { kind: "missing_required", fieldKey: "name", label: "Name" },
    ]);
  });

  it("reports a required field the map never filled", () => {
    const out = checkRows(schema([name({ required: true })]), null, [["x"]], [null], measure);
    expect(out[0].problems[0].kind).toBe("missing_required");
  });

  it("reports maxLength with the actual and allowed counts", () => {
    const out = checkRows(schema([name({ maxLength: 5 })]), null, [["Augusta"]], ["name"], measure);
    expect(out[0].problems).toEqual([
      { kind: "too_long", fieldKey: "name", label: "Name", max: 5, actual: 7 },
    ]);
  });

  it("rewrites a select value to the canonical option when only the case differs", () => {
    const city = mkField({
      fieldKey: "city",
      label: "City",
      type: "select",
      options: ["Chicago", "New York"],
    });
    const out = checkRows(schema([city]), null, [["chicago"], [" NEW YORK "]], ["city"], measure);
    expect(out[0].ok).toBe(true);
    expect(out[0].values.city).toBe("Chicago");
    expect(out[1].values.city).toBe("New York");
  });

  it("reports a select value that is not an option", () => {
    const city = mkField({
      fieldKey: "city",
      label: "City",
      type: "select",
      options: ["Chicago", "New York"],
    });
    const out = checkRows(schema([city]), null, [["Boston"]], ["city"], measure);
    expect(out[0].problems).toEqual([
      { kind: "not_an_option", fieldKey: "city", label: "City", options: ["Chicago", "New York"] },
    ]);
  });

  it("reports an empty select as missing and never as a bad option", () => {
    // A dropdown is a form field, so it is required by construction; the
    // only problem an empty one raises is missing_required.
    const city = mkField({ fieldKey: "city", type: "select", options: ["Chicago"] });
    const out = checkRows(schema([city]), null, [[""]], ["city"], measure);
    expect(out[0].problems).toEqual([
      { kind: "missing_required", fieldKey: "city", label: "Field" },
    ]);
  });

  it("does not require a fixed field, and never sees an image at all", () => {
    // Bulk fill has no upload column; images are outside its field set.
    const fixed = mkField({ fieldKey: "footer", static: true, staticValue: "Acme" });
    const photo = mkField({ fieldKey: "photo", type: "image" });
    const out = checkRows(schema([fixed, photo]), null, [["", ""]], ["footer", "photo"], measure);
    expect(out[0].ok).toBe(true);
  });

  it("does not report a value that shrinks to fit", () => {
    const out = checkRows(schema([headline()]), null, [["x".repeat(30)]], ["headline"], measure);
    expect(out[0].ok).toBe(true);
  });

  it("reports overflow with the measured character budget", () => {
    const out = checkRows(schema([headline()]), null, [["x".repeat(60)]], ["headline"], measure);
    expect(out[0].ok).toBe(false);
    expect(out[0].problems).toHaveLength(1);
    const p = out[0].problems[0];
    expect(p.kind).toBe("overflows");
    expect(p).toMatchObject({ fieldKey: "headline", label: "Headline" });
    // 44 fit at the floor; the budget backs off by the repair margin.
    expect(p.kind === "overflows" && p.characterBudget).toBe(39);
  });

  it("measures text whose floor rounds above its set size where it is drawn", () => {
    // 17.8 with a floor of 18 is drawn at 17: 47 characters on one line, and
    // 42 once the budget backs off.
    const out = checkRows(
      schema([headline({ fontSizePx: 17.8 })]),
      null,
      [["x".repeat(47)], ["x".repeat(48)]],
      ["headline"],
      measure,
    );
    expect(out[0].ok).toBe(true);
    expect(out[1].problems).toEqual([
      { kind: "overflows", fieldKey: "headline", label: "Headline", characterBudget: 42 },
    ]);
  });

  it("collects every problem on a row rather than stopping at the first", () => {
    const out = checkRows(
      schema([name({ required: true }), headline({ maxLength: 10 })]),
      null,
      [["", "x".repeat(60)]],
      ["name", "headline"],
      measure,
    );
    expect(out[0].problems.map((p) => p.kind)).toEqual([
      "missing_required",
      "too_long",
      "overflows",
    ]);
  });

  it("keeps every input row, in order, with its index", () => {
    const out = checkRows(
      schema([name()]),
      null,
      [["Ada"], ["Grace"], ["Katherine"]],
      ["name"],
      measure,
    );
    expect(out.map((r) => r.index)).toEqual([0, 1, 2]);
  });

  // The Gate 2 worked example: a three-row CSV against a two-field schema
  // where row two overflows.
  it("worked example: three rows, two fields, row two overflows", () => {
    const rows = [
      ["Ada Lovelace", "Analytical engines"],
      ["Grace Hopper", "A compiler for every machine and a bug for every log book"],
      ["Katherine Johnson", "Orbital mechanics"],
    ];
    const out = checkRows(schema([name(), headline()]), null, rows, ["name", "headline"], measure);
    expect(out.map((r) => r.ok)).toEqual([true, false, true]);
    expect(out[1].problems).toEqual([
      { kind: "overflows", fieldKey: "headline", label: "Headline", characterBudget: 39 },
    ]);
  });
});

describe("checkRows — the look column", () => {
  const variants = [
    { id: "v-green", name: "Green", isDefault: true, overrides: {} },
    { id: "v-blue", name: "Dark / Blue", overrides: {} },
  ];
  const withLooks = { ...schema([name()]), variants };

  it("resolves the named look case-insensitively", () => {
    const out = checkRows(withLooks, null, [["Ada", "dark / blue"]], ["name", "$variant"], measure);
    expect(out[0].variantId).toBe("v-blue");
    expect(out[0].notes).toBeUndefined();
    expect(out[0].ok).toBe(true);
    expect(out[0].values).toEqual({ name: "Ada" });
  });

  it("falls back to the default with a note, never a problem", () => {
    const out = checkRows(withLooks, null, [["Ada", "Purple"]], ["name", "$variant"], measure);
    expect(out[0].variantId).toBe("v-green");
    expect(out[0].ok).toBe(true);
    expect(out[0].notes).toEqual([
      'No variation called "Purple" on this template, so this row uses Green.',
    ]);
  });

  it("uses the default silently when the cell or the column is missing", () => {
    expect(
      checkRows(withLooks, null, [["Ada", ""]], ["name", "$variant"], measure)[0],
    ).toMatchObject({ variantId: "v-green" });
    const noColumn = checkRows(withLooks, null, [["Ada"]], ["name"], measure)[0];
    expect(noColumn.variantId).toBe("v-green");
    expect(noColumn.notes).toBeUndefined();
  });

  it("sets nothing on a single-variant template", () => {
    const out = checkRows(
      schema([name()]),
      null,
      [["Ada", "Green"]],
      ["name", "$variant"],
      measure,
    );
    expect(out[0].variantId).toBeUndefined();
    expect(out[0].values).toEqual({ name: "Ada" });
  });
});

describe("checkRows — stacks", () => {
  it("accepts a longer first pill that pushes its neighbour along a row", () => {
    // CJ's row: two plated pills in a horizontal stack, 12px apart. "Part
    // time contractor" outgrows its 208px pill, and the stack pushes the
    // second one along instead.
    const pill = (over: Partial<TemplateField>) =>
      mkField({
        y: 107,
        height: 54,
        fontSizePx: 32,
        lineHeight: 1.25,
        textSizing: "shrink",
        align: "center",
        plateColor: "#F2F3F0",
        platePaddingY: 16,
        ...over,
      });
    const type = pill({ fieldKey: "type", label: "Type", x: 123, width: 208, platePaddingX: 32 });
    const where = pill({
      fieldKey: "where",
      label: "Where",
      x: 343,
      width: 290,
      platePaddingX: 33,
    });
    const stacked = {
      fields: [type, where],
      layoutGroups: [
        {
          id: "row",
          name: "Row",
          mode: "stack" as const,
          direction: "horizontal" as const,
          gap: 12,
          anchor: "start" as const,
          align: "start" as const,
          x: 123,
          y: 98,
          crossSize: 72,
          children: ["type", "where"],
        },
      ],
      canvasWidth: 953,
      canvasHeight: 267,
    };
    const loose = { ...stacked, layoutGroups: undefined };
    const rowOf = (s: typeof stacked | typeof loose, first: string) =>
      checkRows(s, null, [[first, "Chicago/Remote"]], ["type", "where"], measure)[0];
    const problemsOf = (s: typeof stacked | typeof loose, first: string) =>
      rowOf(s, first).problems.map((p) => p.kind);
    expect(problemsOf(stacked, "Part time contractor")).toEqual([]);
    // 28 characters need a 512px plate, and the row still ends at 937 of 953.
    expect(problemsOf(stacked, "Part time contractor, nights")).toEqual([]);
    // Outside a stack the pill is held to the room it has. Centred, with
    // the second pill beside it, that is its own 208px: "Full Time" paints
    // exactly that, and "Part time contractor" would paint 384 wide over
    // the second pill. The row is refused with the budget of that room.
    expect(problemsOf(loose, "Full Time")).toEqual([]);
    expect(rowOf(loose, "Part time contractor").problems).toEqual([
      { kind: "overflows", fieldKey: "type", label: "Type", characterBudget: 9 },
    ]);
  });
});

describe("checkRows — a joined line", () => {
  // Title and Organization fill one line, "Title, Organization".
  const role = (over: Partial<TemplateField> = {}) =>
    mkField({
      fieldKey: "role",
      label: "Role",
      textSizing: "shrink",
      width: 4000,
      entries: [
        { key: "title", label: "Title" },
        { key: "organization", label: "Organization", optional: true },
      ],
      ...over,
    });
  const check = (field: TemplateField, row: string[]) =>
    checkRows(schema([field]), null, [row], ["title", "organization"], measure)[0];

  it("fills a value per entry and requires only the required entries", () => {
    expect(check(role(), ["CEO", ""])).toMatchObject({
      ok: true,
      values: { title: "CEO", organization: "" },
    });
    expect(check(role(), ["", "Acme"]).problems).toEqual([
      { kind: "missing_required", fieldKey: "title", label: "Title" },
    ]);
  });

  it("holds the entries together to the line's limit, joiner included", () => {
    const limited = role({ maxLength: 20 });
    expect(check(limited, ["Founder", "Acme Studio"]).ok).toBe(true); // 20
    expect(check(limited, ["Founder", "Acme Studios"]).problems).toEqual([
      {
        kind: "too_long",
        fieldKey: "role",
        label: "Title and Organization",
        max: 20,
        actual: 21,
        together: true,
      },
    ]);
  });

  it("measures the joined line and names its entries when it overflows", () => {
    const narrow = role({ width: 400 });
    expect(
      check(narrow, ["Chief executive officer", "Acme Corporation International"]).problems,
    ).toMatchObject([{ kind: "overflows", fieldKey: "role", label: "Title and Organization" }]);
  });
});
