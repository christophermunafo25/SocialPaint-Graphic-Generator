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

/** What an outlined pill draws. The line is a stroke along a path, and `clip`
 * is where it is let through. */
function drawing(field: TemplateField) {
  const { svg } = parts(field);
  const [fill, line] = [...svg!.children].filter((el) => el.tagName === "path");
  const clip = svg!.querySelector("clipPath");
  // The line is held to the shape it names, and to no other.
  expect(line.getAttribute("clip-path")).toBe(clip && `url(#${clip.id})`);
  return { svg: svg!, fill, line, clip: clip?.querySelector("path") ?? null };
}

const PLATE_BOX = [0, 0, 200, 60];

/** The same for a square-cornered plate of 200 by 60, with each path as the
 * boxes it goes round: [left, top, right, bottom] from the plate's corner. */
function edges(over: Partial<TemplateField>) {
  const drawn = drawing(pill({ cornerRadius: { tl: 0, tr: 0, br: 0, bl: 0 }, ...over }));
  const { svg, fill, line, clip } = drawn;
  const room = -Number.parseFloat(svg.style.left);
  expect(svg.style.top).toBe(svg.style.left);
  expect(svg.style.width).toBe(`${200 + 2 * room}px`);
  expect(svg.style.height).toBe(`${60 + 2 * room}px`);
  const boxes = (path: Element | null) =>
    [...(path?.getAttribute("d") ?? "").matchAll(/M(\S+) ([^H]+)H([^V]+)V([^H]+)H[^Z]+Z/g)].map(
      (m) => m.slice(1).map((v) => Number(v) - room),
    );
  return {
    ...drawn,
    room,
    stroke: Number(line.getAttribute("stroke-width")),
    fillAt: boxes(fill),
    lineAt: boxes(line),
    clipAt: boxes(clip),
  };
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
    const outlined = pill({ strokeColor: LINE, strokeWidthPx: 1.5 });
    const { plate, svg, text } = parts(outlined);
    expect([...plate.children]).toEqual([svg, text]);
    expect(svg!.style.zIndex).toBe("-1");
    expect(plate.style.isolation).toBe("isolate");
    expect(plate.style.background).toBe("");
    const { fill, line } = drawing(outlined);
    expect(fill.getAttribute("fill")).toBe(PLATE);
    expect(line.getAttribute("stroke")).toBe(LINE);
    expect(line.getAttribute("fill")).toBe("none");
  });

  // A browser draws a border at whole pixels, so 1.5px would export as 1px. A
  // stroke lies half on each side of the plate's edge: a line on one side of
  // it is twice as wide, and let through on that side alone.
  it.each<[TemplateField["strokeAlign"], number, number, number[][], number]>([
    ["inside", 1.5, 3, [PLATE_BOX], 1],
    ["center", 3, 3, [], 3],
    ["outside", 1.5, 3, [[-3, -3, 203, 63], PLATE_BOX], 3],
  ])("puts a see-through %s line of %d px on its side of the edge", (...row) => {
    const [strokeAlign, strokeWidthPx, stroke, clipAt, room] = row;
    const drawn = edges({ strokeColor: LINE, strokeWidthPx, strokeAlign });
    expect(drawn.lineAt).toEqual([PLATE_BOX]);
    expect(drawn.stroke).toBe(stroke);
    expect(drawn.clipAt).toEqual(clipAt);
    // Two boxes are the space between them.
    if (clipAt.length) expect(drawn.clip!.getAttribute("clip-rule")).toBe("evenodd");
    // The fill shows through the line, so it keeps the plate's own edge.
    expect(drawn.fillAt).toEqual([PLATE_BOX]);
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

  it("follows the plate's corners", () => {
    const cornerRadius = { tl: 20, tr: 0, br: 20, bl: 8 };
    const { fill, line, clip } = drawing(
      pill({ strokeColor: LINE, strokeWidthPx: 2, strokeAlign: "outside", cornerRadius }),
    );
    const edge = roundedBoxPath({ x: 3, y: 3, width: 200, height: 60 }, cornerRadius);
    expect(fill.getAttribute("d")).toBe(edge);
    expect(line.getAttribute("d")).toBe(edge);
    expect(clip!.getAttribute("d")).toBe(`M0 0H206V66H0Z${edge}`);
  });

  it("fills the pill with a line wider than half of it, and grows no larger", () => {
    const { stroke, clipAt, fillAt } = edges({ strokeColor: SOLID, strokeWidthPx: 80 });
    expect(stroke).toBe(160);
    expect(clipAt).toEqual([PLATE_BOX]);
    expect(fillAt).toEqual([]);
  });

  it("paints 1px when the width is missing or under 1", () => {
    for (const strokeWidthPx of [undefined, 0, 0.4]) {
      const { stroke, clipAt } = edges({ strokeColor: LINE, strokeWidthPx });
      expect(stroke).toBe(2);
      expect(clipAt).toEqual([PLATE_BOX]);
    }
  });

  it("leaves the outline alone on a plate at 0%", () => {
    const { fill, line } = edges({ plateColor: "#11121300", strokeColor: LINE });
    expect(fill.getAttribute("fill")).toBe("#11121300");
    expect(line.getAttribute("stroke")).toBe(LINE);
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

  // The browser never makes a plate smaller than its paddings, so a box that
  // is smaller (a narrow two-line plate, a drag) isn't the size to draw at.
  it("is drawn no smaller than the plate's paddings", () => {
    const { svg } = drawing(pill({ strokeColor: LINE, width: 30, height: 16 }));
    expect([svg.style.width, svg.style.height]).toEqual(["58px", "42px"]);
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
