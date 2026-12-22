// Clip content (docs/design/auto-layout/PANEL.md): a stack that clips keeps
// its children's painting inside its frame. The layout pass hands each such
// child a clip rect in top-left canvas space (LayoutResult.clipRects); this
// turns it into the CSS that the child's box carries, wherever the box is
// drawn: the renderer and export, and the builder's interaction boxes.

import type { Rect } from "./layout";

const px = (v: number): string => `${Math.round(v * 1000) / 1000}px`;

/** A clip-path that keeps a box's painting inside `clip`, both rects in
 * top-left canvas space. The box rotates about its center by `rotationDeg`
 * after it is placed, and clip-path applies before that transform, so the
 * clip's corners are taken into the box's own unrotated frame. `scale` turns
 * canvas pixels into the box's pixels: the builder draws its boxes at
 * screen scale. Shadows and strokes outside the box clip too, as they do in
 * Figma. */
export function clipPathFor(box: Rect, clip: Rect, rotationDeg = 0, scale = 1): string {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const corners = [
    [clip.x, clip.y],
    [clip.x + clip.width, clip.y],
    [clip.x + clip.width, clip.y + clip.height],
    [clip.x, clip.y + clip.height],
  ];
  const points = corners.map(([x, y]) => {
    const dx = x - cx;
    const dy = y - cy;
    // Undo the box's rotation, then measure from its top-left corner.
    const lx = cos * dx + sin * dy + box.width / 2;
    const ly = -sin * dx + cos * dy + box.height / 2;
    return `${px(lx * scale)} ${px(ly * scale)}`;
  });
  return `polygon(${points.join(", ")})`;
}
