import { describe, expect, it } from "vitest";
import type { FieldEffect } from "../types";
import {
  fieldStroke,
  filterCss,
  innerShadowFrames,
  cutOffAtCanvas,
  paintsBeyondBox,
  noiseEffects,
  readEffects,
  readStrokeAlign,
  scaleEffects,
  strokeReach,
} from "./effects";

const drop: FieldEffect = { type: "dropShadow", x: 8, y: 8, blur: 32, color: "#0000001A" };
const inner: FieldEffect = {
  type: "innerShadow",
  x: 0,
  y: 1,
  blur: 0,
  spread: 2,
  color: "#FFFFFF40",
};
const blur: FieldEffect = { type: "layerBlur", radius: 8 };
const noise: FieldEffect = { type: "noise", color: "#FFFFFF1A", size: 0.5, density: 1, seed: 7 };

describe("readEffects", () => {
  it("keeps every well-formed effect in order", () => {
    expect(readEffects([drop, inner, blur, noise])).toEqual([drop, inner, blur, noise]);
  });

  it("reads absent, null and non-arrays as no effects", () => {
    expect(readEffects(undefined)).toEqual([]);
    expect(readEffects(null)).toEqual([]);
    expect(readEffects({ type: "dropShadow" })).toEqual([]);
  });

  it("drops malformed entries and keeps the rest", () => {
    const stored = [
      { type: "dropShadow", x: 1, y: 1, blur: 4, color: "black" }, // not hex
      { type: "dropShadow", x: 1, y: 1, blur: -4, color: "#000000" }, // negative blur
      { type: "backgroundBlur", radius: 4 }, // not a Phase 1 type
      { type: "noise", color: "#FFFFFF", size: 0, density: 1 }, // zero grain
      { type: "noise", color: "#FFFFFF", size: 1, density: 2 }, // density over 1
      "dropShadow",
      drop,
    ];
    expect(readEffects(stored)).toEqual([drop]);
  });

  it("carries only the keys an effect has", () => {
    expect(readEffects([{ ...drop, extra: true }])).toEqual([drop]);
  });
});

describe("readStrokeAlign", () => {
  it("defaults anything unknown to inside, today's stroke", () => {
    expect(readStrokeAlign(undefined)).toBe("inside");
    expect(readStrokeAlign("sideways")).toBe("inside");
    expect(readStrokeAlign("outside")).toBe("outside");
    expect(readStrokeAlign("center")).toBe("center");
  });
});

describe("fieldStroke", () => {
  const line = { strokeColor: "#00000029", strokeWidthPx: 1.5, strokeAlign: "center" as const };
  const stroke = { color: "#00000029", width: 1.5, align: "center" };

  it("reads a shape's stroke, and the outline of a plate behind text", () => {
    expect(fieldStroke({ type: "shape", ...line })).toEqual(stroke);
    for (const type of ["text", "multiline", "select"] as const) {
      expect(fieldStroke({ type, plateColor: "#FFFFFF14", ...line })).toEqual(stroke);
    }
  });

  it("is inside at 1px when only the color is set, and never thinner than 1px", () => {
    const bare = { type: "shape" as const, strokeColor: "#000000" };
    expect(fieldStroke(bare)).toEqual({ color: "#000000", width: 1, align: "inside" });
    expect(fieldStroke({ ...bare, strokeWidthPx: 0.5 })!.width).toBe(1);
  });

  it("is null without a color, and on anything with no edge to draw on", () => {
    expect(fieldStroke({ type: "shape", strokeWidthPx: 4 })).toBeNull();
    expect(fieldStroke({ type: "text", ...line })).toBeNull();
    // A plate left behind by a change of type paints nothing either.
    expect(fieldStroke({ type: "image", plateColor: "#FFFFFF", ...line })).toBeNull();
    expect(fieldStroke({ type: "icon", plateColor: "#FFFFFF", ...line })).toBeNull();
  });
});

describe("strokeReach", () => {
  it("is what a stroke paints past the edge: nothing, half of it, or all of it", () => {
    expect(strokeReach({ width: 3, align: "inside" })).toBe(0);
    expect(strokeReach({ width: 3, align: "center" })).toBe(1.5);
    expect(strokeReach({ width: 3, align: "outside" })).toBe(3);
  });
});

describe("innerShadowFrames", () => {
  it("is empty without inner shadows, so nothing extra is drawn", () => {
    expect(innerShadowFrames([drop, blur, noise])).toEqual([]);
  });

  it("frames the box with a ring whose hole is the box moved by the offset", () => {
    // inner: x 0, y 1, blur 0, spread 2 -> ring = 0 + 0 + 1 + 2 + 4 = 7, outer = 5
    const [frame] = innerShadowFrames([inner]);
    expect(frame).toMatchObject({
      position: "absolute",
      left: "-5px",
      top: "-4px",
      width: "calc(100% + 10px)",
      height: "calc(100% + 10px)",
      border: "7px solid #FFFFFF40",
    });
    // The hole: left -5 + 7 = 2 = 0 + spread; top -4 + 7 = 3 = 1 + spread.
    expect(frame.filter).toBeUndefined(); // no blur, no filter
  });

  it("blurs at half the blur radius and keeps the hole's corners on the box's", () => {
    const soft = { type: "innerShadow", x: 0, y: 6, blur: 16, color: "#00000080" } as const;
    const [frame] = innerShadowFrames([soft], { tl: 20, tr: 20, br: 0, bl: 0 });
    expect(frame.filter).toBe("blur(8px)");
    // ring = 16 + 0 + 6 + 0 + 4 = 26: outer corners are the box's plus the ring.
    expect(frame.borderRadius).toBe("46px 46px 26px 26px");
  });

  it("keeps a blurred hole a hairline inside the box on both axes when nothing moves or shrinks it", () => {
    // In Safari before 26 a blurred ring is not painted when its hole
    // contains everything the layer was asked to paint. A hole that is
    // exactly the box does, so a canvas inner shadow with no offset did not
    // show there.
    const flush = { type: "innerShadow", x: 0, y: 0, blur: 60, color: "#082A2366" } as const;
    const [frame] = innerShadowFrames([flush]);
    // ring = 60 + 4 = 64, and the frame stops 0.02 px short of it all round:
    // the hole is the box less 0.02 px on every side.
    expect(frame).toMatchObject({
      left: "-63.98px",
      top: "-63.98px",
      width: "calc(100% + 127.96px)",
      height: "calc(100% + 127.96px)",
      border: "64px solid #082A2366",
      borderRadius: "64px",
      filter: "blur(30px)",
    });
    // A rounded box gets the same hairline, and its hole keeps the box's corners.
    const [rounded] = innerShadowFrames([flush], { tl: 20, tr: 20, br: 20, bl: 20 });
    expect(rounded).toMatchObject({ left: "-63.98px", borderRadius: "84px 84px 84px 84px" });
  });

  it("keeps the hairline on the one axis an offset leaves flush", () => {
    // The builder's default inner shadow: moved down 4, so top and bottom are
    // off the box's edges already, while left and right would sit on them. A
    // box the canvas cuts off at the top lost this shadow in Safari before 26.
    const down = { type: "innerShadow", x: 0, y: 4, blur: 12, color: "#00000040" } as const;
    // ring = 12 + 4 + 4 = 20, outer = 20.
    expect(innerShadowFrames([down])[0]).toMatchObject({
      left: "-19.98px",
      top: "-16px",
      width: "calc(100% + 39.96px)",
      height: "calc(100% + 40px)",
      border: "20px solid #00000040",
    });
    // And the other way round, with a fractional offset.
    const across = { type: "innerShadow", x: 0.5, y: 0, blur: 12, color: "#00000040" } as const;
    // ring = ceil(12 + 0.5 + 4) = 17, outer = 17.
    expect(innerShadowFrames([across])[0]).toMatchObject({
      left: "-16.5px",
      top: "-16.98px",
      width: "calc(100% + 34px)",
      height: "calc(100% + 33.96px)",
    });
  });

  it("counts an offset under the hairline as none, and one at it as an offset", () => {
    const under = { type: "innerShadow", x: 0.01, y: 3, blur: 12, color: "#00000040" } as const;
    // ring = ceil(12 + 0.01 + 3 + 4) = 20: left = 0.01 - 20 + 0.02.
    expect(innerShadowFrames([under])[0]).toMatchObject({
      left: "-19.97px",
      width: "calc(100% + 39.96px)",
    });
    const at = { type: "innerShadow", x: 0.02, y: 3, blur: 12, color: "#00000040" } as const;
    // ring = ceil(12 + 0.02 + 3 + 4) = 20: left = 0.02 - 20, as it always was.
    expect(innerShadowFrames([at])[0]).toMatchObject({
      left: "-19.98px",
      width: "calc(100% + 40px)",
    });
  });

  it("leaves a hole that a spread shrinks, or an offset moves on both axes, exactly where it was", () => {
    const shrunk = {
      type: "innerShadow",
      x: 0,
      y: 0,
      blur: 12,
      spread: 2,
      color: "#00000040",
    } as const;
    // ring = 12 + 2 + 4 = 18, outer = 16: the hole is the box less 2 px.
    expect(innerShadowFrames([shrunk])[0]).toMatchObject({
      left: "-16px",
      top: "-16px",
      width: "calc(100% + 32px)",
      height: "calc(100% + 32px)",
    });
    const moved = { type: "innerShadow", x: 3, y: 4, blur: 12, color: "#00000040" } as const;
    // ring = 12 + 3 + 4 + 4 = 23, outer = 23.
    expect(innerShadowFrames([moved])[0]).toMatchObject({
      left: "-20px",
      top: "-19px",
      width: "calc(100% + 46px)",
      height: "calc(100% + 46px)",
    });
  });

  it("leaves an unblurred flush ring wholly outside the box, where it paints nothing", () => {
    const hard = { type: "innerShadow", x: 0, y: 0, blur: 0, color: "#000000" } as const;
    // ring = 4, outer = 4: the hole is the box itself. A hairline here would
    // draw a faint line round the box that the shadow does not have.
    expect(innerShadowFrames([hard])[0]).toMatchObject({
      left: "-4px",
      top: "-4px",
      width: "calc(100% + 8px)",
      border: "4px solid #000000",
    });
  });
});

describe("filterCss", () => {
  it("draws drop shadows with box-shadow's blur radius and halves the layer blur", () => {
    expect(filterCss([drop, blur])).toBe("drop-shadow(8px 8px 32px #0000001A) blur(4px)");
  });

  it("skips inner shadows, which a filter can't express", () => {
    expect(filterCss([inner])).toBeUndefined();
  });

  it("returns only the blur when shadows paint elsewhere", () => {
    expect(filterCss([drop, blur], false)).toBe("blur(4px)");
    expect(filterCss([drop], false)).toBeUndefined();
  });
});

describe("noiseEffects", () => {
  it("picks the noise layers in order", () => {
    expect(noiseEffects([drop, noise, blur])).toEqual([noise]);
  });
});

describe("scaleEffects", () => {
  it("scales lengths and leaves colors, density and seeds", () => {
    expect(scaleEffects([drop, inner, blur, noise], 2)).toEqual([
      { ...drop, x: 16, y: 16, blur: 64 },
      { ...inner, x: 0, y: 2, blur: 0, spread: 4 },
      { type: "layerBlur", radius: 16 },
      { ...noise, size: 1 },
    ]);
  });

  it("adds no spread to a shadow that had none", () => {
    expect("spread" in scaleEffects([drop], 2)[0]).toBe(false);
  });
});

describe("scaleEffects on stored JSON", () => {
  it("drops malformed entries instead of saving them back or throwing", () => {
    expect(scaleEffects([null, { type: "backgroundBlur", radius: 4 }, drop], 2)).toEqual([
      { ...drop, x: 16, y: 16, blur: 64 },
    ]);
    expect(scaleEffects({ not: "a list" }, 2)).toEqual([]);
  });
});

describe("paintsBeyondBox", () => {
  const base = { type: "shape" as const };

  it("is true for a drop shadow, a glow or a layer blur, which spill past the box", () => {
    expect(paintsBeyondBox({ ...base, effects: [drop] })).toBe(true);
    expect(paintsBeyondBox({ ...base, effects: [blur] })).toBe(true);
  });

  it("is true for every icon, whose lines may sit on the artwork's edge", () => {
    expect(paintsBeyondBox({ ...base, type: "icon" })).toBe(true);
  });

  it("is false for inner shadows and grain, which stay inside", () => {
    expect(paintsBeyondBox({ ...base, effects: [inner, noise] })).toBe(false);
    expect(paintsBeyondBox(base)).toBe(false);
  });

  it("is true for a shape's center or outside stroke, false for inside or no stroke", () => {
    expect(paintsBeyondBox({ ...base, strokeColor: "#000000", strokeAlign: "outside" })).toBe(true);
    expect(paintsBeyondBox({ ...base, strokeColor: "#000000", strokeAlign: "center" })).toBe(true);
    expect(paintsBeyondBox({ ...base, strokeColor: "#000000" })).toBe(false);
    expect(paintsBeyondBox({ ...base, strokeAlign: "outside" })).toBe(false);
    expect(paintsBeyondBox({ type: "text", strokeColor: "#000000", strokeAlign: "outside" })).toBe(
      false,
    );
  });

  it("is true for a pill's center or outside outline, false for its inside one", () => {
    const pill = { type: "text" as const, plateColor: "#FFFFFF14", strokeColor: "#000000" };
    expect(paintsBeyondBox({ ...pill, strokeAlign: "outside" })).toBe(true);
    expect(paintsBeyondBox({ ...pill, strokeAlign: "center" })).toBe(true);
    expect(paintsBeyondBox(pill)).toBe(false);
  });
});

describe("cutOffAtCanvas", () => {
  const canvas = { width: 1080, height: 1080 };
  const card = { type: "shape" as const };
  const box = { x: 40, y: 40, width: 400, height: 300 };

  it("names a shadow whose blur reaches past the edge", () => {
    const shadow: FieldEffect = { type: "dropShadow", x: 0, y: 8, blur: 48, color: "#00000040" };
    expect(cutOffAtCanvas({ ...card, effects: [shadow] }, box, canvas)).toBe("shadow");
    expect(cutOffAtCanvas({ ...card, effects: [{ ...shadow, blur: 24 }] }, box, canvas)).toBeNull();
  });

  it("calls a centered one a glow", () => {
    const glow: FieldEffect = { type: "dropShadow", x: 0, y: 0, blur: 60, color: "#17FF7E99" };
    expect(cutOffAtCanvas({ ...card, effects: [glow] }, box, canvas)).toBe("glow");
  });

  it("names a center or outside stroke that crosses the edge", () => {
    const flush = { x: 0, y: 200, width: 400, height: 300 };
    expect(
      cutOffAtCanvas(
        { ...card, strokeColor: "#000000", strokeWidthPx: 8, strokeAlign: "outside" },
        flush,
        canvas,
      ),
    ).toBe("stroke");
    expect(
      cutOffAtCanvas({ ...card, strokeColor: "#000000", strokeWidthPx: 8 }, flush, canvas),
    ).toBeNull();
  });

  it("names a pill's outline that crosses the edge", () => {
    const flush = { x: 0, y: 200, width: 400, height: 60 };
    const pill = { type: "text" as const, plateColor: "#FFFFFF14", strokeColor: "#000000" };
    expect(
      cutOffAtCanvas({ ...pill, strokeWidthPx: 2, strokeAlign: "center" }, flush, canvas),
    ).toBe("stroke");
    expect(cutOffAtCanvas({ ...pill, strokeWidthPx: 2 }, flush, canvas)).toBeNull();
  });

  it("names a blur that spills past the edge", () => {
    const flush = { x: 0, y: 200, width: 400, height: 300 };
    expect(
      cutOffAtCanvas({ ...card, effects: [{ type: "layerBlur", radius: 8 }] }, flush, canvas),
    ).toBe("blur");
  });

  it("stays quiet for a field that already bleeds off the canvas", () => {
    const bleed = { x: -20, y: 0, width: 1120, height: 300 };
    const shadow: FieldEffect = { type: "dropShadow", x: 0, y: 8, blur: 48, color: "#00000040" };
    expect(cutOffAtCanvas({ ...card, effects: [shadow] }, bleed, canvas)).toBeNull();
  });
});
