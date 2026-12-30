import { describe, expect, it } from "vitest";
import { gradientCss, radialGeometry } from "./gradient";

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
