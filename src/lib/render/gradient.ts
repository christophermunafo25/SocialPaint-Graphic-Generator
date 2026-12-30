// Gradient CSS from the shared gradient shape (TextGradient). One builder
// for every surface that paints a gradient as CSS: the canvas background,
// rect shapes and text fills. SVG shapes build their own element from the
// same fields (radialGeometry).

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
