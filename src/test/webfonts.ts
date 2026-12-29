import { act } from "@testing-library/react";
import { vi } from "vitest";

/** Web fonts that land when the test says so. `document.fonts.ready` has
 * already resolved, as the document's own fonts have by the time a template
 * opens, and the css2 stylesheets the app asks for are held here instead of
 * fetched. Undo it with `vi.restoreAllMocks()`.
 *
 * fonts.ts remembers what it has asked for, so each test needs a family of
 * its own. */
export function stubWebfonts() {
  const fonts = Object.assign(new EventTarget(), {
    ready: Promise.resolve(),
    load: vi.fn(async () => []),
    check: () => true,
    forEach: () => {},
  });
  Object.defineProperty(document, "fonts", { configurable: true, value: fonts });

  const sheets: HTMLLinkElement[] = [];
  const append = document.head.appendChild.bind(document.head);
  vi.spyOn(document.head, "appendChild").mockImplementation(<T extends Node>(node: T): T => {
    if (!(node instanceof HTMLLinkElement)) return append(node);
    sheets.push(node);
    return node;
  });

  return {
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
  };
}
