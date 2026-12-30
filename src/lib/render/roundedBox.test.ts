import { describe, expect, it } from "vitest";
import type { CornerRadius } from "../types";
import { roundedBoxPath } from "./roundedBox";

const all = (r: number): CornerRadius => ({ tl: r, tr: r, br: r, bl: r });
const box = { x: 10, y: 20, width: 100, height: 40 };

/** Points along the path, each curve sampled. */
function trace(path: string): Array<[number, number]> {
  let [x, y] = [0, 0];
  return [...path.matchAll(/([MHVC])([^MHVCZ]*)/g)].flatMap(([, command, args]) => {
    const v = args.split(" ").map(Number);
    if (command === "H") x = v[0];
    else if (command === "V") y = v[0];
    else if (command === "M") [x, y] = v;
    else {
      const [x0, y0] = [x, y];
      const on = (t: number, p0: number, p1: number, p2: number, p3: number) =>
        (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3;
      [x, y] = [v[4], v[5]];
      return Array.from({ length: 17 }, (_, i): [number, number] => [
        on(i / 16, x0, v[0], v[2], v[4]),
        on(i / 16, y0, v[1], v[3], v[5]),
      ]);
    }
    return [[x, y]];
  });
}

/** How far a point is from the edge of a rounded box. */
function off([x, y]: [number, number], b: typeof box, r: CornerRadius): number {
  const [dx, dy] = [x - b.x - b.width / 2, y - b.y - b.height / 2];
  const radius = dy < 0 ? (dx < 0 ? r.tl : r.tr) : dx < 0 ? r.bl : r.br;
  const [qx, qy] = [Math.abs(dx) - b.width / 2 + radius, Math.abs(dy) - b.height / 2 + radius];
  return Math.abs(
    Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - radius,
  );
}

describe("roundedBoxPath", () => {
  it.each([
    ["the edge itself", 0],
    ["an edge outside it", 2.5],
    ["an edge inside it", -1.5],
  ])("follows the box and its corners on %s", (_, past) => {
    const radius = { tl: 4, tr: 18, br: 9, bl: 12 };
    const at = {
      x: box.x - past,
      y: box.y - past,
      width: box.width + 2 * past,
      height: box.height + 2 * past,
    };
    const corners = { tl: 4 + past, tr: 18 + past, br: 9 + past, bl: 12 + past };
    const points = trace(roundedBoxPath(box, radius, past));
    expect(points).toHaveLength(1 + 4 * (1 + 17));
    expect(Math.max(...points.map((p) => off(p, at, corners)))).toBeLessThan(0.01);
  });

  it("is a pill with no corners of its own, whichever side is the shorter", () => {
    const tall = { ...box, width: 40, height: 100 };
    expect(roundedBoxPath(box, undefined)).toBe(roundedBoxPath(box, all(20)));
    expect(roundedBoxPath(tall, undefined)).toBe(roundedBoxPath(tall, all(20)));
  });

  it("shrinks corners that don't fit together, as CSS does", () => {
    const radius = { tl: 60, tr: 60, br: 20, bl: 20 };
    expect(roundedBoxPath(box, radius)).toBe(
      roundedBoxPath(box, { tl: 30, tr: 30, br: 10, bl: 10 }),
    );
  });

  it("keeps a square corner square at any distance", () => {
    expect(roundedBoxPath(box, all(0))).toBe("M10 20H110V60H10V20Z");
    expect(roundedBoxPath(box, all(0), 3)).toBe("M7 17H113V63H7V17Z");
    expect(roundedBoxPath(box, all(0), -3)).toBe("M13 23H107V57H13V23Z");
  });

  it("squares a round corner once the edge is further in than its radius", () => {
    expect(roundedBoxPath(box, all(6), -8)).toBe("M18 28H102V52H18V28Z");
  });

  it("stays inside the box where one corner is as tall as the box", () => {
    const points = trace(roundedBoxPath(box, { tl: 0, tr: 40, br: 0, bl: 0 }, -10));
    expect(Math.min(...points.map(([, y]) => y))).toBe(30);
    expect(Math.max(...points.map(([, y]) => y))).toBe(50);
  });

  // One corner as tall as the box, its circle about (70, 60): a line 1.5px
  // wide has to stay that wide all the way round it.
  it("keeps such a corner parallel to the box's own when asked", () => {
    const fromMiddle = (asIs: boolean) =>
      trace(roundedBoxPath(box, { tl: 0, tr: 40, br: 0, bl: 0 }, -1.5, asIs))
        .slice(2, 19)
        .map(([x, y]) => Math.hypot(x - 70, y - 60));
    expect(Math.max(...fromMiddle(true).map((r) => Math.abs(r - 38.5)))).toBeLessThan(0.02);
    expect(Math.max(...fromMiddle(false))).toBeGreaterThan(39);
  });

  it("is empty when nothing is left that far in", () => {
    expect(roundedBoxPath(box, undefined, -19.5)).not.toBe("");
    expect(roundedBoxPath(box, undefined, -20)).toBe("");
    expect(roundedBoxPath({ ...box, width: 0 }, undefined)).toBe("");
  });

  // WebKit drops or doubles a pixel at a pill's tip when its end is two arcs.
  it("never draws an arc", () => {
    expect(roundedBoxPath(box, undefined, 1.5)).toMatch(/^M[-\d. HVCZ]+$/);
  });
});
