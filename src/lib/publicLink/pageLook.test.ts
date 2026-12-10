import { describe, expect, it } from "vitest";
import { contrast, cssColorToHex, luminance, markMeltsInto, pageLook, parseHex } from "./pageLook";

describe("parseHex", () => {
  it("reads #RRGGBB in either case", () => {
    expect(parseHex("#0f172a")).toEqual([15, 23, 42]);
    expect(parseHex("#0F172A")).toEqual([15, 23, 42]);
  });

  it("refuses anything else", () => {
    for (const value of ["", "red", "#FFF", "#0F172A80", "0F172A", null, undefined]) {
      expect(parseHex(value)).toBeNull();
    }
  });
});

describe("contrast", () => {
  it("runs from 1 to 21", () => {
    expect(contrast([255, 255, 255], [0, 0, 0])).toBeCloseTo(21, 5);
    expect(contrast([118, 118, 118], [118, 118, 118])).toBe(1);
  });

  it("matches WCAG's luminance", () => {
    expect(luminance([255, 255, 255])).toBeCloseTo(1, 5);
    expect(luminance([0, 0, 0])).toBe(0);
    // #767676, the gray that sits right on AA against white.
    expect(contrast([255, 255, 255], [118, 118, 118])).toBeCloseTo(4.54, 2);
  });
});

describe("pageLook", () => {
  it("leaves the page alone when the link sets no colors", () => {
    expect(pageLook(null)).toEqual({ theme: null, style: {} });
    expect(pageLook({})).toEqual({ theme: null, style: {} });
    expect(pageLook({ pageColor: null, stageColor: null, buttonColor: null })).toEqual({
      theme: null,
      style: {},
    });
  });

  it("ignores a color that is not #RRGGBB", () => {
    expect(pageLook({ pageColor: "navy", stageColor: "#FFF", buttonColor: "#12345" })).toEqual({
      theme: null,
      style: {},
    });
  });

  it("takes the dark theme on a deep page color, with light ink", () => {
    const look = pageLook({ pageColor: "#0f172a" });
    expect(look.theme).toBe("dark");
    expect(look.style["--_public-page"]).toBe("#0F172A");
    expect(look.style["--_public-ink"]).toBe("#FFFFFF");
    expect(look.style["--_public-hairline"]).toBe("rgba(255, 255, 255, 0.1)");
  });

  it("takes the light theme on a pale page color, with dark ink", () => {
    const look = pageLook({ pageColor: "#F5EBDD" });
    expect(look.theme).toBe("light");
    expect(look.style["--_public-ink"]).toBe("#000000");
    expect(look.style["--_public-hairline"]).toBe("rgba(0, 0, 0, 0.1)");
  });

  it("eases secondary words toward the page color while they still read at AA", () => {
    for (const pageColor of ["#0F172A", "#F5EBDD", "#1D4ED8", "#FDE68A", "#14532D", "#FFFFFF"]) {
      const look = pageLook({ pageColor });
      const ground = parseHex(pageColor)!;
      const muted = parseHex(look.style["--_public-muted"])!;
      expect(contrast(muted, ground)).toBeGreaterThanOrEqual(4.5);
    }
    // On a pale page there is room, so the words are not the full ink.
    expect(pageLook({ pageColor: "#F5EBDD" }).style["--_public-muted"]).not.toBe("#000000");
  });

  it("keeps the full ink when the page color leaves no room", () => {
    // #767676 reads at about 4.6 against black: any easing drops below AA.
    const look = pageLook({ pageColor: "#767676" });
    expect(look.theme).toBe("light");
    expect(look.style["--_public-muted"]).toBe("#000000");
  });

  it("puts the stage color behind the graphic without changing the theme", () => {
    expect(pageLook({ stageColor: "#e2e8f0" })).toEqual({
      theme: null,
      style: { "--_public-stage": "#E2E8F0" },
    });
  });

  it("gives a deep button a white label and lightens it on hover and press", () => {
    const { theme, style } = pageLook({ buttonColor: "#1D4ED8" });
    expect(theme).toBeNull();
    expect(style["--action-primary"]).toBe("#1D4ED8");
    expect(style["--action-on-primary"]).toBe("#FFFFFF");
    const fill = luminance(parseHex(style["--action-primary"])!);
    const hover = luminance(parseHex(style["--action-primary-hover"])!);
    const pressed = luminance(parseHex(style["--action-primary-pressed"])!);
    expect(hover).toBeGreaterThan(fill);
    expect(pressed).toBeGreaterThan(hover);
  });

  it("gives a pale button a dark label and darkens it on hover and press", () => {
    const { style } = pageLook({ buttonColor: "#FDE68A" });
    expect(style["--action-on-primary"]).toBe("#000000");
    const fill = luminance(parseHex(style["--action-primary"])!);
    const hover = luminance(parseHex(style["--action-primary-hover"])!);
    const pressed = luminance(parseHex(style["--action-primary-pressed"])!);
    expect(hover).toBeLessThan(fill);
    expect(pressed).toBeLessThan(hover);
  });

  it("chooses the page's ink and the button's label independently", () => {
    const look = pageLook({ pageColor: "#FFFFFF", buttonColor: "#000000" });
    expect(look.theme).toBe("light");
    expect(look.style["--_public-hairline"]).toBe("rgba(0, 0, 0, 0.1)");
    expect(look.style["--action-on-primary"]).toBe("#FFFFFF");
  });

  it("moves a mid-tone button away from its label when toward it would read under AA", () => {
    // #767676 takes black (4.6:1). Darkening it toward black, the house
    // direction, would drop the label to about 4.1 on hover.
    const { style } = pageLook({ buttonColor: "#767676" });
    expect(style["--action-on-primary"]).toBe("#000000");
    const fill = luminance(parseHex(style["--action-primary"])!);
    const hover = luminance(parseHex(style["--action-primary-hover"])!);
    const pressed = luminance(parseHex(style["--action-primary-pressed"])!);
    expect(hover).toBeGreaterThan(fill);
    expect(pressed).toBeGreaterThan(hover);
  });

  describe("every pair it writes reads at AA", () => {
    // A 16-step lattice over the color cube, plus the mid-tones where the
    // theme's own text/primary (a step off black) fell under AA.
    const steps = Array.from({ length: 16 }, (_, i) => i * 17);
    const hex = (n: number) => n.toString(16).padStart(2, "0");
    const colors = ["#767676", "#0077DD", "#00897B", "#7A7A7A", "#808080"];
    for (const r of steps) {
      for (const g of steps) {
        for (const b of steps) colors.push(`#${hex(r)}${hex(g)}${hex(b)}`);
      }
    }
    const read = (style: Record<string, string>, key: string) => parseHex(style[key])!;

    it("the page's ink and its secondary words on the page color", () => {
      for (const pageColor of colors) {
        const { style } = pageLook({ pageColor });
        const ground = read(style, "--_public-page");
        expect(contrast(read(style, "--_public-ink"), ground), pageColor).toBeGreaterThanOrEqual(
          4.5,
        );
        expect(contrast(read(style, "--_public-muted"), ground), pageColor).toBeGreaterThanOrEqual(
          4.5,
        );
      }
    });

    it("the button's label at rest, on hover and pressed", () => {
      for (const buttonColor of colors) {
        const { style } = pageLook({ buttonColor });
        const label = read(style, "--action-on-primary");
        for (const key of [
          "--action-primary",
          "--action-primary-hover",
          "--action-primary-pressed",
        ]) {
          expect(contrast(label, read(style, key)), `${buttonColor} ${key}`).toBeGreaterThanOrEqual(
            4.5,
          );
        }
      }
    });
  });
});

describe("the footer's mark", () => {
  const rgb = (hex: string) => parseHex(hex)!;

  it("takes the page's ink on Slime, Lime and Mint grounds", () => {
    for (const pageColor of ["#2BFFA3", "#BCFFDA", "#E6FFF1"]) {
      expect(markMeltsInto(rgb(pageColor)), pageColor).toBe(true);
      expect(pageLook({ pageColor }).style["--logo-mark"], pageColor).toBe("var(--logo-ink)");
    }
  });

  it("stays Slime on white, black, grays, other hues and a deep green", () => {
    for (const pageColor of ["#FFFFFF", "#000000", "#F5F5F5", "#D8EDFF", "#FFDEFC", "#123D34"]) {
      expect(markMeltsInto(rgb(pageColor)), pageColor).toBe(false);
      expect(pageLook({ pageColor }).style["--logo-mark"], pageColor).toBeUndefined();
    }
  });
});

describe("cssColorToHex", () => {
  it("reads a computed color as hex", () => {
    expect(cssColorToHex("rgb(19, 35, 58)")).toBe("#13233A");
    expect(cssColorToHex("rgba(19, 35, 58, 0.5)")).toBe("#13233A");
    expect(cssColorToHex("rgb(19 35 58 / 50%)")).toBe("#13233A");
  });

  it("finds no color in a fully transparent one or anything else", () => {
    expect(cssColorToHex("rgba(0, 0, 0, 0)")).toBeNull();
    expect(cssColorToHex("rgb(0 0 0 / 0)")).toBeNull();
    expect(cssColorToHex("transparent")).toBeNull();
    expect(cssColorToHex("color(srgb 1 0 0)")).toBeNull();
    expect(cssColorToHex("")).toBeNull();
    expect(cssColorToHex(null)).toBeNull();
  });
});
