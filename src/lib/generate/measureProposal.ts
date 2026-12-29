// The measurement pass over a generated proposal — the phase that decides
// whether Generate is good. The Edge Function can check character counts and
// nothing else (Deno has no font stack); this module measures every proposed
// value against real glyphs, through the SAME machinery every surface renders
// with (autoFit + the layout pass), so measurement can never diverge from
// painting.
//
// Pure: the only I/O is the injected LineMeasurer — canvas-backed in the app
// (createCanvasMeasurer), a deterministic fake under vitest, exactly like
// layout.test.ts.

import type { BrandKit, FieldValues, LayoutGroup, TemplateField, TemplateSchema } from "../types";
import { isFreeGroup } from "../types";
import { resolveFieldStyle, type ResolvedFieldStyle } from "../brand/resolveStyle";
import {
  DEFAULT_FONT_SIZE,
  measuredTextHeight,
  measuredTextWidth,
  type LineMeasurer,
} from "../render/autoFit";
import {
  computeLayout,
  groupFieldKeys,
  groupOfField,
  platePad,
  typesetFieldText,
  type LayoutOptions,
  type LayoutResult,
} from "../render/layout";
import { plateRoom, type PlacedElement } from "../render/plateRoom";
import { memberValue, withLineText } from "../templates/joinedLine";

/** How one proposed value sits in its box:
 *  - "fits": nothing to do.
 *  - "shrinks": textSizing shrink/fill fitted it below the set size but at or
 *    above the floor — acceptable by design, nothing to do.
 *  - "overflows": the shrink hit its floor, a free box grew past its authored
 *    extent, a plate outgrew the room it has, or a containing group
 *    overflows the canvas. Repair material. */
export type FieldFit = "fits" | "shrinks" | "overflows";

export interface FieldMeasurement {
  fieldKey: string;
  label: string;
  fit: FieldFit;
  /** The value that was measured. */
  value: string;
  /** Only when fit === "overflows": the largest character count that
   * measurably fits (with a safety margin) — the hard budget a repair
   * request carries. */
  characterBudget?: number;
}

export interface ProposalMeasurement {
  /** One entry per filled, member-editable text/multiline field. */
  fields: FieldMeasurement[];
  /** True when nothing overflows — the proposal can be shown as-is. */
  ok: boolean;
}

export type MeasurableSchema = Pick<
  TemplateSchema,
  "fields" | "layoutGroups" | "canvasWidth" | "canvasHeight"
>;

/** How far a free multiline box may grow past its authored height before
 * that counts as overflow. A line box is the font size times the line
 * height, rarely a whole pixel, while boxes are drawn to whole pixels: a
 * one-line 26px subhead at 1.36 is 35.36 tall in a 35px box. That growth
 * is rounding no one can see, and without the allowance every value in
 * such a box measured as overflowing, whatever its length, so no repair
 * could ever fit it. Half a pixel admits rounding and never a line. */
const SUBPIXEL_PX = 0.5;

type StackAxis = LayoutGroup["direction"] | undefined;

/** The direction of the stack that directly holds a field, or undefined for
 * a field in a plain group or in no group. */
function stackAxisOf(schema: MeasurableSchema, field: TemplateField): StackAxis {
  const group = groupOfField(field.fieldKey, schema.layoutGroups);
  return group && !isFreeGroup(group) ? group.direction : undefined;
}

/** How far a field paints past the left, top, right and bottom of its clip
 * box, 0 where it stays inside. */
type Sides = readonly [number, number, number, number];
const INSIDE: Sides = [0, 0, 0, 0];

/** How far a field paints past each side of its clip box in one layout,
 * turned the way it paints. A field no stack clips paints whole. */
function cutOf(layout: LayoutResult, field: TemplateField): Sides {
  const clip = layout.clipRects.get(field.id);
  const r = layout.fieldRects.get(field.id);
  if (!clip || !r) return INSIDE;
  const rad = ((field.rotation ?? 0) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const halfW = (r.width * cos + r.height * sin) / 2;
  const halfH = (r.width * sin + r.height * cos) / 2;
  const cx = r.x + r.width / 2;
  const cy = r.y + r.height / 2;
  return [
    Math.max(0, clip.x - (cx - halfW)),
    Math.max(0, clip.y - (cy - halfH)),
    Math.max(0, cx + halfW - (clip.x + clip.width)),
    Math.max(0, cy + halfH - (clip.y + clip.height)),
  ];
}

/** What measuring reads from the template as designed, every field showing
 * its placeholder or its fixed text, so it belongs to the template and one
 * field's value never moves another field's reading. The designed layout
 * is computed on first use and once, so a template that never asks never
 * pays for it. */
interface Designed {
  /** The room a plate outside a stack is held to (plateRoom). */
  room: (field: TemplateField, fontSizePx: number) => number;
  /** How far the field paints past its clip box as designed. */
  cut: (field: TemplateField) => Sides;
}

function designedOf(
  schema: MeasurableSchema,
  kit: BrandKit | null,
  measure: LineMeasurer,
): Designed {
  let layout: LayoutResult | undefined;
  const laid = () => (layout ??= computeLayout(schema, {}, kit, measure));
  let placed: PlacedElement[] | undefined;
  const rooms = new Map<string, number>();
  return {
    room: (field, fontSizePx) => {
      const hit = rooms.get(field.id);
      if (hit !== undefined) return hit;
      placed ??= schema.fields.flatMap((f) => {
        const rect = laid().fieldRects.get(f.id);
        return rect ? [{ id: f.id, type: f.type, rect }] : [];
      });
      const room = plateRoom(
        field,
        fontSizePx,
        placed.find((o) => o.id === field.id)?.rect,
        placed,
        { width: schema.canvasWidth, height: schema.canvasHeight },
      );
      rooms.set(field.id, room);
      return room;
    },
    cut: (field) => cutOf(laid(), field),
  };
}

/** Overflow-only classification of one field with one candidate text,
 * against its own box (a containing stack's canvas check is separate).
 *
 * The value is measured as it paints: typesetFieldText gives the size and
 * the string the layout chooses, so a value that ends on an orphan is
 * measured with its last two words joined.
 *
 * Inside a stack, growth along the stack's direction belongs to the stack:
 * the stack pushes its siblings and the canvas check decides. Growth across
 * the stack, and anything outside one, still has to fit the field's box.
 *
 * A plate paints at its set size and hugs, so it is measured that way, with
 * its paddings. In a stack it is held to its box across the stack. Outside
 * one its box is not what stops it: it grows from the edge it holds, and it
 * is too long when it outgrows the room it has (plateRoom). */
function overflowsAlone(
  schema: MeasurableSchema,
  field: TemplateField,
  style: ResolvedFieldStyle,
  text: string,
  measure: LineMeasurer,
  designed: Designed,
): boolean {
  const axis = stackAxisOf(schema, field);
  const singleLine = field.type !== "multiline";
  const size = style.fontSizePx ?? DEFAULT_FONT_SIZE;
  const painted = () => typesetFieldText(field, style, text, measure);

  if (field.plateColor) {
    const pad = platePad(field);
    if (axis === undefined) {
      const extent = singleLine
        ? measuredTextWidth(style, text, size, measure) + pad.x
        : measuredTextHeight(
            true,
            style,
            painted().text,
            size,
            Math.max(1, field.width - pad.x),
            measure,
          ) + pad.y;
      return extent > designed.room(field, size) + SUBPIXEL_PX;
    }
    if (singleLine) {
      return (
        axis === "vertical" &&
        measuredTextWidth(style, text, size, measure) + pad.x > field.width + SUBPIXEL_PX
      );
    }
    const wrapWidth = Math.max(1, field.width - pad.x);
    return (
      axis === "horizontal" &&
      measuredTextHeight(true, style, painted().text, size, wrapWidth, measure) + pad.y >
        field.height + SUBPIXEL_PX
    );
  }

  const mode = style.textSizing ?? "free";
  if (mode === "shrink" || mode === "fill") {
    // A stack hugs a single line at whatever size it fits, floor included.
    if (singleLine && axis === "horizontal") return false;
    return painted().overflows;
  }
  // Free: the font size is fixed. A multiline box grows taller as lines
  // wrap — growth past the authored height is the overflow signal for
  // generated copy. A single line never wraps, so its signal is width.
  if (singleLine) {
    return axis !== "horizontal" && measuredTextWidth(style, text, size, measure) > field.width;
  }
  return (
    axis !== "vertical" &&
    measuredTextHeight(true, style, painted().text, size, field.width, measure) >
      field.height + SUBPIXEL_PX
  );
}

/** Groups that (directly or nested) contain the field. */
function containingGroups(schema: MeasurableSchema, fieldKey: string) {
  const groups = schema.layoutGroups ?? [];
  return groups.filter((g) => groupFieldKeys(g, groups).includes(fieldKey));
}

/** Text a clipping stack can cut. Photos, shapes and icons it cuts are what
 * Clip content is for. */
const holdsCopy = (f: TemplateField): boolean =>
  f.type === "text" || f.type === "multiline" || f.type === "select";

/** The keys of every field in a stack that clips (Clip content) once it
 * cuts off text, fixed or not, further than the template as designed does:
 * that part of the copy would not paint. Text the design itself runs past
 * the frame is the design's. Like a stack that runs off the canvas, any of
 * its fields can make the room, so all of them answer for it. */
function cutGroupKeys(
  schema: MeasurableSchema,
  layout: LayoutResult,
  among: LayoutGroup[],
  designed: Designed,
): Set<string> {
  const out = new Set<string>();
  const clipping = among.filter((g) => g.clip && !isFreeGroup(g));
  if (!clipping.length) return out;
  const all = schema.layoutGroups ?? [];
  const cut = new Set<string>();
  for (const f of schema.fields) {
    if (!holdsCopy(f)) continue;
    const now = cutOf(layout, f);
    if (now.every((d) => d <= SUBPIXEL_PX)) continue;
    const was = designed.cut(f);
    if (now.some((d, i) => d > was[i] + SUBPIXEL_PX)) cut.add(f.fieldKey);
  }
  for (const g of clipping) {
    const keys = groupFieldKeys(g, all);
    if (keys.some((k) => cut.has(k))) for (const k of keys) out.add(k);
  }
  return out;
}

/** fitsInContext with the template as designed already in hand, so a pass that
 * asks many times (a budget's search, every field of a proposal) lays the
 * template out as designed once. */
function fitsWith(
  designed: Designed,
  schema: MeasurableSchema,
  values: FieldValues,
  kit: BrandKit | null,
  measure: LineMeasurer,
  field: TemplateField,
  style: ResolvedFieldStyle,
  text: string,
  opts: LayoutOptions,
): boolean {
  return (
    !overflowsAlone(schema, field, style, text, measure, designed) &&
    stacksHold(designed, schema, withLineText(field, values, text), kit, measure, field, opts)
  );
}

/** Whether every group around a field takes these values: still on the
 * canvas, and none that clips cutting off copy it doesn't as designed. */
function stacksHold(
  designed: Designed,
  schema: MeasurableSchema,
  values: FieldValues,
  kit: BrandKit | null,
  measure: LineMeasurer,
  field: TemplateField,
  opts: LayoutOptions,
): boolean {
  const groups = containingGroups(schema, field.fieldKey);
  if (groups.length === 0) return true;
  const layout = computeLayout(schema, values, kit, measure, opts);
  return (
    groups.every((g) => layout.groupRects.get(g.id)?.overflows !== true) &&
    cutGroupKeys(schema, layout, groups, designed).size === 0
  );
}

/** Does this candidate text keep the field inside its box (for a plate
 * outside a stack, inside its room) AND keep every containing group on the
 * canvas? The group half re-runs the real layout pass with the candidate
 * substituted, so the budget accounts for stack growth, not just the
 * field's own box. */
export function fitsInContext(
  schema: MeasurableSchema,
  values: FieldValues,
  kit: BrandKit | null,
  measure: LineMeasurer,
  field: TemplateField,
  style: ResolvedFieldStyle,
  text: string,
  opts: LayoutOptions,
): boolean {
  const designed = designedOf(schema, kit, measure);
  return fitsWith(designed, schema, values, kit, measure, field, style, text, opts);
}

/** The group half of fitsInContext on its own, for values as they are: a
 * field that outgrows its own box still passes. */
export function fitsInStacks(
  schema: MeasurableSchema,
  values: FieldValues,
  kit: BrandKit | null,
  measure: LineMeasurer,
  field: TemplateField,
): boolean {
  return stacksHold(designedOf(schema, kit, measure), schema, values, kit, measure, field, {});
}

/** Safety margin on a measured budget: the repair writes DIFFERENT glyphs
 * than the ones measured, so the budget backs off rather than handing the
 * model a limit that only the failed value's exact letters could meet. */
export const BUDGET_MARGIN = 0.9;

/** characterBudget with the template as designed already in hand. */
function budgetWith(
  designed: Designed,
  schema: MeasurableSchema,
  values: FieldValues,
  kit: BrandKit | null,
  measure: LineMeasurer,
  field: TemplateField,
  style: ResolvedFieldStyle,
  value: string,
  opts: LayoutOptions,
): number {
  const fits = (len: number) =>
    len === 0 ||
    fitsWith(
      designed,
      schema,
      values,
      kit,
      measure,
      field,
      style,
      value.slice(0, len).trimEnd(),
      opts,
    );
  let lo = 0;
  let hi = value.length;
  // Largest len with fits(len); fits(0) holds by definition.
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (fits(mid)) lo = mid;
    else hi = mid - 1;
  }
  return Math.floor(lo * BUDGET_MARGIN);
}

/** The largest character count that measurably fits, from a binary search
 * over prefixes of the actual overlong value — real glyphs, not an average-
 * width guess. Zero means this field alone cannot fix the overflow (a
 * sibling in the same group is the real culprit). */
export function characterBudget(
  schema: MeasurableSchema,
  values: FieldValues,
  kit: BrandKit | null,
  measure: LineMeasurer,
  field: TemplateField,
  style: ResolvedFieldStyle,
  value: string,
  opts: LayoutOptions = {},
): number {
  const designed = designedOf(schema, kit, measure);
  return budgetWith(designed, schema, values, kit, measure, field, style, value, opts);
}

/** Measure one proposal's values against the real template. Covers filled,
 * member-editable text and multiline fields; select values are the admin's
 * own options and image fields are never text, so neither is measured.
 * `opts` must match what the surface paints (its emptyFields mode and the
 * look's hidden keys), so a stack is measured the way it will render. */
export function measureProposal(
  schema: MeasurableSchema,
  values: FieldValues,
  kit: BrandKit | null,
  measure: LineMeasurer,
  opts: LayoutOptions = {},
): ProposalMeasurement {
  // One layout pass with the full proposal: a stack that grows off the
  // canvas is an overflow even when every member fits its own box.
  const layout = computeLayout(schema, values, kit, measure, opts);
  const designed = designedOf(schema, kit, measure);
  const groups = schema.layoutGroups ?? [];
  // A stack that clips cuts what runs past its frame, which counts the same.
  const overflowingGroupKeys = new Set([
    ...groups
      .filter((g) => layout.groupRects.get(g.id)?.overflows === true)
      .flatMap((g) => groupFieldKeys(g, groups)),
    ...cutGroupKeys(schema, layout, groups, designed),
  ]);

  const fields: FieldMeasurement[] = [];
  for (const field of schema.fields) {
    if (field.static) continue;
    if (field.type !== "text" && field.type !== "multiline") continue;
    // A joined line is measured as the line its entries join to.
    const value = memberValue(field, values);
    if (typeof value !== "string" || !value) continue;

    const style = resolveFieldStyle(field, kit);
    let fit: FieldFit;
    if (
      overflowsAlone(schema, field, style, value, measure, designed) ||
      overflowingGroupKeys.has(field.fieldKey)
    ) {
      fit = "overflows";
    } else {
      const mode = style.textSizing ?? "free";
      const base = style.fontSizePx ?? DEFAULT_FONT_SIZE;
      // A plate paints at its set size whatever the mode, so it never shrinks.
      fit =
        !field.plateColor &&
        (mode === "shrink" || mode === "fill") &&
        typesetFieldText(field, style, value, measure).fontSizePx < base
          ? "shrinks"
          : "fits";
    }

    const entry: FieldMeasurement = { fieldKey: field.fieldKey, label: field.label, fit, value };
    if (fit === "overflows") {
      entry.characterBudget = budgetWith(
        designed,
        schema,
        values,
        kit,
        measure,
        field,
        style,
        value,
        opts,
      );
    }
    fields.push(entry);
  }

  return { fields, ok: fields.every((f) => f.fit !== "overflows") };
}
