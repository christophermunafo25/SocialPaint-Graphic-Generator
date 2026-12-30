// CJ's speaking frame through both halves of an import: the server reads
// Name and Role as joined lines, and the browser lands them in Person's
// column where Figma put them, with a limit measured on the joined copy.
import { describe, expect, it } from "vitest";
import type { FigmaNode } from "../../../supabase/functions/_shared/extract.ts";
import { importFrame } from "../../../supabase/functions/_shared/importFrame.ts";
import { NO_MODEL_COST, intentReport } from "../../../supabase/functions/_shared/importIntent.ts";
import { speakingPerson } from "../../../supabase/functions/_shared/joinedLineFixtures.ts";
import type { ImportIntentReport, TemplateField } from "../types";
import type { LineMeasurer } from "../render/autoFit";
import { computeLayout } from "../render/layout";
import { prepareImport } from "./importPrepare";

/** Every glyph is half its font size wide, so widths are easy to read. */
const measure: LineMeasurer = (text, font) =>
  text.length * 0.5 * parseFloat(/(\d+(\.\d+)?)px/.exec(font)![1]);

const CANVAS = { canvasWidth: 1080, canvasHeight: 1350 };

/** The import as the builder lands it, with no model pass. `rename` names
 * layers before the import reads them. */
const land = (rename: Record<string, string> = {}) => {
  const root = speakingPerson();
  const visit = (n: FigmaNode) => {
    if (rename[n.id]) n.name = rename[n.id];
    n.children?.forEach(visit);
  };
  visit(root);
  const frame = importFrame(root);
  const intent = intentReport({
    fields: frame.fields,
    intents: frame.intents,
    parse: frame.parse,
    capTrim: frame.capTrim,
    boxes: frame.boxes,
    filledBy: "keys",
    cost: NO_MODEL_COST,
  }) as ImportIntentReport;
  return prepareImport(frame.fields as TemplateField[], {
    intent,
    kit: null,
    measure,
    faces: () => null,
    ...CANVAS,
    layer: "I'm speaking",
    groups: frame.groups,
  });
};

describe("CJ's joined lines, landed", () => {
  it("keeps Person's column, with both lines across it where Figma put them", () => {
    const out = land();
    expect(out.issues).toEqual([]);
    expect(out.groups).toHaveLength(1);
    expect(out.groups[0].direction).toBe("vertical");
    const layout = computeLayout(
      { fields: out.fields, layoutGroups: out.groups, ...CANVAS },
      {},
      null,
      measure,
    );
    const rect = (source: string) =>
      layout.fieldRects.get(out.fields.find((f) => f.sourceNodeId === source)!.id)!;
    expect(rect("318:6821")).toMatchObject({ x: 72, y: 1133.5, width: 936, height: 56 });
    expect(rect("318:6824")).toMatchObject({ x: 72, y: 1194.5, width: 936, height: 52 });
  });

  it("gives a line opened to members one limit for the whole line, joiner included", () => {
    const out = land({ "318:6824": "role · text · edit=member" });
    const role = out.fields.find((f) => f.sourceNodeId === "318:6824")!;
    expect(role.static).toBeUndefined();
    expect(role.entries!.map((e) => e.key)).toEqual(["title", "organization"]);
    // Measured on "Title, Organization" across the line's 936 at three
    // quarters of 40px: 63 glyphs fit (15 wide here, less Role's tracking),
    // and a measured limit keeps nine tenths of them.
    expect(role.maxLength).toBe(56);
  });
});
