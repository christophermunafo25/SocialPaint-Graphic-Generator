import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TemplateField, TemplateSchema } from "@/lib/types";
import { stubWebfonts } from "@/test/webfonts";
import { buildExportFontEmbedCss, fontUsageLoaded, loadGoogleFonts } from "./fonts";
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

  it("waits for the narrow file itself, not for the normal one beside it", async () => {
    await fontUsageLoaded(new Map([["Saira", [face(500), face(600, "82.4%")]]]));
    expect(webfonts.waited()).toEqual([
      '500 16px "Saira", sans-serif',
      '600 semi-condensed 16px "Saira", sans-serif',
    ]);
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
    const { createCanvasMeasurer, fitText, measuredFont } = await import("./autoFit");
    const measure = createCanvasMeasurer();
    const width = (text: string, fontStretch?: string) =>
      measure(
        text,
        measuredFont({ fontFamily: "Roboto", fontWeight: 600, fontStretch, fontSizePx: 40 }),
      );
    const probes = () => [
      ...document.documentElement.querySelectorAll<HTMLElement>(":scope > span"),
    ];
    return { drawn, fitText, probes, width };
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

  it("measures a named width on the page too where the canvas ignores it, as Safari's does", async () => {
    const { drawn, width } = await engine(false);
    expect(width("Headline", "condensed")).toBe(60);
    expect(width("Headline")).toBe(80);
    expect(drawn).toEqual(['600 40px "Roboto", sans-serif']);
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
