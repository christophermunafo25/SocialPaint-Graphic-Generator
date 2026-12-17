// The layout pass: schema + resolved member values in, absolute rects out.
//
// This is the whole groups feature. It is PURE — the only I/O is the injected
// LineMeasurer (canvas-backed in the app, a fake in tests), so the same
// function runs identically under the builder canvas, the member preview, the
// PNG export, and vitest. The renderer never positions from fields directly
// anymore: every surface asks this pass for rects, grouped or not, so there
// is exactly one positioning path.
//
// Coordinate conventions:
//  - Output rects are always TOP-LEFT canvas-pixel space. A field authored
//    with anchor="center" is normalized here (x - w/2), and the renderer
//    positions from the rect without any anchor transform.
//  - Rotation is a visual transform about the box center, applied by the
//    renderer AFTER placement. Stacks place the unrotated extents.
//  - Fractional values are kept — rounding inside the stack math would let
//    error accumulate into the gaps this feature exists to hold fixed.

import type { BrandKit, FieldValues, LayoutGroup, TemplateField, TemplateSchema } from "../types";
import { isFreeGroup, parseGroupChildRef } from "../types";
import { resolveFieldStyle, type ResolvedFieldStyle } from "../brand/resolveStyle";
import {
  DEFAULT_FONT_SIZE,
  fitTextWith,
  fitsAtSize,
  joinLastWords,
  lastWordPair,
  minFontSizeFor,
  measuredTextHeight as measuredHeight,
  measuredTextWidth,
  orphanedParagraphs,
  wrapLines,
  type LineMeasurer,
  type TextFit,
} from "./autoFit";
import { isLeftOff, type EmptyFieldsMode } from "./emptyFields";
import { joinedPlaceholder, memberValue } from "../templates/joinedLine";

// The measurement and wrapping implementations live in autoFit.ts (the one
// module every surface shares); re-exported here so layout consumers keep a
// single import site.
export { measuredTextWidth, wrapLines };

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GroupRect extends Rect {
  /** Something it holds can paint outside the canvas: an edge of the frame,
   * except that along a fixed main length only the content counts, since
   * the frame paints nothing; and, for a stack with a fixed main length or
   * wrap that doesn't clip, its children's edges too, since those can leave
   * the frame. The builder warns, and measuring calls its copy too long. */
  overflows: boolean;
}

export interface LayoutResult {
  /** Every field's display rect (top-left space) by field id, grouped or not. */
  fieldRects: Map<string, Rect>;
  /** Computed group frames by group id — builder chrome and warnings ONLY.
   * Never rendered in the member preview or the export. */
  groupRects: Map<string, GroupRect>;
  /** The box a field paints inside, by field id, for a field in a stack
   * that clips its content: every clipping frame around it, intersected, in
   * top-left canvas space. A field in no clipping stack has no entry and
   * paints whole. */
  clipRects: Map<string, Rect>;
  /** The font size every text-ish field renders at, by field id. For
   * ungrouped fields this is exactly what the renderer computed before this
   * feature existed; grouped children also reflect shrinkToFit. */
  fontSizes: Map<string, number>;
  /** The string every text-ish field paints and measures with, by field id:
   * renderedText, with a paragraph's last two words joined by a no-break
   * space where member text would end on an orphan (typesetFieldText). */
  texts: Map<string, string>;
  warnings: string[];
}

/** The text a field actually renders — the single source shared with
 * TextFieldBox, so measurement can never diverge from painting. */
export function renderedText(field: TemplateField, value: string | undefined): string {
  const effective = field.static ? field.staticValue : value;
  if (effective) return effective;
  if (field.static) return field.label;
  // A joined line with nothing filled paints its entries' placeholders.
  return joinedPlaceholder(field) || field.placeholder || field.label;
}

const isTextual = (f: TemplateField): boolean =>
  f.type === "text" || f.type === "multiline" || f.type === "select";

const lineHeightOf = (style: ResolvedFieldStyle): number => style.lineHeight ?? 1.1;

/** Full fit for a field: the size it renders at, plus whether shrink
 * bottomed out at the floor with content still not fitting. */
export function fitFieldText(
  field: TemplateField,
  style: ResolvedFieldStyle,
  text: string,
  measure: LineMeasurer,
): TextFit {
  return fitTextWith(
    measure,
    { ...style, multiline: field.type === "multiline", width: field.width, height: field.height },
    text,
  );
}

/** The font size a text field renders at — the exact decision TextFieldBox
 * made inline before the layout pass owned it. */
export function resolvedFontSize(
  field: TemplateField,
  style: ResolvedFieldStyle,
  text: string,
  measure: LineMeasurer,
): number {
  return fitFieldText(field, style, text, measure).fontSizePx;
}

// ---------------------------------------------------------------------------
// Line breaks: member text never ends a paragraph on one stray word
// (docs/design/line-breaks-and-size-families, Phase 1, D1 and D2)
// ---------------------------------------------------------------------------

/** How far below the size it chose the fit may shrink to clear an orphan. */
const ORPHAN_SHRINK_LIMIT = 0.08;

/** Does the line-break rule apply? Member-supplied text in a multiline
 * field only: a value that is there and isn't the placeholder. Fixed text
 * and a painted placeholder are the admin's and paint as authored. */
export function typesetsMemberText(field: TemplateField, value: string | undefined): boolean {
  if (field.type !== "multiline" || field.static) return false;
  const typed = value?.trim();
  return Boolean(typed) && typed !== (field.placeholder ?? "").trim();
}

/** A plate means hug: the box derives from the content, so there is
 * nothing for Shrink or Fill to fit into and the field fits as Free. */
const fitStyleOf = (f: TemplateField, style: ResolvedFieldStyle): ResolvedFieldStyle =>
  f.plateColor ? { ...style, textSizing: "free" } : style;

/** The width a field's text wraps at: inside the plate's side paddings. */
const wrapWidthOf = (f: TemplateField): number => Math.max(1, f.width - platePad(f).x);

/** Join each paragraph that ends on an orphan at this size, when its last
 * two words fit the wrap width together and the join adds no line. A pair
 * wider than the wrap width keeps its orphan: joining it would only break
 * the pair mid-word. The pair is given room for one more gap of letter
 * spacing than lineWidth counts, because the browser adds the spacing after
 * a line's last glyph too. A paragraph that holds a tab keeps its orphan:
 * the measure counts a tab as one space and the browser moves it to a tab
 * stop, so the pair's painted width is not known. So does a paragraph the
 * join would make a line taller. That is one that ends in typed white space
 * when the pair fills its line: the space has no room beside the pair, so
 * wrapLines closes the line on it and counts an empty one below. */
export function joinAtSize(
  field: TemplateField,
  style: ResolvedFieldStyle,
  text: string,
  fontSizePx: number,
  measure: LineMeasurer,
): string {
  const width = wrapWidthOf(field);
  const trailingGap = Math.max(0, style.letterSpacingPx ?? 0);
  const paragraphs = text.split("\n");
  const lineCount = (paragraph: string) =>
    wrapLines(paragraph, width, style, fontSizePx, measure).length;
  const joinable = orphanedParagraphs(text, width, style, fontSizePx, measure).filter((i) => {
    if (paragraphs[i].includes("\t")) return false;
    const pair = lastWordPair(paragraphs[i]);
    if (pair === null) return false;
    if (measuredTextWidth(style, pair, fontSizePx, measure) + trailingGap > width) return false;
    return lineCount(joinLastWords(paragraphs[i], [0])) <= lineCount(paragraphs[i]);
  });
  return joinable.length ? joinLastWords(text, joinable) : text;
}

export interface TypesetText {
  /** What paints and measures. */
  text: string;
  fontSizePx: number;
  overflows: boolean;
}

/** A text field's painted string and size. Everything an admin authored,
 * and any value the rule doesn't cover, comes back exactly as the fit
 * computes it. Member text that ends a paragraph on an orphan first tries
 * up to 8% more shrink (Shrink and Fill, never below the floor), and
 * otherwise keeps the last two words together. The rule only picks sizes
 * that fit and joins that keep the line count, so it never overflows. */
export function typesetFieldText(
  field: TemplateField,
  style: ResolvedFieldStyle,
  value: string | undefined,
  measure: LineMeasurer,
): TypesetText {
  const text = renderedText(field, value);
  const fitStyle = fitStyleOf(field, style);
  const fit = fitFieldText(field, fitStyle, text, measure);
  if (!typesetsMemberText(field, value) || fit.overflows) return { text, ...fit };

  const size = fit.fontSizePx;
  const mode = fitStyle.textSizing ?? "free";
  if (
    (mode === "shrink" || mode === "fill") &&
    orphanedParagraphs(text, field.width, style, size, measure).length > 0
  ) {
    const input = { ...style, multiline: true, width: field.width, height: field.height };
    const lowest = Math.max(
      minFontSizeFor(style, style.fontSizePx ?? DEFAULT_FONT_SIZE),
      Math.ceil(size * (1 - ORPHAN_SHRINK_LIMIT)),
    );
    for (let next = size - 1; next >= lowest; next--) {
      if (
        fitsAtSize(measure, input, text, next) &&
        orphanedParagraphs(text, field.width, style, next, measure).length === 0
      ) {
        return { text, fontSizePx: next, overflows: false };
      }
    }
  }
  return {
    text: joinAtSize(field, style, text, size, measure),
    fontSizePx: size,
    overflows: false,
  };
}

/** A text field's hugged content height at the given size — the field-shaped
 * entry to the shared implementation in autoFit.ts. */
export function measuredTextHeight(
  field: TemplateField,
  style: ResolvedFieldStyle,
  text: string,
  fontSizePx: number,
  width: number,
  measure: LineMeasurer,
): number {
  return measuredHeight(field.type === "multiline", style, text, fontSizePx, width, measure);
}

/** A field under Free hugs its content vertically: the box height is the
 * wrapped block's height, and the authored rect supplies the growth anchor —
 * verticalAlign top grows down from the authored top, bottom grows up from
 * the authored bottom, middle grows both ways from the authored center. The
 * anchor math is identical to where the flex renderer painted the block
 * inside the authored box, so existing templates keep their painted pixels. */
function freeTextRect(
  field: TemplateField,
  style: ResolvedFieldStyle,
  text: string,
  fontSizePx: number,
  measure: LineMeasurer,
): Rect {
  const box = authoredRect(field);
  const contentH = measuredTextHeight(field, style, text, fontSizePx, field.width, measure);
  const y =
    field.verticalAlign === "top"
      ? box.y
      : field.verticalAlign === "bottom"
        ? box.y + box.height - contentH
        : box.y + (box.height - contentH) / 2;
  return { x: box.x, y, width: box.width, height: contentH };
}

/** Default plate paddings (px, canvas space) when the field sets none. */
export const PLATE_PADDING_X_DEFAULT = 24;
export const PLATE_PADDING_Y_DEFAULT = 12;

/** Total plate padding per axis (both sides), zero without a plate. */
export function platePad(f: TemplateField): { x: number; y: number } {
  if (!f.plateColor) return { x: 0, y: 0 };
  return {
    x: 2 * (f.platePaddingX ?? PLATE_PADDING_X_DEFAULT),
    y: 2 * (f.platePaddingY ?? PLATE_PADDING_Y_DEFAULT),
  };
}

/** A plated field HUGS: its box is exactly the rendered text plus the plate
 * paddings, so the pill can never overflow it and growing the padding grows
 * the box. Single-line text hugs both axes; multiline keeps its authored
 * width (the plate spans it, text wraps inside the side paddings) and hugs
 * its height. The authored rect supplies the growth anchors — align for x
 * (left edge, center, or right edge holds still), verticalAlign for y —
 * mirroring freeTextRect. Font size is the authored one: a box derived from
 * the content leaves shrink nothing to fit into. */
export function platedRect(
  field: TemplateField,
  style: ResolvedFieldStyle,
  text: string,
  fontSizePx: number,
  measure: LineMeasurer,
): Rect {
  const box = authoredRect(field);
  const pad = platePad(field);
  const width =
    field.type === "multiline"
      ? box.width
      : measuredTextWidth(style, text, fontSizePx, measure) + pad.x;
  const wrapWidth = Math.max(1, (field.type === "multiline" ? box.width : width) - pad.x);
  const height = measuredTextHeight(field, style, text, fontSizePx, wrapWidth, measure) + pad.y;
  const x =
    field.align === "center"
      ? box.x + (box.width - width) / 2
      : field.align === "right"
        ? box.x + box.width - width
        : box.x;
  const y =
    field.verticalAlign === "top"
      ? box.y
      : field.verticalAlign === "bottom"
        ? box.y + box.height - height
        : box.y + (box.height - height) / 2;
  return { x, y, width, height };
}

/** A text box that keeps its authored extents whatever the text: a multiline
 * field without a plate under Shrink or Fill. Its font adapts to the box, so
 * a stack places it as a constant and shrinking it frees no space. A plate
 * always hugs, so a plated field is never one. */
export function isFixedTextBox(field: TemplateField, style: ResolvedFieldStyle): boolean {
  return (
    field.type === "multiline" &&
    !field.plateColor &&
    (style.textSizing === "shrink" || style.textSizing === "fill")
  );
}

/** The font size a plated field paints at before any stack shrinks it: the
 * size typesetFieldText gives it, from the same fit style. A plate makes the
 * field hug on both axes at the authored font size, so textSizing has
 * nothing to fit into and is ignored (free semantics). */
export function plateFontSize(
  field: TemplateField,
  style: ResolvedFieldStyle,
  text: string,
  measure: LineMeasurer,
): number {
  return fitFieldText(field, fitStyleOf(field, style), text, measure).fontSizePx;
}

/** Authored rect normalized to top-left space. */
export function authoredRect(f: TemplateField): Rect {
  return {
    x: f.anchor === "center" ? f.x - f.width / 2 : f.x,
    y: f.anchor === "center" ? f.y - f.height / 2 : f.y,
    width: f.width,
    height: f.height,
  };
}

// ---------------------------------------------------------------------------
// Group graph helpers (shared with the builder UI)
// ---------------------------------------------------------------------------

/** Groups that are not themselves a child of another group. */
export function topLevelGroups(groups: LayoutGroup[]): LayoutGroup[] {
  const nested = new Set<string>();
  for (const g of groups) {
    for (const ref of g.children) {
      const id = parseGroupChildRef(ref);
      if (id) nested.add(id);
    }
  }
  return groups.filter((g) => !nested.has(g.id));
}

/** The group directly containing a field, if any. */
export function groupOfField(
  fieldKey: string,
  groups: LayoutGroup[] | undefined,
): LayoutGroup | undefined {
  return groups?.find((g) => g.children.includes(fieldKey));
}

/** The group directly containing a nested group, if any. */
export function parentGroupOf(groupId: string, groups: LayoutGroup[]): LayoutGroup | undefined {
  const ref = `group:${groupId}`;
  return groups.find((g) => g.children.includes(ref));
}

/** The outermost group an element belongs to (what a first click selects). */
export function outermostGroupOf(
  fieldKey: string,
  groups: LayoutGroup[] | undefined,
): LayoutGroup | undefined {
  if (!groups) return undefined;
  let g = groupOfField(fieldKey, groups);
  while (g) {
    const parent = parentGroupOf(g.id, groups);
    if (!parent) return g;
    g = parent;
  }
  return undefined;
}

/** Every fieldKey inside a group, nested groups included. */
export function groupFieldKeys(group: LayoutGroup, groups: LayoutGroup[]): string[] {
  const keys: string[] = [];
  const seen = new Set<string>([group.id]);
  const visit = (g: LayoutGroup) => {
    for (const ref of g.children) {
      const nestedId = parseGroupChildRef(ref);
      if (nestedId === null) {
        keys.push(ref);
        continue;
      }
      const nested = groups.find((x) => x.id === nestedId);
      if (nested && !seen.has(nested.id)) {
        seen.add(nested.id);
        visit(nested);
      }
    }
  };
  visit(group);
  return keys;
}

// ---------------------------------------------------------------------------
// The layout pass
// ---------------------------------------------------------------------------

interface Ctx {
  fields: Map<string, TemplateField>; // by fieldKey
  groups: Map<string, LayoutGroup>; // by id
  values: FieldValues;
  kit: BrandKit | null;
  measure: LineMeasurer;
  canvasWidth: number;
  canvasHeight: number;
  result: LayoutResult;
  styles: Map<string, ResolvedFieldStyle>; // by field id, per-call
  /** fieldKeys placed by a group — first claim wins across the whole pass. */
  claimed: Set<string>;
  warned: Set<string>;
  /** fieldKeys deliberately absent from this render: hidden by the look, or
   * left off as empty optional fields. A group skips them silently; only a
   * reference to a field that truly no longer exists warns. */
  hidden: ReadonlySet<string>;
}

const styleOf = (ctx: Ctx, f: TemplateField): ResolvedFieldStyle => {
  let s = ctx.styles.get(f.id);
  if (!s) {
    s = resolveFieldStyle(f, ctx.kit);
    ctx.styles.set(f.id, s);
  }
  return s;
};

const warnOnce = (ctx: Ctx, message: string): void => {
  if (ctx.warned.has(message)) return;
  ctx.warned.add(message);
  ctx.result.warnings.push(message);
};

/** A resolved stack child. Extents are in the PARENT group's axes; a nested
 * stack's are its frame's. */
type StackChild =
  | { kind: "field"; field: TemplateField; main: number; cross: number }
  | { kind: "group"; group: LayoutGroup; main: number; cross: number };

/** A stack's padding in its own axes: main runs along `direction`. */
export interface AxisPad {
  mainStart: number;
  mainEnd: number;
  crossStart: number;
  crossEnd: number;
}

const NO_PAD: AxisPad = { mainStart: 0, mainEnd: 0, crossStart: 0, crossEnd: 0 };

/** A side's padding as stored, kept to a finite length of zero or more. */
const padPx = (v: number | undefined): number =>
  Number.isFinite(v) && (v as number) > 0 ? (v as number) : 0;

export function axisPadOf(group: LayoutGroup): AxisPad {
  const p = group.padding;
  if (!p) return NO_PAD;
  return group.direction === "vertical"
    ? {
        mainStart: padPx(p.top),
        mainEnd: padPx(p.bottom),
        crossStart: padPx(p.left),
        crossEnd: padPx(p.right),
      }
    : {
        mainStart: padPx(p.left),
        mainEnd: padPx(p.right),
        crossStart: padPx(p.top),
        crossEnd: padPx(p.bottom),
      };
}

/** A stack's fixed main length (Fixed in the panel), or undefined while the
 * main axis hugs. */
export function fixedMainOf(group: LayoutGroup): number | undefined {
  return Number.isFinite(group.mainSize) ? group.mainSize : undefined;
}

/** The space between a stack's lines: only a wrapping stack has more than
 * one. */
export const lineGapOf = (group: LayoutGroup): number =>
  group.wrap ? (group.lineGap ?? group.gap) : 0;

/** Where something `size` long starts inside a box `box` long, held at a
 * point: the start edge, the center or the end edge. */
export const axisOffset = (point: LayoutGroup["anchor"], box: number, size: number): number =>
  point === "center" ? (box - size) / 2 : point === "end" ? box - size : 0;

/** A run of stack children along the main axis. */
interface StackLine {
  children: StackChild[];
  /** Children plus the gaps between them. */
  main: number;
  /** The thickest child. */
  cross: number;
}

/** How far a line may run past the wrap length before the next child moves
 * to a new line. Measured text is fractional, and a frame fixed at exactly
 * the length it hugged must not wrap its own content. */
const WRAP_SLACK = 0.5;

/** The line each child of a stack runs on (0, 1, ...), from the children's
 * lengths along it: one line, unless it wraps and has a fixed main length
 * for the lines to fill. A child longer than the length still gets a line
 * of its own. The builder reads the same breaks to re-slot a dragged child. */
export function stackLineIndexes(group: LayoutGroup, mains: readonly number[]): number[] {
  const fixed = fixedMainOf(group);
  if (!group.wrap || fixed === undefined) return mains.map(() => 0);
  const pad = axisPadOf(group);
  const limit = fixed - pad.mainStart - pad.mainEnd;
  const out: number[] = [];
  let line = -1;
  let run = 0;
  for (const main of mains) {
    if (line >= 0 && run + group.gap + main <= limit + WRAP_SLACK) {
      run += group.gap + main;
    } else {
      line += 1;
      run = main;
    }
    out.push(line);
  }
  return out;
}

/** A stack's children in lines (stackLineIndexes). */
function stackLines(group: LayoutGroup, children: StackChild[]): StackLine[] {
  const at = stackLineIndexes(
    group,
    children.map((c) => c.main),
  );
  const runs: StackChild[][] = [];
  children.forEach((c, i) => (runs[at[i]] ??= []).push(c));
  return runs.map((line) => ({
    children: line,
    main: line.reduce((sum, c) => sum + c.main, 0) + group.gap * Math.max(0, line.length - 1),
    cross: line.reduce((max, c) => Math.max(max, c.cross), 0),
  }));
}

/** A stack's frame and content extents, in its own axes. */
export interface StackFrame {
  lines: StackLine[];
  pad: AxisPad;
  /** The longest line. */
  contentMain: number;
  /** The lines and the gaps between them. */
  contentCross: number;
  /** The fixed main length, or the content plus padding when it hugs. */
  frameMain: number;
  /** The content plus padding when it hugs across, or crossSize. */
  frameCross: number;
}

function frameOf(group: LayoutGroup, children: StackChild[]): StackFrame {
  const pad = axisPadOf(group);
  const lines = stackLines(group, children);
  const contentMain = lines.length ? Math.max(...lines.map((l) => l.main)) : 0;
  const contentCross =
    lines.reduce((sum, l) => sum + l.cross, 0) + lineGapOf(group) * Math.max(0, lines.length - 1);
  return {
    lines,
    pad,
    contentMain,
    contentCross,
    frameMain: fixedMainOf(group) ?? contentMain + pad.mainStart + pad.mainEnd,
    frameCross: group.hugCross ? contentCross + pad.crossStart + pad.crossEnd : group.crossSize,
  };
}

const intersectRects = (a: Rect | null, b: Rect): Rect => {
  if (!a) return b;
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(0, Math.min(a.x + a.width, b.x + b.width) - x),
    height: Math.max(0, Math.min(a.y + a.height, b.y + b.height) - y),
  };
};

const unionRects = (a: Rect | null, b: Rect): Rect => {
  if (!a) return { ...b };
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  };
};

/** Resolve and size a group's children. Sizing pass only — claims nothing
 * permanent; `claim` is set by the placement pass so duplicate membership
 * across groups resolves to the first group that PLACES the field. */
function sizedChildren(
  ctx: Ctx,
  group: LayoutGroup,
  ancestors: Set<string>,
  claim: boolean,
): StackChild[] {
  const vertical = group.direction === "vertical";
  const out: StackChild[] = [];
  for (const ref of group.children) {
    const nestedId = parseGroupChildRef(ref);
    if (nestedId !== null) {
      const nested = ctx.groups.get(nestedId);
      if (!nested) {
        warnOnce(ctx, `Group "${group.name}": a nested group no longer exists — skipped.`);
        continue;
      }
      if (ancestors.has(nestedId) || nestedId === group.id) {
        warnOnce(ctx, `Group "${group.name}": circular nesting via "${nested.name}" — skipped.`);
        continue;
      }
      // A free group has no main-axis extent to stack — its children sit at
      // authored positions. Placing one from a slot would mean translating
      // "unplaced" children, which free groups exist to avoid.
      if (isFreeGroup(nested)) {
        warnOnce(
          ctx,
          `Group "${group.name}": plain group "${nested.name}" can't sit inside an auto layout — skipped.`,
        );
        continue;
      }
      // Nested extents map into the parent's axes: same direction → its
      // frame's main length runs along ours; orthogonal → its frame's cross
      // length does, and its main length becomes our cross extent.
      const nestedFrame = frameOf(
        nested,
        sizedChildren(ctx, nested, new Set(ancestors).add(group.id), false),
      );
      const sameAxis = nested.direction === group.direction;
      out.push({
        kind: "group",
        group: nested,
        main: sameAxis ? nestedFrame.frameMain : nestedFrame.frameCross,
        cross: sameAxis ? nestedFrame.frameCross : nestedFrame.frameMain,
      });
      continue;
    }
    const f = ctx.fields.get(ref);
    if (!f) {
      if (!ctx.hidden.has(ref)) {
        warnOnce(ctx, `Group "${group.name}": field "${ref}" no longer exists — skipped.`);
      }
      continue;
    }
    if (ctx.claimed.has(ref)) {
      warnOnce(
        ctx,
        `Group "${group.name}": field "${ref}" already belongs to another group — skipped.`,
      );
      continue;
    }
    if (claim) ctx.claimed.add(ref);

    // Text hugs the main axis — that is what keeps the gap constant. Images,
    // shapes, and multiline-in-a-horizontal-stack have no content-driven
    // extent and keep their authored size.
    if (!isTextual(f)) {
      out.push({
        kind: "field",
        field: f,
        main: vertical ? f.height : f.width,
        cross: vertical ? f.width : f.height,
      });
      continue;
    }
    const style = styleOf(ctx, f);
    const text = ctx.result.texts.get(f.id) ?? renderedText(f, memberValue(f, ctx.values));
    const size = ctx.result.fontSizes.get(f.id) ?? resolvedFontSize(f, style, text, ctx.measure);
    // A multiline field under Shrink is a FIXED box — its font adapts to its
    // authored extents, so it contributes constants to the stack. Everything
    // else hugs as before: Free text hugs its wrapped height, single-line
    // text hugs its measured width/line box. Plated fields hug plate and
    // all — the paddings ride the measured extents (and a plated multiline
    // is never a fixed box; a plate means hug).
    const pad = platePad(f);
    const fixedBox = isFixedTextBox(f, style);
    const wrapWidth = Math.max(1, f.width - pad.x);
    if (vertical) {
      out.push({
        kind: "field",
        field: f,
        main: fixedBox
          ? f.height
          : measuredTextHeight(f, style, text, size, wrapWidth, ctx.measure) + pad.y,
        cross:
          f.plateColor && f.type !== "multiline"
            ? measuredTextWidth(style, text, size, ctx.measure) + pad.x
            : f.width,
      });
    } else {
      out.push({
        kind: "field",
        field: f,
        main:
          f.type === "multiline"
            ? f.width
            : measuredTextWidth(style, text, size, ctx.measure) + pad.x,
        cross:
          f.type === "multiline"
            ? fixedBox
              ? f.height
              : measuredTextHeight(f, style, text, size, wrapWidth, ctx.measure) + pad.y
            : size * lineHeightOf(style) + pad.y,
      });
    }
  }
  return out;
}

/** Content main-axis size (in the group's OWN axes): the longest line, which
 * without wrap is every child plus the gaps. */
function contentMainSize(ctx: Ctx, group: LayoutGroup, ancestors: Set<string>): number {
  // A child of an orthogonal nested group contributes its extent along the
  // NESTED group's main axis — which sizedChildren already mapped into ours,
  // so summing `main` is correct in every combination.
  return frameOf(group, sizedChildren(ctx, group, ancestors, false)).contentMain;
}

/** Place a stack whose frame TOP-LEFT (absolute x/y) is fixed — the parent
 * owns the slot for nested stacks; a top-level stack derives it from its own
 * anchor first. Records the frame and writes rects for every descendant.
 * `clip` is the box the stacks around this one clip to, if any. */
function placeGroup(
  ctx: Ctx,
  group: LayoutGroup,
  absX: number,
  absY: number,
  ancestors: Set<string>,
  clip: Rect | null,
): void {
  const vertical = group.direction === "vertical";
  const children = sizedChildren(ctx, group, ancestors, true);
  const nextAncestors = new Set(ancestors).add(group.id);
  const frame = frameOf(group, children);
  const { pad } = frame;
  const frameRect: Rect = {
    x: absX,
    y: absY,
    width: vertical ? frame.frameCross : frame.frameMain,
    height: vertical ? frame.frameMain : frame.frameCross,
  };
  const innerClip = group.clip ? intersectRects(clip, frameRect) : clip;

  const innerMain = frame.frameMain - pad.mainStart - pad.mainEnd;
  const innerCross = frame.frameCross - pad.crossStart - pad.crossEnd;
  const wrapped = Boolean(group.wrap);
  // Without wrap the one line spans the inner box across, and each child
  // aligns in that. Wrapped lines are as thick as their thickest child: a
  // child aligns in its line, and the block of lines aligns in the box.
  let lineStart =
    (vertical ? absX : absY) +
    pad.crossStart +
    (wrapped ? axisOffset(group.align, innerCross, frame.contentCross) : 0);
  let content: Rect | null = null;
  for (const line of frame.lines) {
    const lineBox = wrapped ? line.cross : innerCross;
    let cursor =
      (vertical ? absY : absX) + pad.mainStart + axisOffset(group.anchor, innerMain, line.main);
    for (const c of line.children) {
      const crossPos = lineStart + axisOffset(group.align, lineBox, c.cross);
      const rect: Rect = {
        x: vertical ? crossPos : cursor,
        y: vertical ? cursor : crossPos,
        width: vertical ? c.cross : c.main,
        height: vertical ? c.main : c.cross,
      };
      if (c.kind === "group") {
        placeGroup(ctx, c.group, rect.x, rect.y, nextAncestors, innerClip);
      } else {
        ctx.result.fieldRects.set(c.field.id, rect);
        if (innerClip) ctx.result.clipRects.set(c.field.id, innerClip);
      }
      content = unionRects(content, rect);
      cursor += c.main + group.gap;
    }
    lineStart += line.cross + lineGapOf(group);
  }
  recordGroupRect(ctx, group, frameRect, content);
}

function recordGroupRect(ctx: Ctx, group: LayoutGroup, rect: Rect, content: Rect | null): void {
  const outside = (r: Rect) =>
    r.x < 0 || r.y < 0 || r.x + r.width > ctx.canvasWidth || r.y + r.height > ctx.canvasHeight;
  const fixedMain = fixedMainOf(group) !== undefined;
  // A fixed main length is a frame, and a frame paints nothing, so along
  // the stack only what paints counts: the content, cut by the frame when
  // it clips. Across, the frame counts as it always has, since it is the
  // column the children align in.
  const painted = content && group.clip ? intersectRects(content, rect) : content;
  const box =
    !fixedMain || !painted
      ? rect
      : group.direction === "vertical"
        ? { ...rect, y: painted.y, height: painted.height }
        : { ...rect, x: painted.x, width: painted.width };
  // A hugging frame holds its content. A fixed main length, or lines
  // wrapping past a fixed cross length, can let the children out, and
  // unless the frame clips them they paint there.
  const contentCounts = !group.clip && (fixedMain || Boolean(group.wrap));
  ctx.result.groupRects.set(group.id, {
    ...rect,
    overflows: outside(box) || (contentCounts && content !== null && outside(content)),
  });
}

/** Place a TOP-LEVEL stack from its own anchor: the anchor point holds still
 * and content grows away from it. Also used for a stack nested inside a free
 * group — its x/y are absolute there too, so the same placement applies
 * (`ancestors` carries the free chain for cycle safety). */
function placeTopLevel(ctx: Ctx, group: LayoutGroup, ancestors: Set<string> = new Set()): void {
  const vertical = group.direction === "vertical";
  const anchorPos = vertical ? group.y : group.x;

  if (group.shrinkToFit && !group.wrap) applyShrink(ctx, group, anchorPos, vertical);

  const frame = frameOf(group, sizedChildren(ctx, group, ancestors, false));
  const mainStart =
    group.anchor === "center"
      ? anchorPos - frame.frameMain / 2
      : group.anchor === "end"
        ? anchorPos - frame.frameMain
        : anchorPos;
  // A frame that hugs across sits at the align point of the crossSize box,
  // so its children land where they would in the box and nothing moves when
  // Hug turns on or off.
  const crossBase = vertical ? group.x : group.y;
  const crossStart = group.hugCross
    ? crossBase + axisOffset(group.align, group.crossSize, frame.frameCross)
    : crossBase;
  placeGroup(
    ctx,
    group,
    vertical ? crossStart : mainStart,
    vertical ? mainStart : crossStart,
    ancestors,
    null,
  );
}

/** Place a FREE (plain) group: children keep whatever rect they already have
 * — the authored baseline for fields, its own anchor placement for a nested
 * stack — and the group frame is simply their bounding box. No measurement,
 * no repositioning: this path must stay obviously cheap. */
function placeFreeGroup(ctx: Ctx, group: LayoutGroup, ancestors: Set<string>): void {
  const chain = new Set(ancestors).add(group.id);
  let bounds: Rect | null = null;
  const extend = (r: Rect) => {
    if (!bounds) {
      bounds = { ...r };
      return;
    }
    const right = Math.max(bounds.x + bounds.width, r.x + r.width);
    const bottom = Math.max(bounds.y + bounds.height, r.y + r.height);
    bounds.x = Math.min(bounds.x, r.x);
    bounds.y = Math.min(bounds.y, r.y);
    bounds.width = right - bounds.x;
    bounds.height = bottom - bounds.y;
  };

  for (const ref of group.children) {
    const nestedId = parseGroupChildRef(ref);
    if (nestedId !== null) {
      const nested = ctx.groups.get(nestedId);
      if (!nested) {
        warnOnce(ctx, `Group "${group.name}": a nested group no longer exists — skipped.`);
        continue;
      }
      if (chain.has(nestedId)) {
        warnOnce(ctx, `Group "${group.name}": circular nesting via "${nested.name}" — skipped.`);
        continue;
      }
      if (isFreeGroup(nested)) placeFreeGroup(ctx, nested, chain);
      else placeTopLevel(ctx, nested, chain);
      const r = ctx.result.groupRects.get(nested.id);
      if (r) extend(r);
      continue;
    }
    const f = ctx.fields.get(ref);
    if (!f) {
      if (!ctx.hidden.has(ref)) {
        warnOnce(ctx, `Group "${group.name}": field "${ref}" no longer exists — skipped.`);
      }
      continue;
    }
    if (ctx.claimed.has(ref)) {
      warnOnce(
        ctx,
        `Group "${group.name}": field "${ref}" already belongs to another group — skipped.`,
      );
      continue;
    }
    ctx.claimed.add(ref);
    // The baseline pass already wrote this field's authored rect — a free
    // group never overrides it.
    extend(ctx.result.fieldRects.get(f.id) ?? authoredRect(f));
  }

  const rect: Rect = bounds ?? { x: group.x, y: group.y, width: 0, height: 0 };
  ctx.result.groupRects.set(group.id, {
    ...rect,
    overflows:
      rect.x < 0 ||
      rect.y < 0 ||
      rect.x + rect.width > ctx.canvasWidth ||
      rect.y + rect.height > ctx.canvasHeight,
  });
}

/** shrinkToFit: proportionally drive text descendants' font sizes down
 * (never below their minimum font sizes) until the stack fits the canvas span
 * available from its anchor. Iterative because shrinking re-wraps multiline
 * text; sizes are monotonically decreasing and floored, so it terminates. */
function applyShrink(ctx: Ctx, group: LayoutGroup, anchorPos: number, vertical: boolean): void {
  const canvasMain = vertical ? ctx.canvasHeight : ctx.canvasWidth;
  const span =
    group.anchor === "start"
      ? canvasMain - anchorPos
      : group.anchor === "end"
        ? anchorPos
        : 2 * Math.min(anchorPos, canvasMain - anchorPos);
  // A fixed frame shorter than the span is the room instead, and the
  // content sits inside the padding either way.
  const fixed = fixedMainOf(group);
  const pad = axisPadOf(group);
  const available =
    (fixed === undefined ? span : Math.min(span, fixed)) - pad.mainStart - pad.mainEnd;
  if (available <= 0) return;

  // Fixed-box children contribute constant extents — scaling their font
  // would shrink the text without freeing any space. A plate hugs, so a
  // plated field always takes part.
  const textFields = groupFieldKeys(group, [...ctx.groups.values()])
    .map((k) => ctx.fields.get(k))
    .filter((f): f is TemplateField => Boolean(f && isTextual(f)))
    .filter((f) => !isFixedTextBox(f, styleOf(ctx, f)));

  for (let i = 0; i < 8; i++) {
    const contentMain = contentMainSize(ctx, group, new Set());
    if (contentMain <= available) return;
    const scale = available / contentMain;
    let changed = false;
    for (const f of textFields) {
      const style = styleOf(ctx, f);
      const value = memberValue(f, ctx.values);
      const text = ctx.result.texts.get(f.id) ?? renderedText(f, value);
      const current =
        ctx.result.fontSizes.get(f.id) ?? resolvedFontSize(f, style, text, ctx.measure);
      const floor = minFontSizeFor(style, style.fontSizePx ?? DEFAULT_FONT_SIZE);
      const next = Math.max(floor, Math.floor(current * scale));
      if (next < current) {
        ctx.result.fontSizes.set(f.id, next);
        // The orphans move with the size: join again from the member's own
        // text. The extra shrink belongs to fixed text boxes (Shrink and
        // Fill without a plate), which this loop never resizes.
        if (typesetsMemberText(f, value)) {
          ctx.result.texts.set(
            f.id,
            joinAtSize(f, style, renderedText(f, value), next, ctx.measure),
          );
        }
        changed = true;
      }
    }
    if (!changed) {
      warnOnce(ctx, `Group "${group.name}" cannot shrink to fit — text is at its minimum size.`);
      return;
    }
  }
}

export interface LayoutOptions {
  /** What empty member fields do (render/emptyFields). Default "placeholder". */
  emptyFields?: EmptyFieldsMode;
  /** fieldKeys the look hides. Looks remove hidden fields before layout;
   * this tells a group they are gone on purpose, so it does not warn. */
  hiddenKeys?: ReadonlySet<string>;
}

/**
 * THE layout pass. Every field gets a rect: ungrouped fields resolve to their
 * authored rects (normalized to top-left space) and text sizes exactly as the
 * renderer computed them before groups existed; grouped children get stacked,
 * hugged, and anchored. Deterministic given the measurer.
 *
 * A field left off by `opts.emptyFields` gets no rect and no font size.
 */
export function computeLayout(
  schema: Pick<TemplateSchema, "fields" | "layoutGroups" | "canvasWidth" | "canvasHeight">,
  values: FieldValues,
  kit: BrandKit | null,
  measure: LineMeasurer,
  opts: LayoutOptions = {},
): LayoutResult {
  const result: LayoutResult = {
    fieldRects: new Map(),
    groupRects: new Map(),
    fontSizes: new Map(),
    texts: new Map(),
    clipRects: new Map(),
    warnings: [],
  };
  const hidden = new Set(opts.hiddenKeys);
  const fields = schema.fields.filter((f) => {
    if (!isLeftOff(f, memberValue(f, values), opts.emptyFields)) return true;
    hidden.add(f.fieldKey);
    return false;
  });
  const ctx: Ctx = {
    fields: new Map(fields.map((f) => [f.fieldKey, f])),
    groups: new Map((schema.layoutGroups ?? []).map((g) => [g.id, g])),
    values,
    kit,
    measure,
    canvasWidth: schema.canvasWidth,
    canvasHeight: schema.canvasHeight,
    result,
    styles: new Map(),
    claimed: new Set(),
    warned: new Set(),
    hidden,
  };

  // Baseline: every field at its rect and renderer-identical font size.
  // Free text hugs — its height is computed from the wrapped content, grown
  // from the verticalAlign anchor; everything else keeps its authored rect.
  // Groups then override their children's rects (and, under shrink, sizes).
  for (const f of fields) {
    if (!isTextual(f)) {
      result.fieldRects.set(f.id, authoredRect(f));
      continue;
    }
    const style = styleOf(ctx, f);
    // typesetFieldText owns the painted string and the size: renderedText
    // at the fitted size unless member text would end on an orphan.
    const fit = typesetFieldText(f, style, memberValue(f, values), measure);
    const text = fit.text;
    result.texts.set(f.id, text);
    result.fontSizes.set(f.id, fit.fontSizePx);
    // A plate makes the field hug on both axes at the authored font size —
    // textSizing has nothing to fit into when the box derives from the
    // content, so it is ignored (free semantics, in typesetFieldText).
    if (f.plateColor) {
      result.fieldRects.set(f.id, platedRect(f, style, text, fit.fontSizePx, measure));
      continue;
    }
    result.fieldRects.set(
      f.id,
      // "free" is the only mode whose box follows the text; shrink and
      // fill both keep the box exactly as drawn.
      style.textSizing === "shrink" || style.textSizing === "fill"
        ? authoredRect(f)
        : freeTextRect(f, style, text, fit.fontSizePx, measure),
    );
    if (fit.overflows) {
      warnOnce(
        ctx,
        `"${f.label}": the text doesn't fit even at the minimum size (${Math.round(
          minFontSizeFor(style, style.fontSizePx ?? DEFAULT_FONT_SIZE),
        )}px) — shorten it or enlarge the box.`,
      );
    }
  }

  const groups = schema.layoutGroups ?? [];
  for (const g of topLevelGroups(groups)) {
    if (isFreeGroup(g)) placeFreeGroup(ctx, g, new Set());
    else placeTopLevel(ctx, g);
  }

  // A free group referenced by a stack is skipped there (sizedChildren
  // warns) but must still exist for the builder: its frame is its
  // children's bounding box, and the children keep their authored rects.
  for (const g of groups) {
    if (isFreeGroup(g) && !result.groupRects.has(g.id)) placeFreeGroup(ctx, g, new Set());
  }

  // A group every other group claims as a child (a mutual cycle) is never
  // top-level, so the walk above never reaches it — its children safely keep
  // their authored rects, but say so rather than silently doing nothing.
  for (const g of groups) {
    if (!result.groupRects.has(g.id)) {
      warnOnce(ctx, `Group "${g.name}": circular nesting — not laid out.`);
    }
  }

  return result;
}
