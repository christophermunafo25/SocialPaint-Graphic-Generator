// A measured character limit follows a pill, or a single line of Free text,
// into a stack.
//
// An import gives a pill the most of its own copy that fits the room it has
// (measureLimits in ../figma/importPrepare.ts). For a pill with another
// pill set beside it that is little more than its sample: "Full Time"
// lands with a limit of 9. Auto layout changes the room. In a row the pill
// pushes its neighbours along instead of running into them, so what bounds
// it is the canvas. A row that wraps sends it to a line of its own instead,
// and a row that clips its content stops it at the frame, which the measure
// counts the same as running off the canvas (fitsInContext). The fill page
// stops typing at the limit, so a limit left at 9 would make the row look as
// if it could not grow at all.
//
// A single line of Free text without a plate hugs its copy along a row the
// same way, so it is measured with the pills (CJ, 2026-12-16): its import
// limit is what its own box held, and a stack adds room along the row.
//
// A limit that is exactly what the old room held is a measured one, and it
// is measured again in the stack. The pills of one stack share its room, so
// they are measured together: every one of them at its new limit at once
// still fits, which is what keeps the fill page (which has no other guard)
// from running a row off the canvas. Any other limit is somebody's choice
// (a number typed in the editor, a layer's `max` key the room could hold)
// and stays. A `max` key the import had to lower is indistinguishable from
// a measured limit once it has landed, so the editor passes the ones it
// still remembers as ceilings. The editor only ever raises one: where a
// stack holds a pill to less than the room it had, Publish and bulk fill
// already say so. The import has just measured its limits and shown them to
// nobody, so it also brings one down, where a frame that clips would cut the
// text off or the stack would run off the canvas.
//
// Pure: schemas in, the changed limits out.

import type { BrandKit, FieldValues, LayoutGroup, TemplateField } from "../types";
import type { LineMeasurer } from "../render/autoFit";
import { resolveFieldStyle, type ResolvedFieldStyle } from "../brand/resolveStyle";
import { boxLimit, nameList, pillLimit } from "../figma/importLimits";
import {
  BUDGET_MARGIN,
  fitsInContext,
  fitsInStacks,
  type MeasurableSchema,
} from "../generate/measureProposal";
import { limitSample, ownCopy } from "./publishChecks";
import { withLineText } from "./joinedLine";

/** A pill whose limit a new stack lifts, or brings down on import. */
export interface RaisedLimit {
  fieldId: string;
  label: string;
  from: number;
  to: number;
}

export interface StackLimitOptions {
  /** Whether a face can be measured right now. A limit measured in a
   * fallback's glyphs is worse than the one it replaces, so a pill whose
   * face is not loaded is left alone. Default: every face can. */
  canMeasure?(style: ResolvedFieldStyle): boolean;
  /** By field id, the `max` a layer was keyed with where the import had to
   * lower it to fit: the most that pill is raised to. */
  ceilings?: ReadonlyMap<string, number>;
  /** The import's: bring a limit down where text at it would be cut off, or
   * leave the canvas. Never under the design's own copy. */
  lower?: boolean;
}

/** The longest sample the search tries: as long as the import's own. */
const LONGEST = 600;

interface Candidate {
  field: TemplateField;
  style: ResolvedFieldStyle;
  limit: number;
  ceiling: number;
}

/** The limits a stack lifts. `before` is the template as it stands and
 * `after` the same template with `stack` in place: added to it, or switched
 * on in a plain group it already had.
 *
 * Only the stack's own pills and Free lines are read (a single line,
 * plated or Free, that members fill in). One in a stack nested inside this
 * one was already measured in that stack, and Shrink or Fill text without
 * a plate is bounded by its own box at its floor, which a stack only adds
 * room to. A pill bound to a
 * type style with a limit is left alone, since the fill page enforces the
 * style's. A stack that shrinks its text to fit the canvas is left alone
 * too: every limit in it would be measured at the floor. */
export function limitsRaisedByStack(
  before: MeasurableSchema,
  after: MeasurableSchema,
  stack: LayoutGroup,
  kit: BrandKit | null,
  measure: LineMeasurer,
  opts: StackLimitOptions = {},
): RaisedLimit[] {
  if (stack.shrinkToFit) return [];
  const own = new Set(stack.children);
  const members = after.fields.filter((f) => own.has(f.fieldKey));
  // The import measures a pasted layer against the canvas without the
  // template's groups, so a limit may be what either reading holds.
  const ungrouped: MeasurableSchema = { ...before, layoutGroups: undefined };

  const candidates: Candidate[] = [];
  for (const field of members) {
    if (field.type !== "text" || field.static) continue;
    const limit = field.maxLength;
    if (limit === undefined) continue;
    const style = resolveFieldStyle(field, kit);
    // A pill, or a single line of Free text: both hug their copy along a
    // row, so the stack's room is theirs (CJ, 2026-12-16).
    const freeLine = !field.plateColor && (style.textSizing ?? "free") === "free";
    if (!field.plateColor && !freeLine) continue;
    if (opts.canMeasure && !opts.canMeasure(style)) continue;
    // A bound type style's limit wins over the field's own, and then a new
    // one here would change nothing a member meets.
    if (resolveFieldStyle({ ...field, maxLength: limit + 1 }, kit).maxLength !== limit + 1)
      continue;
    // Measured, not chosen: exactly what the room it had holds.
    const measuredIn = (scene: MeasurableSchema) =>
      freeLine
        ? boxLimit(field, style, kit, measure, scene)
        : pillLimit(scene, field, style, kit, measure);
    if (measuredIn(before) !== limit && measuredIn(ungrouped) !== limit) continue;
    candidates.push({ field, style, limit, ceiling: opts.ceilings?.get(field.id) ?? Infinity });
  }
  if (!candidates.length) return [];

  /** A field's copy at `length`. The design's own copy can be longer than a
   * limit measured with a margin, and a member may leave it as it is, so the
   * import measures no text shorter than that. */
  const sampleAt = (f: TemplateField, length: number) =>
    limitSample(f, opts.lower ? Math.max(length, ownCopy(f).length) : length);

  // Everything else members type into this stack sits at its own limit
  // while the pills are measured.
  const held: FieldValues = {};
  const measured = new Set(candidates.map((c) => c.field.id));
  for (const f of members) {
    if (f.static || measured.has(f.id)) continue;
    if (f.type !== "text" && f.type !== "multiline") continue;
    const limit = resolveFieldStyle(f, kit).maxLength;
    if (limit && limit > 0) Object.assign(held, withLineText(f, {}, sampleAt(f, limit)));
  }

  /** The pills at the longest length of their own copy that fits them all at
   * once, each no shorter than its `least` and no longer than its `most`.
   * Null when not even the shortest does. */
  const limitsThatFit = (
    pills: Candidate[],
    least: (c: Candidate) => number,
    most: (c: Candidate) => number,
    fits: (values: FieldValues, sample: (c: Candidate) => string) => boolean,
  ): RaisedLimit[] | null => {
    const lengthAt = (c: Candidate, length: number) =>
      Math.max(least(c), Math.min(length, most(c)));
    const fitsAt = (length: number) => {
      const sample = (c: Candidate) => sampleAt(c.field, lengthAt(c, length));
      let values = held;
      for (const c of pills) values = withLineText(c.field, values, sample(c));
      return fits(values, sample);
    };
    let lo = Math.min(...pills.map(least));
    if (!fitsAt(lo)) return null;
    let hi = LONGEST;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (fitsAt(mid)) lo = mid;
      else hi = mid - 1;
    }
    // The same back-off the import's own budget takes: a member's letters
    // are not the sample's.
    const shared = Math.floor(lo * BUDGET_MARGIN);
    return pills
      .map((c) => ({
        fieldId: c.field.id,
        label: c.field.label,
        from: c.limit,
        to: lengthAt(c, shared),
      }))
      .filter((r) => r.to !== r.from);
  };

  // Up from where they are, all measured together. If that is already too
  // long, the stack has no room to give.
  const up = limitsThatFit(
    candidates,
    (c) => c.limit,
    (c) => c.ceiling,
    (values, sample) =>
      candidates.every((c) =>
        fitsInContext(after, values, kit, measure, c.field, c.style, sample(c), {}),
      ),
  );
  if (up || !opts.lower) return up ?? [];

  // Down to what isn't cut off and stays on the canvas. A row's pills still
  // share its room. In a column each has its own, and one that only outgrows
  // its box there keeps its limit, as it does in the editor.
  const column = stack.direction === "vertical";
  return (column ? candidates.map((c) => [c]) : [candidates]).flatMap(
    (pills) =>
      limitsThatFit(
        pills,
        (c) => Math.min(c.limit, Math.max(1, ownCopy(c.field).length)),
        (c) => (column ? c.limit : c.ceiling),
        (values) => fitsInStacks(after, values, kit, measure, pills[0].field),
      ) ?? [],
  );
}

/** The fields with those limits written. */
export function withRaisedLimits(fields: TemplateField[], raised: RaisedLimit[]): TemplateField[] {
  if (!raised.length) return fields;
  const to = new Map(raised.map((r) => [r.fieldId, r.to]));
  return fields.map((f) => (to.has(f.id) ? { ...f, maxLength: to.get(f.id) } : f));
}

/** What the editor says when a stack lifted limits, or nothing. */
export function raisedLimitsNotice(raised: RaisedLimit[]): string {
  if (!raised.length) return "";
  if (raised.length === 1) {
    return `${raised[0].label} now takes up to ${raised[0].to} characters.`;
  }
  return `${nameList(raised.map((r) => r.label))} now take longer text.`;
}
