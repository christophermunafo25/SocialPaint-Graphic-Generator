// Gradient CSS from the shared gradient shape (TextGradient). One builder
// for every surface that paints a gradient as CSS: the canvas background,
// rect shapes and text fills. SVG shapes build their own element from the
// same fields (radialGeometry).

import { parseHex, type RGBA } from "../color";
import type { TextGradient } from "../types";

const round = (v: number, steps: number) => Math.round(v * steps) / steps;
const pct = (share: number) => `${round(share * 100, 10000)}%`;

/** The radial gradient's centre and radii as fractions of the box, with
 * the defaults filled in: centred, touching the box's sides. */
export function radialGeometry(g: Pick<TextGradient, "center" | "radius">): {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
} {
  return {
    cx: g.center?.x ?? 0.5,
    cy: g.center?.y ?? 0.5,
    rx: g.radius?.x ?? 0.5,
    ry: g.radius?.y ?? 0.5,
  };
}

/** The line a linear gradient runs along when an SVG paints it over `box`, in
 * the box's own units. It is CSS's: through the centre at the gradient's
 * angle, just long enough for the end colors to meet the corners. */
export function linearGeometry(
  g: Pick<TextGradient, "angle">,
  box: { x: number; y: number; width: number; height: number },
): { x1: number; y1: number; x2: number; y2: number } {
  const turn = (g.angle * Math.PI) / 180;
  const [dx, dy] = [Math.sin(turn), -Math.cos(turn)];
  const half = (Math.abs(box.width * dx) + Math.abs(box.height * dy)) / 2;
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  return { x1: cx - half * dx, y1: cy - half * dy, x2: cx + half * dx, y2: cy + half * dy };
}

/** A stop's color: #RRGGBB(AA), or the rgba() an import writes for a
 * see-through one. */
function stopColor(color: string): RGBA | null {
  const m = /^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)$/.exec(color);
  if (!m) return parseHex(color);
  const [r, g, b, a] = m.slice(1).map(Number);
  return { r, g, b, a };
}

/** Steps between two stops that follow CSS's mix (svgStops). Sixteen stay
 * within 4 levels in 255 of it whatever the colors. */
const MIX_STEPS = 16;

/** The stops for an SVG gradient that is to paint what gradientCss paints,
 * offsets in percent.
 *
 * CSS weighs each color by its opacity as it mixes two stops, and SVG
 * doesn't, so a fade from orange to a clear black would turn brown on the
 * way. Where color and opacity change together, stops in between follow
 * CSS. */
export function svgStops(g: Pick<TextGradient, "stops">): Array<{ offset: number; color: string }> {
  // A stop behind the one it follows paints at that one, in CSS too. The
  // gradient editor sends them so while a stop is dragged past the next.
  let reached = -Infinity;
  const stops = g.stops.map(({ position, color }) => {
    reached = Math.max(reached, Math.round(position * 100));
    return { offset: reached, color };
  });
  return stops.flatMap((to, i) => {
    const from = stops[i - 1];
    const a = from ? stopColor(from.color) : null;
    const b = stopColor(to.color);
    if (!a || !b || a.a === b.a || (a.r === b.r && a.g === b.g && a.b === b.b)) return [to];
    return Array.from({ length: MIX_STEPS + 1 }, (_, step) => {
      const t = step / MIX_STEPS;
      const alpha = a.a + (b.a - a.a) * t;
      // A clear end has the color it fades from, or to.
      const share = alpha > 0 ? (b.a * t) / alpha : 1 - t;
      const mixed = (["r", "g", "b"] as const).map((c) => Math.round(a[c] + (b[c] - a[c]) * share));
      return {
        offset: from.offset + (to.offset - from.offset) * t,
        color: `rgba(${mixed.join(", ")}, ${Math.round(alpha * 1000) / 1000})`,
      };
    });
  });
}

/** CSS for a gradient. Absent `kind` is linear, exactly the pre-radial
 * output.
 *
 * `boxes` writes it for an image that many times the box's width and
 * height, centred on it: the gradient still runs across the box, and the
 * image has paint for what reaches past it. Only percentages, because
 * Chromium and Firefox drop a radial gradient whose radius mixes in px. */
export function gradientCss(g: TextGradient, boxes = 1): string {
  const at = (share: number) => pct(0.5 + (share - 0.5) / boxes);
  const stops = (place: (share: number) => string) =>
    g.stops.map((s) => `${s.color} ${place(round(s.position, 10000))}`).join(", ");
  if (g.kind === "radial") {
    const { cx, cy, rx, ry } = radialGeometry(g);
    const radius = (share: number) => pct(round(share, 10000) / boxes);
    const centre = (share: number) => at(round(share, 10000));
    return `radial-gradient(${radius(rx)} ${radius(ry)} at ${centre(cx)} ${centre(cy)}, ${stops(pct)})`;
  }
  return `linear-gradient(${g.angle}deg, ${stops(at)})`;
}
