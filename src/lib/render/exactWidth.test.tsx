import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TemplateField, TemplateSchema } from "@/lib/types";
import { stubWebfonts } from "@/test/webfonts";
import { buildExportFontEmbedCss, fontUsageLoaded, loadFace, loadGoogleFonts } from "./fonts";
import type { FontStyle } from "./fontCatalog";

// An exact width ("82.4%") from the request to the measured line. Each test
// that asks for a font uses a family of its own: fonts.ts remembers what it
// has asked for.

const face = (weight: number, stretch: FontStyle["stretch"] = "normal"): FontStyle => ({
  weight,
  italic: false,
  stretch,
});

describe("asking Google for an exact width", () => {
  let webfonts: ReturnType<typeof stubWebfonts>;
  beforeEach(() => {
    webfonts = stubWebfonts();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("asks once for the file that holds every width of a weight", () => {
    loadGoogleFonts(new Map([["Bricolage Grotesque", [face(600, "82.4%")]]]));
    loadGoogleFonts(new Map([["Bricolage Grotesque", [face(600, "91%"), face(600, "82.4%")]]]));
    expect(webfonts.asked()).toEqual([
      "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,600&display=swap",
    ]);
  });

  it("asks for it apart from the normal width, whichever came first", () => {
    loadGoogleFonts(new Map([["Cabin", [face(500)]]]));
    loadGoogleFonts(new Map([["Cabin", [face(500, "82.4%")]]]));
    loadGoogleFonts(new Map([["Cabin", [face(500)]]]));
    expect(webfonts.asked().map((href) => href.split("Cabin:")[1])).toEqual([
      "wght@500&display=swap",
      "wdth,wght@75..100,500&display=swap",
    ]);
  });

  it("asks a family that can't draw it for its normal width, as before", () => {
    loadGoogleFonts(new Map([["Google Sans Flex", [face(500, "82.4%")]]]));
    loadGoogleFonts(new Map([["Lora", [face(500, "82.4%")]]]));
    // A named width of a family outside the picker is still not guessed at.
    loadGoogleFonts(new Map([["Mona Sans", [face(500, "condensed")]]]));
    expect(webfonts.asked().some((href) => href.includes("wdth"))).toBe(false);
  });

  it("waits for the file that holds every width, and for no other", async () => {
    const declare = (file: Partial<FontFace>) =>
      webfonts.declare({ family: "Saira", weight: "600", stretch: "50% 100%", ...file });
    const others = [
      declare({ stretch: "100%" }),
      // What a browser asked for semi-condensed may answer with.
      declare({ stretch: "87.5%" }),
      declare({ stretch: "50% 75%" }),
      declare({ weight: "500" }),
      declare({ style: "italic" }),
      declare({ family: "Saira Condensed" }),
      declare({ unicodeRange: "U+100-2BA, U+2BD" }),
    ];
    // Firefox writes the family in quotes.
    const theOne = declare({ family: '"Saira"', unicodeRange: "U+0-FF, U+131" });
    await fontUsageLoaded(new Map([["Saira", [face(600, "82.4%")]]]));
    expect(theOne).toHaveBeenCalledOnce();
    for (const other of others) expect(other).not.toHaveBeenCalled();
    expect(webfonts.waited()).toEqual([]);
  });

  it("leaves every other width to the browser, as before", async () => {
    const file = webfonts.declare({ family: "Noto Sans", weight: "600", stretch: "75% 100%" });
    await fontUsageLoaded(new Map([["Noto Sans", [face(600), face(600, "condensed")]]]));
    expect(webfonts.waited()).toEqual([
      '600 16px "Noto Sans", sans-serif',
      '600 condensed 16px "Noto Sans", sans-serif',
    ]);
    expect(file).not.toHaveBeenCalled();
  });

  it("looks for the file once Google has said which there are", async () => {
    const usage = new Map([["Asap", [face(600, "82.4%")]]]);
    loadGoogleFonts(usage);
    const loaded = fontUsageLoaded(usage);
    const file = webfonts.declare({ family: "Asap", weight: "600", stretch: "75% 125%" });
    await webfonts.land("Asap");
    await loaded;
    expect(file).toHaveBeenCalledOnce();
  });

  it("waits for the weight it asked Google for, when the font has no other", async () => {
    const boldest = webfonts.declare({ family: "Cabin", weight: "700", stretch: "75% 100%" });
    await loadFace("Cabin", face(900, "82.4%"));
    expect(boldest).toHaveBeenCalledOnce();
  });

  it("waits for a family that can't draw it at its normal width, as before", async () => {
    await fontUsageLoaded(new Map([["DM Sans", [face(500, "82.4%")]]]));
    expect(webfonts.waited()).toEqual(['500 16px "DM Sans", sans-serif']);
  });

  it("loads the file that has a character, and says when none does", async () => {
    const declare = (unicodeRange: string) =>
      webfonts.declare({ family: "Anybody", weight: "600", stretch: "50% 150%", unicodeRange });
    const [latin, extended] = [declare("U+0-FF, U+131"), declare("U+100-130, U+132-2BA, U+1E9E")];
    const files = async (text: string) =>
      (await loadFace("Anybody", face(600, "91%"), text)).length;
    expect(await files("\u{142}")).toBe(1);
    expect(latin).not.toHaveBeenCalled();
    expect(await files("\u{1e9e}")).toBe(1);
    expect(await files("\u{65e5}")).toBe(0);
    extended.mockRejectedValue(new Error("Offline"));
    expect(await files("\u{142}")).toBe(0);
  });

  it("doesn't take the file a browser makes do with for the one it asked for", async () => {
    const normal = { weight: "600", style: "normal", stretch: "normal" } as FontFace;
    vi.mocked(document.fonts.load).mockResolvedValue([normal]);
    expect(await loadFace("Encode Sans", face(600), "A")).toEqual([normal]);
    expect(await loadFace("Encode Sans", face(700), "A")).toEqual([]);
    expect(await loadFace("Encode Sans", { ...face(600), italic: true }, "A")).toEqual([]);
    expect(await loadFace("Encode Sans", face(600, "82.4%"), "A")).toEqual([]);
  });

  it("embeds the same file in an export", async () => {
    const fetched: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        fetched.push(url);
        return new Response("@font-face { font-stretch: 75% 100%; }");
      }),
    );
    const headline = (fontStretch?: string) =>
      ({
        id: "f",
        type: "text",
        fontFamily: "Instrument Sans",
        fontWeight: 500,
        fontStretch,
      }) as TemplateField;
    const embed = (...fields: TemplateField[]) =>
      buildExportFontEmbedCss({ fields } as TemplateSchema, null);
    expect(await embed(headline("82.4%"), headline())).toContain("75% 100%");
    await embed(headline("90%"));
    await embed(headline());
    expect(fetched.map((url) => url.split("Sans:")[1])).toEqual([
      "wdth,wght@75..100,500&display=swap",
      "wght@500&display=swap",
    ]);
  });
});

describe("measuring a narrow line", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.resetModules();
    document.documentElement.querySelectorAll(":scope > span").forEach((el) => el.remove());
  });

  /** A canvas that draws every letter 10px wide, and a page that draws them
   * at the width it is told. `canvasWidths`: whether this engine's canvas
   * takes a width at all. */
  async function engine(canvasWidths: boolean) {
    const drawn: string[] = [];
    const ctx = {
      ...(canvasWidths ? { fontStretch: "normal" } : {}),
      set font(font: string) {
        drawn.push(font);
      },
      measureText: (text: string) => ({ width: text.length * 10 }),
    };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as never);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
      this: HTMLElement,
    ) {
      const share = { "82.4%": 0.824, "91%": 0.91, condensed: 0.75 }[this.style.fontStretch] ?? 1;
      return { width: (this.textContent ?? "").length * 10 * share } as DOMRect;
    });
    vi.resetModules();
    const { createCanvasMeasurer, fitText, measuredFont, wrapLines } = await import("./autoFit");
    const measure = createCanvasMeasurer();
    const wrap = (text: string, box: number, fontStretch?: string) =>
      wrapLines(text, box, { fontFamily: "Roboto", fontWeight: 600, fontStretch }, 40, measure);
    const width = (text: string, fontStretch?: string) =>
      measure(
        text,
        measuredFont({ fontFamily: "Roboto", fontWeight: 600, fontStretch, fontSizePx: 40 }),
      );
    const probes = () => [
      ...document.documentElement.querySelectorAll<HTMLElement>(":scope > span"),
    ];
    return { drawn, fitText, probes, width, wrap };
  }

  it("keeps to the canvas for every face a canvas can draw", async () => {
    const { drawn, probes, width } = await engine(true);
    expect(width("Headline")).toBe(80);
    expect(width("Headline", "condensed")).toBe(80);
    expect(drawn).toEqual([
      '600 40px "Roboto", sans-serif',
      '600 condensed 40px "Roboto", sans-serif',
    ]);
    expect(probes()).toHaveLength(0);
  });

  it("measures an exact width on the page, unseen and out of the flow", async () => {
    const { drawn, probes, width } = await engine(true);
    expect(width("Headline", "82.4%")).toBeCloseTo(65.92);
    expect(width("Headline", "91%")).toBeCloseTo(72.8);
    expect(width("Copy", "82.4%")).toBeCloseTo(32.96);
    expect(drawn).toEqual([]);
    expect(probes()).toHaveLength(1);
    const [probe] = probes();
    expect(probe.style.visibility).toBe("hidden");
    expect(probe.style.position).toBe("fixed");
    expect(probe.getAttribute("aria-hidden")).toBe("true");
  });

  it("measures a tab or a line break as the space a single line shows for it", async () => {
    const { probes, width } = await engine(true);
    width("Doors\topen\nat\r\nsix", "82.4%");
    expect(probes()[0].textContent).toBe("Doors open at  six");
  });

  it("measures a named width on the page too where the canvas ignores it, as Safari's does", async () => {
    const { drawn, width } = await engine(false);
    expect(width("Headline", "condensed")).toBe(60);
    expect(width("Headline")).toBe(80);
    expect(drawn).toEqual(['600 40px "Roboto", sans-serif']);
  });

  it("breaks lines where that width does", async () => {
    const { wrap } = await engine(true);
    expect(wrap("Doors open at six", 90, "82.4%")).toEqual(["Doors open", "at six"]);
    expect(wrap("Doors open at six", 90)).toEqual(["Doors", "open at", "six"]);
  });

  it("fits text to its box at that width", async () => {
    const { fitText } = await engine(false);
    const box = { multiline: false, width: 70, height: 60, fontSizePx: 40 };
    const fits = (fontStretch?: string) =>
      fitText({ ...box, textSizing: "shrink", fontStretch }, "Headline");
    expect(fits("82.4%")).toEqual({ fontSizePx: 40, overflows: false });
    expect(fits().overflows).toBe(true);
  });
});
