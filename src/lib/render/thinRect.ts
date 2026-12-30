// Rectangles thin enough to be a line, which is how a line imports from Figma.
//
// A browser paints a box's background on whole pixels, so one 1.5px tall comes
// out 2px or 1px, by where it sits. That is a third of a line and nothing to a
// card, so thin rects keep their fractions and are drawn as a path, and every
// other box stays with the browser, crisp beside its neighbors.

import type { TemplateField } from "../types";
import { fieldStroke, readEffects } from "./effects";

/** Under this many px a rect's side is a line's thickness. From here up, the
 * half pixel a browser may be off by is an eighth of it or less. */
const THIN_UNDER_PX = 4;

const isRect = (field: Pick<TemplateField, "type" | "shape">): boolean =>
  field.type === "shape" && (field.shape ?? "rect") === "rect";

/** Whether a side of the field, `px` long, is a line's thickness. */
export const isThinSide = (field: Pick<TemplateField, "type" | "shape">, px: number): boolean =>
  isRect(field) && px < THIN_UNDER_PX;

/** Whether that thickness has a fraction of a pixel to keep. Whole ones go
 * where they always went. */
export const keepsFraction = (field: Pick<TemplateField, "type" | "shape">, px: number): boolean =>
  isThinSide(field, px) && !Number.isInteger(px);

const hasFineSide = (
  field: Pick<TemplateField, "type" | "shape">,
  size: { width: number; height: number },
): boolean => keepsFraction(field, size.width) || keepsFraction(field, size.height);

/** Whether the field is a line with a fraction of a pixel to keep, at `size`:
 * in its thickness or, when it is turned, in where its middle is. */
export const isFineLine = (
  field: Pick<TemplateField, "type" | "shape" | "x" | "y" | "width" | "height" | "rotation">,
  size: { width: number; height: number } = field,
): boolean =>
  hasFineSide(field, size) ||
  (Boolean(field.rotation) &&
    (isThinSide(field, size.width) || isThinSide(field, size.height)) &&
    !(Number.isInteger(field.x) && Number.isInteger(field.y)));

/** Whether the renderer draws this field as a thin rect, at the size it paints.
 *
 * One with an outline is not: the outline is what shows, and it is drawn as it
 * is round any box. Nor is one with an inner shadow or grain, which are laid
 * over the box as the browser rounds it, and would not match a path. */
export function drawsAsThinRect(
  field: TemplateField,
  size: { width: number; height: number },
): boolean {
  return (
    hasFineSide(field, size) &&
    !fieldStroke(field) &&
    !readEffects(field.effects).some((e) => e.type === "innerShadow" || e.type === "noise")
  );
}
