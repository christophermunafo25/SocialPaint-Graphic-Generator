import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { FieldEffect, TemplateField, TextGradient } from "@/lib/types";
import { DEFAULT_FILL_HEX, FieldBoxContent } from "./SchemaRenderer";

/** A text trimmed to its capitals: the g hangs below the line. */
const TIGHT: TemplateField = {
  id: "f1",
  fieldKey: "name",
  label: "Name",
  type: "text",
  static: true,
  staticValue: "Evangeline",
  x: 80,
  y: 80,
  width: 285,
  height: 39,
  fontSizePx: 56,
  lineHeight: 0.7,
};
/** The furthest a letter reached past its line in 749 Google families, in
 * font sizes, at any line height. */
const FURTHEST_LETTER = 1.5;

const STOPS = [
  { position: 0, color: "#17FF7E" },
  { position: 1, color: DEFAULT_FILL_HEX },
];
const LINEAR: TextGradient = { angle: 180, stops: STOPS };
const RADIAL: TextGradient = { angle: 0, kind: "radial", stops: STOPS };
const GRAIN: FieldEffect = { type: "noise", color: "#FFFFFF66", size: 2, density: 1, seed: 1 };
const COARSE: FieldEffect = { ...GRAIN, size: 4, seed: 2 };

const FILLS: Array<[string, Partial<TemplateField>]> = [
  ["a linear gradient", { textGradient: LINEAR }],
  ["a radial gradient", { textGradient: RADIAL }],
  ["grain", { effects: [GRAIN] }],
  ["grain over a gradient", { textGradient: LINEAR, effects: [GRAIN] }],
];

/** The text's paragraph, as the canvas, the builder and the export draw it. */
const paragraph = (over: Partial<TemplateField>) => {
  const field = { ...TIGHT, ...over };
  const { container } = render(<FieldBoxContent field={field} value={undefined} brandKit={null} />);
  return container.querySelector("p")!;
};

/** Splits a CSS list at its top-level commas. */
const layersOf = (list: string) => list.split(/, (?![^(]*\))/);

// A browser paints a background only inside its element's box, and clipped
// to the letters it is all the color they have. happy-dom paints nothing,
// so these hold the markup; the `text-fill-tight` fidelity fixture holds
// the picture.
describe("a text filled with a gradient or grain", () => {
  it.each(FILLS)("has paint wherever a letter reaches, for %s", (_name, over) => {
    const { style } = paragraph(over);
    expect(style.backgroundClip).toBe("text");
    expect(parseFloat(style.padding)).toBeGreaterThanOrEqual(TIGHT.fontSizePx! * FURTHEST_LETTER);
  });

  it.each(FILLS)("takes no room for it in the layout, for %s", (_name, over) => {
    for (const type of ["text", "multiline"] as const) {
      const { style } = paragraph({ ...over, type });
      expect(style.margin).toBe(`-${style.padding}`);
      // A width, as lines of text have, leaves the padding out.
      expect(style.boxSizing).toBe("content-box");
    }
  });

  it("runs the gradient across the text's own box", () => {
    const { style } = paragraph({ textGradient: LINEAR });
    expect(style.backgroundOrigin).toBe("content-box");
    expect(style.backgroundPosition).toBe("50% 50%");
    // The image is this many boxes tall, with the text's in the middle.
    const boxes = parseFloat(style.backgroundSize) / 100;
    const [top, bottom] = [...style.backgroundImage.matchAll(/ ([\d.]+)%/g)].map(
      ([, at]) => 0.5 + (Number(at) / 100 - 0.5) * boxes,
    );
    expect(top).toBeCloseTo(0, 3);
    expect(bottom).toBeCloseTo(1, 3);
    // And reaches as far as the padding does.
    const line = TIGHT.fontSizePx! * TIGHT.lineHeight!;
    expect(((boxes - 1) / 2) * line).toBeGreaterThanOrEqual(parseFloat(style.padding));
  });

  it("keeps paint at a line height of 0, where that box has no height", () => {
    const { style } = paragraph({ textGradient: LINEAR, lineHeight: 0 });
    expect(style.backgroundSize).toMatch(/ max\(\d+%, 1px\)$/);
  });

  it("starts each grain at the text's own corner, over the fill", () => {
    const { style } = paragraph({ textGradient: RADIAL, effects: [GRAIN, COARSE] });
    // One for each layer: WebKit 26 exports a shared one for the first alone.
    expect(style.backgroundOrigin).toBe("content-box, content-box, content-box");
    expect(layersOf(style.backgroundPosition)).toEqual(["0px 0px", "0px 0px", "50% 50%"]);
    expect(layersOf(style.backgroundSize).slice(0, 2)).toEqual(["348px", "256px"]);
    expect(layersOf(style.backgroundImage)[2]).toContain("radial-gradient(");
  });

  // The room makes every tile repeat, and Safari's export smooths a tile it
  // has to both scale and repeat.
  it("paints grain from a tile stored at the size it's drawn", () => {
    const { backgroundImage, backgroundSize } = paragraph({ effects: [GRAIN] }).style;
    const [tile] = layersOf(backgroundImage);
    const png = Buffer.from(tile.slice(tile.indexOf(",") + 1), "base64");
    expect(`${png.readUInt32BE(16)}px`).toBe(layersOf(backgroundSize)[0]);
  });

  it("leaves solid text on the markup it had", () => {
    expect(paragraph({}).getAttribute("style")).toBe(
      `font-family: sans-serif; font-size: 56px; color: ${DEFAULT_FILL_HEX}; opacity: 1; ` +
        "text-align: left; line-height: 0.7; white-space: nowrap; margin: 0px;",
    );
  });
});
