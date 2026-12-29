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

const rect = (over: Partial<TemplateField> = {}): TemplateField => ({
  id: "s1",
  label: "Card",
  fieldKey: "card",
  type: "shape",
  shape: "rect",
  static: true,
  x: 0,
  y: 0,
  width: 200,
  height: 60,
  colorHex: PLATE,
  strokeColor: LINE,
  strokeWidthPx: 1.5,
  ...over,
});

/** The plate, its text, and the outline's drawing when there is one. */
function parts(field: TemplateField) {
  const plate = draw(field).firstElementChild!.firstElementChild as HTMLElement;
  return { plate, text: plate.querySelector("p")!, svg: plate.querySelector("svg") };
}

/** What an outlined pill or shape draws. The line is a stroke along a path,
 * and `clip` is where it is let through. */
function drawing(field: TemplateField) {
  const svg = draw(field).querySelector("svg");
  const [fill, line] = [...svg!.children].filter((el) => el.tagName === "path");
  const clip = svg!.querySelector("clipPath");
  // The line is held to the shape it names, and to no other.
  expect(line.getAttribute("clip-path")).toBe(clip && `url(#${clip.id})`);
  return { svg: svg!, fill, line, clip: clip?.querySelector("path") ?? null };
}

const PLATE_BOX = [0, 0, 200, 60];

/** The same for a square-cornered plate of 200 by 60, with each path as the
 * boxes it goes round: [left, top, right, bottom] from the plate's corner. */
function edges(over: Partial<TemplateField>, box = pill) {
  const drawn = drawing(box({ cornerRadius: { tl: 0, tr: 0, br: 0, bl: 0 }, ...over }));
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

// A browser can draw a border of whole pixels, so those shapes keep the
// element they had, and the pixels.
describe("a rect shape outlined in whole pixels", () => {
  it.each<[TemplateField["strokeAlign"], Record<string, string>]>([
    [undefined, { border: `2px solid ${LINE}`, boxSizing: "border-box", outline: "" }],
    ["inside", { border: `2px solid ${LINE}`, boxSizing: "border-box", outline: "" }],
    ["center", { outlineWidth: "2px", outlineColor: LINE, outlineOffset: "-1px", border: "" }],
    ["outside", { outlineWidth: "2px", outlineColor: LINE, outlineOffset: "0px", border: "" }],
  ])("is still one element with a CSS line: %s", (strokeAlign, css) => {
    const shape = draw(rect({ strokeWidthPx: 2, strokeAlign })).firstElementChild as HTMLElement;
    expect(shape.children).toHaveLength(0);
    expect(shape.style.background).toBe(PLATE);
    for (const [key, value] of Object.entries(css)) {
      expect(shape.style[key as "border"]).toBe(value);
    }
  });

  it("is unchanged by a width or a position with no color", () => {
    const bare = draw(rect({ strokeColor: undefined, strokeWidthPx: undefined })).innerHTML;
    expect(draw(rect({ strokeColor: undefined, strokeAlign: "outside" })).innerHTML).toBe(bare);
  });
});

describe("a rect shape whose outline has a fraction of a pixel", () => {
  it.each<[TemplateField["strokeAlign"], number, number[][], number]>([
    ["inside", 3, [PLATE_BOX], 1],
    ["center", 1.5, [], 2],
    ["outside", 3, [[-3, -3, 203, 63], PLATE_BOX], 3],
  ])("draws a 1.5px %s line as a pill does", (strokeAlign, stroke, clipAt, room) => {
    const drawn = edges({ strokeAlign }, rect);
    expect(drawn.stroke).toBe(stroke);
    expect(drawn.lineAt).toEqual([PLATE_BOX]);
    expect(drawn.clipAt).toEqual(clipAt);
    expect(drawn.fillAt).toEqual([PLATE_BOX]);
    expect(drawn.room).toBe(room);
    expect(drawn.fill.getAttribute("fill")).toBe(PLATE);
    const shape = draw(rect({ strokeAlign })).firstElementChild as HTMLElement;
    expect([shape.style.border, shape.style.outline, shape.style.background]).toEqual(["", "", ""]);
  });

  // Rounded with the box, a 1.5px line inside a box 100.5px wide was 2px wide
  // on one side in Safari.
  it("never clips its line to one plain rectangle, which browsers round", () => {
    const pieces = (cornerRadius: TemplateField["cornerRadius"]) =>
      drawing(rect({ cornerRadius })).clip!.getAttribute("d")!.match(/M/g)!.length;
    expect(pieces({ tl: 0, tr: 0, br: 0, bl: 0 })).toBe(2);
    expect(pieces({ tl: 0, tr: 8, br: 0, bl: 0 })).toBe(1);
  });

  it("has square corners when it has none of its own, where a pill is round", () => {
    expect(drawing(rect()).line.getAttribute("d")).not.toContain("C");
    expect(drawing(pill({ strokeColor: LINE })).line.getAttribute("d")).toContain("C");
  });

  it("paints no fill when the outline is all there is", () => {
    const { fill } = drawing(rect({ colorHex: undefined }));
    expect(fill.getAttribute("fill")).toBe("transparent");
  });

  it("lays a gradient over the box, wherever the fill ends", () => {
    const stops = [
      { position: 0, color: "#17FF7E" },
      { position: 1, color: "#082A23" },
    ];
    const paint = (textGradient: TemplateField["textGradient"]) => {
      const { svg, fill } = drawing(
        rect({ textGradient, strokeColor: SOLID, strokeAlign: "outside" }),
      );
      const gradient = svg.querySelector("linearGradient, radialGradient")!;
      expect(fill.getAttribute("fill")).toBe(`url(#${gradient.id})`);
      expect(gradient.getAttribute("gradientUnits")).toBe("userSpaceOnUse");
      return (name: string) => gradient.getAttribute(name);
    };
    const linear = paint({ angle: 90, stops });
    expect(["x1", "x2"].map((end) => Number(linear(end)))).toEqual([3, 203]);
    const radial = paint({ angle: 0, stops, kind: "radial", center: { x: 1, y: 0 } });
    expect(radial("gradientTransform")).toBe("translate(203 3) scale(100 30)");
  });

  // Beside a border the overlay starts inside it, and a CSS outline is painted
  // under it. The line's own fraction lies over the overlay's edge.
  it.each<[TemplateField["strokeAlign"], string[], string]>([
    ["inside", ["fill", "overlay", "line"], "2px"],
    ["center", ["fill", "line", "overlay"], "0"],
    ["outside", ["fill", "line", "overlay"], "0"],
  ])("stacks an inner shadow with the line %s as whole pixels do", (strokeAlign, order, inset) => {
    const shape = draw(
      rect({
        strokeWidthPx: 2.5,
        strokeAlign,
        effects: [
          { type: "innerShadow", x: 0, y: 6, blur: 16, color: SOLID },
          { type: "dropShadow", x: 0, y: 8, blur: 24, color: SOLID },
        ],
      }),
    ).firstElementChild as HTMLElement;
    const painted = [...shape.children].flatMap((el) =>
      el.tagName.toLowerCase() === "svg"
        ? [...el.children]
            .filter((part) => part.tagName === "path")
            .map((path) => (path.getAttribute("stroke") ? "line" : "fill"))
        : "overlay",
    );
    expect(painted).toEqual(order);
    const overlay = [...shape.children].find((el) => el.tagName === "DIV") as HTMLElement;
    expect(overlay.style.inset).toBe(inset);
    expect(shape.style.filter).toContain("drop-shadow(");
  });

  it("is drawn at the size the layout gives the shape", () => {
    const { container } = render(
      <FieldBox
        field={rect()}
        value={undefined}
        brandKit={null}
        rect={{ x: 40, y: 40, width: 137.25, height: 64 }}
      />,
    );
    const { width, height } = container.querySelector("svg")!.style;
    expect([width, height]).toEqual(["139.25px", "66px"]);
  });
});
