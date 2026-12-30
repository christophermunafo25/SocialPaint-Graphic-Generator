import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { TemplateField } from "@/lib/types";
import { stubWebfonts } from "@/test/webfonts";
import { matchDrawnWidths } from "./drawnWidth";

// What drawnWidth.ts asks of the browser itself: a line's width, and the room
// beside its first and last letters, which it reads from their pixels. Which
// width those lead to is drawnWidth.test.ts's.

/** Short, so that half a pixel of it is a quarter of a percent. */
const COPY = "Doors";
/** What a letter takes at the font's normal width, and the part of that left
 * unpainted on either side of it. */
const LETTER = 24;
const ROOM = { before: 5.5, after: 3.5 };
/** The width its designer narrowed the text to. */
const DRAWN = 82.25;

/** A letter the font's file is without, so the next font in line draws it. */
let lacks = "";

/** A canvas that draws every letter as a block. `noise`: one that answers
 * with noise when it is read, as a browser set to resist fingerprinting's. */
function canvas(noise = false) {
  const ctx = {
    font: "",
    canvas: { width: 0, height: 0 },
    measureText: (line: string) => ({
      width: line.length * LETTER + (line === lacks && ctx.font.endsWith("monospace") ? 9 : 0),
    }),
    fillText: vi.fn(),
    getImageData(_x: number, _y: number, width: number, height: number) {
      const data = new Uint8ClampedArray(width * height * 4);
      const [, at] = ctx.fillText.mock.lastCall as [string, number, number];
      const [from, to] = [at + ROOM.before, at + LETTER - ROOM.after];
      for (let x = 0; x < width; x += 1) {
        const covered = Math.max(0, Math.min(to, x + 1) - Math.max(from, x));
        for (let y = 0; y < height; y += 1) {
          data[(y * width + x) * 4 + 3] = 255 * (noise ? ((x * 7 + y * 13) % 11) / 10 : covered);
        }
      }
      return { data, width, height };
    },
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as unknown as null);
}

let webfonts: ReturnType<typeof stubWebfonts>;
beforeEach(() => {
  lacks = "";
  webfonts = stubWebfonts();
  page("75% 100%");
});
afterEach(() => vi.restoreAllMocks());

/** A page that has the font, every letter of it, at these widths. It is what
 * measures a narrow width, and draws one it lacks with what it has, a hair off
 * the canvas. */
function page(stretch: string) {
  const file = { weight: "600", style: "normal", stretch } as FontFace;
  vi.mocked(document.fonts.load).mockResolvedValue([file]);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    const percent = stretch === "100%" ? 99.9 : parseFloat(this.style.fontStretch);
    return new DOMRect(0, 0, (this.textContent!.length * LETTER * percent) / 100, 0);
  });
}

/** One line in a layer wider than its words, so only its ink tells, or in one
 * that hugs them. */
async function land(fontFamily: string, percent: number, copy = COPY, hugs = false) {
  const long = copy.length * LETTER;
  const ink = ((long - ROOM.before - ROOM.after) * percent) / 100;
  const width = hugs ? Math.ceil((long * percent) / 100) : 640;
  const field = {
    id: "f1",
    sourceNodeId: "1:2",
    type: "text",
    placeholder: copy,
    fontFamily,
    fontWeight: 600,
    fontSizePx: 40,
    lineHeight: 1.2,
  } as TemplateField;
  const layer = {
    id: "1:2",
    type: "TEXT",
    absoluteBoundingBox: { x: 0, y: 0, width, height: 48 },
    absoluteRenderBounds: { x: 4, y: 8, width: ink, height: 32 },
    style: { textAutoResize: hugs ? "WIDTH_AND_HEIGHT" : "HEIGHT", textAlignHorizontal: "LEFT" },
    lines: { count: 1 },
  };
  const landing = matchDrawnWidths([field], layer, null);
  await vi.waitFor(() => webfonts.land(fontFamily)).catch(() => {});
  return (await landing)[0].fontStretch;
}

it("finds a width by the ink of its first and last letters", async () => {
  canvas();
  expect(await land("Bricolage Grotesque", DRAWN)).toBe("82.25%");
  expect(await land("Bricolage Grotesque", 100)).toBeUndefined();
});

it("leaves text alone when the narrow files never came", async () => {
  canvas();
  page("100%");
  // Rounding puts it a little off the normal width, and the page draws every
  // width as near.
  expect(await land("Archivo", 99, "Doors open at six", true)).toBeUndefined();
  expect(await land("Archivo", DRAWN)).toBeUndefined();
});

it("leaves text alone when the font's file is without one of its letters", async () => {
  canvas();
  lacks = "\u{142}";
  expect(await land("Fredoka", DRAWN, "Do\u{142}ors")).toBeUndefined();
  expect(await land("Cabin", DRAWN)).toBe("82.25%");
});

it("leaves text alone in a browser that won't say where the ink is", async () => {
  canvas(true);
  // Long enough to fit some width of the font with noise on either side.
  expect(await land("Open Sans", 100, "Doors open at six")).toBeUndefined();
  expect(await land("Open Sans", DRAWN, "Doors open at six")).toBeUndefined();
});
