import { describe, expect, it } from "vitest";
import type { BrandKit, TemplateField } from "../types";
import type { LineMeasurer } from "../render/autoFit";
import { limitOverflows, limitSample } from "./publishChecks";

/** Deterministic fake glyphs, as measureProposal.test.ts: every character is
 * half the font size wide. */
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
  textSizing: "shrink",
  placeholder: "aaaaa",
  ...over,
});

const schema = (fields: TemplateField[]) => ({ fields, canvasWidth: 1440, canvasHeight: 1440 });

describe("limitSample", () => {
  it("repeats the placeholder to exactly the limit", () => {
    expect(limitSample(mkField({ placeholder: "Remote" }), 15)).toBe("Remote Remote R");
    expect(limitSample(mkField({ placeholder: "" }), 6)).toBe("Sample");
  });
});

describe("limitOverflows", () => {
  // 20px glyphs at size 40 in a 400px box: 20 characters at the set size,
  // 44 at the 18px floor on one line.
  it("names a field whose limit runs past its box", () => {
    const apply = mkField({ label: "Apply link", maxLength: 80 });
    const role = mkField({ label: "Role", maxLength: 30 });
    expect(limitOverflows(schema([apply, role]), {}, null, measure)).toEqual([
      { fieldId: apply.id, label: "Apply link", maxLength: 80 },
    ]);
  });

  it("reads a bound type style's limit, as the fill page does", () => {
    const kit = {
      colors: [],
      typeStyles: [{ key: "link", name: "Link", maxLength: 80 }],
    } as unknown as BrandKit;
    const apply = mkField({ label: "Apply link", maxLength: undefined, typeStyleKey: "link" });
    expect(limitOverflows(schema([apply]), {}, kit, measure)).toEqual([
      { fieldId: apply.id, label: "Apply link", maxLength: 80 },
    ]);
  });

  it("holds a pill's limit to the room it has, not the box it was drawn in", () => {
    // A pill drawn around its sample (148 wide), held at its left edge,
    // with a logo starting at 700: less 24 of gap, its plate may be 576
    // wide, which is 26 characters with its 48 of padding.
    const pill = mkField({
      label: "Call to action",
      plateColor: "#F2F3F0",
      x: 100,
      y: 200,
      width: 148,
      height: 64,
      maxLength: 26,
    });
    const logo = mkField({ type: "image", static: true, x: 700, y: 200, width: 120, height: 64 });
    expect(limitOverflows(schema([pill, logo]), {}, null, measure)).toEqual([]);
    expect(limitOverflows(schema([{ ...pill, maxLength: 27 }, logo]), {}, null, measure)).toEqual([
      { fieldId: pill.id, label: "Call to action", maxLength: 27 },
    ]);
  });

  it("measures text whose floor rounds above its set size where it is drawn", () => {
    // 17.8 with a floor of 18 is drawn at 17: 47 characters on one line.
    const label = mkField({ label: "Label", fontSizePx: 17.8, maxLength: 47 });
    expect(limitOverflows(schema([label]), {}, null, measure)).toEqual([]);
    expect(limitOverflows(schema([{ ...label, maxLength: 48 }]), {}, null, measure)).toEqual([
      { fieldId: label.id, label: "Label", maxLength: 48 },
    ]);
  });

  it("leaves out fixed text, fields with no limit, and images", () => {
    const fixed = mkField({ static: true, maxLength: 200 });
    const open = mkField({ maxLength: undefined });
    const photo = mkField({ type: "image", maxLength: 200 });
    expect(limitOverflows(schema([fixed, open, photo]), {}, null, measure)).toEqual([]);
  });

  it("does not flag a limit that cuts the sample after a space", () => {
    // 20 characters a line and two lines in the box. The sample's last two
    // words fill a line exactly, so the line-break rule leaves them apart
    // rather than count the space after them as a third line.
    const body = mkField({
      label: "Body",
      type: "multiline",
      textSizing: "free",
      height: 80,
      placeholder: `aaaa bbbb cccc dddd ${"e".repeat(15)} ffff`,
      maxLength: 36,
    });
    expect(limitSample(body, 36)).toBe(`aaaa bbbb cccc dddd ${"e".repeat(15)} `);
    expect(limitOverflows(schema([body]), {}, null, measure)).toEqual([]);
  });
});
