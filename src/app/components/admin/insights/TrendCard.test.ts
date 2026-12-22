import { describe, expect, it } from "vitest";
import { axisTop, monotonePath } from "./TrendCard";

/** The path's segments as [start, control 1, control 2, end] y values. */
function segments(d: string): number[][] {
  const nums = (s: string) => s.split(/[ ,]/).filter(Boolean).map(Number);
  const start = nums(d.slice(1, d.indexOf("C")));
  const out: number[][] = [];
  let prevY = start[1];
  for (const part of d.split("C").slice(1)) {
    const [, y1, , y2, , y3] = nums(part);
    out.push([prevY, y1, y2, y3]);
    prevY = y3;
  }
  return out;
}

describe("axisTop", () => {
  it("is always two steps and never below the peak", () => {
    for (const max of [0, 1, 2, 3, 7, 11, 72, 2000]) {
      const { top, step } = axisTop(max);
      expect(top).toBe(step * 2);
      expect(top).toBeGreaterThanOrEqual(max);
    }
    expect(axisTop(2)).toEqual({ top: 2, step: 1 });
  });
});

describe("monotonePath", () => {
  it("never overshoots a segment's ends, so it never dips below the baseline", () => {
    const ys = [100, 100, 20, 0, 60, 100, 100, 35, 90];
    const d = monotonePath(ys.map((y, i) => [i * 10, y]));
    for (const [a, c1, c2, b] of segments(d)) {
      const lo = Math.min(a, b) - 1e-6;
      const hi = Math.max(a, b) + 1e-6;
      expect(c1).toBeGreaterThanOrEqual(lo);
      expect(c1).toBeLessThanOrEqual(hi);
      expect(c2).toBeGreaterThanOrEqual(lo);
      expect(c2).toBeLessThanOrEqual(hi);
    }
  });

  it("keeps a flat run flat and handles one or no point", () => {
    const d = monotonePath([
      [0, 100],
      [50, 100],
      [100, 100],
    ]);
    for (const seg of segments(d)) expect(new Set(seg)).toEqual(new Set([100]));
    expect(monotonePath([])).toBe("");
    expect(monotonePath([[50, 40]])).toBe("M50,40");
  });
});
