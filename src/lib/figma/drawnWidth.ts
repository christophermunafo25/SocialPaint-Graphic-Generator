// The font width Figma doesn't send (CJ, 2026-12-30: import it exactly). A
// designer can turn a variable font's width axis down, and Figma's API sends
// the family and the weight and nothing about the width, so a narrowed text
// came in at its normal width, 7 to 28% wider than drawn. The drawing tells
// it all the same: a layer that hugs its words is as wide as they are, and
// any other says how wide its ink is and how many lines it takes. The width
// at which the browser sets the same words as wide as Figma drew them is the
// designer's.
//
// Every size of a face is settled by itself. Figma can hold a font's optical
// size still and a browser moves it with the font size, so the width that
// draws a headline as Figma does isn't quite the one that draws its small
// print so.
//
// Text at its normal width comes out within SAME of its drawing, so an
// import without narrowed text asks for no other font file and lands exactly
// as it arrived.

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
} from "../render/fontCatalog";
import { fontUsageLoaded, loadGoogleFonts, type FontUsage } from "../render/fonts";
import { GOOGLE_NARROWEST } from "../render/googleWidths";

/** How near its drawing a text comes out at the width it was drawn at, as a
 * share of it, or 1px when that is more. Of 656 normal-width texts tried, 654
 * came as near. */
const SAME = 0.005;
/** The least that counts as narrowed, in percent. Figma's copy of a font and
 * Google's can be this far apart with nobody having narrowed anything. */
const LEAST = 3;
/** How far a width can miss a text by and still say something for itself. */
const CLOSE = 0.02;
/** Two widths can fit a wrapped text, one on either side of a line break.
 * Fits this near each other are equally good, and the wider one wins. */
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
  fills?: Array<{ visible?: boolean }>;
  strokes?: Array<{ visible?: boolean }>;
  effects?: Array<{ visible?: boolean }>;
  style?: { textAutoResize?: string };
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
  /** What it painted, when nothing was added to that or cut from it. */
  ink?: Rect;
  /** Of a layer with a height of its own: the most lines it can show. */
  maxLines?: number;
}

/** A layer turned or mirrored, so its box on the canvas isn't its own. */
const turned = ({ relativeTransform: m }: DrawnLayer): boolean =>
  !!m && (Math.abs(m[0][0] - 1) > 0.001 || Math.abs(m[0][1]) > 0.001);

/** What a text layer says about its width, or null when that is nothing
 * sure. `clip` is what its containers leave of the canvas. */
function drawnText(node: DrawnLayer, clip: Rect | undefined, turn: boolean): DrawnText | null {
  const box = node.absoluteBoundingBox;
  const width = turn ? node.size?.x : box?.width;
  if (!box || !width || !node.lines || node.lines.unsure) return null;
  const cut =
    clip &&
    (box.x < clip.x - 1 ||
      box.y < clip.y - 1 ||
      box.x + box.width > clip.x + clip.width + 1 ||
      box.y + box.height > clip.y + clip.height + 1);
  const adorned = painted(node.strokes) || painted(node.effects);
  const resizes = node.style?.textAutoResize;
  return {
    width,
    // One that wraps does so at the widest it may go, and is that wide.
    hugs: resizes === "WIDTH_AND_HEIGHT" && !node.lines.wrapped,
    ink: cut || adorned || turn ? undefined : (node.absoluteRenderBounds ?? undefined),
    maxLines: resizes === "WIDTH_AND_HEIGHT" || resizes === "HEIGHT" ? undefined : node.lines.count,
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
    const inside = node.clipsContent && box ? overlap(box, clip) : clip;
    const texts: Array<DrawnText | null> =
      node.type === "TEXT"
        ? [drawnText(node, clip, turns)]
        : (node.children ?? []).flatMap((child) => walk(child, inside, turns));
    out.set(node.id, texts);
    return texts;
  };
  // A pasted layer comes without the frames around it. When one of them cuts
  // it off, a filled one's own ink ends there.
  const whole = root.type !== "TEXT" && painted(root.fills) ? root.absoluteRenderBounds : null;
  walk(root, whole ?? undefined, false);
  return out;
}

/** Some words, and how wide Figma drew them. */
interface Sample {
  /** As painted. */
  text: string;
  /** Its widest line: the layer's own width when it hugs its words, and the
   * width of the ink when it doesn't. */
  width: number;
  /** Of a layer that doesn't hug its words: how many lines it shows, how wide
   * one can be, and whether it has no room for another. */
  ink?: { lines: number; wrap: number; full: boolean };
}

function sampleOf(
  copy: string,
  drawn: DrawnText | null | undefined,
  style: ResolvedFieldStyle,
  size: number,
): Sample[] {
  if (!drawn || !copy.trim()) return [];
  const text = style.uppercase ? copy.toUpperCase() : copy;
  if (drawn.hugs) return [{ text, width: drawn.width }];
  if (!drawn.ink?.width) return [];
  // The first line's ink stands about 0.8 of the size tall, and every other
  // line adds a line height.
  const lineHeight = (style.lineHeight ?? DEFAULT_LINE_HEIGHT) * size;
  const lines = Math.max(1, Math.round((drawn.ink.height - 0.8 * size) / lineHeight) + 1);
  const full = lines >= (drawn.maxLines ?? Infinity);
  return [{ text, width: drawn.ink.width, ink: { lines, wrap: drawn.width, full } }];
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
      placeholder.length < MAX_PART_COPY ? sampleOf(placeholder, texts[i * step], style, size) : [],
    );
  }
  if (texts.length !== 1) return [];
  const copy = field.staticValue ?? field.placeholder ?? "";
  return sampleOf(copy, texts[0], style, size);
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
    const style = resolveFieldStyle(field, kit);
    const { fontFamily: family, fontSizePx: size = DEFAULT_FONT_SIZE, letterSpacingPx = 0 } = style;
    if (!family || !(family in GOOGLE_NARROWEST)) continue;
    // A width of its own stands, and so does the one a type style sets.
    if (field.fontStretch ?? style.boundStyle?.fontStretch) continue;
    if (familyStyles(family, fontAssets).source === "custom") continue;
    const face = toFontStyle(style.fontWeight, style.fontStyle);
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
  /** The unpainted room before and after a letter, in px. */
  room(letter: string, font: string): readonly [before: number, after: number];
}

/** What only a browser can do. */
export interface WidthTools {
  ruler(): Ruler;
  /** Settles once these faces have loaded, or failed to. */
  load(usage: FontUsage): Promise<void>;
  /** Loads the file a font keeps a character in. False when none does: it is
   * drawn in some other font, and Figma's needn't be the browser's. */
  holds(font: string, character: string): Promise<boolean>;
}

/** The widths a font is drawn at. Between two of them a line grows in a
 * straight line, to 0.5% in every family of GOOGLE_NARROWEST, so these are
 * all that is measured. */
const DRAWN_AT = Object.values(STRETCH_PERCENT).filter((percent) => percent <= 100);

/** How well a setting's texts come out at one width or another. */
function trial(setting: Setting, ruler: Ruler) {
  const { family, letterSpacingPx, samples, size } = setting;
  const narrowest = GOOGLE_NARROWEST[family];
  const stops = [narrowest, ...DRAWN_AT.filter((percent) => percent > narrowest)];
  const fonts = stops.map((percent) => fontOf(setting, percent < 100 ? `${percent}%` : undefined));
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

  const linesOf = ({ text, ink }: Sample, percent: number): string[] =>
    ink ? wrapLines(text, ink.wrap, { letterSpacingPx }, size, glyphs(percent)) : text.split("\n");

  /** How far a text comes out from how Figma drew it, as a share of it.
   * Infinite when it takes another number of lines. */
  const miss = (sample: Sample, percent: number): number => {
    const { ink, width } = sample;
    const lines = linesOf(sample, percent);
    if (ink && lines.length !== ink.lines) return Infinity;
    const measure = glyphs(percent);
    const widths = lines.map((spaced) => {
      const line = spaced.trimEnd();
      if (!line) return 0;
      const full = lineWidth(line, { letterSpacingPx }, size, measure);
      if (!ink) return full;
      const letters = [...line];
      const [before] = ruler.room(letters[0], normal);
      const [, after] = ruler.room(letters[letters.length - 1], normal);
      return full - ((before + after) * percent) / 100;
    });
    const widest = Math.max(...widths);
    if (widest > width) return widest / width - 1;
    // Figma rounds a layer that hugs its words up to a whole pixel.
    return Math.min(0, (widest + (ink ? 0 : 1)) / width - 1);
  };

  /** How much of what was drawn a rule accounts for. Every text speaks with
   * its width, so a paragraph outweighs a bullet. */
  const share = (rule: (sample: Sample) => number): number =>
    samples.reduce((sum, sample) => sum + sample.width * rule(sample), 0) /
    samples.reduce((sum, sample) => sum + sample.width, 0);

  return {
    /** Whether Figma may have cut a text short: its layer is full, and the
     * whole of it can take more lines than that. */
    cut: (sample: Sample): boolean =>
      !!sample.ink?.full && linesOf(sample, 100).length > sample.ink.lines,
    /** Whether most of it comes out as drawn at the normal width. */
    normal: (): boolean =>
      share((sample) => {
        const off = Math.abs(miss(sample, 100));
        return off <= SAME || off * sample.width <= 1 ? 1 : 0;
      }) >= 0.5,
    /** The width that draws most of it as Figma did, or null when none does. */
    width(): number | null {
      // Chromium and Safari draw a width to a quarter of a percent.
      const steps: number[] = [];
      for (let percent = 100; percent >= narrowest; percent -= 0.25) steps.push(percent);
      const fits = steps.map((percent) =>
        share((sample) => Math.max(0, 1 - Math.abs(miss(sample, percent)) / CLOSE)),
      );
      const best = Math.max(...fits);
      // With nothing left to measure, its files having failed, that is NaN.
      if (!(best >= 0.5)) return null;
      const first = fits.findIndex(
        (fit, i) => fit >= best - EVEN && fit >= (fits[i - 1] ?? 0) && fit >= (fits[i + 1] ?? 0),
      );
      let last = first;
      while (last + 1 < fits.length && fits[last + 1] >= fits[first] - 1e-9) last += 1;
      // Rounding leaves a few widths that fit alike. One the font is drawn at
      // is the likeliest, and the middle one is the nearest otherwise.
      const alike = steps.slice(first, last + 1);
      const likely = alike.find((percent) => DRAWN_AT.includes(percent));
      const percent = likely ?? alike[alike.length >> 1];
      return percent > 100 - LEAST ? 100 : percent;
    },
  };
}

/** A width as a field stores it: by the name the family's own list has for
 * it, or else as its number. */
const stored = (family: string, percent: number): string =>
  familyStyles(family).styles.find((style) => widthPercent(style.stretch) === percent)?.stretch ??
  `${percent}%`;

/** The fields of a Figma import, each text at the font width Figma drew it
 * at. `tree` is the one the import handed back, if it did. The same array
 * when every text was drawn at the normal width. Call it once the fields'
 * faces have loaded; the ones it adds have loaded when it settles. */
export async function matchDrawnWidths(
  fields: TemplateField[],
  tree: unknown,
  kit: BrandKit | null,
  fontAssets: BrandAsset[] = [],
  tools: WidthTools = browserTools,
): Promise<TemplateField[]> {
  if (!tree) return fields;
  const settings = settingsOf(fields, textsByLayer(tree as DrawnLayer), kit, fontAssets);

  // A text is a measure of its font only when the font has every character of
  // it, and each can come in a file of its own.
  const keepOwn = async (setting: Setting, fontStretch?: string) => {
    const font = fontOf(setting, fontStretch);
    const letters = [...new Set(setting.samples.flatMap((s) => [...s.text.replace(/\s/gu, "")]))];
    const held = await Promise.all(letters.map((letter) => tools.holds(font, letter)));
    const foreign = letters.filter((_, i) => !held[i]);
    setting.samples = setting.samples.filter((s) => !foreign.some((c) => s.text.includes(c)));
  };
  await Promise.all(settings.map((setting) => keepOwn(setting)));
  const before = tools.ruler();
  for (const setting of settings) {
    const { cut } = trial(setting, before);
    setting.samples = setting.samples.filter((sample) => !cut(sample));
  }

  const told = settings.filter((setting) => setting.samples.length > 0);
  const off = told.filter((setting) => !trial(setting, before).normal());
  if (off.length === 0) return fields;

  const narrow: FontUsage = new Map();
  for (const { family, face } of off) {
    const style = { ...face, stretch: `${GOOGLE_NARROWEST[family]}%` as const };
    narrow.set(family, [...(narrow.get(family) ?? []), style]);
  }
  await tools.load(narrow);
  await Promise.all(off.map((setting) => keepOwn(setting, "semi-condensed")));

  const after = tools.ruler();
  const known = new Map<Setting, number | null>(
    told.map((setting) => [setting, off.includes(setting) ? trial(setting, after).width() : 100]),
  );

  const widths = new Map<string, string>();
  for (const setting of settings) {
    let width = known.get(setting);
    if (width === undefined) {
      // Nothing to go by, so it follows the nearest size of its face.
      const apart = (other: Setting) => Math.abs(Math.log(other.size / setting.size));
      const [nearest] = [...known]
        .filter(([{ family, face }, found]) => {
          const same = family === setting.family && face.weight === setting.face.weight;
          return found !== null && same && face.italic === setting.face.italic;
        })
        .sort(([a], [b]) => apart(a) - apart(b));
      width = nearest?.[1];
    }
    if (!width || width === 100) continue;
    for (const id of setting.fieldIds) widths.set(id, stored(setting.family, width));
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
  holds: async (font, character) => {
    const faces = await document.fonts.load(font, character).catch(() => []);
    return faces.length > 0;
  },
};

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
