import { describe, expect, it } from "vitest";
import type { ExtractionResult } from "./extract.ts";
import {
  AutobuildValidationError,
  joinedLineProblems,
  renameLineEntries,
  validateProposal,
  type ModelProposal,
  type ProposedField,
} from "./autobuildValidate.ts";

const element = (
  sourceId: string,
  kind: "text" | "image" | "shape" = "text",
  extra: Partial<ExtractionResult["elements"][number]> = {},
) => ({
  sourceId,
  kind,
  x: 100,
  y: 200,
  width: 800,
  height: 120,
  ...extra,
});

const extraction = (elements: ExtractionResult["elements"]): ExtractionResult => ({
  backgroundUrl: "https://example.test/bg.png",
  canvasWidth: 1440,
  canvasHeight: 1440,
  elements,
  warnings: [],
});

const field = (overrides: Partial<ProposedField>): ProposedField => ({
  sourceId: "1:10",
  label: "Headline",
  fieldKey: "headline",
  type: "text",
  ...overrides,
});

const proposal = (
  fields: ProposedField[],
  template: Partial<ModelProposal["template"]> = {},
): ModelProposal => ({
  fields,
  template: {
    name: "Work anniversary post",
    description: "Celebrate a milestone.",
    category: "Celebrations",
    tags: ["anniversary"],
    captionTemplate: "Congrats {headline}!",
    ...template,
  },
  rationale: [],
});

const brand = {
  typeStyleKeys: ["heading", "body"],
  colors: [
    { key: "primary", hex: "#2F3B4C" },
    { key: "text", hex: "#1A1F26" },
  ],
};

describe("proposals must reference real elements", () => {
  it("drops a proposal whose sourceId is absent from the extraction", () => {
    const out = validateProposal(
      proposal([field({}), field({ sourceId: "9:99", label: "Ghost", fieldKey: "ghost" })]),
      extraction([element("1:10")]),
      brand,
      "figma",
    );
    expect(out.fields.map((f) => f.fieldKey)).toEqual(["headline"]);
    expect(out.warnings.some((w) => w.includes("9:99"))).toBe(true);
  });

  it("drops a second claim on the same element", () => {
    const out = validateProposal(
      proposal([field({}), field({ label: "Again", fieldKey: "again" })]),
      extraction([element("1:10")]),
      brand,
      "figma",
    );
    expect(out.fields.filter((f) => f.sourceNodeId === "1:10")).toHaveLength(1);
  });
});

describe("fieldKey discipline", () => {
  it("re-slugs a duplicate fieldKey instead of dropping the field", () => {
    const out = validateProposal(
      proposal([field({}), field({ sourceId: "1:11", label: "Subtitle", fieldKey: "headline" })]),
      extraction([element("1:10"), element("1:11")]),
      brand,
      "figma",
    );
    const keys = out.fields.map((f) => f.fieldKey);
    expect(keys[0]).toBe("headline");
    expect(keys[1]).not.toBe("headline");
    expect(keys[1]).toMatch(/^[a-z][a-z0-9_]{0,39}$/);
  });

  it("re-slugs invalid characters", () => {
    const out = validateProposal(
      proposal([field({ fieldKey: "Head Line!!" })]),
      extraction([element("1:10")]),
      brand,
      "figma",
    );
    expect(out.fields[0].fieldKey).toMatch(/^[a-z][a-z0-9_]{0,39}$/);
    expect(out.warnings.some((w) => w.includes("re-slugged"))).toBe(true);
  });
});

describe("brand bindings are dropped when unknown", () => {
  it("unbinds an unknown typeStyleKey", () => {
    const out = validateProposal(
      proposal([field({ typeStyleKey: "display" })]),
      extraction([element("1:10")]),
      brand,
      "figma",
    );
    expect(out.fields[0].typeStyleKey).toBeUndefined();
    expect(out.warnings.some((w) => w.includes("display"))).toBe(true);
  });

  it("keeps a known typeStyleKey", () => {
    const out = validateProposal(
      proposal([field({ typeStyleKey: "heading" })]),
      extraction([element("1:10")]),
      brand,
      "figma",
    );
    expect(out.fields[0].typeStyleKey).toBe("heading");
  });

  it("drops an unknown colorKey but keeps the extracted colorHex", () => {
    const out = validateProposal(
      proposal([field({ colorKey: "neon" })]),
      extraction([element("1:10", "text", { colorHex: "#003B71" })]),
      brand,
      "figma",
    );
    expect(out.fields[0].colorHex).toBe("#003B71");
  });

  it("copies a known palette key's hex onto the field — no binding survives", () => {
    const out = validateProposal(
      proposal([field({ colorKey: "primary" })]),
      extraction([element("1:10", "text", { colorHex: "#003B71" })]),
      brand,
      "figma",
    );
    expect(out.fields[0].colorHex).toBe("#2F3B4C");
    expect("colorKey" in out.fields[0]).toBe(false);
  });
});

describe("caption merge tags", () => {
  it("strips a dangling tag with a warning", () => {
    const out = validateProposal(
      proposal([field({})], { captionTemplate: "Meet {headline} at {venue} today" }),
      extraction([element("1:10")]),
      brand,
      "figma",
    );
    expect(out.template.captionTemplate).toBe("Meet {headline} at today");
    expect(out.warnings).toContain(
      "Caption tag {venue} doesn't match any field, so it was removed.",
    );
  });

  it("holds the caption to the house copy rules", () => {
    // Emoji and the dash are escapes: the repository holds no emoji.
    const out = validateProposal(
      proposal([field({})], {
        captionTemplate: "Congrats {headline}! \u{1F389} Proud of you \u{2014} always",
      }),
      extraction([element("1:10")]),
      brand,
      "figma",
    );
    expect(out.template.captionTemplate).toBe("Congrats {headline}. Proud of you, always");
  });
});

describe("hard failures", () => {
  it("zero surviving fields throws, never succeeds", () => {
    expect(() =>
      validateProposal(proposal([field({ sourceId: "9:99" })]), extraction([]), brand, "figma"),
    ).toThrow(AutobuildValidationError);
  });
});

describe("geometry is the extractor's, never the model's", () => {
  it("copies geometry and typography verbatim from the extraction", () => {
    const out = validateProposal(
      // The model has no channel to send geometry on this path — a box is ignored.
      proposal([field({ box: { x: 1, y: 2, width: 3, height: 4 } })]),
      extraction([
        element("1:10", "text", {
          rotation: 8.37,
          fontFamily: "Inter",
          fontWeight: 700,
          fontSizePx: 46.18,
          colorHex: "#003B71",
          align: "center",
          lineHeight: 1.4,
        }),
      ]),
      brand,
      "figma",
    );
    const f = out.fields[0];
    expect([f.x, f.y, f.width, f.height]).toEqual([100, 200, 800, 120]);
    expect(f.rotation).toBe(8.37);
    expect(f.fontSizePx).toBe(46.18);
    expect(f.fontWeight).toBe(700);
    expect(f.colorHex).toBe("#003B71");
    expect(f.align).toBe("center");
  });
});

describe("the image path clamps hard", () => {
  const imgExtraction = extraction([]);

  it("clamps out-of-bounds boxes into the canvas", () => {
    const out = validateProposal(
      proposal([field({ sourceId: undefined, box: { x: -50, y: 1400, width: 600, height: 300 } })]),
      imgExtraction,
      brand,
      "image",
    );
    const f = out.fields[0];
    expect(f.x).toBe(0);
    expect(f.y).toBe(1400);
    expect(f.height).toBe(40); // clipped to the canvas edge
  });

  it("drops boxes under 8px on either axis", () => {
    expect(() =>
      validateProposal(
        proposal([field({ sourceId: undefined, box: { x: 10, y: 10, width: 4, height: 200 } })]),
        imgExtraction,
        brand,
        "image",
      ),
    ).toThrow(AutobuildValidationError); // it was the only field → zero survivors
  });

  it("drops boxes over 90% of the canvas area", () => {
    const out = validateProposal(
      proposal([
        field({ sourceId: undefined, box: { x: 0, y: 0, width: 1440, height: 1400 } }),
        field({
          sourceId: undefined,
          label: "Name",
          fieldKey: "name",
          box: { x: 10, y: 10, width: 400, height: 60 },
        }),
      ]),
      imgExtraction,
      brand,
      "image",
    );
    expect(out.fields).toHaveLength(1);
    expect(out.fields[0].fieldKey).toBe("name");
    expect(out.warnings.some((w) => w.includes("90%"))).toBe(true);
  });
});

describe("coverage — nothing the extractor found goes missing", () => {
  it("imports an unclaimed element as Fixed rather than losing it", () => {
    const out = validateProposal(
      proposal([field({})]),
      extraction([element("1:10"), element("1:11", "text", { text: "Legal disclaimer" })]),
      brand,
      "figma",
    );
    const synthesized = out.fields.find((f) => f.sourceNodeId === "1:11");
    expect(synthesized).toBeDefined();
    expect(synthesized!.static).toBe(true);
    expect(synthesized!.staticValue).toBe("Legal disclaimer");
  });

  it("lands an unclaimed Figma shape as a Fixed shape field, styling intact", () => {
    const out = validateProposal(
      proposal([field({})]),
      extraction([
        element("1:10"),
        element("1:12", "shape", {
          label: "Pill",
          shape: "rect",
          colorHex: "#082E17",
          cornerRadius: { tl: 999, tr: 999, br: 999, bl: 999 },
        }),
      ]),
      brand,
      "figma",
    );
    const pill = out.fields.find((f) => f.sourceNodeId === "1:12");
    expect(pill).toMatchObject({
      type: "shape",
      shape: "rect",
      label: "Pill",
      colorHex: "#082E17",
      cornerRadius: { tl: 999, tr: 999, br: 999, bl: 999 },
      static: true,
    });
    // Shapes were never proposal candidates — landing them is not a warning.
    expect(out.warnings.some((w) => w.includes("Pill"))).toBe(false);
  });

  it("paints a plate under editable text on a flat export when asked", () => {
    const box = { x: 100, y: 200, width: 800, height: 120 };
    const out = validateProposal(
      proposal([
        field({ sourceId: undefined, box, plateHex: "#ff9e18" }),
        field({
          sourceId: undefined,
          box,
          label: "Tagline",
          fieldKey: "tagline",
          static: true,
          plateHex: "#ff9e18",
        }),
        field({
          sourceId: undefined,
          box,
          label: "Photo",
          fieldKey: "photo",
          type: "image",
          plateHex: "#ff9e18",
        }),
      ]),
      extraction([]),
      brand,
      "image",
      { platesBehindText: true },
    );
    expect(out.fields.map((f) => f.fieldKey)).toEqual([
      "headline_plate",
      "headline",
      "tagline",
      "photo",
    ]);
    const plate = out.fields[0];
    expect(plate).toMatchObject({
      type: "shape",
      shape: "rect",
      static: true,
      colorHex: "#FF9E18",
      label: "Headline plate",
      ...box,
    });
    expect(out.warnings.some((w) => w.includes("plate"))).toBe(false);
  });

  it("adds no plate when the option is off, even if the model proposed a colour", () => {
    const box = { x: 100, y: 200, width: 800, height: 120 };
    const out = validateProposal(
      proposal([field({ sourceId: undefined, box, plateHex: "#ff9e18" })]),
      extraction([]),
      brand,
      "image",
    );
    expect(out.fields.map((f) => f.type)).toEqual(["text"]);
    expect(out.warnings.some((w) => w.includes("plate"))).toBe(false);
  });

  it("drops a non-hex plate colour with a warning and counts missing ones once", () => {
    const box = { x: 100, y: 200, width: 800, height: 120 };
    const out = validateProposal(
      proposal([
        field({ sourceId: undefined, box, plateHex: "orange" }),
        field({ sourceId: undefined, box, label: "Date", fieldKey: "date" }),
        field({ sourceId: undefined, box, label: "Venue", fieldKey: "venue" }),
      ]),
      extraction([]),
      brand,
      "image",
      { platesBehindText: true },
    );
    expect(out.fields.filter((f) => f.type === "shape")).toHaveLength(0);
    expect(out.warnings.some((w) => w.includes("not a hex value"))).toBe(true);
    expect(
      out.warnings.filter((w) => w.includes("2 editable text fields came without a plate")),
    ).toHaveLength(1);
  });

  it("still keeps Canva shapes baked in the artwork (no recompose there)", () => {
    const out = validateProposal(
      proposal([field({})]),
      extraction([element("1:10"), element("1:12", "shape")]),
      brand,
      "canva",
    );
    expect(out.fields.some((f) => f.sourceNodeId === "1:12")).toBe(false);
  });
});

describe("select and static rules", () => {
  it("select needs 1-12 options; empty demotes to text", () => {
    const out = validateProposal(
      proposal([field({ type: "select", options: [] })]),
      extraction([element("1:10")]),
      brand,
      "figma",
    );
    expect(out.fields[0].type).toBe("text");
  });

  it("caps select options at 12", () => {
    const out = validateProposal(
      proposal([
        field({ type: "select", options: Array.from({ length: 20 }, (_, i) => `Opt ${i}`) }),
      ]),
      extraction([element("1:10")]),
      brand,
      "figma",
    );
    expect(out.fields[0].options).toHaveLength(12);
  });

  it("a Fixed text field bakes the source text and drops member-input props", () => {
    const out = validateProposal(
      proposal([field({ static: true, placeholder: "unused" })]),
      extraction([element("1:10", "text", { text: "SocialPaint" })]),
      brand,
      "figma",
    );
    const f = out.fields[0];
    expect(f.static).toBe(true);
    expect(f.staticValue).toBe("SocialPaint");
    expect(f).not.toHaveProperty("required");
    expect(f.maxLength).toBeUndefined();
    expect(f.placeholder).toBeUndefined();
  });

  it("takes no character limit from the model: the browser measures it", () => {
    const out = validateProposal(
      proposal([{ ...field({}), maxLength: 40 } as ProposedField]),
      extraction([element("1:10")]),
      brand,
      "figma",
    );
    expect(out.fields[0].maxLength).toBeUndefined();
  });
});

describe("text lands as Shrink at a 75% floor", () => {
  it("gives proposed and unclaimed text a relative floor, and images none", () => {
    const out = validateProposal(
      proposal([
        field({}),
        field({ sourceId: "1:11", label: "Photo", fieldKey: "photo", type: "image" }),
      ]),
      extraction([
        element("1:10"),
        element("1:11", "image"),
        element("1:12", "text", { text: "Fine print" }),
      ]),
      brand,
      "figma",
    );
    const byKey = new Map(out.fields.map((f) => [f.fieldKey, f]));
    expect(byKey.get("headline")).toMatchObject({ textSizing: "shrink" });
    expect(byKey.get("headline")?.minFontScale).toBeUndefined();
    expect(byKey.get("photo")?.minFontScale).toBeUndefined();
    const unclaimed = out.fields.find((f) => f.staticValue === "Fine print");
    expect(unclaimed).toMatchObject({ static: true, textSizing: "shrink" });
    expect(unclaimed?.minFontScale).toBeUndefined();
  });
});

describe("a joined line", () => {
  const line = {
    fieldKey: "role",
    entries: [
      { key: "title", label: "Title" },
      { key: "organization", label: "Organization" },
    ],
  };
  const JOINER = "the joiner has to be 1 to 5 characters on one line.";

  it("holds together with two or more named entries a merge tag can use", () => {
    expect(joinedLineProblems(line, new Set(["name"]))).toEqual([]);
    expect(joinedLineProblems({ ...line, joiner: " · " }, new Set())).toEqual([]);
  });

  it("needs two or more entries", () => {
    const one = { ...line, entries: [line.entries[0]] };
    expect(joinedLineProblems(one, new Set())).toEqual([
      "a joined line needs two or more entries.",
    ]);
    expect(joinedLineProblems({ fieldKey: "role" }, new Set())).toEqual([
      "a joined line needs two or more entries.",
    ]);
  });

  it("names each entry and keys it for a merge tag", () => {
    const entries = [
      { key: "title", label: "  " },
      { key: "Org", label: "x".repeat(61) },
    ];
    expect(joinedLineProblems({ ...line, entries }, new Set())).toEqual([
      "an entry needs a name of 1 to 60 characters.",
      "an entry needs a name of 1 to 60 characters.",
      'entry key "Org" can\'t be a merge tag.',
    ]);
  });

  it("keeps entry keys apart from each other, its own line and every other key", () => {
    const entries = [
      { key: "role", label: "Role" },
      { key: "name", label: "Name" },
      { key: "city", label: "City" },
      { key: "city", label: "Town" },
    ];
    expect(joinedLineProblems({ ...line, entries }, new Set(["name"]))).toEqual([
      'entry key "role" is taken.',
      'entry key "name" is taken.',
      'entry key "city" is taken.',
    ]);
  });

  it("takes a short joiner on one line", () => {
    for (const joiner of ["", " and also ", ",\n", 5]) {
      expect(joinedLineProblems({ ...line, joiner }, new Set())).toEqual([JOINER]);
    }
  });
});

describe("renaming a joined line's entries", () => {
  const entries = [
    { key: "title", label: "Title", placeholder: "Title" },
    { key: "organization", label: "Organization", placeholder: "Organization", optional: true },
  ];

  it("takes names and keys that pass, and keeps the rest of each entry", () => {
    const taken = new Set(["role"]);
    const renamed = renameLineEntries(
      [
        { label: " Job title ", key: "job_title" },
        { label: "Company", key: "company" },
      ],
      entries,
      taken,
    );
    expect(renamed).toEqual([
      { key: "job_title", label: "Job title", placeholder: "Title" },
      { key: "company", label: "Company", placeholder: "Organization", optional: true },
    ]);
    expect([...taken]).toEqual(["role", "job_title", "company"]);
  });

  it("keeps an entry's own name or key where the answer's can't be used", () => {
    const renamed = renameLineEntries(
      [
        { label: "", key: "Job Title" },
        { label: "Company", key: "role" },
      ],
      entries,
      new Set(["role"]),
    );
    expect(renamed.map((e) => [e.label, e.key])).toEqual([
      ["Title", "title"],
      ["Company", "organization"],
    ]);
  });

  it("makes a key afresh from the name when the entry's own is taken too", () => {
    const renamed = renameLineEntries(undefined, entries, new Set(["title", "organization"]));
    expect(renamed.map((e) => e.key)).toEqual(["title_2", "organization_2"]);
  });

  it("keeps an entry's own name where the model's runs past 60 characters", () => {
    const [first, second] = renameLineEntries(
      [
        { label: `${"x".repeat(59)} tail`, key: "a" },
        { label: "y".repeat(60), key: "b" },
      ],
      entries,
      new Set(),
    );
    expect(first.label).toBe("Title");
    expect(second.label).toBe("y".repeat(60));
  });

  it("reads none of an answer that adds, drops or isn't a list", () => {
    const three = [
      { label: "A", key: "a" },
      { label: "B", key: "b" },
      { label: "C", key: "c" },
    ];
    for (const raw of [[{ label: "Only", key: "only" }], three, "Title", null]) {
      expect(renameLineEntries(raw, entries, new Set())).toEqual(entries);
    }
  });
});
