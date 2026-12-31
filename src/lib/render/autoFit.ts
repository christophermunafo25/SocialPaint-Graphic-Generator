// Text fitting: ONE measurement path and ONE wrapping implementation for
// every surface (builder canvas, member preview, PNG export). Sizing is
// always MEASURED against real glyphs via a canvas context — the old
// character-count estimate (`width * 2 / (len * 0.58)`) is gone.
//
// Three modes, named for what the member sees happen:
//  - "free":   the font size is fixed; the box grows taller as lines wrap.
//  - "shrink": the box is fixed; the font size decreases until content fits.
//    The set size is a CEILING — text never grows, so a short entry leaves
//    the rest of the box empty. Both axes constrain: a line that fits the
//    width but not the height still shrinks. What rounding takes off a box
//    doesn't count (BOX_ROUNDING_PX).
//  - "fill":   the box is fixed and the text is sized to FILL it — growing
//    as well as shrinking, so the block is as large as both axes allow.
//    The set size is ignored (the box decides); the floor (minFontSizeFor)
//    still holds, and the result is reported back to the inspector as
//    computed.

import { isExactWidth } from "./fontCatalog";

export type TextSizingMode = "free" | "shrink" | "fill";

/** Ceiling for "fill": text can never need to be taller than the box it is
 * filling, and this keeps the search bounded when a box is enormous. */
const FILL_MAX_FONT_SIZE = 800;

/** What rounding can take off a box: under a pixel. The builder saves boxes
 * in whole pixels and most text boxes come from Figma that way, but a line
 * rarely is one: 44px at a line height of 1.3 is a 57.2px line in a box
 * drawn 57 tall. Letters vary by as much: now and then Google sends a build
 * of a font a fraction wider. */
const BOX_ROUNDING_PX = 0.99;

/** Style subset measurement needs. Structural — ResolvedFieldStyle
 * satisfies it, so callers can spread a resolved style straight in. */
export interface MeasuredTextStyle {
  fontFamily?: string;
  fontWeight?: number;
  fontStyle?: string;
  fontStretch?: string;
  letterSpacingPx?: number;
  uppercase?: boolean;
  lineHeight?: number;
}

/** Legacy default max, from the reference generator's clamp ceiling. */
export const DEFAULT_FONT_SIZE = 45;
/** The one shrink floor default — the value the inspector advertises. */
export const DEFAULT_MIN_FONT_SIZE = 18;

/** The smallest size a shrink or fill field may reach, in canvas px.
 * `base` is the field's set size (fontSizePx after its type style),
 * in Fill mode too: Fill grows upward from this floor. A relative floor
 * wins; otherwise the absolute one older templates carry, then 18px. */
export function minFontSizeFor(
  style: { minFontScale?: number; minFontSizePx?: number },
  base: number,
): number {
  if (style.minFontScale !== undefined) return Math.max(1, Math.round(base * style.minFontScale));
  return style.minFontSizePx ?? DEFAULT_MIN_FONT_SIZE;
}
export const DEFAULT_LINE_HEIGHT = 1.1;

/** Compose the canvas `font` shorthand.
 *
 * Two things silently break the WHOLE shorthand, which reverts measurement to
 * the default face and throws off every fit calculation:
 *
 *  - a font-stretch PERCENTAGE. `italic 700 125% 45px X` is rejected outright
 *    and the context keeps its previous font. Only keywords are legal here,
 *    so an exact width ("82.4%") is left out. measuredFont keeps it.
 *  - anything appearing after the size. Style, weight and stretch are an
 *    order-independent set in the CSS grammar, but all of them must precede
 *    the size, and the family comes last.
 *
 * Reading `ctx.font` back is not a check: canvas accepts the stretch keyword
 * and measures with it, but drops it from the serialized value. Only a width
 * measurement proves it took. */
export const canvasFontShorthand = (input: FontInput): string =>
  // "normal" is the default and adds nothing; a percentage would poison it.
  composeFont(
    input,
    isStretchKeyword(input.fontStretch) && input.fontStretch !== "normal" ? input.fontStretch : "",
  );

/** The font a LineMeasurer is asked about: the canvas shorthand, with an exact
 * width where a width keyword would stand. */
export const measuredFont = (input: FontInput): string =>
  isExactWidth(input.fontStretch)
    ? composeFont(input, input.fontStretch)
    : canvasFontShorthand(input);

interface FontInput {
  fontStyle?: string;
  fontWeight?: number;
  fontStretch?: string;
  fontSizePx: number;
  fontFamily?: string;
}

const composeFont = (input: FontInput, width: string): string =>
  [
    input.fontStyle === "italic" ? "italic" : "",
    input.fontWeight ?? 400,
    width,
    `${input.fontSizePx}px`,
    input.fontFamily ? `"${input.fontFamily}", sans-serif` : "sans-serif",
  ]
    .filter((part) => part !== "")
    .join(" ");

const STRETCH_KEYWORDS = new Set([
  "ultra-condensed",
  "extra-condensed",
  "condensed",
  "semi-condensed",
  "normal",
  "semi-expanded",
  "expanded",
  "extra-expanded",
  "ultra-expanded",
]);

const isStretchKeyword = (v: string | undefined): v is string =>
  v !== undefined && STRETCH_KEYWORDS.has(v);

/** Width in px of one line of glyphs drawn with the given font (measuredFont)
 * — letter-spacing excluded, callers add it per gap. Injectable so the layout
 * engine stays pure and unit-testable without a DOM. */
export type LineMeasurer = (text: string, font: string) => number;

let measureCtx: CanvasRenderingContext2D | null = null;
/** The element pageWidth measures in, and the font it is set in now. */
let probe: { span: HTMLSpanElement; font: string } | null = null;

/** The width a measuredFont names, ahead of its size. */
const NAMED_WIDTH = /^(?:italic )?[\d.]+ ([\d.]+%|[a-z]+(?:-[a-z]+)?) /;

/** A line's width as the page draws it. */
function pageWidth(text: string, font: string, width: string): number {
  if (!probe) {
    const span = document.createElement("span");
    span.setAttribute("aria-hidden", "true");
    // Unseen, out of the flow, and with nothing inherited from the page.
    span.style.cssText =
      "all:initial;position:fixed;top:0;left:0;visibility:hidden;white-space:pre;" +
      "-webkit-text-size-adjust:100%;text-size-adjust:100%";
    probe = { span, font: "" };
  }
  const { span } = probe;
  if (!span.isConnected) document.documentElement.append(span);
  if (probe.font !== font) {
    probe.font = font;
    span.style.font = font.replace(/ [\d.]+% /, " ");
    span.style.fontStretch = width;
  }
  // A canvas measures a tab or a line break as the space a single line shows
  // for it.
  span.textContent = text.replace(/[\t\n\f\r]/g, " ");
  return span.getBoundingClientRect().width;
}

/** A line's width in real glyphs. The canvas is the quick way to it, and has
 * two blind spots: no canvas can be asked for an exact width, and WebKit's
 * draws a face at its normal width whatever the shorthand says (it has no
 * `fontStretch` either, which is how it is told apart). Those are measured
 * on the page, where the text is drawn. */
function glyphWidth(ctx: CanvasRenderingContext2D, text: string, font: string): number {
  const width = NAMED_WIDTH.exec(font)?.[1];
  if (width && (isExactWidth(width) || !("fontStretch" in ctx))) {
    return pageWidth(text, font, width);
  }
  ctx.font = font;
  return ctx.measureText(text).width;
}

/** The real measurer: a shared offscreen canvas context, with a memo — the
 * live preview re-measures on every keystroke, and identical (font, text)
 * pairs dominate. The cache is capped and reset wholesale (cheap; entries are
 * numbers), and MUST be discarded when webfonts finish loading, since the
 * same shorthand then measures different glyphs — hence the generation-keyed
 * factory rather than a module singleton. */
export function createCanvasMeasurer(): LineMeasurer {
  const cache = new Map<string, number>();
  return (text, font) => {
    const key = `${font} ${text}`;
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    measureCtx ??= document.createElement("canvas").getContext("2d");
    if (!measureCtx) return text.length * 0.58 * (parseFloat(font) || 16);
    const w = glyphWidth(measureCtx, text, font);
    if (cache.size > 4000) cache.clear();
    cache.set(key, w);
    return w;
  };
}

/** One line's painted width: glyphs plus the per-gap letter spacing —
 * letter-spacing is a constant per gap that does NOT scale with font size. */
export function lineWidth(
  line: string,
  style: MeasuredTextStyle,
  fontSizePx: number,
  measure: LineMeasurer,
): number {
  if (!line) return 0;
  const font = measuredFont({ ...style, fontSizePx });
  const spacing = (style.letterSpacingPx ?? 0) * Math.max(0, line.length - 1);
  return measure(line, font) + spacing;
}

/** Greedy word wrap mirroring the multiline renderer (white-space: pre-wrap;
 * word-break: break-word): explicit newlines are hard breaks, words wrap at
 * the box width, and a single word wider than the box breaks mid-word. The
 * uppercase transform applies BEFORE measuring, exactly as it paints. */
export function wrapLines(
  text: string,
  width: number,
  style: MeasuredTextStyle,
  fontSizePx: number,
  measure: LineMeasurer,
): string[] {
  const sample = style.uppercase ? text.toUpperCase() : text;
  const fits = (s: string) => lineWidth(s, style, fontSizePx, measure) <= width;
  const lines: string[] = [];

  for (const paragraph of sample.split("\n")) {
    if (paragraph === "") {
      lines.push("");
      continue;
    }
    let current = "";
    for (const word of paragraph.split(" ")) {
      const candidate = current ? `${current} ${word}` : word;
      if (fits(candidate)) {
        current = candidate;
        continue;
      }
      if (current) lines.push(current);
      if (fits(word) || word.length <= 1) {
        current = word;
        continue;
      }
      // break-word: chop the overlong word greedily, one chunk per line.
      let rest = word;
      while (rest.length > 1 && !fits(rest)) {
        let take = rest.length - 1;
        while (take > 1 && !fits(rest.slice(0, take))) take--;
        lines.push(rest.slice(0, take));
        rest = rest.slice(take);
      }
      current = rest;
    }
    lines.push(current);
  }
  return lines;
}

// ---------------------------------------------------------------------------
// Line breaks (docs/design/line-breaks-and-size-families, Phase 1)
// ---------------------------------------------------------------------------

/** The no-break space that keeps a paragraph's last two words together.
 * It only ever lives in the string that is measured and painted. */
export const NO_BREAK_SPACE = "\u00A0";

const wordCount = (line: string): number => line.split(/[ \u00A0]+/).filter(Boolean).length;

/** Indexes of the paragraphs (text between hard line breaks) that end on an
 * orphan at this size and wrap width: two or more lines, a last line of
 * exactly one word, and two or more words on the line above. A one-word
 * paragraph is never an orphan, and neither is a stack, whose line above
 * the last also holds a single word. */
export function orphanedParagraphs(
  text: string,
  width: number,
  style: MeasuredTextStyle,
  fontSizePx: number,
  measure: LineMeasurer,
): number[] {
  const out: number[] = [];
  text.split("\n").forEach((paragraph, i) => {
    if (!paragraph.includes(" ")) return;
    const lines = wrapLines(paragraph, width, style, fontSizePx, measure);
    if (lines.length < 2) return;
    if (wordCount(lines[lines.length - 1]) === 1 && wordCount(lines[lines.length - 2]) >= 2) {
      out.push(i);
    }
  });
  return out;
}

/** The run of spaces before a paragraph's last word, with the text before
 * it: the joint joinLastWords turns into no-break spaces. Null when no word
 * comes before the run. Trailing spaces are not part of it. */
function lastJoint(paragraph: string): { head: string; run: string; last: string } | null {
  const body = paragraph.trimEnd();
  const m = /^(.*[^ ])( +)([^ ]+)$/s.exec(body);
  return m ? { head: m[1], run: m[2], last: m[3] } : null;
}

/** The last two words of a paragraph as joinLastWords paints them, every
 * space between them made no-break, or null when it has fewer than two
 * words to join. */
export function lastWordPair(paragraph: string): string | null {
  const joint = lastJoint(paragraph);
  if (!joint) return null;
  const before = joint.head.slice(joint.head.lastIndexOf(" ") + 1);
  return `${before}${NO_BREAK_SPACE.repeat(joint.run.length)}${joint.last}`;
}

/** Make the spaces before the last word of each listed paragraph no-break,
 * so its last two words wrap as one. Every space in the run is converted,
 * so the typed spacing paints as typed and no break point is left between
 * the two words. Trailing spaces are left as typed. */
export function joinLastWords(text: string, paragraphs: readonly number[]): string {
  const join = new Set(paragraphs);
  return text
    .split("\n")
    .map((paragraph, i) => {
      const joint = join.has(i) ? lastJoint(paragraph) : null;
      if (!joint) return paragraph;
      const tail = paragraph.slice(paragraph.trimEnd().length);
      return `${joint.head}${NO_BREAK_SPACE.repeat(joint.run.length)}${joint.last}${tail}`;
    })
    .join("\n");
}

/** A text field's hugged content height at the given size: line boxes times
 * the CSS line height, the same arithmetic the browser applies to the <p>. */
export function measuredTextHeight(
  multiline: boolean,
  style: MeasuredTextStyle,
  text: string,
  fontSizePx: number,
  width: number,
  measure: LineMeasurer,
): number {
  const lines = multiline ? wrapLines(text, width, style, fontSizePx, measure).length : 1;
  return lines * fontSizePx * (style.lineHeight ?? DEFAULT_LINE_HEIGHT);
}

/** A single-line field's painted width (horizontal stacks hug on this). */
export function measuredTextWidth(
  style: MeasuredTextStyle,
  text: string,
  fontSizePx: number,
  measure: LineMeasurer,
): number {
  const sample = style.uppercase ? text.toUpperCase() : text;
  return lineWidth(sample, style, fontSizePx, measure);
}

// ---------------------------------------------------------------------------
// The fit
// ---------------------------------------------------------------------------

export interface TextFitInput extends MeasuredTextStyle {
  /** Multiline wraps at the box width and is height-constrained under
   * shrink; single-line is width-constrained. */
  multiline: boolean;
  width: number;
  height: number;
  fontSizePx?: number;
  minFontSizePx?: number;
  minFontScale?: number;
  textSizing?: TextSizingMode;
}

export interface TextFit {
  fontSizePx: number;
  /** Shrink bottomed out at the minimum size and the content still does not
   * fit — it will paint past the box. Surfaces warn; nothing clips. */
  overflows: boolean;
}

/** The box before rounding took its fraction, for trying the set size in: a
 * text drawn at that size keeps it. A multiline box keeps its width, because
 * the browser breaks a word that is any wider. */
const unroundedBox = (input: TextFitInput): TextFitInput => ({
  ...input,
  width: input.multiline ? input.width : input.width + BOX_ROUNDING_PX,
  height: input.height + BOX_ROUNDING_PX,
});

/** The font size a text field renders at, with the measurement injected.
 * Free returns the set size untouched; shrink searches downward from it. */
export function fitTextWith(measure: LineMeasurer, input: TextFitInput, text: string): TextFit {
  const base = input.fontSizePx ?? DEFAULT_FONT_SIZE;
  const mode = input.textSizing ?? "free";
  if (mode === "free" || !text) return { fontSizePx: base, overflows: false };
  if (mode === "fill") {
    // The box decides, not the set size: search the whole range upward.
    const min = minFontSizeFor(input, base);
    return largestFittingSize(measure, input, text, min, FILL_MAX_FONT_SIZE);
  }
  const min = Math.min(minFontSizeFor(input, base), base);
  return largestFittingSize(measure, input, text, min, base, unroundedBox(input));
}

/** Single-line shrink: the box width is the constraint. Glyph width scales
 * linearly with font size (letter-spacing does not), so one measurement at
 * the base size gives the exact fit in one step — no search needed. */
/** Does `size` fit the box on BOTH axes?
 *
 * Single-line: the painted run (glyphs plus per-gap letter spacing) must fit
 * the width, and its line box must fit the height — the height half is what
 * "the box stays exactly as drawn" always promised and never delivered.
 * Multiline: no word may be wider than the box (an unbreakable word would
 * spill however small the rest gets), and the wrapped block must fit the
 * height. */
export function fitsAtSize(
  measure: LineMeasurer,
  input: TextFitInput,
  text: string,
  size: number,
): boolean {
  const lineH = input.lineHeight ?? DEFAULT_LINE_HEIGHT;
  const sample = input.uppercase ? text.toUpperCase() : text;
  const font = measuredFont({ ...input, fontSizePx: size });
  const perGap = input.letterSpacingPx ?? 0;
  if (!input.multiline) {
    const width = measure(sample, font) + perGap * Math.max(0, sample.length - 1);
    return width <= input.width && size * lineH <= input.height;
  }
  // Every white space character ends a word here, a tab and a no-break space
  // included: the browser breaks after a tab, and breaks a no-break run that
  // is wider than the box. The line-break rule needs nothing narrower, since
  // joinAtSize (layout.ts) only joins a pair that fits the wrap width.
  const words = sample.split(/[\s\n]+/).filter(Boolean);
  const widest = words.every(
    (w) => measure(w, font) + perGap * Math.max(0, w.length - 1) <= input.width,
  );
  if (!widest) return false;
  const lines = wrapLines(text, input.width, input, size, measure).length;
  return lines * size * lineH <= input.height;
}

/** The largest whole-pixel size in [min, max] that fits, by binary search.
 * `max` alone may be tried in a box of its own (`atMax`). `overflows` means
 * even `min` doesn't fit — the caller warns, and the text is rendered at min
 * rather than disappearing. With no whole size in the range (a set size of
 * 17.8 whose floor rounds to 18) the text is rendered at the one below `max`,
 * and `overflows` is measured there. */
function largestFittingSize(
  measure: LineMeasurer,
  input: TextFitInput,
  text: string,
  min: number,
  max: number,
  atMax: TextFitInput = input,
): TextFit {
  let lo = Math.ceil(Math.max(1, min));
  let hi = Math.floor(max);
  if (hi < lo) {
    const size = Math.max(1, hi);
    return { fontSizePx: size, overflows: !fitsAtSize(measure, atMax, text, size) };
  }
  if (fitsAtSize(measure, atMax, text, hi)) return { fontSizePx: hi, overflows: false };
  let best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (fitsAtSize(measure, input, text, mid)) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (best !== -1) return { fontSizePx: best, overflows: false };
  return { fontSizePx: Math.ceil(Math.max(1, min)), overflows: true };
}

/** fitTextWith bound to the shared canvas context — for hosts without a
 * layout pass (the builder's inline static-text editor and the renderer's
 * fallback path). Behavior is IDENTICAL to fitTextWith given the canvas
 * measurer. */
export function fitText(input: TextFitInput, text: string): TextFit {
  measureCtx ??= document.createElement("canvas").getContext("2d");
  const ctx = measureCtx;
  const measure: LineMeasurer = ctx
    ? (t, font) => glyphWidth(ctx, t, font)
    : (t, font) => t.length * 0.58 * (parseFloat(font) || 16);
  return fitTextWith(measure, input, text);
}
