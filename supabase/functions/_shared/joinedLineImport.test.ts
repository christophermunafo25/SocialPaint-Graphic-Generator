// Joined lines from Figma: a row of text layers that reads as one line of
// copy lands as one text field with an entry per part, and any other row
// imports exactly as before.
import { describe, expect, it } from "vitest";
import { FRAME_X, at, canvas, row, text } from "./autoLayoutFixtures.ts";
import type { FigmaNode, SuggestedField } from "./extract.ts";
import { decomposeFrame, type LayerNode } from "./figmaLayers.ts";
import { claimedIdsOf, importFrame } from "./importFrame.ts";
import { speakingPerson } from "./joinedLineFixtures.ts";

const bySource = (fields: SuggestedField[], id: string) =>
  fields.find((f) => f.sourceNodeId === id)!;

/** One line of copy as wide as itself, set like the fixtures' text (Inter
 * Tight 32/40), on the row's line at y 100. */
const part = (
  id: string,
  name: string,
  copy: string,
  x: number,
  width: number,
  props: Partial<FigmaNode> = {},
): FigmaNode => ({
  ...text(id, copy, x, 100, width, 40, "WIDTH_AND_HEIGHT"),
  name,
  ...props,
});

/** "Title", then its comma touching it, then "Organization" 8 to the right:
 * CJ's Role row at the fixtures' size. */
const roleParts = (): FigmaNode[] => [
  part("3:1", "Title", "Title", 100, 70),
  part("3:2", "Comma", ",", 170, 8),
  part("3:3", "Organization", "Organization", 186, 190),
];

/** A frame holding one row of `parts`, 276 wide at (100, 100). */
const frameWith = (parts: FigmaNode[], props: Partial<FigmaNode> = {}) =>
  canvas([{ ...row("2:1", parts, [100, 100, 276, 40], props), name: "Role" }]);

/** The same layers moved `dx` to the right. */
const shifted = (parts: FigmaNode[], dx: number): FigmaNode[] =>
  parts.map((p) => ({
    ...p,
    absoluteBoundingBox: { ...p.absoluteBoundingBox!, x: p.absoluteBoundingBox!.x + dx },
  }));

/** The text an import lands, field by field. */
const copies = (frame: FigmaNode) =>
  importFrame(frame)
    .fields.filter((f) => f.type === "text" || f.type === "multiline")
    .map((f) => f.staticValue);

describe("CJ's speaking frame", () => {
  it("lands Role as one line of Title and Organization, joined by its comma", () => {
    const { fields } = importFrame(speakingPerson());
    const role = bySource(fields, "318:6824");
    expect(role).toMatchObject({
      label: "Role",
      fieldKey: "role",
      type: "text",
      static: true,
      staticValue: "Title, Organization",
      placeholder: "Title, Organization",
      entries: [
        { key: "title", label: "Title", placeholder: "Title" },
        { key: "organization", label: "Organization", placeholder: "Organization" },
      ],
      // Across the row's full width, centered as the row centers its copy.
      x: 72,
      width: 936,
      align: "center",
      fontFamily: "Instrument Sans",
      fontWeight: 500,
      fontSizePx: 40,
      letterSpacingPx: -0.2,
      colorHex: "#9DB7CF",
    });
    // ", " is the default, saved as no joiner at all.
    expect(role.joiner).toBeUndefined();
    // Nothing is left of the parts or the comma.
    for (const id of ["318:6825", "329:7485", "318:6826", "351:7939"]) {
      expect(fields.some((f) => f.sourceNodeId === id)).toBe(false);
    }
  });

  it("lands Name as one line joined by a space", () => {
    const name = bySource(importFrame(speakingPerson()).fields, "318:6821");
    expect(name).toMatchObject({
      label: "Name",
      fieldKey: "name",
      staticValue: "First Name Last Name",
      joiner: " ",
      entries: [
        { key: "first_name", label: "First name", placeholder: "First Name" },
        { key: "last_name", label: "Last name", placeholder: "Last Name" },
      ],
      x: 72,
      width: 936,
      align: "center",
      fontFamily: "Bai Jamjuree",
      fontSizePx: 56,
    });
  });

  it("sits each line where its first part sat, and re-places it from that part's cap trim", () => {
    const { fields, capTrim, lines } = importFrame(speakingPerson());
    const name = bySource(fields, "318:6821");
    const role = bySource(fields, "318:6824");
    // The trimmed boxes (39 and 29 tall) grown back to whole lines.
    expect([name.y, name.height]).toEqual([1133.5, 56]);
    expect([role.y, role.height]).toEqual([1194.5, 52]);
    expect(capTrim).toEqual([
      { fieldId: name.id, capHeight: 39 },
      { fieldId: role.id, capHeight: 29 },
    ]);
    expect(lines).toEqual([
      {
        fieldId: name.id,
        nodeIds: ["318:6821", "318:6822", "318:6823"],
        capNodeId: "318:6822",
      },
      {
        fieldId: role.id,
        nodeIds: ["318:6824", "351:7939", "318:6825", "329:7485", "318:6826"],
        capNodeId: "318:6825",
      },
    ]);
  });

  it("keeps Person as a column of the two lines, with nothing left to say about wrapping", () => {
    const { groups, warnings } = importFrame(speakingPerson());
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      sourceNodeId: "318:6820",
      direction: "vertical",
      children: [{ nodeId: "318:6821" }, { nodeId: "318:6824" }],
    });
    expect(warnings).toEqual([]);
  });

  it("reads a pasted Role layer as the same line, claiming every layer in it", () => {
    const person = speakingPerson().children![0];
    const pasted = person.children!.find((n) => n.id === "318:6824")!;
    const { fields, lines } = importFrame(pasted, "elements");
    expect(fields).toHaveLength(1);
    expect(fields[0]).toMatchObject({ staticValue: "Title, Organization", x: 0, width: 936 });
    expect(lines[0].nodeIds).toEqual(["318:6824", "351:7939", "318:6825", "329:7485", "318:6826"]);
  });

  it("leaves nothing of a pasted line for the decomposition to draw again", () => {
    const person = speakingPerson().children![0];
    const pasted = person.children!.find((n) => n.id === "318:6824")!;
    const { fields, lines } = importFrame(pasted, "elements");
    const pieces = (claimed: string[]) =>
      decomposeFrame(pasted as unknown as LayerNode, claimed).units;
    expect(pieces(claimedIdsOf(fields, lines))).toEqual([]);
    // The line's own layer alone would leave its parts to be drawn twice.
    expect(pieces(fields.map((f) => f.sourceNodeId)).length).toBeGreaterThan(0);
  });
});

describe("what reads as a line", () => {
  it("joins parts that touch a separator and sit a space apart", () => {
    expect(copies(frameWith(roleParts()))).toEqual(["Title, Organization"]);
  });

  it("joins parts with no separator by a space", () => {
    const parts = [part("3:1", "First", "Ada", 100, 60), part("3:2", "Last", "Lovelace", 172, 140)];
    const [line] = importFrame(frameWith(parts)).fields;
    expect(line).toMatchObject({ staticValue: "Ada Lovelace", joiner: " " });
  });

  it("keeps a separator with spaces on both sides, as Figma spaces it", () => {
    const parts = [
      part("3:1", "Date", "April 14", 100, 90),
      part("3:2", "Dot", "·", 200, 6),
      part("3:3", "City", "Washington", 216, 160),
    ];
    const [line] = importFrame(frameWith(parts)).fields;
    expect(line).toMatchObject({ staticValue: "April 14 · Washington", joiner: " · " });
  });

  it("aligns the line as the row packs its copy, across the row's width", () => {
    const fixed = { layoutSizingHorizontal: "FIXED" };
    for (const [packed, align] of [
      ["MIN", "left"],
      ["CENTER", "center"],
      ["MAX", "right"],
    ] as const) {
      const [line] = importFrame(
        frameWith(roleParts(), { ...fixed, primaryAxisAlignItems: packed }),
      ).fields;
      expect([line.align, line.x, line.width]).toEqual([align, 100, 276]);
    }
  });

  it("aligns a row as wide as its copy to the edge its column grows it from", () => {
    for (const [cross, align, rowX] of [
      ["MIN", "left", 60],
      ["CENTER", "center", 122],
      ["MAX", "right", 184],
    ] as const) {
      const column: FigmaNode = {
        id: "1:5",
        name: "Column",
        type: "FRAME",
        fills: [],
        layoutMode: "VERTICAL",
        primaryAxisAlignItems: "MIN",
        counterAxisAlignItems: cross,
        layoutSizingHorizontal: "FIXED",
        layoutSizingVertical: "HUG",
        ...at(60, 100, 400, 40),
        effects: [],
        children: [
          {
            ...row("2:1", shifted(roleParts(), rowX - 100), [rowX, 100, 276, 40]),
            name: "Role",
          },
        ],
      };
      const [line] = importFrame(canvas([column])).fields;
      expect([line.align, line.x, line.width]).toEqual([align, rowX, 276]);
    }
  });

  it("passes over a hidden layer", () => {
    const parts = roleParts();
    parts.splice(2, 0, {
      id: "3:9",
      name: "Dot",
      type: "ELLIPSE",
      visible: false,
      ...at(178, 116, 6, 6),
    });
    expect(copies(frameWith(parts))).toEqual(["Title, Organization"]);
  });

  it("names a row Figma named for itself after its entries", () => {
    const [line] = importFrame(
      canvas([{ ...row("2:1", roleParts(), [100, 100, 276, 40]), name: "Frame 427" }]),
    ).fields;
    expect([line.label, line.fieldKey]).toEqual([
      "Title and Organization",
      "title_and_organization",
    ]);
  });

  it("reads the row's width inside its padding", () => {
    const parts = roleParts().map((p) => ({
      ...p,
      ...at(p.absoluteBoundingBox!.x - FRAME_X + 10, 100, p.absoluteBoundingBox!.width, 40),
    }));
    const frame = canvas([
      row("2:1", parts, [100, 100, 296, 40], { paddingLeft: 10, paddingRight: 10 }),
    ]);
    const [line] = importFrame(frame).fields;
    expect([line.x, line.width]).toEqual([110, 276]);
  });

  it("numbers parts that share a name, and names a keyed part by its role", () => {
    const parts = [
      part("3:1", "Name", "Ada", 100, 60),
      part("3:2", "Name", "Lovelace", 172, 140),
      part("3:3", "Comma", ",", 312, 8),
      part("3:4", "job-title · text", "Analyst", 332, 120),
    ];
    const [line] = importFrame(canvas([row("2:1", parts, [100, 100, 352, 40])])).fields;
    // Two different joins: a space, then a comma. Not a line.
    expect(line.entries).toBeUndefined();

    const same = [
      part("3:1", "Name", "Ada", 100, 60),
      part("3:2", "Name", "Lovelace", 172, 140),
      part("3:4", "job-title · text", "Analyst", 324, 120),
    ];
    const [named] = importFrame(canvas([row("2:1", same, [100, 100, 344, 40])])).fields;
    expect(named.entries!.map((e) => [e.label, e.key])).toEqual([
      ["Name 1", "name_1"],
      ["Name 2", "name_2"],
      ["Job title", "job_title"],
    ]);
  });
});

describe("what imports as layers, exactly as before", () => {
  const asLayers = ["Title", ",", "Organization"];

  it("parts set further apart than a space", () => {
    const parts = roleParts();
    parts[2] = part("3:3", "Organization", "Organization", 206, 190);
    expect(copies(frameWith(parts))).toEqual(asLayers);
  });

  it("parts that touch with nothing between them", () => {
    const parts = [part("3:1", "Pre", "Pre", 100, 60), part("3:2", "Fix", "fix", 160, 50)];
    expect(copies(frameWith(parts))).toEqual(["Pre", "fix"]);
  });

  it("a part in another look", () => {
    const parts = roleParts();
    parts[2] = { ...parts[2], style: { ...parts[2].style, fontWeight: 700 } };
    expect(copies(frameWith(parts))).toEqual(asLayers);
  });

  it("parts on different lines", () => {
    const parts = roleParts();
    parts[2] = part("3:3", "Organization", "Organization", 186, 190, at(186, 104, 190, 40));
    expect(copies(frameWith(parts))).toEqual(asLayers);
  });

  it("a separator first, last or twice", () => {
    const comma = (id: string, x: number) => part(id, "Comma", ",", x, 8);
    const first = [comma("3:0", 92), ...roleParts()];
    const last = [part("3:1", "Title", "Title", 100, 70), comma("3:2", 170)];
    const twice = [
      part("3:1", "Title", "Title", 100, 70),
      comma("3:2", 170),
      comma("3:4", 178),
      part("3:3", "Organization", "Organization", 194, 190),
    ];
    expect(copies(frameWith(first))).toEqual([",", ...asLayers]);
    expect(copies(frameWith(last))).toEqual(["Title", ","]);
    expect(copies(frameWith(twice))).toEqual(["Title", ",", ",", "Organization"]);
  });

  it("a layer past the row's edge", () => {
    const clipped = canvas([{ ...row("2:1", roleParts(), [100, 100, 250, 40]), name: "Role" }]);
    expect(copies(clipped)).toEqual(asLayers);
  });

  it("a joiner longer than five characters", () => {
    const parts = [
      part("3:1", "Title", "Title", 100, 70),
      part("3:2", "Stars", "*****", 180, 40),
      part("3:3", "Organization", "Organization", 230, 190),
    ];
    const frame = canvas([{ ...row("2:1", parts, [100, 100, 320, 40]), name: "Role" }]);
    expect(copies(frame)).toEqual(["Title", "*****", "Organization"]);
  });

  it("a row below full opacity", () => {
    expect(copies(frameWith(roleParts(), { opacity: 0.5 }))).toEqual(asLayers);
  });

  it("a turned or mirrored part", () => {
    for (const relativeTransform of [
      [
        [0, 1, 186],
        [-1, 0, 140],
      ],
      [
        [-1, 0, 376],
        [0, 1, 100],
      ],
      [
        [1, 0, 186],
        [0, -1, 140],
      ],
    ]) {
      const parts = roleParts();
      parts[2] = { ...parts[2], relativeTransform };
      expect(importFrame(frameWith(parts)).fields.some((f) => f.entries)).toBe(false);
    }
  });

  it("a part styled in more than one run", () => {
    const parts = roleParts();
    parts[2] = { ...parts[2], characterStyleOverrides: [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
    expect(importFrame(frameWith(parts)).fields.some((f) => f.entries)).toBe(false);
  });

  it("copy with a space at either end", () => {
    const parts = roleParts();
    parts[0] = part("3:1", "Title", "Title ", 100, 70);
    expect(copies(frameWith(parts))).toEqual(["Title ", ",", "Organization"]);
  });

  it("a row that paints, spreads its layers or places one by hand", () => {
    const fill = { fills: [{ type: "SOLID", color: { r: 1, g: 0, b: 0, a: 1 } }] };
    const loose = roleParts();
    loose[1] = { ...loose[1], layoutPositioning: "ABSOLUTE" };
    expect(copies(frameWith(roleParts(), fill))).toEqual(asLayers);
    expect(copies(frameWith(roleParts(), { primaryAxisAlignItems: "SPACE_BETWEEN" }))).toEqual(
      asLayers,
    );
    expect(copies(frameWith(loose))).toEqual(asLayers);
  });

  it("a mirrored row", () => {
    const flipped = frameWith(roleParts(), {
      relativeTransform: [
        [-1, 0, 376],
        [0, 1, 100],
      ],
    });
    expect(copies(flipped)).toEqual(asLayers);
  });

  it("a row holding anything but text", () => {
    const dot: FigmaNode = { id: "3:9", name: "Dot", type: "ELLIPSE", ...at(178, 116, 6, 6) };
    const parts = roleParts();
    parts.splice(2, 0, dot);
    expect(importFrame(frameWith(parts)).fields.some((f) => f.entries)).toBe(false);
  });

  it("a part whose name says how it behaves", () => {
    const parts = roleParts();
    parts[0] = { ...parts[0], name: "title · text · edit=member" };
    const { fields } = importFrame(frameWith(parts));
    expect(fields.map((f) => f.placeholder)).toEqual(asLayers);
    expect(fields[0].static).toBeUndefined();
  });

  it("the imported frame itself, which is the canvas", () => {
    const frame = { ...canvas(roleParts()), layoutMode: "HORIZONTAL" };
    expect(copies(frame)).toEqual(asLayers);
  });
});

describe("keys", () => {
  it("lets a key in the row's name open the line to members", () => {
    const frame = canvas([
      {
        ...row("2:1", roleParts(), [100, 100, 276, 40]),
        name: "role · text · edit=member · max=40",
      },
    ]);
    const [line] = importFrame(frame).fields;
    expect(line).toMatchObject({
      label: "Role",
      fieldKey: "role",
      placeholder: "Title, Organization",
      textSizing: "shrink",
      maxLength: 40,
      entries: [
        { key: "title", label: "Title" },
        { key: "organization", label: "Organization" },
      ],
    });
    expect(line.static).toBeUndefined();
    expect(line.staticValue).toBeUndefined();
  });

  it("keeps every key and entry key unique across the frame", () => {
    const frame = frameWith(roleParts());
    frame.children!.push(
      part("4:1", "Title", "Speaker", 100, 200, at(100, 180, 200, 40)),
      part("4:2", "headline · text", "Hello", 100, 120, at(100, 20, 120, 40)),
      part("4:3", "organization · text", "Acme", 100, 120, at(100, 230, 120, 40)),
    );
    const { fields } = importFrame(frame);
    const line = fields.find((f) => f.entries)!;
    // The parts gave "title" back, and the line's first entry took it
    // before the keys named the other layers.
    expect(line.entries!.map((e) => e.key)).toEqual(["title", "organization"]);
    expect(fields.map((f) => f.fieldKey)).toEqual([
      "role",
      "title_2",
      "headline",
      "organization_2",
    ]);
  });

  it("gives the parts' own keys back before the line takes its", () => {
    const [line] = importFrame(
      canvas([{ ...row("2:1", roleParts(), [100, 100, 276, 40]), name: "Title" }]),
    ).fields;
    expect(line.fieldKey).toBe("title");
    expect(line.entries!.map((e) => e.key)).toEqual(["title_2", "organization"]);
  });
});
