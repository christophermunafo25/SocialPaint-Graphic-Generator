// The width a designer narrowed a font to, read back from what Figma drew.
// One made-up font stands in for Figma's and the browser's, so the answer is
// known: whatever width a layer was drawn at is the width it lands with.
import { describe, expect, it } from "vitest";
import type { FigmaNode } from "../../../supabase/functions/_shared/extract.ts";
import { pruneTree, type LayerNode } from "../../../supabase/functions/_shared/figmaLayers.ts";
import { importFrame } from "../../../supabase/functions/_shared/importFrame.ts";
import type { BrandAsset, BrandKit, TemplateField } from "../types";
import { wrapLines } from "../render/autoFit";
import type { FontUsage } from "../render/fonts";
import { matchDrawnWidths, type WidthTools } from "./drawnWidth";

const FONT = "Bricolage Grotesque";
const LINE_HEIGHT = 1.2;

/** A glyph is half its size wide at the normal width, a capital wider, with a
 * twentieth of the size clear on either side. All of it narrows with the
 * font. */
const glyph = (letter: string) => (/[A-Z]/.test(letter) ? 0.64 : 0.5);
const glyphs = (text: string, size: number, percent: number) =>
  ([...text].reduce((sum, letter) => sum + glyph(letter), 0) * size * percent) / 100;
const bearing = (size: number) => 0.05 * size;

const sizeOf = (font: string) => parseFloat(/([\d.]+)px/.exec(font)![1]);
const percentOf = (font: string) => parseFloat(/ ([\d.]+)% /.exec(font)?.[1] ?? "100");

/** A browser that has the font at its normal width, and each letter of it at
 * any other once that is asked for, unless it is offline by then. */
function browser({ foreign = "", offline = false }: Pick<Setup, "foreign" | "offline">) {
  const asked: FontUsage[] = [];
  const narrowed = new Set<string>();
  const tools: WidthTools = {
    ruler: () => ({
      width(text, font) {
        const drawn = (letter: string) =>
          narrowed.has(letter) || letter === " " ? percentOf(font) : 100;
        return [...text].reduce((sum, c) => sum + glyphs(c, sizeOf(font), drawn(c)), 0);
      },
      room: (_, font) => [bearing(sizeOf(font)), bearing(sizeOf(font))],
    }),
    load: async (usage) => void asked.push(usage),
    async holds(font, character) {
      if (font.includes("semi-condensed")) {
        if (offline || asked.length === 0) return false;
        narrowed.add(character);
      }
      return !foreign.includes(character);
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
  spacing?: number;
  at?: [x: number, y: number];
  style?: Partial<NonNullable<FigmaNode["style"]>>;
}

/** A text layer as Figma sends it: everything but the width. */
function text(d: Drawn, extra: Partial<FigmaNode> = {}): FigmaNode {
  const { size = 40, percent = 100, spacing = 0, at = [100, 100] } = d;
  const painted = d.style?.textCase === "UPPER" ? d.copy.toUpperCase() : d.copy;
  const measure = (line: string) => glyphs(line, size, percent);
  // A space at the end of a line takes no room.
  const long = (line: string) =>
    measure(line.trimEnd()) + spacing * Math.max(0, line.trimEnd().length - 1);
  const all = d.box
    ? wrapLines(painted, d.box, { letterSpacingPx: spacing }, size, measure)
    : painted.split("\n");
  const lines = all.slice(0, d.shown);
  const widest = Math.max(...lines.map(long));
  const [x, y] = at;
  const clear = (bearing(size) * percent) / 100;
  return {
    id: d.id ?? "1:2",
    name: "Headline",
    type: "TEXT",
    characters: d.copy,
    fills: paint(0),
    absoluteBoundingBox: {
      x,
      y,
      // Figma rounds a layer that hugs its words up to a whole pixel.
      width: d.box ?? Math.ceil(widest - 1e-9),
      height: (d.rows ?? lines.length) * LINE_HEIGHT * size,
    },
    absoluteRenderBounds: {
      x: x + clear,
      y: y + 0.2 * size,
      width: widest - 2 * clear,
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
  offline?: boolean;
  /** What the import did to a field before this step sees it. */
  edit?(field: TemplateField): TemplateField;
}

/** Both halves of an import up to this step, and what the step returns. */
async function landRoot(root: FigmaNode, mode: "template" | "elements", setup: Setup = {}) {
  const read = importFrame(root, mode).fields as TemplateField[];
  const fields = read.map(setup.edit ?? ((f) => f));
  // As it comes back over the wire.
  const tree = JSON.parse(JSON.stringify(pruneTree(root as LayerNode)));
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

const HEADLINE = "Everything we shipped this year, in one page";
const PARAGRAPH = `${HEADLINE}, with the numbers behind it and what comes next`;
const NOTE = "Doors open at six, and the first of the talks starts at seven on the dot";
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

  it("is read the same way off one that hugs its words up to its widest", async () => {
    const style = { textAutoResize: "WIDTH_AND_HEIGHT" };
    const { width } = await land([
      text({ copy: PARAGRAPH, percent: 82.25, box: 640, style }, { maxWidth: 640 }),
      text({ id: "1:3", copy: NOTE, percent: 82.25, box: 540, at: [100, 500] }),
    ]);
    expect(width()).toBe("82.25%");
  });

  it("is the wider of two that fit a text on its own, either side of a line break", async () => {
    const lone = text({ copy: PARAGRAPH, percent: 78.25, box: 640 });
    const { width } = await land([lone]);
    const at = (percent: number) =>
      wrapLines(PARAGRAPH, 640, {}, 40, (line) => glyphs(line, 40, percent));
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
  });

  it("is measured on capitals when that is how the text is painted", async () => {
    const style = { textCase: "UPPER" };
    const { fields, width } = await land([narrowed({ copy: "Everything we shipped", style })]);
    expect(fields[0].uppercase).toBe(true);
    expect(width()).toBe("82.25%");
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
    expect((await land([narrowed({ percent: 98 })])).untouched).toBe(true);
  });

  it("isn't narrowed to explain a text the font can't match", async () => {
    // Set wider than normal, which no width here draws.
    expect((await land([narrowed({ percent: 112 })])).untouched).toBe(true);
  });

  it("is what narrowed text keeps when the font can't be fetched", async () => {
    const out = await land([narrowed()], { offline: true });
    expect(out.asked).toHaveLength(1);
    expect(out.untouched).toBe(true);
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
  it("count by how wide they are, so a headline outweighs two numbers", async () => {
    const { width } = await land([
      narrowed(),
      text({ id: "1:3", copy: "1", box: 100, at: [100, 300] }),
      text({ id: "1:4", copy: "2", box: 100, at: [100, 500] }),
    ]);
    expect(["1:2", "1:3", "1:4"].map(width)).toEqual(["82.25%", "82.25%", "82.25%"]);
  });
});

describe("a size with nothing to go by", () => {
  const mute = (more: Partial<Drawn>, extra?: Partial<FigmaNode>) =>
    text({ id: "1:3", copy: HEADLINE, percent: 82.25, size: 30, box: 640, ...more }, extra);
  const cases: Array<[why: string, layer: FigmaNode]> = [
    [
      "it mixes two styles",
      mute({}, {
        characterStyleOverrides: [1, 1, 1],
        styleOverrideTable: { 1: { fontWeight: 800 } },
      } as Partial<FigmaNode>),
    ],
    ["Figma may have cut it short", mute({ copy: PARAGRAPH, style: { maxLines: 2 } })],
    ["its shadow adds to its ink", mute({}, { effects: [{ type: "DROP_SHADOW" }] } as object)],
    ["its outline does", mute({}, { strokes: paint(0) } as object)],
  ];

  it.each(cases)("follows the nearest size of its face when %s", async (_, layer) => {
    const far = narrowed({ id: "1:4", copy: "In one page", percent: 91.75, size: 90 });
    expect((await land([far, narrowed(), layer])).width("1:3")).toBe("82.25%");
  });

  it("follows the nearest that has an answer, the normal width as well", async () => {
    const [, layer] = cases[0];
    const far = narrowed({ id: "1:4", copy: "In one page", percent: 91.75, size: 90 });
    const beside = async (percent: number) => {
      const { width } = await land([far, narrowed({ percent }), layer]);
      return [width("1:4"), width(), width("1:3")];
    };
    expect(await beside(112)).toEqual(["91.75%", undefined, "91.75%"]);
    expect(await beside(100)).toEqual(["91.75%", undefined, undefined]);
  });

  it.each<[string, Partial<Drawn>]>([
    ["weight", { weight: 400 }],
    ["slope", { style: { italic: true } }],
    ["font", { family: "Open Sans" }],
  ])("stays as it arrived beside narrowed text of another %s", async (_, other) => {
    for (const [, layer] of cases) {
      const { width } = await land([narrowed(other), layer]);
      expect([width(), width("1:3")]).toEqual(["82.25%", undefined]);
    }
  });

  it("isn't one whose shadow is switched off", async () => {
    const effects = [{ type: "DROP_SHADOW", visible: false }];
    expect((await land([narrowed({}, { effects } as object)])).width()).toBe("82.25%");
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

  it("is one turned on the canvas, unless it hugs its words", async () => {
    const onEnd = (layer: FigmaNode): FigmaNode => {
      const { width: long, height: tall } = layer.absoluteBoundingBox!;
      return {
        ...layer,
        relativeTransform: [
          [0, -1, 0],
          [1, 0, 0],
        ],
        size: { x: long, y: tall },
        absoluteBoundingBox: { x: 100, y: 60, width: tall, height: long },
      } as FigmaNode;
    };
    expect((await land([onEnd(narrowed())])).untouched).toBe(true);
    const hugging = text({ copy: HEADLINE, percent: 82.25 });
    const { width } = await land([onEnd(hugging)]);
    const drawn = glyphs(HEADLINE, 40, parseFloat(width()!));
    expect(Math.abs(drawn - hugging.absoluteBoundingBox!.width)).toBeLessThan(1);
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
  const joined = (parts: string[], more: Partial<Drawn> = {}) => {
    let x = 100;
    const layers = parts.map((copy, i) => {
      const layer = text({ id: `2:${i}`, copy, percent: 82.25, ...more, at: [x, 100] });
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
