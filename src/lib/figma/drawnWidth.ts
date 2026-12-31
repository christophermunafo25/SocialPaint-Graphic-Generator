// The font width Figma doesn't send (CJ, 2026-12-30: import it exactly). A
// designer can turn a variable font's width axis down, and Figma's API sends
// the family and the weight and nothing about the width, so a narrowed text
// came in at its normal width, 7 to 28% wider than drawn. The drawing tells
// it all the same: a layer that hugs its words is as wide as they are, and
// any other says how far its ink reaches and how many lines it takes. The
// width at which the browser sets the same words as wide as Figma drew them
// is the designer's.
//
// Every size of a face is settled by itself. Figma can hold a font's optical
// size still and a browser moves it with the font size, so the width that
// draws a headline as Figma does isn't quite the one that draws its small
// print so.
//
// A text that says nothing sure goes by the others of its face and size, and
// stays at the normal width when there are none. So does one their width would
// take further from its drawing.
//
// An import without narrowed text lands as it arrived: text at its normal width
// comes out as drawn there, or does once its lines are evened out, or else the
// search ends at normal. What can still pass for narrowed text now and then,
// lines that Figma breaks by some other rule for one, is in
// docs/brand-system/CEILING.md.

import type { BrandAsset, BrandKit, TemplateField } from "../types";
import { resolveFieldStyle, type ResolvedFieldStyle } from "../brand/resolveStyle";
import {
  DEFAULT_FONT_SIZE,
  DEFAULT_LINE_HEIGHT,
  createCanvasMeasurer,
  lineWidth,
  measuredFont,
  wrapLines,
  type LineMeasurer,
} from "../render/autoFit";
import {
  STRETCH_PERCENT,
  familyStyles,
  toFontStyle,
  widthPercent,
  type FontStyle,
  type FontWidth,
} from "../render/fontCatalog";
import { fontUsageLoaded, loadFace, loadGoogleFonts, type FontUsage } from "../render/fonts";
import { GOOGLE_NARROWEST } from "../render/googleWidths";

/** How near its drawing a text comes out at the width it was drawn at, as a
 * share of it, or 1px when that is more. Of 656 texts Figma drew in Instrument
 * Sans at its normal width, 654 came as near. */
const SAME = 0.005;
/** How far apart Figma's copy of a font and Google's could draw a text with
 * nobody having narrowed anything, as a share of its width. In CJ's files 97%
 * of 2,001 texts come out alike to the pixel. */
const COPIES = 0.01;
/** The least that counts as narrowed, as a share of the width too: a few
 * points of the axis narrow one font a lot and another hardly. */
const LEAST = 2 * COPIES;
/** How far a width can miss a text by and still say something for itself. */
const CLOSE = 0.02;
/** Two widths can fit a wrapped text, one on either side of a line break.
 * Fits this near each other are equally good, and the wider one wins, unless
 * another text of the setting tells them apart. */
const EVEN = 0.15;

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** What this reads of a layer in the tree an import hands back (pruneTree in
 * supabase/functions/_shared/figmaLayers.ts). */
interface DrawnLayer {
  id: string;
  type: string;
  visible?: boolean;
  absoluteBoundingBox?: Rect;
  absoluteRenderBounds?: Rect | null;
  relativeTransform?: number[][];
  size?: { x: number; y: number };
  clipsContent?: boolean;
  isMask?: boolean;
  fills?: Array<{ visible?: boolean }>;
  strokes?: Array<{ visible?: boolean }>;
  effects?: Array<{ visible?: boolean }>;
  style?: {
    textAutoResize?: string;
    textAlignHorizontal?: string;
    textDecoration?: string;
    fontVariantPosition?: string;
    opentypeFlags?: Record<string, number>;
    mixedCuts?: boolean;
  };
  /** Text only: how many lines the layer has room for. `unsure` when a field
   * sets the copy another way than Figma: it mixes styles, say, or Figma cut
   * some of it off. */
  lines?: { count: number; wrapped?: boolean; unsure?: boolean };
  children?: DrawnLayer[];
}

/** A text layer as Figma drew it. */
interface DrawnText {
  /** The layer's own width, stood upright. */
  width: number;
  /** It is as wide as its words. */
  hugs: boolean;
  /** What its letters painted, when nothing was added to that or cut from
   * it. */
  ink?: Rect;
  /** How far outside of the layer that reaches, at its left or its right. */
  out?: number;
  /** Of a layer with a height of its own: the most lines it can show. */
  maxLines?: number;
  /** How its lines are aligned. Trees didn't always say. */
  align?: string;
}

/** A layer turned or mirrored, so its box on the canvas isn't its own. When
 * that is by a frame the tree came without, only the size of the box says so. */
const turned = ({ relativeTransform: m, size, absoluteBoundingBox: box }: DrawnLayer): boolean =>
  (!!m && (Math.abs(m[0][0] - 1) > 0.001 || Math.abs(m[0][1]) > 0.001)) ||
  (!!size && !!box && Math.max(Math.abs(size.x - box.width), Math.abs(size.y - box.height)) > 1);

/** What a text layer says about its width, or null when that is nothing
 * sure. `clip` is what its containers leave of the canvas. */
function drawnText(node: DrawnLayer, clip: Rect | undefined, turn: boolean): DrawnText | null {
  const box = node.absoluteBoundingBox;
  const width = turn ? node.size?.x : box?.width;
  if (!box || !width || !node.lines || node.lines.unsure) return null;
  // A field sets all of a text in one cut, in the font's own figures and with
  // its letters at their full size, whether or not the designer picked others
  // or raised some. Ligatures hardly change a width.
  const {
    fontVariantPosition: raised = "NORMAL",
    mixedCuts,
    opentypeFlags = {},
  } = node.style ?? {};
  const otherFigures = Object.keys(opentypeFlags).some((flag) => flag !== "LIGA");
  if (mixedCuts || raised !== "NORMAL" || otherFigures) return null;
  const cut =
    clip &&
    (box.x < clip.x - 1 ||
      box.y < clip.y - 1 ||
      box.x + box.width > clip.x + clip.width + 1 ||
      box.y + box.height > clip.y + clip.height + 1);
  const {
    textAlignHorizontal,
    textAutoResize: resizes,
    textDecoration = "NONE",
  } = node.style ?? {};
  const adorned = painted(node.strokes) || painted(node.effects) || textDecoration !== "NONE";
  const ink = cut || adorned || turn ? undefined : (node.absoluteRenderBounds ?? undefined);
  return {
    width,
    // One that wraps does so at the widest it may go, and is that wide.
    hugs: resizes === "WIDTH_AND_HEIGHT" && !node.lines.wrapped,
    ink,
    out: ink && Math.max(box.x - ink.x, ink.x + ink.width - box.x - box.width),
    maxLines: resizes === "WIDTH_AND_HEIGHT" || resizes === "HEIGHT" ? undefined : node.lines.count,
    align: textAlignHorizontal?.toLowerCase(),
  };
}

const painted = (paints: Array<{ visible?: boolean }> = []): boolean =>
  paints.some((paint) => paint.visible !== false);

const overlap = (a: Rect, b: Rect | undefined): Rect => {
  if (!b) return a;
  const [x, y] = [Math.max(a.x, b.x), Math.max(a.y, b.y)];
  return {
    x,
    y,
    width: Math.min(a.x + a.width, b.x + b.width) - x,
    height: Math.min(a.y + a.height, b.y + b.height) - y,
  };
};

/** Every layer's id with the text layers it shows, in the order they stand:
 * a field can carry the id of its text, of the filled box around it, or of
 * the row a joined line was read from. A text that says nothing sure keeps
 * its place as null. */
function textsByLayer(root: DrawnLayer): Map<string, Array<DrawnText | null>> {
  const out = new Map<string, Array<DrawnText | null>>();
  const walk = (node: DrawnLayer, clip: Rect | undefined, turn: boolean) => {
    if (node.visible === false) return [];
    const box = node.absoluteBoundingBox;
    const turns = turn || turned(node);
    let inside = node.clipsContent && box ? overlap(box, clip) : clip;
    const texts: Array<DrawnText | null> =
      node.type === "TEXT"
        ? [drawnText(node, clip, turns)]
        : (node.children ?? []).flatMap((child) => {
            const shown = walk(child, inside, turns);
            // A mask cuts off whatever stands after it in its frame.
            const mask = child.isMask && child.visible !== false && child.absoluteBoundingBox;
            if (mask) inside = overlap(mask, inside);
            return shown;
          });
    out.set(node.id, texts);
    return texts;
  };
  // A pasted layer comes without the frames around it. When one of them cuts
  // it off, a filled one's own ink ends there.
  const whole = root.type !== "TEXT" && painted(root.fills) ? root.absoluteRenderBounds : null;
  walk(root, whole ?? undefined, false);
  return out;
}

/** Where in its layer a line stands: 0 at the left, 1 at the right. A
 * justified one fills it at any width of the font, so its ink says nothing. */
const STANDS_AT: Partial<Record<string, number>> = { left: 0, center: 0.5, right: 1 };

/** Which characters hold to each other, so that no line breaks between them in
 * Chromium, Firefox or Safari (every pair was tried, 2026-12-30): letters and
 * digits to one another and to a JOINING mark on either side, an OPENING mark
 * to whatever follows it, and anything but a hyphen to a CLOSING mark. */
const LETTER = "\\p{Script=Latin}\\p{Script=Greek}\\p{Script=Cyrillic}\\d\u{a0}";
const OPENING = "'(\\[\u{a1}\u{ab}\u{bf}\u{2018}\u{201c}\u{201e}\u{2039}";
const CLOSING = "'\".,:;!?)\\]\u{bb}\u{2019}\u{201d}\u{2026}\u{203a}";
const JOINING =
  '"-,.:->@\\[-`{~\u{a1}-\u{ac}\u{ae}-\u{b3}\u{b5}-\u{bf}\u{d7}\u{f7}' +
  "\u{2018}-\u{201c}\u{201e}\u{2020}-\u{2022}\u{2030}-\u{2034}\u{2039}\u{203a}" +
  "\u{20a0}-\u{20bf}\u{2122}\u{2190}-\u{2199}\u{2212}";

/** Where else a line might break without a space, and Figma and a browser
 * needn't agree. A hyphen inside a word is no such place: linesOf breaks after
 * it, as they both do. */
const MAY_BREAK = new RegExp(
  [
    // At a tab, or any space but the plain one and the one that holds.
    `[^\\S \\n\u{a0}]`,
    // Between two marks.
    `[^${OPENING}${LETTER} \\n][^${CLOSING}${LETTER} \\n]`,
    // Before a mark, and after one.
    `[${LETTER}][^${JOINING}${CLOSING}${LETTER} \\n\\-]`,
    `[^${JOINING}${LETTER} \\n\\-][${LETTER}]`,
    // After a hyphen that isn't inside a word.
    `-[^\\p{L} \\n]`,
    `(?:^|[^\\p{L}\\d])-\\p{L}`,
  ].join("|"),
  "u",
);

/** A quote at the start or the end of a line, or of a word that a line can
 * start or end with. */
const QUOTE = `["'\u{ab}\u{bb}\u{2018}-\u{201f}\u{2039}\u{203a}]`;
const QUOTED = new RegExp(`^${QUOTE}|${QUOTE}$`, "u");

/** A character with the accents typed after it. Spaces are none, and nor is
 * what never shows, such as a soft hyphen: they take no letter of a font. A
 * mark that encloses its letter has room of its own, and is one by itself. */
const CHARACTER = /[^\s\p{M}\p{Cf}][\p{Mn}\p{Mc}]*|\p{Me}|[\p{Mn}\p{Mc}]+/gu;

/** Some words, and how wide Figma drew them. */
interface Sample {
  fieldId: string;
  /** As painted. */
  text: string;
  /** The layer's own width when it hugs its words, and how far its ink
   * reaches when it doesn't. */
  width: number;
  /** Of a layer that doesn't hug its words. */
  ink?: {
    /** How many lines it shows. */
    lines: number;
    /** How wide one can be. */
    wrap: number;
    /** Where they stand in it, as STANDS_AT has it. */
    align: number;
    /** It has no room for another. */
    full: boolean;
    /** They fill it, and may be justified: the tree doesn't say. */
    filled: boolean;
  };
  /** Its lines may have been evened out at the normal width. */
  evened?: boolean;
}

function sampleOf(
  { align: aligned = "left", id: fieldId }: TemplateField,
  copy: string,
  drawn: DrawnText | null | undefined,
  style: ResolvedFieldStyle,
  size: number,
): Sample[] {
  if (!drawn || !copy.trim()) return [];
  const text = style.uppercase ? copy.toUpperCase() : copy;
  // Capitals can make two letters of one, and Figma's needn't.
  if (text.length !== copy.length) return [];
  // Letter spacing counts an accent typed after its letter, and a character
  // that doesn't show, as one letter more.
  if (style.letterSpacingPx && /[\p{M}\p{Cf}]/u.test(text)) return [];
  // Figma can hang quotes outside of a layer, and its API doesn't say so. Only
  // the ink tells, where there is any to go by: a quote that stands inside
  // hardly leans out.
  const quoted = text.split(drawn.hugs ? "\n" : /\s/).some((part) => QUOTED.test(part.trim()));
  if (quoted && (drawn.out ?? Infinity) > 0.05 * size) return [];
  if (drawn.hugs) return [{ fieldId, text, width: drawn.width }];
  const align = STANDS_AT[drawn.align ?? aligned];
  if (!drawn.ink?.width || align === undefined || MAY_BREAK.test(text)) return [];
  // Figma keeps a space that starts a paragraph. wrapLines drops a plain one,
  // and takes the other kind for ink wherever it starts a line.
  if (/^ |(?:^| )\u{a0}/mu.test(text)) return [];
  // The first line's ink stands about 0.8 of the size tall, and every other
  // line adds a line height.
  const lineHeight = (style.lineHeight ?? DEFAULT_LINE_HEIGHT) * size;
  const lines = Math.max(1, Math.round((drawn.ink.height - 0.8 * size) / lineHeight) + 1);
  const full = lines >= (drawn.maxLines ?? Infinity);
  // All a justified line leaves of its layer is the room beside its letters.
  const filled = !drawn.align && lines > 1 && drawn.width - drawn.ink.width < 0.2 * size;
  const ink = { lines, wrap: drawn.width, align, full, filled };
  // One that ends it takes no room, and wrapLines may give it a line.
  return [{ fieldId, text: text.replace(/ +$/gm, ""), width: drawn.ink.width, ink }];
}

/** A joined line's parts carry their copy up to this length (joinedLineImport
 * in supabase/functions/_shared), and one cut there can't be held against its
 * layer. */
const MAX_PART_COPY = 80;

/** What a field's layers say about its width. */
function samplesOf(
  field: TemplateField,
  style: ResolvedFieldStyle,
  size: number,
  texts: Array<DrawnText | null>,
): Sample[] {
  const parts = field.entries ?? [];
  if (parts.length > 1) {
    // A layer per part, with or without one between every two.
    const step = (texts.length - 1) / (parts.length - 1);
    return parts.flatMap(({ placeholder = "" }, i) =>
      placeholder.length < MAX_PART_COPY
        ? sampleOf(field, placeholder, texts[i * step], style, size)
        : [],
    );
  }
  if (texts.length !== 1) return [];
  const copy = field.staticValue ?? field.placeholder ?? "";
  return sampleOf(field, copy, texts[0], style, size);
}

/** One face at one size and letter spacing, and every text set in it. */
interface Setting {
  family: string;
  face: FontStyle;
  size: number;
  letterSpacingPx: number;
  fieldIds: string[];
  samples: Sample[];
}

const TEXT_TYPES = new Set(["text", "multiline", "select"]);

function settingsOf(
  fields: TemplateField[],
  texts: Map<string, Array<DrawnText | null>>,
  kit: BrandKit | null,
  fontAssets: BrandAsset[],
): Setting[] {
  const settings = new Map<string, Setting>();
  for (const field of fields) {
    if (!TEXT_TYPES.has(field.type)) continue;
    // As Figma drew it. A type style it is bound to can paint it half a pixel
    // larger or further apart.
    const style = resolveFieldStyle(field, null);
    const { fontFamily: family, fontSizePx: size = DEFAULT_FONT_SIZE, letterSpacingPx = 0 } = style;
    if (!family || !(family in GOOGLE_NARROWEST)) continue;
    if (familyStyles(family, fontAssets).source === "custom") continue;
    const face = toFontStyle(style.fontWeight, style.fontStyle);
    // A width of its own stands, and so does the one a type style sets. A
    // width of another face would be no measure of the one it paints in.
    const { boundStyle, ...paints } = resolveFieldStyle(field, kit);
    if (field.fontStretch ?? boundStyle?.fontStretch) continue;
    const { italic, weight } = toFontStyle(paints.fontWeight, paints.fontStyle);
    if (paints.fontFamily !== family || weight !== face.weight || italic !== face.italic) continue;
    const key = [family, face.weight, face.italic, size, letterSpacingPx].join("|");
    const setting = settings.get(key) ?? {
      family,
      face,
      size,
      letterSpacingPx,
      fieldIds: [],
      samples: [],
    };
    setting.fieldIds.push(field.id);
    setting.samples.push(
      ...samplesOf(field, style, size, texts.get(field.sourceNodeId ?? "") ?? []),
    );
    settings.set(key, setting);
  }
  return [...settings.values()];
}

const fontOf = ({ face, family, size }: Setting, fontStretch?: string): string =>
  measuredFont({
    fontFamily: family,
    fontWeight: face.weight,
    fontStyle: face.italic ? "italic" : undefined,
    fontStretch,
    fontSizePx: size,
  });

/** Measures with the fonts as they stand when it is made. */
export interface Ruler {
  width: LineMeasurer;
  /** The unpainted room before and after a letter, in px. NaN when the
   * browser won't say, and then a width that hangs on it isn't read. */
  room(letter: string, font: string): readonly [before: number, after: number];
}

/** What only a browser can do. */
export interface WidthTools {
  ruler(): Ruler;
  /** Settles once these faces have loaded, or failed to. */
  load(usage: FontUsage): Promise<void>;
  /** Loads the file a face keeps a character in, and any accents typed after
   * it. False when none does: it is drawn in some other font, and Figma's
   * needn't be the browser's. */
  holds(family: string, face: FontStyle, character: string): Promise<boolean>;
}

/** The widths a font is drawn at. */
const DRAWN_AT = Object.values(STRETCH_PERCENT).filter((percent) => percent <= 100);

/** The widths a family's text is measured at, narrowest first. Between two of
 * them a line grows in a straight line, to 0.5% in every family of
 * GOOGLE_NARROWEST. */
const stopsOf = (family: string): number[] => {
  const narrowest = GOOGLE_NARROWEST[family];
  return [narrowest, ...DRAWN_AT.filter((percent) => percent > narrowest)];
};

const widthOf = (percent: number): FontWidth => (percent < 100 ? `${percent}%` : "normal");

/** A place a line can break without a space: after a hyphen inside a word.
 * wrapLines breaks at the space in it, and neither of its characters is
 * measured. */
const BREAK = "\u{200b} ";
const marked = (text: string): string => text.replace(/([\p{L}\p{N}]-)(?=\p{L})/gu, `$1${BREAK}`);
const unmarked = (line: string): string => line.replace(/\u{200b} ?/gu, "");

/** From where to where something reaches, in px. */
type Reach = readonly [from: number, to: number];
const NOWHERE: Reach = [Infinity, -Infinity];
const joined = (a: Reach, b: Reach): Reach => [Math.min(a[0], b[0]), Math.max(a[1], b[1])];
/** One of all that are alike to a tenth of a pixel. */
const distinct = (reaches: Reach[]): Reach[] => [
  ...new Map(reaches.map((reach) => [reach.map((x) => x.toFixed(1)).join(), reach])).values(),
];

/** How well a setting's texts come out at one width or another. */
function trial(setting: Setting, ruler: Ruler) {
  const { family, letterSpacingPx, samples, size } = setting;
  const stops = stopsOf(family);
  const fonts = stops.map((percent) => fontOf(setting, widthOf(percent)));
  const normal = fonts[fonts.length - 1];

  const glyphs = (percent: number) => (line: string) => {
    if (percent === 100) return ruler.width(line, normal);
    const above = Math.max(
      1,
      stops.findIndex((stop) => stop >= percent),
    );
    const share = (percent - stops[above - 1]) / (stops[above] - stops[above - 1]);
    const [narrow, wide] = [fonts[above - 1], fonts[above]].map((f) => ruler.width(line, f));
    return narrow + (wide - narrow) * share;
  };

  const longOf = (line: string, percent: number): number =>
    lineWidth(line.trimEnd(), { letterSpacingPx }, size, glyphs(percent));

  /** How wide a text's words are at a width, as a share of the normal one. */
  const ofNormal = ({ text }: Sample, percent: number): number => {
    const words = text.replace(/\n/g, " ");
    return glyphs(percent)(words) / glyphs(100)(words);
  };

  /** A text's lines at a width: as they were typed in a layer that hugs its
   * words, and as they fit in any other. */
  const linesOf = ({ text, ink }: Sample, percent: number): string[] => {
    if (!ink) return text.split("\n");
    const measure = glyphs(percent);
    return wrapLines(marked(text), ink.wrap, { letterSpacingPx }, size, (line) => {
      const said = unmarked(line);
      // The letter spacing of the marks, which wrapLines adds.
      return measure(said) - letterSpacingPx * (line.length - said.length);
    }).map(unmarked);
  };

  /** From where to where lines reach: from the one that starts furthest left
   * to the one that ends furthest right, and those can be two different
   * lines. It is their ink that does, when that is what the layer says. */
  const reachOf = (lines: string[], { ink }: Sample, percent: number): Reach => {
    const each = lines.map((spaced): Reach => {
      const letters = [...spaced.trimEnd()];
      if (letters.length === 0) return NOWHERE;
      const [before] = ink ? ruler.room(letters[0], normal) : [0];
      const [, after] = ink ? ruler.room(letters[letters.length - 1], normal) : [0, 0];
      const long = longOf(spaced, percent);
      const start = -long * (ink?.align ?? 0);
      return [start + (before * percent) / 100, start + long - (after * percent) / 100];
    });
    return each.reduce(joined);
  };

  /** How far lines that reach so far come out from how Figma drew the text,
   * as a share of it. */
  const missBy = ([from, to]: Reach, { ink, width }: Sample): number => {
    const reach = to - from;
    if (reach > width) return reach / width - 1;
    // Figma rounds a layer that hugs its words up to a whole pixel.
    return Math.min(0, (reach + (ink ? 0 : 1)) / width - 1);
  };

  /** The same of a text at a width. Infinite when it takes another number of
   * lines, or when a word of it is too long for the layer at a narrow width: a
   * font is narrowed to make its words fit. Not so where the normal width
   * could come out as wide, in a copy of the font that is a little off. */
  const miss = (sample: Sample, percent: number): number => {
    if (sample.evened && percent === 100) return 0;
    const { ink, text } = sample;
    const lines = linesOf(sample, percent);
    if (ink) {
      const fits = (word: string) => longOf(unmarked(word), percent) <= ink.wrap;
      const whole = () => marked(text).split(/[ \n]/).every(fits);
      const narrow = () => ofNormal(sample, percent) < 1 - COPIES - SAME;
      if (lines.length !== ink.lines || (narrow() && !whole())) return Infinity;
    }
    return missBy(reachOf(lines, sample, percent), sample);
  };

  /** Whether that is as Figma drew it, to within SAME of it or 1px. */
  const near = (off: number, { width }: Sample): boolean =>
    Math.abs(off) <= SAME || Math.abs(off) * width <= 1;
  const asDrawn = (sample: Sample, percent: number): boolean => near(miss(sample, percent), sample);

  /** A paragraph's lines as they break at the normal width in its layer, and
   * in every narrower one that takes no more of them. */
  const narrower = (paragraph: string, sample: Sample, layer: number): string[][] => {
    const ways: string[][] = [];
    for (let wrap = layer; ;) {
      const ink = { ...sample.ink!, wrap };
      const lines = linesOf({ ...sample, text: paragraph, ink }, 100);
      const longest = Math.max(...lines.map((line) => longOf(line, 100)));
      // A word too long for the layer leaves it as it was.
      if (ways.length > 0 && (lines.length > ways[0].length || longest > wrap)) return ways;
      ways.push(lines);
      wrap = longest - 0.01;
    }
  };

  /** Its lines where they come out the most alike. */
  const evenest = (paragraph: string, layer: number): string[] => {
    const words = marked(paragraph).match(/[^ ]+ */g) ?? [""];
    const best = [{ lines: [] as string[], empty: 0 }];
    for (let from = 0; from < words.length; from += 1) {
      for (let to = from + 1; to <= words.length; to += 1) {
        const line = unmarked(words.slice(from, to).join(""));
        const room = layer - longOf(line, 100);
        if (room < 0 && to > from + 1) break;
        const empty = best[from].empty + room ** 2;
        if (!best[to] || empty < best[to].empty) {
          best[to] = { lines: [...best[from].lines, line], empty };
        }
      }
    }
    return best[words.length].lines;
  };

  /** Whether a text comes out as Figma drew it at the normal width once its
   * lines are evened out, by either rule or by a different one for each of its
   * paragraphs. Figma can do that, or keep a last word from standing alone,
   * and its API doesn't say so. */
  const evened = (sample: Sample): boolean => {
    const { ink, text } = sample;
    if (linesOf(sample, 100).length !== ink?.lines || asDrawn(sample, 100)) return false;
    let reaches = [NOWHERE];
    for (const paragraph of text.split("\n")) {
      const ways = [...narrower(paragraph, sample, ink.wrap), evenest(paragraph, ink.wrap)];
      const each = distinct(ways.map((lines) => reachOf(lines, sample, 100)));
      reaches = distinct(reaches.flatMap((so) => each.map((way) => joined(so, way))));
    }
    // As drawn with a copy of the font that is a little off will do, too.
    const off = (reach: Reach) => Math.max(0, Math.abs(missBy(reach, sample)) - COPIES);
    return reaches.some((reach) => near(off(reach), sample));
  };

  /** How much of what was drawn a rule accounts for. Every text that says
   * something sure speaks with its width, so a paragraph outweighs a bullet. */
  const sure = samples.filter((sample) => !sample.evened);
  const share = (rule: (sample: Sample) => number): number =>
    sure.reduce((sum, sample) => sum + sample.width * rule(sample), 0) /
    sure.reduce((sum, sample) => sum + sample.width, 0);

  return {
    evened,
    /** Whether a text's ink says nothing sure after all. At the normal width
     * it takes more lines than its full layer shows, so Figma may have cut it
     * short. Or it takes as many as Figma drew, and they fill their layer, so
     * they may be justified. */
    unsure(sample: Sample): boolean {
      const { ink } = sample;
      if (!ink) return false;
      const more = linesOf(sample, 100).length - ink.lines;
      return (ink.full && more > 0) || (ink.filled && more === 0);
    },
    /** Whether most of it comes out as drawn at the normal width, or none of
     * it says so for sure. */
    normal: (): boolean =>
      sure.length === 0 || share((sample) => (asDrawn(sample, 100) ? 1 : 0)) >= 0.5,
    /** Whether one text keeps the normal width beside others at this one:
     * narrowing it would bring it no nearer its drawing. One that comes out as
     * drawn here too goes by the others. */
    keeps(id: string, percent: number): boolean {
      const own = samples.filter(({ fieldId }) => fieldId === id);
      const off = (at: number) =>
        own.reduce((sum, sample) => sum + Math.abs(miss(sample, at)) * sample.width, 0);
      return !own.every((sample) => asDrawn(sample, percent)) && off(100) <= off(percent);
    },
    /** The width that draws most of it as Figma did. Null when that is the
     * normal one, or when none does. */
    width(): number | null {
      // Chromium and Safari draw a width to a quarter of a percent.
      const steps: number[] = [];
      for (let percent = 100; percent >= stops[0]; percent -= 0.25) steps.push(percent);
      const fits = steps.map((percent) =>
        share((sample) => Math.max(0, 1 - Math.abs(miss(sample, percent)) / CLOSE)),
      );
      const best = Math.max(...fits);
      // With nothing left to measure, its files having failed, that is NaN.
      if (!(best >= 0.5)) return null;
      const peaks = fits.flatMap((fit, i) =>
        fit >= best - EVEN && fit >= (fits[i - 1] ?? 0) && fit >= (fits[i + 1] ?? 0) ? [i] : [],
      );
      const [widest, ...others] = peaks.map((first) => {
        let last = first;
        while (last + 1 < fits.length && fits[last + 1] >= fits[first] - 1e-9) last += 1;
        // Rounding leaves a few widths that fit alike. One the font is drawn at
        // is the likeliest, and the middle one is the nearest otherwise.
        const alike = steps.slice(first, last + 1);
        return alike.find((percent) => DRAWN_AT.includes(percent)) ?? alike[alike.length >> 1];
      });
      if (share((sample) => ofNormal(sample, widest)) > 1 - LEAST) return null;
      // A text that may be evened out can't say that it was narrowed. It can
      // still tell two widths apart, coming out as drawn at only one of them.
      const backed = (percent: number) =>
        samples.filter((sample) => sample.evened && asDrawn(sample, percent)).length;
      return others.reduce((a, b) => (backed(b) > backed(a) ? b : a), widest);
    },
  };
}

/** A width as a field stores it: by the name the family's own list has for
 * it, or else as its number. */
const stored = (family: string, percent: number): string =>
  familyStyles(family).styles.find((style) => widthPercent(style.stretch) === percent)?.stretch ??
  `${percent}%`;

/** How long an import waits for its narrowed fonts, in ms. */
const PATIENCE = 10_000;

/** The fields of a Figma import, each text at the font width Figma drew it
 * at. `tree` is the one the import handed back, if it did. The same array
 * when every text was drawn at the normal width, or when a file that would
 * tell never comes. Call it once the fields' faces have loaded; the ones it
 * adds have loaded when it settles. */
export async function matchDrawnWidths(
  fields: TemplateField[],
  tree: unknown,
  kit: BrandKit | null,
  fontAssets: BrandAsset[] = [],
  tools: WidthTools = browserTools,
): Promise<TemplateField[]> {
  if (!tree) return fields;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const given = new Promise<TemplateField[]>((resolve) => {
    timer = setTimeout(() => {
      console.warn("Font widths not read: the fonts took too long");
      resolve(fields);
    }, PATIENCE);
  });
  const matched = widthsMatched(fields, tree as DrawnLayer, kit, fontAssets, tools);
  return Promise.race([matched, given]).finally(() => clearTimeout(timer));
}

async function widthsMatched(
  fields: TemplateField[],
  tree: DrawnLayer,
  kit: BrandKit | null,
  fontAssets: BrandAsset[],
  tools: WidthTools,
): Promise<TemplateField[]> {
  const settings = settingsOf(fields, textsByLayer(tree), kit, fontAssets);

  // A text is a measure of its font only when the font has every character of
  // it, and each can come in a file of its own.
  const keepOwn = async (setting: Setting, percents: number[]) => {
    const { face, family } = setting;
    const letters = [...new Set(setting.samples.flatMap((s) => s.text.match(CHARACTER) ?? []))];
    const held = await Promise.all(
      percents.map((percent) => {
        const drawn = { ...face, stretch: widthOf(percent) };
        return Promise.all(letters.map((letter) => tools.holds(family, drawn, letter)));
      }),
    );
    const foreign = letters.filter((_, i) => held.some((at) => !at[i]));
    setting.samples = setting.samples.filter((s) => !foreign.some((c) => s.text.includes(c)));
  };
  await Promise.all(settings.map((setting) => keepOwn(setting, [100])));
  const before = tools.ruler();
  for (const setting of settings) {
    const { evened, unsure } = trial(setting, before);
    setting.samples = setting.samples
      .filter((sample) => !unsure(sample))
      .map((sample) => ({ ...sample, evened: evened(sample) }));
  }

  const off = settings.filter((setting) => !trial(setting, before).normal());
  if (off.length === 0) return fields;

  const narrow: FontUsage = new Map();
  for (const { family, face } of off) {
    const style = { ...face, stretch: widthOf(GOOGLE_NARROWEST[family]) };
    narrow.set(family, [...(narrow.get(family) ?? []), style]);
  }
  await tools.load(narrow);
  await Promise.all(off.map((setting) => keepOwn(setting, stopsOf(setting.family).slice(0, -1))));

  const after = tools.ruler();
  const widths = new Map<string, string>();
  for (const setting of off) {
    const { keeps, width } = trial(setting, after);
    const percent = width();
    if (percent === null) continue;
    for (const id of setting.fieldIds) {
      if (!keeps(id, percent)) widths.set(id, stored(setting.family, percent));
    }
  }
  if (widths.size === 0) return fields;
  return fields.map((f) => (widths.has(f.id) ? { ...f, fontStretch: widths.get(f.id) } : f));
}

const browserTools: WidthTools = {
  ruler: () => ({ width: createCanvasMeasurer(), room: createRoomReader() }),
  async load(usage) {
    loadGoogleFonts(usage);
    await fontUsageLoaded(usage);
  },
  async holds(family, face, character) {
    const files = await Promise.all([...character].map((each) => loadFace(family, face, each)));
    if (files.some((loaded) => loaded.length === 0)) return false;
    // A stylesheet can promise a character its file lacks, and then the empty
    // font draws it. In a browser that won't load that one, the promise stands.
    await (empty ??= loadEmpty().catch(() => undefined));
    const { weight: fontWeight, italic } = face;
    const fontStyle = italic ? "italic" : undefined;
    const font = measuredFont({ fontFamily: family, fontWeight, fontStyle, fontSizePx: 100 });
    return createCanvasMeasurer()(character, font.replace("sans-serif", EMPTY)) > 0;
  },
};

/** A font that has every character there is, each an empty glyph 0 wide. Next
 * in line after another font, it draws all that one lacks. */
const EMPTY = "EmptyGlyphs";
const EMPTY_FILE =
  "data:font/ttf;base64,AAEAAAAKAIAAAwAgT1MvMl5GWCYAAACsAAAAYGNtYXAAIQBUAAABDAAAAChnbHlmAAAAAAAAATQAAAAEaGVhZF8eQOUAAAE4AAAANmhoZWEDIf86AAABcAAAACRobXR4AAAAAAAAAZQAAAAGbG9jYQAAAAAAAAGcAAAABm1heHAAAwABAAABpAAAACBuYW1lARUNcwAAAcQAAAA0cG9zdAADAAAAAAH4AAAAIAAEAAABkAAFAAACigJYAAAASwKKAlgAAAFeADIBLAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAABOT05FAEAAIP//AyD/OAAAAyAAyAAAAAEAAAAAAfQCvAAAACAAAQAAAAEAAwAKAAAADAANAAAAAAAcAAAAAAAAAAEAAAAgABD//wAAAAEAAAAAAAEAAAABAAAiE1GHXw889QALA+gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAIAAAAAAAAAAQAAAyD/OAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAEAAAACAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAADACoAAwABBAkAAQAKAAAAAwABBAkAAgAKAAAAAwABBAkABAAKAAAARQBtAHAAdAB5AAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";
let empty: Promise<unknown> | undefined;

async function loadEmpty(): Promise<void> {
  // Safari before 26 thickens a font that has no bold, its empty glyphs too,
  // and they are no longer 0 wide.
  const everyWeight = { weight: "1 1000" };
  document.fonts.add(await new FontFace(EMPTY, `url(${EMPTY_FILE})`, everyWeight).load());
}

/** Reads the room beside a letter from its pixels: Safari's canvas doesn't
 * say where a letter's ink begins and ends. The letter is drawn at the size
 * it is set in, because a font can change shape with its size. */
function createRoomReader(): Ruler["room"] {
  const read = new Map<string, readonly [number, number]>();
  let ctx: CanvasRenderingContext2D | null = null;
  const roomOf = (letter: string, font: string): readonly [number, number] => {
    ctx ??= document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!ctx) return [0, 0];
    ctx.font = font;
    const advance = ctx.measureText(letter).width;
    const margin = Math.ceil(parseFloat(/([\d.]+)px/.exec(font)?.[1] ?? "") || DEFAULT_FONT_SIZE);
    // Sizing a canvas clears it, and its font with it.
    ctx.canvas.width = Math.ceil(advance) + 2 * margin;
    ctx.canvas.height = 2 * margin;
    ctx.font = font;
    ctx.fillText(letter, margin, Math.round(1.4 * margin));
    const { data, height, width } = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
    // How much of each column the letter covers at most, which says where in
    // the pixel its edge falls.
    const cover = Array.from({ length: width }, (_, x) => {
      let most = 0;
      for (let y = 0; y < height; y += 1) most = Math.max(most, data[(y * width + x) * 4 + 3]);
      return most / 255;
    });
    // No letter reaches the edges. A browser that keeps its canvas to itself
    // fills the whole of it with noise, and says nothing sure.
    if (cover[0] > 0.1 || cover[width - 1] > 0.1) return [NaN, NaN];
    const inked = cover.flatMap((c, x) => (c > 0.1 ? [x] : []));
    if (inked.length === 0) return [0, 0];
    const [first, last] = [inked[0], inked[inked.length - 1]];
    return [first + 1 - cover[first] - margin, margin + advance - (last + cover[last])];
  };
  return (letter, font) => {
    const key = `${font} ${letter}`;
    const known = read.get(key) ?? roomOf(letter, font);
    read.set(key, known);
    return known;
  };
}
