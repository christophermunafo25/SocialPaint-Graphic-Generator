import { act } from "@testing-library/react";
import { vi } from "vitest";

/** Web fonts that land when the test says so. `document.fonts.ready` has
 * already resolved, as the document's own fonts have by the time a template
 * opens, and the css2 stylesheets the app asks for are held here instead of
 * fetched. `vi.restoreAllMocks()` lets stylesheets into the page again;
 * `document.fonts` stays the stand-in until the next stub.
 *
 * fonts.ts remembers what it has asked for, so each test needs a family of
 * its own. */
export function stubWebfonts() {
  const files: FontFace[] = [];
  const fonts = Object.assign(new EventTarget(), {
    ready: Promise.resolve(),
    load: vi.fn(async (_font: string): Promise<FontFace[]> => []),
    check: () => true,
    forEach: (each: (file: FontFace) => void) => files.forEach(each),
  });
  Object.defineProperty(document, "fonts", { configurable: true, value: fonts });
  const listen = vi.spyOn(fonts, "addEventListener");
  const unlisten = vi.spyOn(fonts, "removeEventListener");

  const sheets: HTMLLinkElement[] = [];
  const append = document.head.appendChild.bind(document.head);
  vi.spyOn(document.head, "appendChild").mockImplementation(<T extends Node>(node: T): T => {
    if (!(node instanceof HTMLLinkElement)) return append(node);
    sheets.push(node);
    return node;
  });

  return {
    /** The css2 addresses asked for so far. */
    asked: () => sheets.map((l) => l.href),
    /** The font strings waited for so far. */
    waited: () => fonts.load.mock.calls.map(([font]) => font as string),
    /** A stylesheet names a font file. Hands back what loads it. */
    declare(file: Partial<FontFace>) {
      const load = vi.fn(async () => declared);
      const declared = {
        weight: "400",
        style: "normal",
        stretch: "normal",
        unicodeRange: "U+0-10FFFF",
        ...file,
        load,
      } as unknown as FontFace;
      files.push(declared);
      return load;
    },
    /** Every stylesheet asked for so far for this family arrives, and with
     * it the faces. */
    async land(family: string) {
      const asked = sheets.filter((l) => l.href.includes(`family=${family.replace(/ /g, "+")}:`));
      if (asked.length === 0) throw new Error(`Nothing asked for ${family}`);
      await act(async () => {
        for (const sheet of asked) sheet.dispatchEvent(new Event("load"));
      });
    },
    /** A face nobody was waiting for finishes loading. */
    async finishLoading() {
      await act(async () => {
        fonts.dispatchEvent(new Event("loadingdone"));
      });
    },
    /** How many listeners the page has on its fonts now. */
    listeners: () => listen.mock.calls.length - unlisten.mock.calls.length,
  };
}
