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

  it("weighs both colors where neither is clear", () => {
    // Halfway from white at 100% to black at 50%: 0.75 opaque, and the white
    // has two thirds of the weight.
    expect(between("#FFFFFF", "rgba(0, 0, 0, 0.5)")).toContainEqual({
      offset: 40,
      color: "rgba(170, 170, 170, 0.75)",
    });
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
