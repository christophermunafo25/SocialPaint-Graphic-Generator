import { describe, expect, it } from "vitest";
import { clipPathFor } from "./clip";

const box = { x: 100, y: 200, width: 200, height: 100 };

describe("clipPathFor", () => {
  it("measures the clip from the box's top-left corner", () => {
    const clip = { x: 150, y: 180, width: 100, height: 80 };
    expect(clipPathFor(box, clip)).toBe("polygon(50px -20px, 150px -20px, 150px 60px, 50px 60px)");
  });

  it("scales into the box's own pixels", () => {
    const clip = { x: 150, y: 180, width: 100, height: 80 };
    expect(clipPathFor(box, clip, 0, 0.5)).toBe(
      "polygon(25px -10px, 75px -10px, 75px 30px, 25px 30px)",
    );
  });

  it("undoes the box's rotation about its center", () => {
    // Rotated a quarter turn clockwise, the box's own top edge faces right on
    // the canvas: a clip that keeps the canvas's right half of the box keeps
    // the box's own top half.
    const square = { x: 0, y: 0, width: 100, height: 100 };
    const right = { x: 50, y: 0, width: 50, height: 100 };
    const path = clipPathFor(square, right, 90);
    const points = /polygon\((.*)\)/
      .exec(path)![1]
      .split(", ")
      .map((p) => p.split(" ").map((v) => Math.round(parseFloat(v))));
    expect(points).toEqual([
      [0, 50],
      [0, 0],
      [100, 0],
      [100, 50],
    ]);
  });
});
