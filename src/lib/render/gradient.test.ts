import { describe, expect, it } from "vitest";
import { gradientCss, linearGeometry, radialGeometry, svgStops } from "./gradient";

const stops = [
  { position: 0, color: "#17FF7E" },
  { position: 1, color: "#082A23" },
];

describe("gradientCss", () => {
  it("builds exactly the pre-radial CSS when kind is absent", () => {
    expect(gradientCss({ angle: 135, stops })).toBe(
      "linear-gradient(135deg, #17FF7E 0%, #082A23 100%)",
    );
    expect(gradientCss({ angle: 135, stops, kind: "linear" })).toBe(
      "linear-gradient(135deg, #17FF7E 0%, #082A23 100%)",
    );
  });

  it("keeps a stop to a hundredth of a percent, and a whole percent as it was", () => {
    const from = (position: number) =>
      gradientCss({ angle: 90, stops: [{ position, color: "#17FF7E" }, stops[1]] });
    expect(from(5 / 12)).toBe("linear-gradient(90deg, #17FF7E 41.67%, #082A23 100%)");
    for (let whole = 0; whole <= 100; whole++) {
      expect(from(whole / 100)).toBe(`linear-gradient(90deg, #17FF7E ${whole}%, #082A23 100%)`);
    }
  });

  it("centres a radial gradient on the box by default", () => {
    expect(gradientCss({ angle: 0, stops, kind: "radial" })).toBe(
      "radial-gradient(50% 50% at 50% 50%, #17FF7E 0%, #082A23 100%)",
    );
  });

  it("places a corner glow by centre and radii, ignoring the angle", () => {
    expect(
      gradientCss({
        angle: 90,
        stops,
        kind: "radial",
        center: { x: 1, y: 0 },
        radius: { x: 0.8, y: 0.6 },
      }),
    ).toBe("radial-gradient(80% 60% at 100% 0%, #17FF7E 0%, #082A23 100%)");
  });
});

describe("gradientCss for an image several boxes large", () => {
  // Centred on it, a 5 x 5 image keeps the box in its middle fifth, from
  // 40% to 60% across and down.
  it("runs a linear gradient across the box in the middle", () => {
    expect(gradientCss({ angle: 33, stops }, 5)).toBe(
      "linear-gradient(33deg, #17FF7E 40%, #082A23 60%)",
    );
  });

  it("keeps a radial gradient's center and radii on the box, and its stops on the radius", () => {
    expect(
      gradientCss(
        { angle: 0, stops, kind: "radial", center: { x: 1, y: 0 }, radius: { x: 0.8, y: 0.6 } },
        5,
      ),
    ).toBe("radial-gradient(16% 12% at 60% 40%, #17FF7E 0%, #082A23 100%)");
  });

  it("rounds a center of one box as it always has", () => {
    const center = { x: 1 / 3, y: 0.2 };
    expect(gradientCss({ angle: 0, stops, kind: "radial", center }, 1)).toBe(
      "radial-gradient(50% 50% at 33.33% 20%, #17FF7E 0%, #082A23 100%)",
    );
  });
});

describe("linearGeometry", () => {
  const box = { x: 3, y: 3, width: 200, height: 60 };
  const ends = (angle: number) =>
    Object.values(linearGeometry({ angle }, box)).map((v) => Math.round(v * 100) / 100);

  it("crosses the box at the gradient's angle, 0 being up", () => {
    expect(ends(0)).toEqual([103, 63, 103, 3]);
    expect(ends(90)).toEqual([3, 33, 203, 33]);
    expect(ends(270)).toEqual([203, 33, 3, 33]);
  });

  it("runs past a box it crosses aslant, so its end colors meet the corners", () => {
    const [x1, y1, x2, y2] = ends(135);
    expect([x1, y1, x2, y2]).toEqual([38, -32, 168, 98]);
    // The corner it starts from is level with its start, along the gradient.
    const along = (x: number, y: number) => (x - x1) * (x2 - x1) + (y - y1) * (y2 - y1);
    expect(along(3, 3)).toBe(0);
    expect(along(203, 63)).toBe(along(x2, y2));
  });
});

describe("svgStops", () => {
  const between = (from: string, to: string) =>
    svgStops({
      stops: [
        { position: 0.2, color: from },
        { position: 0.6, color: to },
      ],
    });

  it("keeps a stop to a hundredth of a percent, as gradientCss does", () => {
    const at = (position: number) =>
      svgStops({ stops: [{ position, color: "#17FF7E" }, stops[1]] })[0].offset;
    expect(at(5 / 12)).toBe(41.67);
    for (let whole = 0; whole <= 100; whole++) expect(at(whole / 100)).toBe(whole);
  });

  it("leaves stops alone where only the color or only the opacity changes", () => {
    for (const [from, to] of [
      ["#17FF7E", "#082A23"],
      ["#17FF7E80", "#082A2380"],
      ["#17FF7E", "#17FF7E00"],
      ["#17FF7E", "var(--accent)"],
    ]) {
      expect(between(from, to)).toEqual([
        { offset: 20, color: from },
        { offset: 60, color: to },
      ]);
    }
  });

  // CSS weighs a color by its opacity. Halfway to a clear black an orange is
  // still that orange at half its opacity, where SVG would have browned it.
  it.each(["#00000000", "rgba(0, 0, 0, 0.000)"])("fades to %s as CSS does", (clear) => {
    const [first, ...steps] = between("#FF8800", clear);
    expect(first).toEqual({ offset: 20, color: "#FF8800" });
    expect(steps[0]).toEqual({ offset: 20, color: "rgba(255, 136, 0, 1)" });
    expect(steps).toContainEqual({ offset: 40, color: "rgba(255, 136, 0, 0.5)" });
    expect(steps[steps.length - 1]).toEqual({ offset: 60, color: "rgba(255, 136, 0, 0)" });
  });

  it("fades in from a clear color as CSS does", () => {
    const steps = between("#00000000", "#FF8800");
    expect(steps[1]).toEqual({ offset: 20, color: "rgba(255, 136, 0, 0)" });
    expect(steps).toContainEqual({ offset: 40, color: "rgba(255, 136, 0, 0.5)" });
  });

  it("holds a stop that lies behind the one before it to that one, as CSS does", () => {
    const steps = svgStops({
      stops: [
        { position: 0, color: "#17FF7E" },
        { position: 0.8, color: "#FF8800" },
        { position: 0.5, color: "#FF880000" },
        { position: 1, color: "#FFFFFF" },
      ],
    });
    expect(steps.slice(0, 4).map((s) => s.offset)).toEqual([0, 80, 80, 80]);
    expect(steps).toContainEqual({ offset: 90, color: "rgba(255, 255, 255, 0.5)" });
  });

  it("weighs both colors where neither is clear", () => {
    // Halfway from white at 100% to black at 50%: 0.75 opaque, and the white
    // has two thirds of the weight.
    expect(between("#FFFFFF", "rgba(0, 0, 0, 0.5)")).toContainEqual({
      offset: 40,
      color: "rgba(170, 170, 170, 0.75)",
    });
  });

  it("stays within 4 levels of CSS's mix between its steps", () => {
    // White fading to an all but clear black strays the most. Over black, what
    // paints is the color's level times its opacity: in CSS a straight line.
    const steps = between("#FFFFFF", "rgba(0, 0, 0, 0.004)")
      .slice(1)
      .map(({ color }) => color.match(/[\d.]+/g)!.map(Number))
      .map(([level, , , alpha]) => ({ level, alpha }));
    const off = steps.slice(1).map((next, i) => {
      const middle = (key: "level" | "alpha") => (steps[i][key] + next[key]) / 2;
      const css = 255 * (1 - (i + 0.5) / (steps.length - 1));
      return Math.abs(middle("level") * middle("alpha") - css);
    });
    expect(Math.max(...off)).toBeLessThan(4);
  });
});

describe("radialGeometry", () => {
  it("fills the defaults it leaves out", () => {
    expect(radialGeometry({ center: { x: 0.2, y: 0.3 } })).toEqual({
      cx: 0.2,
      cy: 0.3,
      rx: 0.5,
      ry: 0.5,
    });
  });
});
