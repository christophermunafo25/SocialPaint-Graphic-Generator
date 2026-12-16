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
  /** Any edge outside the canvas — the builder warns, nothing clips. */
  overflows: boolean;
}

export interface LayoutResult {
  /** Every field's display rect (top-left space) by field id, grouped or not. */
  fieldRects: Map<string, Rect>;
  /** Computed group frames by group id — builder chrome and warnings ONLY.
   * Never rendered in the member preview or the export. */
  groupRects: Map<string, GroupRect>;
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

/** A resolved stack child. Extents are in the PARENT group's axes. */
type StackChild =
  | { kind: "field"; field: TemplateField; main: number; cross: number }
  | { kind: "group"; group: LayoutGroup; main: number; cross: number; nestedMain: number };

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
      // computed main size runs along ours; orthogonal → its authored
      // crossSize does, and its computed size becomes our cross extent.
      const nestedMain = contentMainSize(ctx, nested, new Set(ancestors).add(group.id));
      const sameAxis = nested.direction === group.direction;
      out.push({
        kind: "group",
        group: nested,
        nestedMain,
        main: sameAxis ? nestedMain : nested.crossSize,
        cross: sameAxis ? nested.crossSize : nestedMain,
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

/** Content main-axis size (in the group's OWN axes): children plus gaps. */
function contentMainSize(ctx: Ctx, group: LayoutGroup, ancestors: Set<string>): number {
  const children = sizedChildren(ctx, group, ancestors, false);
  // A child of an orthogonal nested group contributes its extent along the
  // NESTED group's main axis — which sizedChildren already mapped into ours,
  // so summing `main` is correct in every combination.
  return (
    children.reduce((sum, c) => sum + c.main, 0) + group.gap * Math.max(0, children.length - 1)
  );
}

/** Place a group whose slot TOP-LEFT (absolute x/y) is fixed — the parent
 * owns the slot for nested groups; a top-level group derives it from its own
 * anchor first. Writes rects for every descendant. */
function placeGroup(
  ctx: Ctx,
  group: LayoutGroup,
  absX: number,
  absY: number,
  ancestors: Set<string>,
): void {
  const vertical = group.direction === "vertical";
  const children = sizedChildren(ctx, group, ancestors, true);
  const nextAncestors = new Set(ancestors).add(group.id);

  let cursor = vertical ? absY : absX;
  for (const c of children) {
    const crossOffset =
      group.align === "center"
        ? (group.crossSize - c.cross) / 2
        : group.align === "end"
          ? group.crossSize - c.cross
          : 0;
    const crossPos = (vertical ? absX : absY) + crossOffset;
    const childX = vertical ? crossPos : cursor;
    const childY = vertical ? cursor : crossPos;
    if (c.kind === "group") {
      placeGroup(ctx, c.group, childX, childY, nextAncestors);
      recordGroupRect(ctx, c.group, childX, childY, c.nestedMain);
    } else {
      ctx.result.fieldRects.set(c.field.id, {
        x: childX,
        y: childY,
        width: vertical ? c.cross : c.main,
        height: vertical ? c.main : c.cross,
      });
    }
    cursor += c.main + group.gap;
  }
}

function recordGroupRect(
  ctx: Ctx,
  group: LayoutGroup,
  absX: number,
  absY: number,
  mainSize: number,
): void {
  const vertical = group.direction === "vertical";
  const rect: Rect = {
    x: absX,
    y: absY,
    width: vertical ? group.crossSize : mainSize,
    height: vertical ? mainSize : group.crossSize,
  };
  ctx.result.groupRects.set(group.id, {
    ...rect,
    overflows:
      rect.x < 0 ||
      rect.y < 0 ||
      rect.x + rect.width > ctx.canvasWidth ||
      rect.y + rect.height > ctx.canvasHeight,
  });
}

/** Place a TOP-LEVEL stack from its own anchor: the anchor point holds still
 * and content grows away from it. Also used for a stack nested inside a free
 * group — its x/y are absolute there too, so the same placement applies
 * (`ancestors` carries the free chain for cycle safety). */
function placeTopLevel(ctx: Ctx, group: LayoutGroup, ancestors: Set<string> = new Set()): void {
  const vertical = group.direction === "vertical";
  const anchorPos = vertical ? group.y : group.x;

  if (group.shrinkToFit) applyShrink(ctx, group, anchorPos, vertical);

  const contentMain = contentMainSize(ctx, group, ancestors);
  const mainStart =
    group.anchor === "center"
      ? anchorPos - contentMain / 2
      : group.anchor === "end"
        ? anchorPos - contentMain
        : anchorPos;
  const absX = vertical ? group.x : mainStart;
  const absY = vertical ? mainStart : group.y;
  placeGroup(ctx, group, absX, absY, ancestors);
  recordGroupRect(ctx, group, absX, absY, contentMain);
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
  const available =
    group.anchor === "start"
      ? canvasMain - anchorPos
      : group.anchor === "end"
        ? anchorPos
        : 2 * Math.min(anchorPos, canvasMain - anchorPos);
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
