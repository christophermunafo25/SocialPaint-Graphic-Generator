import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { TemplateField } from "@/lib/types";
import { roundedBoxPath } from "@/lib/render/roundedBox";
import { FieldBox, FieldBoxContent } from "./SchemaRenderer";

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

/** The plate, its text, and the outline's drawing when there is one. */
function parts(field: TemplateField) {
  const plate = draw(field).firstElementChild!.firstElementChild as HTMLElement;
  return { plate, text: plate.querySelector("p")!, svg: plate.querySelector("svg") };
}

/** What an outlined square-cornered plate of 200 by 60 draws: the room round
 * its box, then the fill's edge and the line's, each as [left, top, right,
 * bottom] from the box's own corner. */
function edges(over: Partial<TemplateField>) {
  const { svg } = parts(pill({ cornerRadius: { tl: 0, tr: 0, br: 0, bl: 0 }, ...over }));
  const room = -Number.parseFloat(svg!.style.left);
  expect(svg!.style.top).toBe(svg!.style.left);
  expect(svg!.style.width).toBe(`${200 + 2 * room}px`);
  expect(svg!.style.height).toBe(`${60 + 2 * room}px`);
  const [fill, line] = [...svg!.querySelectorAll("path")];
  const boxes = (path: Element) =>
    [...path.getAttribute("d")!.matchAll(/M(\S+) ([^H]+)H([^V]+)V([^H]+)H[^Z]+Z/g)].map((m) =>
      m.slice(1).map((v) => Number(v) - room),
    );
  return { room, fill, line, fillAt: boxes(fill), lineAt: boxes(line) };
}

describe("a pill without an outline", () => {
  it("keeps the markup it had: the plate paints its own fill round the text", () => {
    const { plate, svg, text } = parts(pill());
    expect(svg).toBeNull();
    expect([...plate.children]).toEqual([text]);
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
  it("draws its fill and its outline under the text, and nothing on the plate", () => {
    const { plate, svg, text } = parts(pill({ strokeColor: LINE, strokeWidthPx: 1.5 }));
    expect([...plate.children]).toEqual([svg, text]);
    expect(svg!.style.zIndex).toBe("-1");
    expect(plate.style.isolation).toBe("isolate");
    expect(plate.style.background).toBe("");
    const [fill, line] = [...svg!.querySelectorAll("path")];
    expect(fill.getAttribute("fill")).toBe(PLATE);
    expect(line.getAttribute("fill")).toBe(LINE);
  });

  // A browser draws a border at whole pixels, so 1.5px would export as 1px.
  // The line is the space between its two edges, at the width it was given.
  it.each<[TemplateField["strokeAlign"], number, number[], number[], number]>([
    ["inside", 1.5, [0, 0, 200, 60], [1.5, 1.5, 198.5, 58.5], 1],
    ["center", 3, [-1.5, -1.5, 201.5, 61.5], [1.5, 1.5, 198.5, 58.5], 3],
    ["outside", 1.5, [-1.5, -1.5, 201.5, 61.5], [0, 0, 200, 60], 3],
  ])("puts a see-through %s line of %d px on its side of the edge", (...row) => {
    const [strokeAlign, strokeWidthPx, outer, inner, room] = row;
    const drawn = edges({ strokeColor: LINE, strokeWidthPx, strokeAlign });
    expect(drawn.lineAt).toEqual([outer, inner]);
    expect(drawn.line.getAttribute("fill-rule")).toBe("evenodd");
    // The fill shows through the line, so it keeps the plate's own edge.
    expect(drawn.fillAt).toEqual([[0, 0, 200, 60]]);
    // Whole pixels, and more of them than the line needs.
    expect(drawn.room).toBe(room);
  });

  it.each<[TemplateField["strokeAlign"], number]>([
    ["inside", 2],
    ["center", 0],
    ["outside", -2],
  ])("ends the fill under the middle of a solid %s line", (strokeAlign, at) => {
    const { fillAt } = edges({ strokeColor: SOLID, strokeWidthPx: 4, strokeAlign });
    expect(fillAt).toEqual([[at, at, 200 - at, 60 - at]]);
  });

  it("rounds both edges of the line with the plate's corners", () => {
    const cornerRadius = { tl: 20, tr: 0, br: 20, bl: 8 };
    const { svg } = parts(
      pill({ strokeColor: LINE, strokeWidthPx: 2, strokeAlign: "outside", cornerRadius }),
    );
    const plate = { x: 3, y: 3, width: 200, height: 60 };
    expect([...svg!.querySelectorAll("path")].map((p) => p.getAttribute("d"))).toEqual([
      roundedBoxPath(plate, cornerRadius),
      roundedBoxPath(plate, cornerRadius, 2) + roundedBoxPath(plate, cornerRadius),
    ]);
  });

  it("fills the pill with a line wider than half of it, and grows no larger", () => {
    const { lineAt, fillAt } = edges({ strokeColor: SOLID, strokeWidthPx: 80 });
    expect(lineAt).toEqual([[0, 0, 200, 60]]);
    expect(fillAt).toEqual([]);
  });

  it("paints 1px when the width is missing or under 1", () => {
    for (const strokeWidthPx of [undefined, 0, 0.4]) {
      const { lineAt } = edges({ strokeColor: LINE, strokeWidthPx });
      expect(lineAt[1]).toEqual([1, 1, 199, 59]);
    }
  });

  it("leaves the outline alone on a plate at 0%", () => {
    const { fill, line } = edges({ plateColor: "#11121300", strokeColor: LINE });
    expect(fill.getAttribute("fill")).toBe("#11121300");
    expect(line.getAttribute("fill")).toBe(LINE);
  });

  it("is drawn at the size the layout gives the pill, not the one it was saved with", () => {
    const { container } = render(
      <FieldBox
        field={pill({ strokeColor: LINE })}
        value={undefined}
        brandKit={null}
        rect={{ x: 40, y: 40, width: 137.25, height: 64 }}
      />,
    );
    const { width, height } = container.querySelector("svg")!.style;
    expect([width, height]).toEqual(["139.25px", "66px"]);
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
