import { describe, expect, it } from "vitest";
import type { TemplateField } from "../types";
import type { LineMeasurer } from "./autoFit";
import { resolveFieldStyle } from "../brand/resolveStyle";
import {
  NO_BREAK_SPACE,
  fitTextWith,
  fitsAtSize,
  joinLastWords,
  lastWordPair,
  orphanedParagraphs,
  wrapLines,
} from "./autoFit";
import { computeLayout, typesetFieldText, typesetsMemberText } from "./layout";

/** Deterministic fake glyphs, same convention as layout.test.ts: every
 * character is half the font size wide. */
const measure: LineMeasurer = (text, font) => {
  const size = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? "16");
  return text.length * size * 0.5;
};

let nextId = 0;
const mkField = (over: Partial<TemplateField>): TemplateField => ({
  id: `f${nextId++}`,
  label: over.label ?? "Field",
  fieldKey: over.fieldKey ?? `field_${nextId}`,
  type: "text",
  x: 0,
  y: 0,
  width: 600,
  height: 192,
  lineHeight: 1,
  fontSizePx: 48,
  ...over,
});

const canvas = { canvasWidth: 1440, canvasHeight: 1440 };
const layout = (fields: TemplateField[], values: Record<string, string> = {}) =>
  computeLayout({ fields, ...canvas }, values, null, measure);

// At 48px each char is 24px wide → 25 chars per line in a 600px box; the
// 192px box holds exactly 4 lines at lineHeight 1.
const words = "brand voice tools ship faster when every member can make the graphic themselves";
const entryOfLines = (n: number) => {
  // ~25 chars per line at 48px; build n lines' worth of words.
  let out = words;
  while (out.length < n * 25 - 12) out = `${out} ${words}`;
  return out.slice(0, n * 25 - 12).trimEnd();
};

describe("Free: the font size never changes; the box tracks content", () => {
  const cases: Array<[string, string]> = [
    ["empty", ""],
    ["one word", "hello"],
    ["one line", "twelve chars"],
    ["three lines", entryOfLines(3)],
    ["no spaces, must break", "x".repeat(60)],
    ["at maxLength", entryOfLines(6)],
  ];

  it("keeps the set size in all six cases and hugs the wrapped height", () => {
    for (const [, text] of cases) {
      const f = mkField({ type: "multiline", fieldKey: "m" });
      const r = layout([f], { m: text });
      expect(r.fontSizes.get(f.id)).toBe(48);
      const shown = text || f.label; // empty renders the label placeholder
      const lines = wrapLines(shown, 600, { lineHeight: 1 }, 48, measure).length;
      expect(r.fieldRects.get(f.id)!.height).toBe(lines * 48);
    }
  });

  it("grows down from top, up from bottom, both ways from middle", () => {
    // Authored box y=400 h=192; content = 2 lines = 96 tall.
    const text = entryOfLines(2);
    for (const [va, expectedY] of [
      ["top", 400],
      ["middle", 400 + (192 - 96) / 2],
      ["bottom", 400 + 192 - 96],
    ] as const) {
      const f = mkField({ type: "multiline", fieldKey: "m", y: 400, verticalAlign: va });
      const r = layout([f], { m: text });
      expect(r.fieldRects.get(f.id)!.y).toBe(expectedY);
      expect(r.fieldRects.get(f.id)!.height).toBe(96);
    }
  });

  it("keeps the authored width — free means free vertically only", () => {
    const f = mkField({ type: "multiline", fieldKey: "m" });
    const r = layout([f], { m: entryOfLines(5) });
    expect(r.fieldRects.get(f.id)!.width).toBe(600);
  });
});

describe("Shrink, single-line: width binds, degrades smoothly", () => {
  const fit = (text: string, width = 600) =>
    fitTextWith(
      measure,
      { multiline: false, width, height: 90, fontSizePx: 48, textSizing: "shrink" },
      text,
    );

  it("holds the set size until the text would escape", () => {
    expect(fit("short").fontSizePx).toBe(48); // 5×24=120 ≤ 600
    expect(fit("a".repeat(25)).fontSizePx).toBe(48); // exactly 600
  });

  it("shrinks exactly at the box edge, then smoothly", () => {
    const sizes = [26, 30, 40, 60].map((n) => fit("a".repeat(n)).fontSizePx);
    expect(sizes[0]).toBeLessThan(48);
    // Monotonic, gradual — never a collapse to the floor.
    for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeLessThanOrEqual(sizes[i - 1]);
    expect(sizes[1]).toBe(Math.floor((48 * 25) / 30)); // exact ratio fit
    expect(fit("a".repeat(60)).overflows).toBe(false); // 20px ≥ the 18 floor
  });

  it("floors at the minimum and flags the overflow", () => {
    const r = fit("a".repeat(120));
    expect(r.fontSizePx).toBe(18);
    expect(r.overflows).toBe(true);
  });
});

describe("Shrink, multiline: the box height binds, wrapped at the box width", () => {
  const fit = (text: string, over: Partial<Parameters<typeof fitTextWith>[1]> = {}) =>
    fitTextWith(
      measure,
      {
        multiline: true,
        width: 600,
        height: 192,
        fontSizePx: 48,
        lineHeight: 1,
        textSizing: "shrink",
        ...over,
      },
      text,
    );

  it("holds the set size while the wrapped block fits — including a FULL box", () => {
    for (const n of [1, 2, 3, 4]) {
      const r = fit(entryOfLines(n));
      expect(r.fontSizePx).toBe(48);
      expect(r.overflows).toBe(false);
    }
  });

  it("five lines: steps down a little and fills without spilling", () => {
    const text = entryOfLines(5);
    const r = fit(text);
    expect(r.fontSizePx).toBeLessThan(48);
    expect(r.fontSizePx).toBeGreaterThan(38); // a step, not a collapse
    const lines = wrapLines(text, 600, { lineHeight: 1 }, r.fontSizePx, measure).length;
    expect(lines * r.fontSizePx).toBeLessThanOrEqual(192);
  });

  it("degrades smoothly toward ten lines — never one jump to the floor", () => {
    const sizes = [5, 6, 7, 8, 10].map((n) => fit(entryOfLines(n)).fontSizePx);
    for (let i = 1; i < sizes.length; i++) {
      expect(sizes[i]).toBeLessThanOrEqual(sizes[i - 1]);
      expect(sizes[i]).toBeGreaterThanOrEqual(18);
    }
    expect(new Set(sizes).size).toBeGreaterThan(2); // gradual, distinct steps
  });

  it("content beyond the floor overflows visibly and warns", () => {
    const f = mkField({
      type: "multiline",
      fieldKey: "m",
      label: "Body",
      textSizing: "shrink",
      minFontSizePx: 18,
    });
    const text = entryOfLines(30);
    const direct = fit(text, { minFontSizePx: 18 });
    expect(direct.fontSizePx).toBe(18);
    expect(direct.overflows).toBe(true);
    const r = layout([f], { m: text });
    expect(r.warnings.some((w) => w.includes("Body") && w.includes("minimum"))).toBe(true);
    // The box itself never changes — no clipping happens at the rect level.
    expect(r.fieldRects.get(f.id)!.height).toBe(192);
  });

  it("the size at rest (empty entry) is the admin's set size", () => {
    expect(fit("").fontSizePx).toBe(48);
  });

  it("a single unbreakable word shrinks until it fits the width", () => {
    // 30 chars × 24px = 720 > 600 at 48px; fits whole at 40 (30 × 20 = 600).
    const r = fit("w".repeat(30));
    expect(r.fontSizePx).toBe(40);
    expect(r.overflows).toBe(false);
  });

  it("hard line breaks are respected by the fit", () => {
    // 8 short paragraphs: 8 lines even though each is narrow → must shrink
    // to 24px (8 × 24 = 192) despite tiny line widths.
    const r = fit(Array.from({ length: 8 }, (_, i) => `p${i}`).join("\n"));
    expect(r.fontSizePx).toBe(24);
  });

  it("empty lines occupy line boxes consistently in sizing and height", () => {
    const text = "a\n\nb"; // 3 line boxes
    expect(wrapLines(text, 600, {}, 48, measure)).toEqual(["a", "", "b"]);
    const r = fit(text);
    expect(r.fontSizePx).toBe(48); // 3 × 48 = 144 ≤ 192
    const five = fit("a\n\n\n\n\nb"); // 6 line boxes → must shrink to 32
    expect(five.fontSizePx).toBe(32);
  });

  it("uppercase and letter spacing participate in the measurement", () => {
    const plain = fit(entryOfLines(4));
    const spaced = fit(entryOfLines(4), { letterSpacingPx: 6 });
    expect(spaced.fontSizePx).toBeLessThan(plain.fontSizePx);
  });
});

describe("stacks: fixed boxes and hugging children coexist", () => {
  const mkGroup = (children: string[]) => ({
    id: "g1",
    name: "Group",
    mode: "stack" as const,
    direction: "vertical" as const,
    gap: 24,
    anchor: "start" as const,
    align: "start" as const,
    x: 100,
    y: 100,
    crossSize: 600,
    children,
  });

  it("a grouped multiline Shrink child contributes its fixed height", () => {
    const shrink = mkField({ type: "multiline", fieldKey: "s", textSizing: "shrink" });
    const after = mkField({ type: "text", fieldKey: "t", fontSizePx: 20 });
    const r = computeLayout(
      { fields: [shrink, after], layoutGroups: [mkGroup(["s", "t"])], ...canvas },
      { s: entryOfLines(2) }, // content would hug to 96 — the box stays 192
      null,
      measure,
    );
    expect(r.fieldRects.get(shrink.id)!.height).toBe(192);
    expect(r.fieldRects.get(after.id)!.y).toBe(100 + 192 + 24); // gap constant
  });

  it("a Free and a Shrink child in the same stack: both correct, gap constant", () => {
    const free = mkField({ type: "multiline", fieldKey: "fr" });
    const shrink = mkField({ type: "multiline", fieldKey: "sh", textSizing: "shrink" });
    const r = computeLayout(
      { fields: [free, shrink], layoutGroups: [mkGroup(["fr", "sh"])], ...canvas },
      { fr: entryOfLines(3), sh: entryOfLines(6) },
      null,
      measure,
    );
    const fr = r.fieldRects.get(free.id)!;
    const sh = r.fieldRects.get(shrink.id)!;
    expect(fr.height).toBe(3 * 48); // hugs at full size
    expect(r.fontSizes.get(free.id)).toBe(48);
    expect(sh.height).toBe(192); // fixed box
    expect(r.fontSizes.get(shrink.id)!).toBeLessThan(48); // shrank to fit it
    expect(sh.y - (fr.y + fr.height)).toBe(24);
  });
});

describe("shrink respects BOTH axes", () => {
  const base = { multiline: false, lineHeight: 1, textSizing: "shrink" as const };

  it("shrinks a line that fits the width but not the height", () => {
    // 5 chars at 200px = 500px wide (fits 1000), but the line box is 200px
    // tall in a 60px box — it must come down to 60.
    const fit = fitTextWith(
      measure,
      { ...base, width: 1000, height: 60, fontSizePx: 200, minFontSizePx: 8 },
      "Tall!",
    );
    expect(fit.fontSizePx).toBeLessThanOrEqual(60);
    expect(fit.overflows).toBe(false);
  });

  it("still shrinks on width when height is generous", () => {
    // 40 chars at 48px = 960px, box 600 wide → must come down to ~30.
    const fit = fitTextWith(
      measure,
      { ...base, width: 600, height: 1000, fontSizePx: 48, minFontSizePx: 8 },
      "x".repeat(40),
    );
    expect(fit.fontSizePx).toBe(30);
  });

  it("never grows past the set size, however roomy the box", () => {
    const fit = fitTextWith(
      measure,
      { ...base, width: 4000, height: 4000, fontSizePx: 48, minFontSizePx: 8 },
      "Hi",
    );
    expect(fit.fontSizePx).toBe(48);
  });

  it("reports overflow when even the floor cannot fit", () => {
    const fit = fitTextWith(
      measure,
      { ...base, width: 10, height: 10, fontSizePx: 48, minFontSizePx: 20 },
      "far too long for this",
    );
    expect(fit.fontSizePx).toBe(20);
    expect(fit.overflows).toBe(true);
  });
});

describe("Shrink keeps the set size in a box that is under a pixel short", () => {
  // Most boxes are whole pixels and a line rarely is one, so a text can miss
  // the box it was drawn in by a fraction. That fraction used to cost it a
  // whole size.
  const fit = (over: Partial<Parameters<typeof fitTextWith>[1]>, text: string) =>
    fitTextWith(
      measure,
      {
        multiline: false,
        width: 600,
        height: 192,
        fontSizePx: 48,
        lineHeight: 1,
        textSizing: "shrink",
        ...over,
      },
      text,
    );
  const atSetSize = (fontSizePx: number) => ({ fontSizePx, overflows: false });

  it("when the line is a fraction taller than the box", () => {
    // 44 at a line height of 1.3 is a 57.2px line.
    expect(fit({ fontSizePx: 44, lineHeight: 1.3, height: 57 }, "Talk")).toEqual(atSetSize(44));
    // 56 at 1.05 is 58.8 on paper and 58.800000000000004 in the machine.
    expect(fit({ fontSizePx: 56, lineHeight: 1.05, height: 58.8 }, "Name")).toEqual(atSetSize(56));
  });

  it("when the line is a fraction wider than the box", () => {
    expect(fit({ width: 599.5 }, "a".repeat(25))).toEqual(atSetSize(48)); // 600px of glyphs
  });

  it("when a multiline block is a fraction taller than the box", () => {
    // Two lines of 76 at 0.94 are 142.88px.
    const block = { multiline: true, fontSizePx: 76, lineHeight: 0.94, height: 142 };
    expect(fit(block, "one\ntwo")).toEqual(atSetSize(76));
  });

  it("in the layout every surface reads its sizes from", () => {
    const f = mkField({ fieldKey: "s", textSizing: "shrink", height: 57 });
    const r = layout([{ ...f, fontSizePx: 44, lineHeight: 1.3 }], { s: "Talk" });
    expect(r.fontSizes.get(f.id)).toBe(44);
    expect(r.fieldRects.get(f.id)!.height).toBe(57); // the box stays as drawn
    expect(r.warnings).toEqual([]);
  });

  it("and gives it up from a whole pixel over, on either axis", () => {
    expect(fit({ height: 47 }, "Talk").fontSizePx).toBe(47);
    expect(fit({ width: 599 }, "a".repeat(25)).fontSizePx).toBe(47);
    expect(fit({ multiline: true, height: 95 }, "one\ntwo").fontSizePx).toBe(47);
  });

  it("and gives it up for a word any wider than a multiline box, which would break", () => {
    expect(fit({ multiline: true, width: 599.5 }, "a".repeat(25)).fontSizePx).toBe(47);
  });

  it("while every smaller size still has to fit whole", () => {
    // 30 characters fit 600px at exactly 40.
    expect(fit({ width: 600 }, "a".repeat(30)).fontSizePx).toBe(40);
    expect(fit({ width: 599.5 }, "a".repeat(30)).fontSizePx).toBe(39);
    expect(fit({ height: 39.5 }, "Talk").fontSizePx).toBe(39);
  });

  it("while Fill, which has no set size to keep, still has to fit whole", () => {
    expect(fit({ textSizing: "fill", height: 199.5 }, "Hi").fontSizePx).toBe(199);
  });
});

describe("Shrink with no whole size between its floor and its set size", () => {
  // Text is drawn at whole sizes and a floor is a whole size, so a set size
  // of 17.8 whose floor is all of it is drawn at 17 with a floor of 18. That
  // used to count as too long, however much room the text had.
  const LABEL = "Free for teams"; // at 17: 119px of glyphs in an 18.7px line
  const small = { fontSizePx: 17.8, minFontScale: 1, textSizing: "shrink" as const };
  const fit = (over: Partial<Parameters<typeof fitTextWith>[1]> = {}) =>
    fitTextWith(measure, { multiline: false, width: 700, height: 60, ...small, ...over }, LABEL);

  it("fits when it fits at the size it is drawn at", () => {
    expect(fit()).toEqual({ fontSizePx: 17, overflows: false });
    // With no floor of its own the floor is 18px.
    const unset = { fontSizePx: 16.5, minFontScale: undefined };
    expect(fit(unset)).toEqual({ fontSizePx: 16, overflows: false });
  });

  it("is too long when it doesn't, at the same size", () => {
    expect(fit({ width: 118 })).toEqual({ fontSizePx: 17, overflows: true });
    expect(fit({ height: 17 })).toEqual({ fontSizePx: 17, overflows: true });
  });

  it("gets the room its set size would", () => {
    expect(fit({ width: 118.5 }).overflows).toBe(false);
    expect(fit({ height: 18 }).overflows).toBe(false);
  });

  it("warns in the layout every surface reads only when it is too long", () => {
    const f = mkField({ ...small, fieldKey: "label", width: 700, height: 60 });
    expect(layout([f], { label: LABEL }).warnings).toEqual([]);
    expect(layout([f], { label: "x".repeat(90) }).warnings).toHaveLength(1);
  });
});

describe("fill sizes text to the box", () => {
  const base = { multiline: false, lineHeight: 1, textSizing: "fill" as const };

  it("grows a short line well past its set size", () => {
    // "Hi" is 2 chars → width allows size 300 (2 * 0.5 * 300 = 300px);
    // height 200 is the binding constraint at lineHeight 1.
    const fit = fitTextWith(
      measure,
      { ...base, width: 300, height: 200, fontSizePx: 20, minFontSizePx: 8 },
      "Hi",
    );
    expect(fit.fontSizePx).toBe(200);
    expect(fit.overflows).toBe(false);
  });

  it("is bound by whichever axis runs out first", () => {
    // 10 chars: width 300 allows 60px (10 * 0.5 * 60 = 300); height allows 500.
    const fit = fitTextWith(
      measure,
      { ...base, width: 300, height: 500, fontSizePx: 20, minFontSizePx: 8 },
      "x".repeat(10),
    );
    expect(fit.fontSizePx).toBe(60);
  });

  it("shrinks as well as grows — long content still fits", () => {
    const fit = fitTextWith(
      measure,
      { ...base, width: 300, height: 100, fontSizePx: 200, minFontSizePx: 8 },
      "x".repeat(50),
    );
    expect(fit.fontSizePx).toBe(12); // 50 * 0.5 * 12 = 300
    expect(fit.overflows).toBe(false);
  });

  it("honours the floor and reports overflow below it", () => {
    const fit = fitTextWith(
      measure,
      { ...base, width: 50, height: 50, fontSizePx: 20, minFontSizePx: 30 },
      "x".repeat(20),
    );
    expect(fit.fontSizePx).toBe(30);
    expect(fit.overflows).toBe(true);
  });

  it("fills a multiline box by wrapping, not by overflowing", () => {
    const fit = fitTextWith(
      measure,
      {
        multiline: true,
        lineHeight: 1,
        textSizing: "fill",
        width: 600,
        height: 192,
        fontSizePx: 10,
        minFontSizePx: 8,
      },
      entryOfLines(4),
    );
    // Bigger than the set 10px, and the wrapped block still fits the box.
    expect(fit.fontSizePx).toBeGreaterThan(10);
    const lines = wrapLines(
      entryOfLines(4),
      600,
      { lineHeight: 1 },
      fit.fontSizePx,
      measure,
    ).length;
    expect(lines * fit.fontSizePx).toBeLessThanOrEqual(192);
  });

  it("keeps the box as drawn, unlike free", () => {
    const filled = mkField({
      fieldKey: "fill_me",
      textSizing: "fill",
      static: true,
      staticValue: "Hi",
    });
    const r = layout([filled]).fieldRects.get(filled.id)!;
    expect(r.height).toBe(192); // the authored box, not a hugged line
    expect(r.width).toBe(600);
  });
});

// ---------------------------------------------------------------------------
// Line breaks (docs/design/line-breaks-and-size-families, Phase 1)
// ---------------------------------------------------------------------------

describe("line breaks", () => {
  const NB = NO_BREAK_SPACE;
  const typeset = (f: TemplateField, value: string | undefined) =>
    typesetFieldText(f, resolveFieldStyle(f, null), value, measure);
  const multiline = (over: Partial<TemplateField> = {}) =>
    mkField({ type: "multiline", textSizing: "shrink", minFontSizePx: 18, ...over });

  // At 48px a 600px line holds 25 characters (24px each).
  const clearable = "aaaa bbbb cccc dddd eeee f"; // 26 chars: one line from 46px
  const stubborn = "aaaa bbbb cccc dddd eeee ffffff"; // 31 chars: needs 38px

  describe("helpers", () => {
    it("finds a paragraph that ends on one word under a line of several", () => {
      expect(orphanedParagraphs(stubborn, 600, {}, 48, measure)).toEqual([0]);
      expect(orphanedParagraphs("aaaa bbbb", 600, {}, 48, measure)).toEqual([]);
    });

    it("leaves a stack and a one-word paragraph alone", () => {
      const stack = `aaaa bbbb cccc dddd eeee ${"f".repeat(22)} gggg`;
      expect(wrapLines(stack, 600, {}, 48, measure)).toHaveLength(3);
      expect(orphanedParagraphs(stack, 600, {}, 48, measure)).toEqual([]);
      expect(orphanedParagraphs("w".repeat(40), 600, {}, 48, measure)).toEqual([]);
    });

    it("counts each hard line break as a new paragraph", () => {
      expect(orphanedParagraphs(`aaaa bbbb\n${stubborn}\nok`, 600, {}, 48, measure)).toEqual([1]);
    });

    it("joins the last space of only the listed paragraphs", () => {
      expect(joinLastWords("a b c\nd e f \ng h", [0, 1])).toBe(`a b${NB}c\nd e${NB}f \ng h`);
      expect(lastWordPair("aa bb cc ")).toBe(`bb${NB}cc`);
      expect(lastWordPair("single")).toBeNull();
    });

    it("makes a whole run of spaces before the last word no-break", () => {
      expect(joinLastWords("aa bb  cc ", [0])).toBe(`aa bb${NB}${NB}cc `);
      expect(lastWordPair("aa bb  cc")).toBe(`bb${NB}${NB}cc`);
      expect(joinLastWords("  cc", [0])).toBe("  cc");
      expect(lastWordPair("  cc")).toBeNull();
    });

    it("ends a word at a tab and at a no-break space when it sizes the widest word", () => {
      const input = { multiline: true, width: 600, height: 1000, fontSizePx: 48 };
      const half = "a".repeat(14);
      expect(fitsAtSize(measure, input, `${half} ${half}`, 48)).toBe(true);
      expect(fitsAtSize(measure, input, `${half}\t${half}`, 48)).toBe(true);
      expect(fitsAtSize(measure, input, `${half}${NB}${half}`, 48)).toBe(true);
      // One word of the same length has nowhere to break and is too wide.
      expect(fitsAtSize(measure, input, "a".repeat(29), 48)).toBe(false);
    });
  });

  describe("typesetFieldText", () => {
    it("clears an orphan with the extra shrink when the 8% allows it", () => {
      const out = typeset(multiline(), clearable);
      expect(out).toEqual({ text: clearable, fontSizePx: 46, overflows: false });
    });

    it("joins the last two words when the 8% cap can't clear the orphan", () => {
      const out = typeset(multiline(), stubborn);
      expect(out.fontSizePx).toBe(48);
      expect(out.text).toBe(`aaaa bbbb cccc dddd eeee${NB}ffffff`);
      expect(wrapLines(out.text, 600, {}, 48, measure)).toEqual([
        "aaaa bbbb cccc dddd",
        `eeee${NB}ffffff`,
      ]);
    });

    it("never crosses the floor to clear an orphan", () => {
      const out = typeset(multiline({ minFontSizePx: 47 }), clearable);
      expect(out.fontSizePx).toBe(48);
      expect(out.text).toBe(`aaaa bbbb cccc dddd eeee${NB}f`);
    });

    it("joins text whose floor rounds above its set size, at the size it is drawn at", () => {
      // 17.8 with a floor of 18 is drawn at 17, where 212.5px holds 25 characters.
      const out = typeset(multiline({ fontSizePx: 17.8, width: 212.5 }), stubborn);
      expect(out).toEqual({
        text: `aaaa bbbb cccc dddd eeee${NB}ffffff`,
        fontSizePx: 17,
        overflows: false,
      });
    });

    it("joins a Free field at its fixed size", () => {
      const out = typeset(multiline({ textSizing: "free" }), clearable);
      expect(out).toEqual({
        text: `aaaa bbbb cccc dddd eeee${NB}f`,
        fontSizePx: 48,
        overflows: false,
      });
    });

    it("joins across a double space without leaving a break point", () => {
      const out = typeset(multiline({ textSizing: "free" }), "aaaa bbbb cccc dddd eeee  f");
      expect(out.text).toBe(`aaaa bbbb cccc dddd eeee${NB}${NB}f`);
      expect(wrapLines(out.text, 600, {}, 48, measure)).toEqual([
        "aaaa bbbb cccc dddd",
        `eeee${NB}${NB}f`,
      ]);
    });

    it("joins a Fill field at the size the box chose when the 8% can't clear it", () => {
      // Fill grows to 96px (12 chars a line, two lines in 192px), where "d"
      // sits alone; down to 89px it still does, so the pair is joined.
      const out = typeset(multiline({ textSizing: "fill" }), "aaaa bbbb cc d");
      expect(out).toEqual({ text: `aaaa bbbb cc${NB}d`, fontSizePx: 96, overflows: false });
    });

    it("joins the member's own text under an uppercase transform", () => {
      const out = typeset(multiline({ textSizing: "free", uppercase: true }), stubborn);
      expect(out.text).toBe(`aaaa bbbb cccc dddd eeee${NB}ffffff`);
    });

    it("leaves text that overflows at its floor untouched", () => {
      const out = typeset(multiline({ minFontSizePx: 47, height: 48 }), stubborn);
      expect(out).toEqual({ text: stubborn, fontSizePx: 47, overflows: true });
    });

    it("keeps the orphan when the last pair is wider than the box", () => {
      const tooWide = `aaaa bbbb cccc dddd eeee ${"f".repeat(22)}`;
      const out = typeset(multiline({ textSizing: "free" }), tooWide);
      expect(out.text).toBe(tooWide);
    });

    it("makes no join that would add a line: a value that ends in a space", () => {
      // The pair is exactly one line wide (25 characters). With the typed
      // space after it the line would close and leave an empty one below.
      const full = `aaaa bbbb cccc dddd eeee ${"f".repeat(20)}`;
      const free = multiline({ textSizing: "free" });
      expect(typeset(free, full).text).toBe(`aaaa bbbb cccc dddd eeee${NB}${"f".repeat(20)}`);
      const spaced = typeset(free, `${full} `);
      expect(spaced.text).toBe(`${full} `);
      expect(wrapLines(spaced.text, 600, {}, 48, measure)).toHaveLength(2);
      // A pair with room for the space beside it is still joined.
      const roomy = `aaaa bbbb cccc dddd eeee ${"f".repeat(19)} `;
      expect(typeset(free, roomy).text).toBe(`aaaa bbbb cccc dddd eeee${NB}${"f".repeat(19)} `);
    });

    it("never wraps to more lines than the member's own text, whatever ends it", () => {
      const bare = multiline({ textSizing: "free", height: 1000 });
      const plated = multiline({
        textSizing: "free",
        height: 1000,
        plateColor: "#000000",
        platePaddingX: 50,
      });
      for (const [f, width] of [
        [bare, 600],
        [plated, 500],
      ] as const) {
        for (let last = 1; last <= 26; last++) {
          for (const tail of ["", " ", "  ", "   "]) {
            const value = `aaaa bbbb cccc dddd eeee ${"f".repeat(last)}${tail}`;
            const painted = typeset(f, value).text;
            expect(
              wrapLines(painted, width, {}, 48, measure).length,
              JSON.stringify(value),
            ).toBeLessThanOrEqual(wrapLines(value, width, {}, 48, measure).length);
          }
        }
      }
    });

    it("leaves room for the letter spacing the browser adds after the pair's last glyph", () => {
      // At 48px with 6px of letter spacing the pair is 324px as lineWidth
      // counts it (ten gaps) and 330px as the browser lays it out (eleven).
      const value = "aa bb eeee ffffff";
      const spaced = (width: number, letterSpacingPx: number) =>
        multiline({ textSizing: "free", letterSpacingPx, width });
      expect(typeset(spaced(329, 6), value).text).toBe(value);
      expect(typeset(spaced(330, 6), value).text).toBe(`aa bb eeee${NB}ffffff`);
      // Negative spacing never loosens the test: the pair is 244px either way.
      expect(typeset(spaced(243, -2), value).text).toBe(value);
      expect(typeset(spaced(244, -2), value).text).toBe(`aa bb eeee${NB}ffffff`);
    });

    it("leaves a paragraph that holds a tab as typed", () => {
      // The measure counts a tab as one space and the browser moves it to a
      // tab stop, so the width the pair paints at is not known.
      const tabbed = "aaaa\tbbbb cccc dddd eeee ffffff";
      const free = multiline({ textSizing: "free", height: 400 });
      expect(orphanedParagraphs(tabbed, 600, {}, 48, measure)).toEqual([0]);
      expect(typeset(free, tabbed).text).toBe(tabbed);
      expect(typeset(free, `${tabbed}\n${stubborn}`).text).toBe(
        `${tabbed}\naaaa bbbb cccc dddd eeee${NB}ffffff`,
      );
    });

    it("joins a plated field at its narrower wrap width", () => {
      // 24 chars fit 600px on one line, but not the 500px inside the plate.
      const plated = multiline({ textSizing: "free", plateColor: "#000000", platePaddingX: 50 });
      expect(typeset(plated, "aaaa bbbb cccc dddd eeee").text).toBe(`aaaa bbbb cccc dddd${NB}eeee`);
      expect(typeset(multiline({ textSizing: "free" }), "aaaa bbbb cccc dddd eeee").text).toBe(
        "aaaa bbbb cccc dddd eeee",
      );
    });

    it("joins every orphaned paragraph across hard line breaks", () => {
      const out = typeset(
        multiline({ textSizing: "free", height: 400 }),
        `${stubborn}\n${stubborn}`,
      );
      expect(out.text).toBe(
        `aaaa bbbb cccc dddd eeee${NB}ffffff\naaaa bbbb cccc dddd eeee${NB}ffffff`,
      );
    });

    it("leaves Fixed text, placeholders and a value equal to the placeholder as authored", () => {
      const fixed = multiline({ static: true, staticValue: stubborn });
      expect(typeset(fixed, undefined).text).toBe(stubborn);
      const withPlaceholder = multiline({ placeholder: stubborn });
      expect(typeset(withPlaceholder, undefined).text).toBe(stubborn);
      expect(typeset(withPlaceholder, "").text).toBe(stubborn);
      expect(typeset(withPlaceholder, `  ${stubborn} `).text).toBe(`  ${stubborn} `);
      expect(typesetsMemberText(withPlaceholder, stubborn)).toBe(false);
    });

    it("leaves single-line fields untouched", () => {
      const single = mkField({ type: "text", textSizing: "shrink" });
      expect(typesetsMemberText(single, stubborn)).toBe(false);
      expect(typeset(single, stubborn).text).toBe(stubborn);
    });

    it("keeps the size of two wide words that meet at a tab or a no-break space", () => {
      // 14 letters, the gap and 14 letters are 696px at 48px, wider than the
      // 600px box. Each half fits it, so the text wraps to two lines at the
      // full size, authored or typed, and a 45px floor is never reached.
      const half = "a".repeat(14);
      for (const gap of ["\t", NB]) {
        const text = `${half}${gap}${half}`;
        const authored = typeset(multiline({ placeholder: text }), undefined);
        expect(authored, JSON.stringify(gap)).toEqual({ text, fontSizePx: 48, overflows: false });
        const typed = typeset(multiline({ minFontSizePx: 45 }), text);
        expect(typed, JSON.stringify(gap)).toEqual({ text, fontSizePx: 48, overflows: false });
      }
    });

    it("paints and measures the joined string in the layout", () => {
      const f = multiline({ textSizing: "free", fieldKey: "body" });
      const result = computeLayout({ fields: [f], ...canvas }, { body: stubborn }, null, measure);
      expect(result.texts.get(f.id)).toBe(`aaaa bbbb cccc dddd eeee${NB}ffffff`);
      expect(result.fontSizes.get(f.id)).toBe(48);
      expect(result.fieldRects.get(f.id)?.height).toBe(96);
    });

    it("gives a value that ends in a space the height of its own lines", () => {
      const f = multiline({ textSizing: "free", fieldKey: "body" });
      const value = `aaaa bbbb cccc dddd eeee ${"f".repeat(20)} `;
      const result = computeLayout({ fields: [f], ...canvas }, { body: value }, null, measure);
      expect(result.texts.get(f.id)).toBe(value);
      expect(result.fieldRects.get(f.id)?.height).toBe(96);
    });
  });
});
