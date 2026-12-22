// The measured character limits an import gives text, kept apart from the
// rest of the import's preparation so the stack limits
// (../templates/stackLimits.ts) and the import (./importPrepare.ts) can both
// use them. Pure.

import type { BrandKit, TemplateField } from "../types";
import type { ResolvedFieldStyle } from "../brand/resolveStyle";
import { characterBudget, type MeasurableSchema } from "../generate/measureProposal";
import {
  DEFAULT_FONT_SIZE,
  DEFAULT_LINE_HEIGHT,
  minFontSizeFor,
  type LineMeasurer,
} from "../render/autoFit";

const FALLBACK_SAMPLE = "Sample copy a member replaces with their own";
const SAMPLE_LENGTH = 600;

/** A long run of the designer's own copy: real glyphs in real proportions,
 * with real places to break. */
function longSample(field: TemplateField): string {
  const source = (field.placeholder ?? "").replace(/\s+/g, " ").trim() || FALLBACK_SAMPLE;
  let out = source;
  while (out.length < SAMPLE_LENGTH) out += ` ${source}`;
  return out;
}

/** A pill's measured character limit in a template: the most of its own
 * copy that measures as fitting where it stands, as it paints. Outside a
 * stack that is the room it has (plateRoom); in a stack it is what the
 * stack can hold before it leaves the canvas. The import gives a pill this
 * limit, and the editor measures it again when a pill joins a stack
 * (../templates/stackLimits.ts). */
export function pillLimit(
  scene: MeasurableSchema,
  field: TemplateField,
  style: ResolvedFieldStyle,
  kit: BrandKit | null,
  measure: LineMeasurer,
): number {
  return characterBudget(scene, {}, kit, measure, field, style, longSample(field));
}

/** The limit of a text field without a plate: the most of its own copy
 * that fits its box at its shrink floor (LIMIT_FLOOR_SCALE when it has
 * none), inside `lines` when its layer names them. */
export function boxLimit(
  field: TemplateField,
  style: ResolvedFieldStyle,
  kit: BrandKit | null,
  measure: LineMeasurer,
  canvas: { canvasWidth: number; canvasHeight: number },
  lines?: number,
): number {
  const probeStyle =
    style.minFontScale === undefined && style.minFontSizePx === undefined
      ? { ...style, minFontScale: LIMIT_FLOOR_SCALE }
      : style;
  let probe = field;
  if (lines !== undefined && field.type === "multiline") {
    const base = style.fontSizePx ?? DEFAULT_FONT_SIZE;
    const shrinks = style.textSizing === "shrink" || style.textSizing === "fill";
    const size = shrinks ? minFontSizeFor(probeStyle, base) : base;
    const lineBox = size * (style.lineHeight ?? DEFAULT_LINE_HEIGHT);
    probe = { ...field, height: Math.min(field.height, lines * lineBox + 0.5) };
  }
  return characterBudget(
    { fields: [probe], canvasWidth: canvas.canvasWidth, canvasHeight: canvas.canvasHeight },
    {},
    kit,
    measure,
    probe,
    probeStyle,
    longSample(field),
  );
}

/** The floor a character limit is measured at when a field has no floor of
 * its own. Such a field shrinks to the 18px default (CJ, 2026-10-04), which
 * fits a member's longer copy, but a limit measured there would let a
 * headline's copy run to a few hundred characters. Three quarters of the
 * set size keeps the copy near the size the design gave it. */
export const LIMIT_FLOOR_SCALE = 0.75;

const MAX_NAMED = 4;

/** "Headline", "Headline and Photo", "Headline, Call to action and Photo",
 * and past four names, the rest as a count. */
export function nameList(names: string[]): string {
  const shown = names.slice(0, MAX_NAMED);
  const rest = names.length - shown.length;
  if (rest > 0) return `${shown.join(", ")} and ${rest} more`;
  if (shown.length <= 1) return shown.join("");
  return `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}`;
}
