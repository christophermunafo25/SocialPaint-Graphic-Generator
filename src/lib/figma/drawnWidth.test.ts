// The width a designer narrowed a font to, read back from what Figma drew.
// One made-up font stands in for Figma's and the browser's, so the answer is
// known: whatever width a layer was drawn at is the width it lands with.
import { describe, expect, it, vi } from "vitest";
import type { FigmaNode } from "../../../supabase/functions/_shared/extract.ts";
import { pruneTree, type LayerNode } from "../../../supabase/functions/_shared/figmaLayers.ts";
import { importFrame } from "../../../supabase/functions/_shared/importFrame.ts";
import type { BrandAsset, BrandKit, TemplateField } from "../types";
import { widthPercent } from "../render/fontCatalog";
import type { FontUsage } from "../render/fonts";
import { matchDrawnWidths, type WidthTools } from "./drawnWidth";

// These break and measure a lot of text, and on a busy computer one of them has
// outrun Vitest's own 5 seconds.
vi.setConfig({ testTimeout: 60_000 });

const FONT = "Bricolage Grotesque";
const LINE_HEIGHT = 1.2;

/** What takes no room of its own: an accent typed after its letter, and a
 * character that doesn't show. */
const NO_ROOM = /[\p{M}\p{Cf}]/gu;
/** Any other glyph is half its size wide at the normal width, a capital wider.
 * All of it narrows with the font: as much as its axis says in most of them
 * here, and a third as much in Fredoka. */
const glyph = (letter: string) => (letter.match(NO_ROOM) ? 0 : /[A-Z]/.test(letter) ? 0.64 : 0.5);
const glyphs = (text: string, size: number, percent: number) =>
  ([...text].reduce((sum, letter) => sum + glyph(letter), 0) * size * percent) / 100;
/** How much of that is clear before and after a letter, which some letters
 * have a lot more of than others. A J reaches out before its own. */
const room = (letter: string, size: number) => [
  (letter === "J" ? -0.15 : /[bdehnr]/.test(letter) ? 0.14 : 0.03) * size,
  (/[acert]/.test(letter) ? 0.02 : 0.12) * size,
];

/** A text between two places where a line can break: at a space, or after a
 * hyphen. */
const PIECE = /[^ -]*(?: |-|$)/g;

/** The lines a layer this wide breaks a text into, in Figma as in a browser. */
function broken(copy: string, width: number, widthOf: (line: string) => number): string[] {
  return copy.split("\n").flatMap((paragraph) => {
    const lines = [""];
    for (const piece of paragraph.match(PIECE)!) {
      const line = lines[lines.length - 1] + piece;
      if (widthOf(line.trimEnd()) <= width) lines[lines.length - 1] = line;
      else lines.push(piece);
    }
    return lines;
  });
}

/** Every way to break a paragraph into so many lines. */
function splits(pieces: string[], lines: number): string[][] {
  if (lines === 1) return [[pieces.join("")]];
  return pieces
    .slice(0, 1 - lines)
    .flatMap((_, i) =>
      splits(pieces.slice(i + 1), lines - 1).map((rest) => [
        pieces.slice(0, i + 1).join(""),
        ...rest,
      ]),
    );
}

/** The same, set to Figma's Balance, for which there are two ways to go: each
 * paragraph as in the narrowest layer that takes no more lines for it, or
 * (EVENEST) its lines as much alike as they get. Or to its Pretty: no last word
 * alone. */
function evened(copy: string, width: number, widthOf: (line: string) => number, wrap: string) {
  return copy.split("\n").flatMap((paragraph) => {
    let lines = broken(paragraph, width, widthOf);
    if (wrap === "EVENEST") {
      const long = (line: string) => widthOf(line.trimEnd());
      const pieces = paragraph.match(PIECE)!.filter(Boolean);
      const empty = (way: string[]) => way.reduce((sum, l) => sum + (width - long(l)) ** 2, 0);
      return splits(pieces, lines.length)
        .filter((way) => way.every((line) => long(line) <= width))
        .reduce((a, b) => (empty(b) < empty(a) ? b : a));
    }
    if (wrap === "BALANCE") {
      for (let less = width - 1; less > 0; less -= 1) {
        const next = broken(paragraph, less, widthOf);
        if (next.length > lines.length) break;
        lines = next;
      }
      return lines;
    }
    const [before = "", last] = lines.slice(-2);
    const at = before.trimEnd().lastIndexOf(" ") + 1;
    if (lines.length < 2 || last.trimEnd().includes(" ") || at === 0) return lines;
    return [...lines.slice(0, -2), before.slice(0, at), before.slice(at) + last];
  });
}

const sizeOf = (font: string) => parseFloat(/([\d.]+)px/.exec(font)![1]);
const percentOf = (font: string) => parseFloat(/ ([\d.]+)% /.exec(font)?.[1] ?? "100");
const drawnAt = (font: string, percent: number) =>
  font.includes("Fredoka") ? 100 - (100 - percent) * 0.35 : percent;

/** A browser that has the font's plain letters at its normal width, and any
 * other of its files once that is asked for. Until then it draws a letter in
 * a wider font. */
function browser({ foreign = "", lost = [], stalls }: Setup) {
  const asked: FontUsage[] = [];
  const loaded = new Set<string>();
  const tools: WidthTools = {
    ruler: () => ({
      width(text, font) {
        if (text.includes("\n")) throw new Error("A ruler measures one line.");
        const [percent, size] = [percentOf(font), sizeOf(font)];
        const held = (c: string) =>
          c === " " || (percent === 100 && c < "\u{100}") || loaded.has(`${c}${percent}`);
        const wide = (c: string) => (held(c) ? drawnAt(font, percent) : 130);
        return [...text].reduce((sum, c) => sum + glyphs(c, size, wide(c)), 0);
      },
      room: (letter, font) => room(letter, sizeOf(font)) as [number, number],
    }),
    load(usage) {
      asked.push(usage);
      return stalls ? new Promise(() => {}) : Promise.resolve();
    },
    async holds(_family, { stretch }, character) {
      const percent = widthPercent(stretch);
      const each = [...character];
      if (each.some((c) => foreign.includes(c)) || lost.includes(percent)) return false;
      if (percent < 100 && asked.length === 0) return false;
      each.forEach((c) => loaded.add(`${c}${percent}`));
      return true;
    },
  };
  return { asked, tools };
}

const paint = (v: number) => [{ type: "SOLID", color: { r: v, g: v, b: v } }];

interface Drawn {
  id?: string;
  copy: string;
  /** The width its designer set. */
  percent?: number;
  size?: number;
  weight?: number;
  family?: string;
  /** How wide its layer is, when that isn't as wide as its words. */
  box?: number;
  /** How many of its lines are shown, when Figma cuts the rest off. */
  shown?: number;
  /** How many its layer has room for, when that isn't how many it shows. */
  rows?: number;
  /** What Figma's Wrap setting does to them. Its API doesn't say. */
  wrap?: "BALANCE" | "EVENEST" | "PRETTY";
  spacing?: number;
  align?: "LEFT" | "CENTER" | "RIGHT" | "JUSTIFIED";
  at?: [x: number, y: number];
  style?: Partial<NonNullable<FigmaNode["style"]>>;
}

/** A text layer as Figma sends it: everything but the width. */
function text(d: Drawn, extra: Partial<FigmaNode> = {}): FigmaNode {
  const { size = 40, percent = 100, spacing = 0, align = "LEFT", at = [100, 100] } = d;
  const painted = d.style?.textCase === "UPPER" ? d.copy.toUpperCase() : d.copy;
  const long = (line: string) =>
    glyphs(line, size, percent) + spacing * Math.max(0, line.replace(NO_ROOM, "").length - 1);
  const breaks = d.wrap ? evened : broken;
  const all = d.box ? breaks(painted, d.box, long, d.wrap ?? "") : painted.split("\n");
  // A space at the end of a line takes no room.
  const lines = all.slice(0, d.shown).map((line) => line.trimEnd());
  // Figma rounds a layer that hugs its words up to a whole pixel.
  const width = d.box ?? Math.ceil(Math.max(...lines.map(long)) - 1e-9);
  // Where each line's ink begins and ends in the layer.
  const ink = lines.map((line, i) => {
    const filled = align === "JUSTIFIED" && i < lines.length - 1;
    const wide = filled ? width : long(line);
    const start = { LEFT: 0, JUSTIFIED: 0, CENTER: 0.5, RIGHT: 1 }[align] * (width - wide);
    const words = line.trimStart();
    const [[before], [, after]] = [words[0], words[words.length - 1]].map((c) => room(c, size));
    const clear = glyphs(line, size, percent) - glyphs(words, size, percent);
    return [start + clear + (before * percent) / 100, start + wide - (after * percent) / 100];
  });
  const [from, to] = [Math.min(...ink.map(([x]) => x)), Math.max(...ink.map(([, x]) => x))];
  const [x, y] = at;
  return {
    id: d.id ?? "1:2",
    name: "Headline",
    type: "TEXT",
    characters: d.copy,
    fills: paint(0),
    absoluteBoundingBox: {
      x,
      y,
      width,
      height: (d.rows ?? lines.length) * LINE_HEIGHT * size,
    },
    absoluteRenderBounds: {
      x: x + from,
      y: y + 0.2 * size,
      width: to - from,
      height: 0.8 * size + (lines.length - 1) * LINE_HEIGHT * size,
    },
    style: {
      fontFamily: d.family ?? FONT,
      fontWeight: d.weight ?? 600,
      fontSize: size,
      letterSpacing: spacing,
      lineHeightPx: LINE_HEIGHT * size,
      lineHeightPercentFontSize: LINE_HEIGHT * 100,
      textAutoResize: d.box ? "HEIGHT" : "WIDTH_AND_HEIGHT",
      textAlignHorizontal: align,
      ...d.style,
    },
    ...extra,
  } as FigmaNode;
}

const frame = (
  id: string,
  box: [x: number, y: number, width: number, height: number],
  children: FigmaNode[],
  more: Partial<FigmaNode> = {},
): FigmaNode => ({
  id,
  name: "Frame",
  type: "FRAME",
  absoluteBoundingBox: { x: box[0], y: box[1], width: box[2], height: box[3] },
  children,
  ...more,
});

interface Setup {
  kit?: BrandKit | null;
  assets?: BrandAsset[];
  /** Characters the font doesn't have. */
  foreign?: string;
  /** The widths whose files don't come. */
  lost?: number[];
  /** Nobody ever says whether they do. */
  stalls?: boolean;
  /** The tree is from before it said how a text is aligned, underlined and
   * set. */
  older?: boolean;
  /** What the import did to a field before this step sees it. */
  edit?(field: TemplateField): TemplateField;
}

/** Both halves of an import up to this step, and what the step returns. */
async function landRoot(root: FigmaNode, mode: "template" | "elements", setup: Setup = {}) {
  const read = importFrame(root, mode).fields as TemplateField[];
  const fields = read.map(setup.edit ?? ((f) => f));
  // As it comes back over the wire.
  const tree = JSON.parse(JSON.stringify(pruneTree(root as LayerNode)), (key, value) =>
    setup.older && ["textAlignHorizontal", "textDecoration", "opentypeFlags"].includes(key)
      ? undefined
      : value,
  );
  const { asked, tools } = browser(setup);
  const out = await matchDrawnWidths(fields, tree, setup.kit ?? null, setup.assets, tools);
  return {
    asked,
    untouched: out === fields,
    fields: out,
    width: (id = "1:2") => out.find((f) => f.sourceNodeId === id)?.fontStretch,
  };
}

/** A graphic with these layers on it. */
const land = (children: FigmaNode[], setup?: Setup) =>
  landRoot(
    frame("0:1", [0, 0, 1080, 1080], children, { name: "Post", fills: paint(1) }),
    "template",
    setup,
  );

/** One layer pasted on its own. */
const paste = (layer: FigmaNode) => landRoot(layer, "elements");

/** A layer whose first word is too long for it, broken in two after this many
 * of its letters. */
const split = (word: string, at: number, rest: string, more: Omit<Drawn, "copy">) => ({
  ...text({ ...more, copy: `${word.slice(0, at)}\n${word.slice(at)} ${rest}` }),
  characters: `${word} ${rest}`,
});

const HEADLINE = "Everything we shipped this year, in one page";
const PARAGRAPH = `${HEADLINE}, with the numbers behind it and what comes next`;
const NOTE = "Doors open at six, and the first of the talks starts at seven on the dot";
const HYPHENS = "A hands-on course in letter-writing for first-time and part-time authors";
const UNEVEN = "On Friday: $1,250.00 raised in one day (and counting) for a new home by the river";
const DATE = "Save the date for our annual gala on the last Friday of May";
const WIDTHS = [75, 78.25, 82.25, 85.5, 87.5, 91.75, 94];
/** One line in a layer with room to spare, so its ink says how wide it is. */
const narrowed = (more: Partial<Drawn> = {}, extra?: Partial<FigmaNode>) =>
  text({ copy: HEADLINE, percent: 82.25, box: 1000, ...more }, extra);

describe("the width Figma drew a text at", () => {
  it.each(WIDTHS)("is read off a layer as wide as its words (%s%%)", async (percent) => {
    const { width } = await land([text({ copy: HEADLINE, percent })]);
    const layer = Math.ceil(glyphs(HEADLINE, 40, percent) - 1e-9);
    const found = glyphs(HEADLINE, 40, parseFloat(width()!));
    // Within the pixel Figma rounds up.
    expect(found).toBeLessThanOrEqual(layer);
    expect(found).toBeGreaterThan(layer - 1);
  });

  it.each(WIDTHS)("is read off the ink of a layer with room to spare (%s%%)", async (percent) => {
    expect((await land([narrowed({ percent })])).width()).toBe(`${percent}%`);
  });

  it.each(WIDTHS.flatMap((percent) => [0, -2].map((spacing) => [percent, spacing])))(
    "is read off the ink and the lines of layers that wrap (%s%%, %spx apart)",
    async (percent, spacing) => {
      const { width } = await land([
        text({ copy: PARAGRAPH, percent, spacing, box: 620 }),
        text({ id: "1:3", copy: NOTE, percent, spacing, box: 460, at: [100, 500] }),
      ]);
      expect([width(), width("1:3")]).toEqual([`${percent}%`, `${percent}%`]);
    },
  );

  it("is the one at which its longest word fits the layer", async () => {
    // Any wider it would break in two, and its lines can be as many and as long.
    for (let box = 335; box <= 380; box += 5) {
      const layer = text({ copy: "Internationalization of news", percent: 82.25, box });
      expect([box, (await land([layer])).width()]).toEqual([box, "82.25%"]);
    }
    const drawn = async (copy: string, box: number, spacing = 0) =>
      (await land([text({ copy, percent: 82.25, box, spacing })])).width();
    expect(await drawn("Internationalization for everyone here", 370)).toBe("82.25%");
    // At 98% it would break, with lines as long.
    expect(await drawn("Counterrevolutionaries at sea", 418)).toBe("82.25%");
    expect(await drawn("Internationalization\nof news", 340)).toBe("82.25%");
    // A line can break after a hyphen, and no word is any longer for it.
    expect(await drawn("An on-again-off-again-romance in three parts", 340)).toBe("82.25%");
    expect(await drawn("A neighborhood-wide picnic", 316, 8)).toBe("82.25%");
  });

  it("isn't taken for evened out lines when the normal width takes more of them", async () => {
    // Evened out there, they would reach as far as these do.
    const layer = text({ copy: PARAGRAPH, percent: 82.25, box: 560 });
    expect((await land([layer])).width()).toBe("82.25%");
  });

  it.each(["LEFT", "CENTER", "RIGHT"] as const)(
    "is read off lines aligned %s, whether or not the tree says so",
    async (align) => {
      const layer = text({ copy: NOTE, percent: 82.25, box: 400, align });
      expect((await land([layer])).width()).toBe("82.25%");
      expect((await land([layer], { older: true })).width()).toBe("82.25%");
    },
  );

  it("is read off lines that fill their layer, unless they may be justified", async () => {
    const inLines = (copy: string, box: number) =>
      [82.25, 100].map((percent) => broken(copy, box, (l) => glyphs(l, 40, percent)).length);
    const drawnIn = async (copy: string, box: number, older: boolean) =>
      (await land([text({ copy, percent: 82.25, box })], { older })).width();

    // Justified at the normal width, it would take another line.
    const widest = (line: string) => glyphs(line.trimEnd(), 40, 82.25);
    const snug = Math.ceil(Math.max(...broken(PARAGRAPH, 620, widest).map(widest)));
    expect(inLines(PARAGRAPH, snug)).toEqual([3, 4]);
    expect(await drawnIn(PARAGRAPH, snug, true)).toBe("82.25%");

    // Justified at the normal width, it would look the same.
    expect(inLines(HYPHENS, 828)).toEqual([2, 2]);
    expect(await drawnIn(HYPHENS, 828, false)).toBe("82.25%");
    expect(await drawnIn(HYPHENS, 828, true)).toBeUndefined();

    // Its lines end well short of the layer.
    expect(inLines(NOTE, 742)).toEqual([2, 2]);
    expect(await drawnIn(NOTE, 742, true)).toBe("82.25%");
  });

  it.each([
    "\u{201c}We shipped it!\u{201d} she said (all of it), \u{201c}and it\u{2019}s only the start\u{2026}\u{201d}",
    "First- and second-day tickets ($5.00 or \u{20ac}4) are 50% off for ages 12+ at 10:30\u{a0}a.m.",
    "\u{ab}Voil\u{e0}!\u{bb} \u{bf}Qu\u{e9}? #letters \u{2022} @library \u{2013} Q&A, R&B | guest(s) and more",
    "\u{43a}\u{43d}\u{438}\u{433}\u{430} \u{3b2}\u{3b9}\u{3b2}\u{3bb}\u{3af}\u{3bf} ".repeat(7),
  ])("is read off lines with the letters and marks people type (%#)", async (copy) => {
    const { width } = await land([
      text({ copy, percent: 82.25, box: 460 }),
      text({ id: "1:3", copy, percent: 82.25, box: 620, at: [100, 500] }),
    ]);
    expect([width(), width("1:3")]).toEqual(["82.25%", "82.25%"]);
  });

  it.each([0, -2])("is read off lines that break after a hyphen (%spx apart)", async (spacing) => {
    const layer = text({ copy: HYPHENS, percent: 82.25, spacing, box: 460 });
    const long = (line: string) => glyphs(line, 40, 82.25) + spacing * (line.length - 1);
    expect(broken(HYPHENS, 460, long).some((line) => line.endsWith("-"))).toBe(true);
    expect((await land([layer])).width()).toBe("82.25%");
  });

  it("is read the same way off one that hugs its words up to its widest", async () => {
    const style = { textAutoResize: "WIDTH_AND_HEIGHT" };
    const { width } = await land([
      text({ copy: PARAGRAPH, percent: 82.25, box: 640, style }, { maxWidth: 640 }),
      text({ id: "1:3", copy: NOTE, percent: 82.25, box: 520, at: [100, 500] }),
    ]);
    expect(width()).toBe("82.25%");
  });

  it("is the wider of two that fit a text on its own, either side of a line break", async () => {
    const lone = text({ copy: PARAGRAPH, percent: 78.25, box: 640 });
    const { width } = await land([lone]);
    const at = (percent: number) => broken(PARAGRAPH, 640, (line) => glyphs(line, 40, percent));
    const longest = (percent: number) =>
      Math.max(...at(percent).map((line) => glyphs(line.trimEnd(), 40, percent)));
    const found = parseFloat(width()!);
    expect(found).toBeGreaterThan(78.25);
    expect(at(found)).toHaveLength(at(78.25).length);
    expect(Math.abs(longest(found) - longest(78.25))).toBeLessThan(5);
  });

  it("draws it in as many lines as Figma did", async () => {
    // At 92.25% its longest line is as wide, and it takes three.
    const { width } = await land([text({ copy: PARAGRAPH, percent: 82.25, box: 800 })]);
    expect(width()).toBe("82.25%");
  });

  it("allows for a space Figma left at the end of a line", async () => {
    const layer = text({ copy: `${HEADLINE} `, percent: 82.25 });
    const { width } = await land([layer]);
    const drawn = glyphs(HEADLINE, 40, parseFloat(width()!));
    expect(Math.abs(drawn - layer.absoluteBoundingBox!.width)).toBeLessThan(1);
    expect((await land([narrowed({ copy: `${HEADLINE} ` })])).width()).toBe("82.25%");
  });

  it("is read off lines that break at two spaces, which take no room there", async () => {
    const copy = "Everything we made to date  and what comes next";
    const drawn = broken(copy, 460, (line) => glyphs(line, 40, 82.25));
    expect(drawn[0]).toBe("Everything we made to date  ");
    expect((await land([text({ copy, percent: 82.25, box: 460 })])).width()).toBe("82.25%");
  });

  it("is measured as Figma set the text, not as a type style it is bound to does", async () => {
    // As far apart as they may be for the import to bind them.
    const kit = {
      typeStyles: [
        { key: "body", name: "Body", fontSizePx: 24.4, letterSpacingPx: 0, lineHeight: 1.21 },
      ],
    } as unknown as BrandKit;
    const edit = (f: TemplateField) => ({ ...f, typeStyleKey: "body" });
    for (const box of [undefined, 360]) {
      const drawn = { copy: NOTE, size: 24, spacing: -0.48, box };
      expect((await land([text(drawn)], { edit, kit })).untouched).toBe(true);
      const { width } = await land([text({ ...drawn, percent: 82.25 })], { edit, kit });
      expect(width()).toBe("82.25%");
    }
  });

  it("is measured on capitals when that is how the text is painted", async () => {
    const style = { textCase: "UPPER" };
    const { fields, width } = await land([narrowed({ copy: "Everything we shipped", style })]);
    expect(fields[0].uppercase).toBe(true);
    expect(width()).toBe("82.25%");
  });

  it("is read off a layer whose box is a hair off its size", async () => {
    expect((await land([narrowed({}, { size: { x: 1000.4, y: 47.8 } })])).width()).toBe("82.25%");
  });

  it("takes a named width's name where the font's own list has it", async () => {
    const named = await land([narrowed({ percent: 75, family: "Open Sans" })]);
    expect(named.width()).toBe("condensed");
    expect((await land([narrowed({ percent: 75 })])).width()).toBe("75%");
  });

  it("is a named one when rounding leaves a choice, or the middle one", async () => {
    // Short enough for a whole pixel to take in several widths.
    const short = async (percent: number) =>
      (await land([text({ copy: "agenda", percent, size: 25 })])).width();
    expect(await short(87.5)).toBe("87.5%");
    // Anything from 80 to 81.25% draws these letters 60 to 61px wide.
    expect(await short(81)).toBe("80.5%");
  });

  it("asks for each narrowed face once, and for no other", async () => {
    const { asked } = await land([
      narrowed(),
      text({ id: "1:3", copy: PARAGRAPH, percent: 82.25, box: 640, size: 41, at: [100, 300] }),
      text({ id: "1:4", copy: PARAGRAPH, box: 640, family: "Instrument Sans", at: [100, 500] }),
    ]);
    expect(asked).toHaveLength(1);
    expect([...asked[0].keys()]).toEqual([FONT]);
    expect(new Set(asked[0].get(FONT)!.map((face) => JSON.stringify(face)))).toEqual(
      new Set([JSON.stringify({ weight: 600, italic: false, stretch: "75%" })]),
    );
  });
});

describe("text at its normal width", () => {
  it("lands as it arrived, and no other font file is asked for", async () => {
    const out = await land([
      text({ copy: HEADLINE }),
      text({ id: "1:3", copy: PARAGRAPH, box: 640, at: [100, 300] }),
      text({ id: "1:4", copy: PARAGRAPH, box: 500, family: "Roboto", at: [100, 700] }),
    ]);
    expect(out.untouched).toBe(true);
    expect(out.asked).toEqual([]);
  });

  /** Of many widths of its layer, those a wrapped text isn't left alone at. */
  const disturbed = async (drawn: Partial<Drawn>, setup?: Setup) => {
    const out: Array<{ box: number; asked: number; untouched: boolean }> = [];
    for (let box = 380; box <= 960; box += 20) {
      const { asked, untouched } = await land([text({ copy: PARAGRAPH, box, ...drawn })], setup);
      if (asked.length > 0 || !untouched) out.push({ box, asked: asked.length, untouched });
    }
    return out;
  };
  /** Those it comes in narrowed at. */
  const narrowedAt = async (drawn: Partial<Drawn>) =>
    (await disturbed(drawn)).filter(({ untouched }) => !untouched);

  it.each(["LEFT", "CENTER", "RIGHT", "JUSTIFIED"] as const)(
    "is told from a narrowed one's wherever its lines break, aligned %s",
    async (align) => {
      for (const older of [false, true]) {
        expect(await disturbed({ align }, { older })).toEqual([]);
        expect(await disturbed({ align, copy: NOTE, spacing: -2 }, { older })).toEqual([]);
      }
    },
  );

  it.each([
    ["after a hyphen", HYPHENS],
    [
      "after one that follows a mark",
      "Members get 20%-off tickets, 50%-off lunch and a (free)-parking pass all week",
    ],
    ["at a slash", "Bring a book and/or a friend, by train/bus or on foot, on Friday/Saturday"],
    [
      "inside a range",
      "Rooms 4-12 are open 9-5 on 10-11 May, and doors close at 5-6 the day after",
    ],
  ])("is told from one where a line may break %s", async (_, copy) => {
    expect(await disturbed({ copy })).toEqual([]);
  });

  it.each([
    ["starts with", ` ${PARAGRAPH}`],
    ["starts a second paragraph with", `${HEADLINE}\n ${NOTE}`],
    ["ends on", `${PARAGRAPH} `],
    ["ends its first paragraph on", `${PARAGRAPH} \n${NOTE}`],
  ])("is told from one in a text that %s a space", async (_, copy) => {
    expect(await disturbed({ copy })).toEqual([]);
  });

  it("is told from one in a text with a word that breaks in two", async () => {
    for (const [box, at] of [
      [346, 17],
      [404, 19],
    ]) {
      const layer = split("Internationalization", at, "of news", { box });
      expect((await land([layer])).untouched).toBe(true);
    }
  });

  it("is told from one there when Figma's copy of the font fits a letter more", async () => {
    // The whole word fits these layers at 84.5% and 89%, and looks the same.
    for (const [box, at] of [
      [343, 17],
      [362, 18],
    ]) {
      const layer = split("Internationalization", at, "of news", { box, percent: 99 });
      expect((await land([layer])).untouched).toBe(true);
    }
  });

  const EVENED = ["BALANCE", "EVENEST", "PRETTY"] as const;

  it.each(EVENED)("is told from one's in a text whose lines are evened out (%s)", async (wrap) => {
    for (const copy of [PARAGRAPH, `${PARAGRAPH}\n${NOTE}`, HYPHENS, UNEVEN]) {
      expect(await disturbed({ wrap, copy })).toEqual([]);
      expect(await disturbed({ wrap, copy, align: "CENTER", spacing: -1 })).toEqual([]);
    }
  });

  it.each(
    EVENED.flatMap((wrap) => [99.1, 99.5, 100.5, 100.9].map((copy) => [wrap, copy] as const)),
  )(
    "is told from it (%s) when Figma's copy of the font draws it at %s%% of ours",
    async (wrap, percent) => {
      expect(await narrowedAt({ wrap, percent })).toEqual([]);
      expect(await narrowedAt({ wrap, percent, copy: NOTE, align: "CENTER" })).toEqual([]);
    },
  );

  it("is told from it when no narrower layer would break its lines so evenly", async () => {
    for (const copy of [
      "Join us for a walk-through of the new building",
      "Follow-up drinks at the bar. Made by neighbors, for neighbors",
    ]) {
      expect((await land([text({ copy, box: 540, wrap: "EVENEST" })])).untouched).toBe(true);
    }
  });

  it("is told from one when Figma's copy of the font runs a little wide", async () => {
    expect(await narrowedAt({ percent: 100.9 })).toEqual([]);
  });

  it("asks for nothing over one odd layer, or a pixel in a short word", async () => {
    const odd = text({ id: "1:3", copy: "Twelve", at: [100, 300] });
    odd.absoluteBoundingBox!.width += 9;
    const word = text({ id: "1:4", copy: "Agenda", box: 400, size: 20, at: [100, 500] });
    word.absoluteRenderBounds!.width -= 0.9;
    const out = await land([text({ copy: HEADLINE }), odd, word]);
    expect(out.untouched).toBe(true);
    expect(out.asked).toEqual([]);
  });

  it("keeps it beside narrowed text of the same font", async () => {
    const { width } = await land([
      narrowed(),
      text({ id: "1:3", copy: PARAGRAPH, box: 640, size: 24, at: [100, 500] }),
    ]);
    expect([width(), width("1:3")]).toEqual(["82.25%", undefined]);
  });

  it("keeps it when Google's copy of the font runs a little wide", async () => {
    expect((await land([narrowed({ percent: 98.25 })])).untouched).toBe(true);
    expect((await land([narrowed({ percent: 97.75 })])).width()).toBe("97.75%");
  });

  it("keeps it when that is as little, however far along the font's axis", async () => {
    const drawn = async (percent: number) =>
      (await land([narrowed({ family: "Fredoka", percent })])).width();
    // 95% and 94% of Fredoka's axis.
    expect(await drawn(98.25)).toBeUndefined();
    expect(await drawn(97.9)).toBe("94%");
  });

  it("isn't narrowed to explain a text the font can't match", async () => {
    // Set wider than normal, which no width here draws.
    expect((await land([narrowed({ percent: 112 })])).untouched).toBe(true);
  });

  it.each([[[75, 87.5]], [[75]], [[87.5]]])(
    "is what narrowed text keeps when files of the font don't come (%s)",
    async (lost) => {
      const out = await land([narrowed()], { lost });
      expect(out.asked).toHaveLength(1);
      expect(out.untouched).toBe(true);
    },
  );

  it("is what it keeps when a file never comes, and the import waits no longer", async () => {
    vi.useFakeTimers();
    const warned = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      let landed: Awaited<ReturnType<typeof land>> | undefined;
      void land([narrowed()], { stalls: true }).then((out) => (landed = out));
      await vi.advanceTimersByTimeAsync(9_000);
      expect(landed).toBeUndefined();
      await vi.advanceTimersByTimeAsync(2_000);
      expect(landed?.asked).toHaveLength(1);
      expect(landed?.untouched).toBe(true);
      expect(warned).toHaveBeenCalledOnce();
      expect(vi.getTimerCount()).toBe(0);
      expect((await land([narrowed()])).width()).toBe("82.25%");
      expect(warned).toHaveBeenCalledOnce();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      warned.mockRestore();
      vi.useRealTimers();
    }
  });

  it("is measured in letters of the font, whichever file they come in", async () => {
    const copy = "\u{17b}\u{f3}\u{142}ta \u{142}\u{f3}d\u{17a} p\u{142}ynie";
    const out = await land([narrowed({ copy, percent: 100 })]);
    expect(out.untouched).toBe(true);
    expect(out.asked).toEqual([]);
    expect((await land([narrowed({ copy })])).width()).toBe("82.25%");
  });

  it("isn't narrowed by texts that can't agree on a width", async () => {
    const { untouched } = await land([
      narrowed({ percent: 78 }),
      narrowed({ id: "1:3", percent: 85, at: [100, 300] }),
      narrowed({ id: "1:4", percent: 92, at: [100, 500] }),
    ]);
    expect(untouched).toBe(true);
  });
});

describe("texts of one face and size", () => {
  it("count by how wide they are, and one drawn at the normal width keeps it", async () => {
    const { width } = await land([
      narrowed(),
      text({ id: "1:3", copy: "12", box: 100, at: [100, 300] }),
      text({ id: "1:4", copy: "24", box: 100, at: [100, 500] }),
      text({ id: "1:5", copy: "Read the report", at: [100, 700] }),
    ]);
    expect(["1:2", "1:3", "1:4", "1:5"].map(width)).toEqual([
      "82.25%",
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("all keep the normal width when most of what they say is drawn at it", async () => {
    const short = { copy: "Read the report", percent: 82.25 };
    expect((await land([text(short)])).untouched).toBe(false);
    const at: [number, number] = [100, 500];
    for (const long of [
      text({ id: "1:3", copy: PARAGRAPH, at }),
      text({ id: "1:3", copy: PARAGRAPH, at, box: 640 }),
      split("Electroencephalographers", 17, "news", { id: "1:3", at, box: 346 }),
    ]) {
      expect((await land([text(short), long])).untouched).toBe(true);
    }
  });

  it("aren't held back by a longer one whose lines may be evened out", async () => {
    const short = text({ copy: "Read the report", percent: 82.25 });
    const long = text({ id: "1:3", copy: NOTE, box: 700, wrap: "BALANCE", at: [100, 500] });
    expect(long.absoluteRenderBounds!.width).toBeGreaterThan(2 * short.absoluteBoundingBox!.width);
    const { width } = await land([short, long]);
    const drawn = glyphs("Read the report", 40, parseFloat(width()!));
    expect(Math.abs(drawn - short.absoluteBoundingBox!.width)).toBeLessThan(1);
    expect(width("1:3")).toBeUndefined();
  });

  it("are told apart by one whose lines may be evened out, when two widths fit the rest", async () => {
    const plain = text({ copy: PARAGRAPH, percent: 82.25, box: 620 });
    const maybe = text({ id: "1:3", copy: NOTE, percent: 82.25, box: 540, at: [100, 500] });
    expect((await land([plain])).width()).toBe("92.25%");
    expect((await land([maybe])).untouched).toBe(true);
    const { width } = await land([plain, maybe]);
    expect([width(), width("1:3")]).toEqual(["82.25%", "82.25%"]);
  });

  it("keep the normal width when that is the widest of them", async () => {
    const plain = text({ copy: PARAGRAPH, percent: 98.25, box: 650 });
    const even = text({ id: "1:3", copy: NOTE, box: 540, wrap: "BALANCE", at: [100, 500] });
    expect((await land([plain, even])).untouched).toBe(true);
  });

  it("go by the widest of the widths that fit them about as well", async () => {
    // A little narrower than this fits one of them better, by chance.
    const { width } = await land([
      text({ copy: PARAGRAPH, percent: 91.75, box: 850 }),
      text({ id: "1:3", copy: HEADLINE, percent: 92.35, box: 460, at: [100, 500] }),
    ]);
    expect([width(), width("1:3")]).toEqual(["91.75%", "91.75%"]);
  });

  it("keep the normal width when a word breaks in two at theirs as well", async () => {
    // A letter sooner than a browser breaks it.
    const layer = split("Electroencephalographers", 16, "news", {
      id: "1:3",
      box: 346,
      at: [100, 500],
    });
    const { width } = await land([narrowed(), layer]);
    expect([width(), width("1:3")]).toEqual(["82.25%", undefined]);
  });

  it("keep the normal width on a line that fills its layer, too", async () => {
    const said = { id: "1:3", copy: "Read the report", at: [100, 500] as [number, number] };
    const { width: box } = text(said).absoluteBoundingBox!;
    const { width } = await land([narrowed(), text({ ...said, box })], { older: true });
    expect([width(), width("1:3")]).toEqual(["82.25%", undefined]);
  });

  it.each([undefined, "BALANCE", "PRETTY"] as const)(
    "keep the normal width, unless narrowed ones would look the same (%s)",
    async (wrap) => {
      let kept = 0;
      for (let box = 380; box <= 960; box += 40) {
        const layer = text({ id: "1:3", copy: NOTE, box, wrap, at: [100, 500] });
        const normal = layer.absoluteRenderBounds!;
        const narrow = text({ copy: NOTE, percent: 82.25, box }).absoluteRenderBounds!;
        const off = Math.abs(narrow.width - normal.width);
        const alike = narrow.height === normal.height && off <= Math.max(1, 0.005 * normal.width);
        const { width } = await land([narrowed({ copy: PARAGRAPH, box: 2000 }), layer]);
        expect([box, width(), width("1:3")]).toEqual([box, "82.25%", alike ? "82.25%" : undefined]);
        if (!alike) kept += 1;
      }
      expect(kept).toBeGreaterThan(10);
    },
  );

  it("keep it when they come out a little off there, and further off narrowed", async () => {
    const { width } = await land([
      narrowed(),
      text({ id: "1:3", copy: "Read the report", percent: 101, at: [100, 500] }),
    ]);
    expect([width(), width("1:3")]).toEqual(["82.25%", undefined]);
  });

  it("keep the normal width where they fit neither", async () => {
    const inLines = [100, 91.75, 82.25].map(
      (percent) => broken(PARAGRAPH, 400, (line) => glyphs(line, 40, percent)).length,
    );
    expect(inLines).toEqual([6, 5, 4]);
    const { width } = await land([
      narrowed(),
      text({ id: "1:3", copy: PARAGRAPH, percent: 91.75, box: 400, at: [100, 500] }),
    ]);
    expect([width(), width("1:3")]).toEqual(["82.25%", undefined]);
  });

  it("take the width of the longest where that brings them nearer their own", async () => {
    const beside = async (percent: number) => {
      const { width } = await land([
        narrowed(),
        text({ id: "1:3", copy: "Read the report", percent, at: [100, 500] }),
      ]);
      return [width(), width("1:3")];
    };
    expect(await beside(87)).toEqual(["82.25%", "82.25%"]);
    expect(await beside(94)).toEqual(["82.25%", undefined]);
  });

  it("are narrowed together where one is too short to tell", async () => {
    // Within a pixel of its drawing at either width.
    const number = text({ id: "1:3", copy: "1", percent: 82.25, box: 100, size: 12 });
    number.absoluteRenderBounds!.width += 0.4;
    const { width } = await land([narrowed({ size: 12 }), number]);
    expect([width(), width("1:3")]).toEqual(["82.25%", "82.25%"]);
  });
});

describe("a text that says nothing sure", () => {
  const mute = (more: Partial<Drawn>, extra?: Partial<FigmaNode>) =>
    text({ id: "1:3", copy: HEADLINE, percent: 82.25, box: 640, ...more }, extra);
  /** A layer moved in from the quote it starts with, or the one it ends with,
   * so that those hang outside. */
  const hung = (layer: FigmaNode, start: number, end: number): FigmaNode => {
    const { x, width, ...rest } = layer.absoluteBoundingBox!;
    const box = { ...rest, x: x + start, width: width - start - end };
    return { ...layer, absoluteBoundingBox: box };
  };
  const quoted = `\u{201c}${HEADLINE}\u{201d}`;
  const cases: Array<[why: string, layer: FigmaNode]> = [
    [
      "mixes two styles",
      mute({}, {
        characterStyleOverrides: [1, 1, 1],
        styleOverrideTable: { 1: { fontWeight: 800 } },
      } as Partial<FigmaNode>),
    ],
    ["may have been cut short", mute({ copy: PARAGRAPH, style: { maxLines: 2 } })],
    ["has a shadow in its ink", mute({}, { effects: [{ type: "DROP_SHADOW" }] } as object)],
    ["has an outline in it", mute({}, { strokes: paint(0) } as object)],
    ["has a line under it", mute({ style: { textDecoration: "UNDERLINE" } })],
    [
      "has a line under a part of it",
      mute({}, {
        characterStyleOverrides: [0, 0, 1, 1],
        styleOverrideTable: { 1: { textDecoration: "UNDERLINE" } },
      } as Partial<FigmaNode>),
    ],
    ["has raised letters", mute({ style: { fontVariantPosition: "SUPER" } as object })],
    [
      "has a part of it lowered",
      mute({}, {
        characterStyleOverrides: [0, 0, 1, 1],
        styleOverrideTable: { 1: { fontVariantPosition: "SUB" } },
      } as Partial<FigmaNode>),
    ],
    [
      "has a part in another cut of its font",
      mute({}, {
        characterStyleOverrides: [0, 0, 1, 1],
        styleOverrideTable: { 1: { fontStyle: "Condensed SemiBold" } },
      } as Partial<FigmaNode>),
    ],
    [
      "has a part that something sets off, and nothing says what",
      mute({}, {
        characterStyleOverrides: [0, 0, 1, 1],
        styleOverrideTable: { 1: {} },
      } as Partial<FigmaNode>),
    ],
    ["is justified", mute({ copy: PARAGRAPH, align: "JUSTIFIED" })],
    ["looks like one evened out at the normal width", mute({ copy: DATE, box: 740 })],
    ["may break at a dash", mute({ copy: `${HEADLINE}\u{2014}and what comes next` })],
    ["may break at a slash", mute({ copy: `${HEADLINE} and/or a card` })],
    ["may break after a mark", mute({ copy: `${HEADLINE}?yes` })],
    ["may break before one", mute({ copy: `${HEADLINE}, at the neighbors\u{b4} hall` })],
    ["may break between two", mute({ copy: `${HEADLINE}, at 50%(off)` })],
    ["may break after the hyphen it starts with", mute({ copy: `-${HEADLINE}` })],
    ["may break after one that a number follows", mute({ copy: `${HEADLINE}, from 9-5` })],
    ["may break before a space that holds", mute({ copy: `${HEADLINE} -\u{a0}in full` })],
    ["may break at a tab", mute({ copy: `${HEADLINE} \t and what comes next` })],
    ["hangs a quote outside of its layer", hung(mute({ copy: quoted }), 16, 0)],
    ["hangs a thin one", hung(mute({ copy: quoted }), 3.5, 0)],
    [
      "hangs one at the start of its second line",
      hung(
        mute({ copy: "Everything we shipped \u{201c}this year\u{201d}, in one page", box: 460 }),
        16,
        0,
      ),
    ],
    ["starts with a space", mute({ copy: ` ${HEADLINE}` })],
    ["starts with one that holds", mute({ copy: `\u{a0}${HEADLINE}` })],
    ["may start a line with one that holds", mute({ copy: `${HEADLINE} \u{a0}in full` })],
    ["picks other figures of the font", mute({ style: { opentypeFlags: { PNUM: 1 } } as object })],
    ["is in a script with other rules", mute({ copy: "\u{e01}\u{e32}\u{e23} ".repeat(20) })],
  ];

  it.each(cases)("goes by the others of its face and size when it %s", async (_, layer) => {
    const { width } = await land([narrowed(), layer]);
    expect([width(), width("1:3")]).toEqual(["82.25%", "82.25%"]);
  });

  it.each<[string, Partial<Drawn>]>([
    ["size", { size: 41 }],
    ["letter spacing", { spacing: 1 }],
    ["weight", { weight: 400 }],
    ["slope", { style: { italic: true } }],
    ["font", { family: "Open Sans" }],
  ])("stays as it arrived beside narrowed text of another %s", async (_, other) => {
    for (const [, layer] of cases) {
      const { width } = await land([narrowed(other), layer]);
      expect([width(), width("1:3")]).toEqual(["82.25%", undefined]);
    }
  });

  it("isn't one whose shadow is switched off, or whose line is none", async () => {
    const effects = [{ type: "DROP_SHADOW", visible: false }];
    const plain = { style: { textDecoration: "NONE", fontVariantPosition: "NORMAL" } };
    expect((await land([narrowed(plain, { effects } as object)])).width()).toBe("82.25%");
  });

  it("isn't one with a part in another color", async () => {
    const parts = {
      characterStyleOverrides: [0, 0, 1, 1],
      styleOverrideTable: { 1: { fills: paint(0.5) } },
    };
    expect((await land([narrowed({}, parts as Partial<FigmaNode>)])).width()).toBe("82.25%");
  });

  it("is one in other figures even when it hugs its words, and not one without ligatures", async () => {
    const set = (opentypeFlags: Record<string, number>) =>
      land([text({ copy: "Doors 11:11", percent: 87.5, style: { opentypeFlags } as object })]);
    expect((await set({ PNUM: 1 })).untouched).toBe(true);
    expect((await set({ LIGA: 0 })).width()).toBe("87.5%");
  });

  it("is one that hugs its words and not the quotes around them", async () => {
    const short = "\u{201c}Sold out\u{201d}";
    expect((await land([hung(text({ copy: short }), 20, 20)])).untouched).toBe(true);
    expect((await land([hung(text({ copy: short.slice(1) }), 0, 20)])).untouched).toBe(true);
    expect((await land([hung(text({ copy: `${short.slice(1)} ` }), 0, 20)])).untouched).toBe(true);
    expect((await land([hung(text({ copy: short.slice(0, -1) }), 20, 0)])).untouched).toBe(true);
    expect((await land([narrowed({ copy: quoted })])).width()).toBe("82.25%");
    // An italic one that stands inside leans out a little.
    expect((await land([hung(narrowed({ copy: quoted }), 2.5, 0)])).width()).toBe("82.25%");
  });

  it("is one in quotes with a shadow, which hides whether they hang", async () => {
    const shadow = { effects: [{ type: "DROP_SHADOW" }] } as object;
    const set = (copy: string, percent: number) => text({ copy, percent }, shadow);
    const [short, inside] = ["\u{201c}Sold out\u{201d}", `The \u{201c}sold out\u{201d} sign`];
    expect((await land([hung(set(short, 100), 20, 20)])).untouched).toBe(true);
    expect((await land([set(short, 82.25)])).untouched).toBe(true);
    expect((await land([set(inside, 82.25)])).untouched).toBe(false);
    expect((await land([set(HEADLINE, 82.25)])).width()).toBe("82.25%");
  });

  it("isn't one that starts with a letter that reaches out of its layer", async () => {
    const copy = "Join us, we're open late, and stay for the talks";
    expect((await land([text({ copy, percent: 82.25 })])).width()).toBe("82.25%");
    expect((await land([narrowed({ copy })])).width()).toBe("82.25%");
  });

  it.each([
    ["accents typed apart from their letters", "Cre\u{300}me bru\u{302}le\u{301}e"],
    ["characters that don't show", "Letter\u{200b}press\u{200b} and\u{200b} ink"],
  ])("is one spaced out that has %s", async (_, copy) => {
    expect((await land([text({ copy, spacing: 6 })])).untouched).toBe(true);
    expect((await land([text({ copy, percent: 82.25, spacing: 6 })])).untouched).toBe(true);
    expect((await land([text({ copy, percent: 82.25 })])).width()).toBe("82.25%");
  });

  it("is one that capitals make longer", async () => {
    const drawn = text({ copy: "GRO\u{1e9e}E STRA\u{1e9e}E" });
    const layer = {
      ...drawn,
      characters: "Gro\u{df}e Stra\u{df}e",
      style: { ...drawn.style, textCase: "UPPER" },
    } as FigmaNode;
    expect((await land([layer])).untouched).toBe(true);
  });

  it("is one whose layer a frame cuts off, however deep in it", async () => {
    const card = frame(
      "1:9",
      [100, 100, 300, 200],
      [frame("1:8", [100, 100, 900, 200], [narrowed({ box: 640 })], { clipsContent: true })],
    );
    expect((await land([card])).width()).toBe("82.25%");
    card.clipsContent = true;
    expect((await land([card])).untouched).toBe(true);
  });

  it("is one a mask cuts off, as it does to whatever stands after it", async () => {
    // Only a mask on the graphic itself leaves a text to be one. A frame that
    // holds a mask lands as a picture.
    const mask = (width: number, more: Partial<FigmaNode> = {}): FigmaNode => ({
      id: `1:${width}`,
      name: "Mask",
      type: "RECTANGLE",
      isMask: true,
      absoluteBoundingBox: { x: 100, y: 100, width, height: 200 },
      fills: paint(0),
      ...more,
    });
    const layer = narrowed({ box: 800 });
    const deep = frame("1:8", [100, 100, 800, 200], [layer]);
    for (const cut of [
      [mask(300), layer],
      [mask(300), deep],
      [mask(300), mask(900), layer],
    ]) {
      expect((await land(cut)).untouched).toBe(true);
    }
    for (const whole of [
      [layer, mask(300)],
      [deep, mask(300)],
      [mask(300, { visible: false }), layer],
      [mask(900), layer],
      [frame("1:9", [100, 100, 300, 200], [mask(300)]), layer],
    ]) {
      expect((await land(whole)).width()).toBe("82.25%");
    }
  });

  it("is one a layer of a fixed size may have cut short", async () => {
    const style = { textAutoResize: "NONE" };
    // The two lines it shows are as wide as the whole of it narrowed to fit.
    const short = text({ copy: PARAGRAPH, box: 860, shown: 2, style });
    expect((await land([short])).untouched).toBe(true);
    // One with a line to spare cut nothing, and nor did a full one whose copy
    // takes no more lines than it shows.
    expect((await land([narrowed({ rows: 2, style })])).width()).toBe("82.25%");
    const full = narrowed({ copy: "Everything we shipped\nthis year", style });
    expect((await land([full])).width()).toBe("82.25%");
  });

  it("is one with a character the font doesn't have", async () => {
    const layer = narrowed({ copy: `${HEADLINE} \u2192` });
    expect((await land([layer], { foreign: "\u2192" })).untouched).toBe(true);
    expect((await land([layer])).width()).toBe("82.25%");
  });

  /** A layer stood on its end. */
  const onEnd = (layer: FigmaNode): FigmaNode => {
    const { x, y, width: long, height: tall } = layer.absoluteBoundingBox!;
    const ink = layer.absoluteRenderBounds!;
    return {
      ...layer,
      relativeTransform: [
        [0, -1, 0],
        [1, 0, 0],
      ],
      size: { x: long, y: tall },
      absoluteBoundingBox: { x: 100, y: 60, width: tall, height: long },
      absoluteRenderBounds: {
        x: 100 + y + tall - ink.y - ink.height,
        y: 60 + ink.x - x,
        width: ink.height,
        height: ink.width,
      },
    } as FigmaNode;
  };
  /** The same, by the frame it stands upright in. */
  const inOne = (layer: FigmaNode): FigmaNode => {
    const { relativeTransform, ...turned } = onEnd(layer);
    const { x, y, width, height } = turned.absoluteBoundingBox!;
    return frame("1:9", [x, y, width, height], [turned as FigmaNode], {
      relativeTransform,
      size: turned.size,
    });
  };

  it.each([
    ["turned on the canvas", onEnd],
    ["in a frame that is turned", inOne],
  ])("is one %s, unless it hugs its words", async (_, turn) => {
    expect((await land([turn(narrowed())])).untouched).toBe(true);
    const hugging = text({ copy: HEADLINE, percent: 82.25 });
    const { fields, width } = await land([turn(hugging)]);
    expect(fields[0].rotation).toBe(90);
    const drawn = glyphs(HEADLINE, 40, parseFloat(width()!));
    expect(Math.abs(drawn - hugging.absoluteBoundingBox!.width)).toBeLessThan(1);
    const normal = text({ copy: HEADLINE });
    expect((await land([turn(normal)])).untouched).toBe(true);
    // In a square layer it may take as many lines as it has room for on its
    // side, and nothing but the turn tells it from a narrowed one.
    const copy = "Read about everything we made this year in print";
    const square = turn(text({ copy, box: 240 }));
    expect((await land([square])).untouched).toBe(true);
    const upright = [
      [1, 0, 0],
      [0, 1, 0],
    ];
    expect((await land([{ ...square, relativeTransform: upright }])).untouched).toBe(false);
  });
});

describe("a text whose field is named by something else", () => {
  it("is the one shown in a filled box", async () => {
    const copy = "Read the whole report";
    const label = text({ copy, percent: 82.25, at: [130, 112] });
    const { width: words, height } = label.absoluteBoundingBox!;
    const hidden = text({ id: "1:3", copy: "Old label", at: [130, 112] }, { visible: false });
    const { fields } = await land([
      frame("1:1", [100, 100, words + 60, height + 24], [hidden, label], {
        layoutMode: "HORIZONTAL",
        layoutSizingHorizontal: "HUG",
        paddingLeft: 30,
        paddingRight: 30,
        fills: paint(0.2),
      }),
    ]);
    expect(fields).toHaveLength(1);
    expect(fields[0]).toMatchObject({ sourceNodeId: "1:1", plateColor: expect.anything() });
    const drawn = glyphs(copy, 40, parseFloat(fields[0].fontStretch!));
    expect(Math.abs(drawn - words)).toBeLessThan(1);
  });

  /** A joined line, Figma's way: a row of its parts, a space apart. */
  const joined = (parts: string[], more: Partial<Drawn> = {}, percents: number[] = []) => {
    let x = 100;
    const layers = parts.map((copy, i) => {
      const percent = percents[i] ?? 82.25;
      const layer = text({ id: `2:${i}`, copy, percent, ...more, at: [x, 100] });
      x += layer.absoluteBoundingBox!.width + (parts[i + 1] === "," ? 0 : 9);
      return layer;
    });
    const row = (id: string, children: FigmaNode[]) => {
      const last = children[children.length - 1].absoluteBoundingBox!;
      return frame(id, [100, 100, last.x + last.width - 100, 48], children, {
        layoutMode: "HORIZONTAL",
        layoutSizingHorizontal: "HUG",
      });
    };
    // A comma stands in a row of its own with the part before it.
    return row("2:9", parts[1] === "," ? [row("2:8", layers.slice(0, 2)), layers[2]] : layers);
  };

  it.each([
    ["with a comma between them", ["Head of programs", ",", "The City Library"]],
    ["set a space apart", ["Head of programs", "The City Library"]],
  ])("is every part of a joined line, %s", async (_, parts) => {
    const { fields } = await land([joined(parts)]);
    expect(fields).toHaveLength(1);
    expect(fields[0].entries).toHaveLength(2);
    expect(parseFloat(fields[0].fontStretch!)).toBeCloseTo(82.25, 0);
  });

  it("is as wide as all the parts of a joined line say, not the shortest", async () => {
    const long = text({ copy: PARAGRAPH, percent: 82.25, at: [100, 300] });
    const parts = ["Head of community programs", "NY", "NJ"];
    const landed = async (percents: number[]) => {
      const { fields } = await land([long, joined(parts, {}, percents)]);
      return fields.map((f) => [f.entries?.length, f.fontStretch]);
    };
    const normal = [
      [undefined, "82.25%"],
      [3, undefined],
    ];
    expect(await landed([100, 100, 100])).toEqual(normal);
    expect(await landed([100, 82.25, 82.25])).toEqual(normal);
    expect(await landed([82.25, 100, 100])).toEqual([normal[0], [3, "82.25%"]]);
  });

  it("leaves out a part too long to have come over whole", async () => {
    const long =
      "Head of community programs, partnerships and the summer reading challenge for schools";
    const { fields } = await land([joined([long, ",", "City Library"], { size: 16 })]);
    expect(fields[0].entries![0].placeholder!.length).toBeLessThan(long.length);
    expect(parseFloat(fields[0].fontStretch!)).toBeCloseTo(82.25, 0);
  });

  it("isn't guessed at when its layer shows two texts", async () => {
    const other = narrowed({ id: "1:3", copy: NOTE, family: "Poppins", at: [100, 300] });
    const { untouched } = await land([narrowed(), other], {
      edit: (f) => (f.sourceNodeId === "1:2" ? { ...f, sourceNodeId: "0:1" } : f),
    });
    expect(untouched).toBe(true);
  });
});

describe("a layer pasted on its own", () => {
  it("is read like one of a graphic's", async () => {
    expect((await paste(narrowed())).width()).toBe("82.25%");
    const row = frame("2:1", [90, 90, 1020, 80], [narrowed()], { fills: paint(1) });
    expect((await paste(row)).width()).toBe("82.25%");
  });

  it("is as wide as it says, out of a frame that is turned", async () => {
    // Nothing in what was pasted is turned. Only its boxes on the canvas are
    // bigger than it is.
    const out = (node: FigmaNode): FigmaNode => {
      const { width, height, ...at } = node.absoluteBoundingBox!;
      const [cos, sin] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
      const box = { width: width * cos + height * sin, height: width * sin + height * cos };
      return {
        ...node,
        relativeTransform: [
          [1, 0, 0],
          [0, 1, 0],
        ],
        size: { x: width, y: height },
        absoluteBoundingBox: { ...at, ...box },
        absoluteRenderBounds: { ...at, ...box },
        children: node.children?.map(out),
      } as FigmaNode;
    };
    const row = (layer: FigmaNode) =>
      frame("2:1", [90, 90, 1020, 80], [layer], { fills: paint(1) });
    for (const copy of ["Sold out", HEADLINE]) {
      const [normal, narrow] = [100, 82.25].map((percent) => text({ copy, percent }));
      expect((await paste(out(normal))).untouched).toBe(true);
      expect((await paste(out(row(normal)))).untouched).toBe(true);
      for (const { width } of [await paste(out(narrow)), await paste(out(row(narrow)))]) {
        const drawn = glyphs(copy, 40, parseFloat(width()!));
        expect(Math.abs(drawn - narrow.absoluteBoundingBox!.width)).toBeLessThan(1);
      }
    }
  });

  it("is cut where its own ink ends, by a frame that didn't come with it", async () => {
    // Half of the card is past the edge of the graphic it was on, and so is
    // the end of a line at the normal width.
    const headline = (copy: string) => {
      const layer = text({ copy, box: 700 });
      const ink = layer.absoluteRenderBounds!;
      const shown = { ...ink, width: Math.min(ink.width, 600 - ink.x) };
      return { ...layer, absoluteRenderBounds: shown };
    };
    const card = (copy: string, more: Partial<FigmaNode>) =>
      frame("2:1", [0, 0, 1000, 400], [headline(copy)], { fills: paint(1), ...more });
    const cut = { absoluteRenderBounds: { x: 0, y: 0, width: 600, height: 400 } };
    const copy = "Everything we shipped this";
    expect((await paste(card(copy, cut))).untouched).toBe(true);
    // Nothing else could tell it from a narrowed one.
    expect((await paste(card(copy, {}))).untouched).toBe(false);
  });
});

describe("a width that isn't this step's to set", () => {
  it("is one of an import that came without its tree", async () => {
    const { fields } = importFrame(frame("0:1", [0, 0, 1080, 1080], [narrowed()]));
    const { tools } = browser({});
    const out = await matchDrawnWidths(fields as TemplateField[], undefined, null, [], tools);
    expect(out).toBe(fields);
  });

  it("is one the field already has", async () => {
    const edit = (f: TemplateField): TemplateField => ({ ...f, fontStretch: "semi-condensed" });
    expect((await land([narrowed()], { edit })).untouched).toBe(true);
  });

  it("is the one its type style sets", async () => {
    const kit = (fontStretch?: string) =>
      ({
        typeStyles: [{ key: "headline", name: "Headline", fontStretch }],
      }) as unknown as BrandKit;
    const edit = (f: TemplateField) => ({ ...f, typeStyleKey: "headline" });
    expect((await land([narrowed()], { edit, kit: kit("condensed") })).untouched).toBe(true);
    // A style that says nothing of the width leaves it to the field.
    expect((await land([narrowed()], { edit, kit: kit() })).width()).toBe("82.25%");
  });

  it("is one of a text its type style paints in another face", async () => {
    const styled = async (style: object) => {
      const typeStyles = [{ key: "headline", name: "Headline", ...style }];
      const edit = (f: TemplateField) => ({ ...f, typeStyleKey: "headline" });
      return land([narrowed()], { edit, kit: { typeStyles } as unknown as BrandKit });
    };
    expect((await styled({ weight: 800 })).untouched).toBe(true);
    expect((await styled({ fontStyle: "italic" })).untouched).toBe(true);
    expect((await styled({ font: { family: "Open Sans" } })).untouched).toBe(true);
    const same = { font: { family: FONT }, weight: 600, fontStyle: "normal" };
    expect((await styled(same)).width()).toBe("82.25%");
  });

  it("is one of an uploaded font, whatever its name", async () => {
    const metadata = { family: FONT, weight: 600 };
    const asset = { id: "a1", kind: "font", name: "Bricolage.woff2", metadata };
    const assets = [asset as unknown as BrandAsset];
    expect((await land([narrowed()], { assets })).untouched).toBe(true);
  });

  it("is one of a font that can't be narrowed", async () => {
    const { untouched, asked } = await land([narrowed({ family: "Poppins" })]);
    expect([untouched, asked]).toEqual([true, []]);
  });
});
