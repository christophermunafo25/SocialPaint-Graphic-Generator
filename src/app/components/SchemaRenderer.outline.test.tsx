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
    ["inside", 2, 4, [PLATE_BOX], 1],
    ["center", 3, 3, [], 3],
    ["outside", 2, 4, [[-3, -3, 203, 63], PLATE_BOX], 3],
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
  // Safari rounds a clip that is one plain rectangle to whole pixels, and a
  // 1.5px line inside a box 100.5px wide came out 2px wide on one side.
  it.each<[TemplateField["strokeAlign"], number[][], number]>([
    ["inside", [PLATE_BOX, [1.5, 1.5, 198.5, 58.5]], 1],
    [
      "center",
      [
        [-0.75, -0.75, 200.75, 60.75],
        [0.75, 0.75, 199.25, 59.25],
      ],
      2,
    ],
    ["outside", [[-1.5, -1.5, 201.5, 61.5], PLATE_BOX], 3],
  ])("draws a %s line between two edges of a square box, unclipped", (...row) => {
    const [strokeAlign, lineAt, room] = row;
    const drawn = edges({ strokeAlign }, rect);
    expect(drawn.lineAt).toEqual(lineAt);
    expect(drawn.line.getAttribute("fill-rule")).toBe("evenodd");
    expect(drawn.line.getAttribute("fill")).toBe(LINE);
    expect(drawn.clip).toBeNull();
    expect(drawn.fillAt).toEqual([PLATE_BOX]);
    expect(drawn.fill.getAttribute("fill")).toBe(PLATE);
    expect(drawn.room).toBe(room);
    const shape = draw(rect({ strokeAlign })).firstElementChild as HTMLElement;
    expect([shape.style.border, shape.style.outline, shape.style.background]).toEqual(["", "", ""]);
  });

  it.each([1.01, 1.25, 1.75, 1.99])("draws a line of %spx at that width", (strokeWidthPx) => {
    const [outer, inner] = edges({ strokeWidthPx }, rect).lineAt;
    expect(outer).toEqual(PLATE_BOX);
    expect(inner[0]).toBeCloseTo(strokeWidthPx, 5);
  });

  it("draws the line of a box with a round corner as a pill's", () => {
    const cornerRadius = { tl: 0, tr: 0, br: 20, bl: 0 };
    const { line, clip } = drawing(rect({ strokeAlign: "outside", cornerRadius }));
    const edge = roundedBoxPath({ x: 3, y: 3, width: 200, height: 60 }, cornerRadius);
    expect(line.getAttribute("d")).toBe(edge);
    expect(line.getAttribute("stroke")).toBe(LINE);
    expect(line.getAttribute("stroke-width")).toBe("3");
    expect(clip!.getAttribute("d")).toBe(`M0 0H206V66H0Z${edge}`);
  });

  // With nothing in it, it is painted on its own fraction of a pixel, where two
  // browsers clip a line twice over and thin it. The path ends in two parts that
  // paint nothing, without which Firefox thins one that a stack clips.
  it("draws a line with no fill between two edges too, round corners and all", () => {
    // One corner is as tall as the box, where the line could thin.
    const cornerRadius = { tl: 60, tr: 0, br: 1, bl: 0 };
    const drawn = (strokeAlign: TemplateField["strokeAlign"]) =>
      drawing(rect({ colorHex: undefined, cornerRadius, strokeAlign }));
    const edge = (room: number, past: number, asIs?: boolean) =>
      roundedBoxPath({ x: room, y: room, width: 200, height: 60 }, cornerRadius, past, asIs);
    const [inside, center, outside] = [drawn("inside"), drawn("center"), drawn("outside")];
    expect(inside.line.getAttribute("d")).toBe(edge(1, 0) + edge(1, -1.5, true) + "M0 0ZM202 62Z");
    expect(outside.line.getAttribute("d")).toBe(edge(3, 1.5) + edge(3, 0) + "M0 0ZM206 66Z");
    for (const { line, clip } of [inside, outside]) {
      expect(clip).toBeNull();
      expect([line.getAttribute("fill"), line.getAttribute("fill-rule")]).toEqual([
        LINE,
        "evenodd",
      ]);
    }
    // One down the middle was never clipped.
    expect(center.line.getAttribute("d")).toBe(edge(2, 0));
    expect(center.line.getAttribute("stroke-width")).toBe("1.5");
  });

  it("adds nothing to the path of a line round a fill", () => {
    const { line } = drawing(rect({ strokeAlign: "inside" }));
    const edge = (past: number) =>
      roundedBoxPath({ x: 1, y: 1, width: 200, height: 60 }, { tl: 0, tr: 0, br: 0, bl: 0 }, past);
    expect(line.getAttribute("d")).toBe(edge(0) + edge(-1.5));
  });

  it("gives a square pill's fraction the same line", () => {
    const over = { strokeColor: LINE, strokeWidthPx: 1.5 };
    expect(edges(over).line.outerHTML).toBe(edges(over, rect).line.outerHTML);
  });

  it("keeps its opacity and its flips", () => {
    const { opacity, transform } = (
      draw(rect({ opacity: 50, flipX: true })).firstElementChild as HTMLElement
    ).style;
    expect([opacity, transform]).toEqual(["0.5", "scale(-1, 1)"]);
  });

  it("names its clip and its gradient for itself alone", () => {
    const stops = [
      { position: 0, color: "#17FF7E" },
      { position: 1, color: "#082A23" },
    ];
    const cornerRadius = { tl: 8, tr: 8, br: 8, bl: 8 };
    const field = rect({ cornerRadius, textGradient: { angle: 90, stops } });
    const { container } = render(
      <>
        <FieldBoxContent field={field} value={undefined} brandKit={null} />
        <FieldBoxContent field={field} value={undefined} brandKit={null} />
      </>,
    );
    const ids = [...container.querySelectorAll("[id]")].map((el) => el.id);
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
  });

  it("has square corners when it has none of its own, where a pill is round", () => {
    expect(drawing(rect()).line.getAttribute("d")).not.toContain("C");
    expect(drawing(pill({ strokeColor: LINE })).line.getAttribute("d")).toContain("C");
  });

  it("paints no fill when the outline is all there is", () => {
    const { fill } = drawing(rect({ colorHex: undefined }));
    expect(fill.getAttribute("fill")).toBe("transparent");
  });

  // CSS starts a gradient past a border, and the ones an import moves are laid
  // out from there (shapeSurface in extract.ts). The box is 200 by 60, `room`
  // into the layer.
  it.each<[TemplateField["strokeAlign"], number, number, number]>([
    ["inside", 1.5, 1, 1],
    ["inside", 2.5, 1, 2],
    ["center", 2.5, 3, 0],
    ["outside", 2.5, 4, 0],
  ])("starts a gradient beside a line %s of %spx where CSS does", (...row) => {
    const [strokeAlign, strokeWidthPx, room, under] = row;
    const stops = [
      { position: 0, color: "#17FF7E" },
      { position: 1, color: "#082A23" },
    ];
    const paint = (textGradient: TemplateField["textGradient"], strokeColor: string) => {
      const { svg, fill } = drawing(
        rect({ textGradient, strokeColor, strokeWidthPx, strokeAlign }),
      );
      expect(svg.style.left).toBe(`${-room}px`);
      const gradient = svg.querySelector("linearGradient, radialGradient")!;
      expect(fill.getAttribute("fill")).toBe(`url(#${gradient.id})`);
      expect(gradient.getAttribute("gradientUnits")).toBe("userSpaceOnUse");
      return (name: string) => gradient.getAttribute(name);
    };
    const start = room + under;
    const size = [200 - 2 * under, 60 - 2 * under];
    // Wherever the fill ends, which is not the same under a see-through line.
    for (const color of [SOLID, LINE]) {
      const across = paint({ angle: 90, stops }, color);
      expect(Number(across("x1"))).toBeCloseTo(start, 3);
      expect(Number(across("x2"))).toBeCloseTo(start + size[0], 3);
      const down = paint({ angle: 180, stops }, color);
      expect(Number(down("y1"))).toBeCloseTo(start, 3);
      expect(Number(down("y2"))).toBeCloseTo(start + size[1], 3);
      const radius = { x: 0.5, y: 0.25 };
      const radial = paint(
        { angle: 0, stops, kind: "radial", center: { x: 1, y: 0 }, radius },
        color,
      );
      expect(radial("gradientTransform")).toBe(
        `translate(${start + size[0]} ${start}) scale(${size[0] / 2} ${size[1] / 4})`,
      );
    }
  });

  it("fades a gradient as CSS does", () => {
    const stops = [
      { position: 0, color: "#FF8800" },
      { position: 1, color: "#00000000" },
    ];
    const { svg } = drawing(rect({ textGradient: { angle: 90, stops } }));
    const middle = svg.querySelector('stop[offset="50%"]')!;
    expect(middle.getAttribute("stop-color")).toBe("rgba(255, 136, 0, 0.5)");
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
        cornerRadius: { tl: 20, tr: 0, br: 20, bl: 8 },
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
            .map((path) => (path.outerHTML.includes(LINE) ? "line" : "fill"))
        : "overlay",
    );
    expect(painted).toEqual(order);
    const overlay = [...shape.children].find((el) => el.tagName === "DIV") as HTMLElement;
    expect(overlay.style.inset).toBe(inset);
    expect(overlay.style.borderRadius).toBe("20px 0px 20px 8px");
    expect(shape.style.filter).toContain("drop-shadow(");
  });

  // Fine grain is a background and coarse grain an image as large as the
  // shape, which is wide enough here for a wrong size to show.
  it.each([2, 5])("keeps the %dpx grain it has beside a line of whole pixels", (size) => {
    const grain = (strokeWidthPx: number) => {
      const shape = draw(
        rect({
          width: 1032,
          strokeWidthPx,
          effects: [{ type: "noise", color: SOLID, size, density: 0.5 }],
        }),
      ).firstElementChild!;
      const overlay = [...shape.children].find((el) => el.tagName === "DIV") as HTMLElement;
      const { inset } = overlay.style;
      overlay.style.inset = "";
      return { inset, painted: overlay.outerHTML };
    };
    const { painted } = grain(2);
    expect(grain(2.5)).toEqual({ inset: "2px", painted });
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
