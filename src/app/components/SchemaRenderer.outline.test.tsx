import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { TemplateField } from "@/lib/types";
import { FieldBoxContent, plateRadiusCss } from "./SchemaRenderer";

const PLATE = "#F2F3F014";
/** An outline the fill shows through, and a solid one. */
const LINE = "#11121329";
const SOLID = "#111213";

const pill = (over: Partial<TemplateField> = {}): TemplateField => ({
  id: "p1",
  label: "Topic",
  fieldKey: "topic",
  type: "text",
  static: true,
  staticValue: "Research",
  x: 0,
  y: 0,
  width: 200,
  height: 60,
  fontSizePx: 24,
  plateColor: PLATE,
  platePaddingX: 28,
  platePaddingY: 20,
  ...over,
});

const draw = (field: TemplateField) =>
  render(<FieldBoxContent field={field} value={undefined} brandKit={null} />).container;

/** The plate, and the outlined layer's own boxes when there is one. */
function parts(field: TemplateField) {
  const plate = draw(field).firstElementChild!.firstElementChild as HTMLElement;
  const [first, second] = [...plate.children] as HTMLElement[];
  const boxes = second ? ([...first.children] as HTMLElement[]) : [];
  return { plate, layer: second ? first : null, text: second ?? first, boxes };
}

describe("a pill without an outline", () => {
  it("keeps the markup it had: the plate paints its own fill round the text", () => {
    const { plate, layer, text } = parts(pill());
    expect(layer).toBeNull();
    expect(text.tagName).toBe("P");
    expect(plate.style.background).toBe(PLATE);
    expect(plate.style.borderRadius).toBe("9999px");
    expect(plate.style.position).toBe("");
    expect(plate.style.isolation).toBe("");
  });

  it("is unchanged by a width or a position with no color", () => {
    const bare = draw(pill()).innerHTML;
    expect(draw(pill({ strokeWidthPx: 4, strokeAlign: "outside" })).innerHTML).toBe(bare);
  });
});

describe("a stroke on text with no plate", () => {
  it("paints nothing", () => {
    const words = pill({ plateColor: undefined });
    const bare = draw(words).innerHTML;
    expect(draw({ ...words, strokeColor: LINE, strokeWidthPx: 4 }).innerHTML).toBe(bare);
  });
});

describe("an outlined pill", () => {
  it("draws a see-through inside outline as its fill's border, at eight times the size", () => {
    const { plate, layer, text, boxes } = parts(pill({ strokeColor: LINE, strokeWidthPx: 1.5 }));
    // A border of 12px scaled to an eighth is 1.5px. A browser would round
    // a 1.5px border down to 1px.
    expect(layer!.style.transform).toBe("scale(0.125) translate(0px, 0px)");
    expect(layer!.style.width).toBe("calc(800% + 0px)");
    expect(boxes).toHaveLength(1);
    expect(boxes[0].style.border).toBe(`12px solid ${LINE}`);
    expect(boxes[0].style.boxSizing).toBe("border-box");
    expect(boxes[0].style.background).toBe(PLATE);
    // The plate paints nothing itself, and holds the layer under the text.
    expect(plate.style.background).toBe("");
    expect(plate.style.isolation).toBe("isolate");
    expect(layer!.style.zIndex).toBe("-1");
    expect(text.tagName).toBe("P");
  });

  it("draws a center outline half past the edge, over the fill", () => {
    const { layer, boxes } = parts(
      pill({ strokeColor: LINE, strokeWidthPx: 3, strokeAlign: "center" }),
    );
    // Room for the 1.5px it paints past the box, in whole pixels: 2.
    expect(layer!.style.transform).toBe("scale(0.125) translate(-16px, -16px)");
    expect(layer!.style.width).toBe("calc(800% + 32px)");
    expect(boxes).toHaveLength(2);
    const [fill, line] = boxes;
    expect(fill.style.inset).toBe("16px");
    expect(fill.style.background).toBe(PLATE);
    expect(fill.style.border).toBe("");
    expect(line.style.inset).toBe("4px");
    expect(line.style.border).toBe(`24px solid ${LINE}`);
    expect(line.style.background).toBe("");
  });

  it("draws an outside outline from the edge outward", () => {
    const { layer, boxes } = parts(
      pill({ strokeColor: LINE, strokeWidthPx: 1.5, strokeAlign: "outside" }),
    );
    expect(layer!.style.transform).toBe("scale(0.125) translate(-16px, -16px)");
    expect(boxes[0].style.inset).toBe("16px");
    expect(boxes[1].style.inset).toBe("4px");
    expect(boxes[1].style.border).toBe(`12px solid ${LINE}`);
  });

  it("ends the fill under the middle of a solid outline, on whichever side it sits", () => {
    const insets = (strokeAlign: TemplateField["strokeAlign"]) =>
      parts(pill({ strokeColor: SOLID, strokeWidthPx: 4, strokeAlign })).boxes.map((b) =>
        Number.parseFloat(b.style.inset),
      );
    // In eighths: the line is 32 wide, and the plate's edge is at 0, 16 and
    // 32 for the room each position leaves round it.
    expect(insets("inside")).toEqual([16, 0]);
    expect(insets("center")).toEqual([16, 0]);
    expect(insets("outside")).toEqual([16, 0]);
    // Its corners follow, down to square and no further.
    const cornerRadius = { tl: 10, tr: 1, br: 0, bl: 8 };
    const [fill, line] = parts(pill({ strokeColor: SOLID, strokeWidthPx: 4, cornerRadius })).boxes;
    expect(fill.style.borderRadius).toBe("64px 0px 0px 48px");
    expect(line.style.borderRadius).toBe("80px 8px 0px 64px");
  });

  it("rounds the outline's corners with the plate's, and leaves a square one square", () => {
    const cornerRadius = { tl: 20, tr: 0, br: 20, bl: 8 };
    const { boxes } = parts(
      pill({ strokeColor: LINE, strokeWidthPx: 2, strokeAlign: "outside", cornerRadius }),
    );
    expect(boxes[0].style.borderRadius).toBe("160px 0px 160px 64px");
    expect(boxes[1].style.borderRadius).toBe("176px 0px 176px 80px");
  });

  it("paints 1px when the width is missing or under 1", () => {
    for (const strokeWidthPx of [undefined, 0, 0.4]) {
      const { boxes } = parts(pill({ strokeColor: LINE, strokeWidthPx }));
      expect(boxes[0].style.border).toBe(`8px solid ${LINE}`);
    }
  });

  it("leaves the outline alone on a plate at 0%", () => {
    const { boxes } = parts(pill({ plateColor: "#11121300", strokeColor: LINE }));
    expect(boxes[0].style.background).toBe("#11121300");
    expect(boxes[0].style.border).toBe(`8px solid ${LINE}`);
  });

  it("gives the text the same room as a pill without one", () => {
    const bare = parts(pill()).plate.style;
    for (const strokeAlign of ["inside", "center", "outside"] as const) {
      const outlined = parts(pill({ strokeColor: LINE, strokeWidthPx: 12, strokeAlign })).plate
        .style;
      for (const key of ["padding", "width", "height", "boxSizing", "border"] as const) {
        expect(outlined[key]).toBe(bare[key]);
      }
    }
  });
});

describe("plateRadiusCss", () => {
  it("is the pill default at any display scale when the field sets no corners", () => {
    expect(plateRadiusCss(pill())).toBe("9999px");
    expect(plateRadiusCss(pill(), 0.4)).toBe("9999px");
  });

  it("scales the corners the field sets", () => {
    const field = pill({ cornerRadius: { tl: 10, tr: 0, br: 4, bl: 2 } });
    expect(plateRadiusCss(field)).toBe("10px 0px 4px 2px");
    expect(plateRadiusCss(field, 0.5)).toBe("5px 0px 2px 1px");
  });
});
