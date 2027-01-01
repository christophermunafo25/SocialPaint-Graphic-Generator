// What an open sheet or dialog does to the page behind it, read from the real
// components, the dialog library's own lock and the real style sheets. Below
// 1024 the page is the document, so a lock that cuts the body to the window's
// height loses the page's place. happy-dom has no layout, so this holds the
// rules and not the pixels: where a page ends up is looked at in a browser.

import React, { useState } from "react";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider, useRouter, type Route } from "@/app/router";
import { Modal, ModalBody } from "../primitives";
import { focusBack } from "../primitives/focusBack";
import { Sheet } from "./Sheet";

/** The window, as the style sheets' media queries see it. */
const resize = (width: number, height: number) =>
  (
    window as unknown as {
      happyDOM: { setViewport(size: { width: number; height: number }): void };
    }
  ).happyDOM.setViewport({ width, height });

/** The two that speak of html and body, in the order index.css loads them:
 * from 1024 the shell's rule wins because it comes second. */
const sheets = [
  ...readFileSync("src/styles/index.css", "utf8").matchAll(/"\.\/((?:socialpaint|shell)\.css)"/g),
].map(([, file]) => {
  const style = document.createElement("style");
  style.textContent = readFileSync(`src/styles/${file}`, "utf8");
  return style;
});
beforeEach(() => document.head.append(...sheets));
afterEach(() => {
  for (const style of sheets) style.remove();
  resize(1024, 768);
});

/** happy-dom keeps `overflow` apart from `overflow-y`, so the later of the two
 * wins only once the shorthand is spelled out, in the library's lock too. */
function spellOutOverflow() {
  for (const style of document.querySelectorAll("style"))
    style.textContent = style.textContent.replace(
      /(?<![\w-])overflow:\s*([\w-]+)(?:\s+([\w-]+))?(\s*!important)?\s*;/g,
      (_, x: string, y = x, important = "") =>
        `overflow-x: ${x}${important}; overflow-y: ${y}${important};`,
    );
}

/** What the window scrolls by, and what that leaves the body. The window takes
 * its overflow from html, and from the body only while html shows all of its
 * own; whichever it takes is then shown in full itself. */
function page() {
  spellOutOverflow();
  const read = (el: Element) => {
    const { overflowX, overflowY } = getComputedStyle(el);
    return { x: overflowX || "visible", y: overflowY || "visible" };
  };
  const html = read(document.documentElement);
  const body = read(document.body);
  const fromBody = html.x === "visible" && html.y === "visible";
  return fromBody ? { window: body, body: { x: "visible", y: "visible" } } : { window: html, body };
}

const OVERLAYS = [
  [
    "sheet",
    <Sheet open onOpenChange={() => {}} title="Sort templates">
      <p>Newest first</p>
    </Sheet>,
  ],
  [
    "dialog",
    <Modal open onOpenChange={() => {}} title="Delete template?">
      <ModalBody>You can't undo this.</ModalBody>
    </Modal>,
  ],
] as const;

describe.each(OVERLAYS)("the page behind an open %s", (_, overlay) => {
  it.each([
    [320, 568],
    [390, 844],
    [844, 390],
    [768, 1024],
    [1023, 768],
  ])("holds still, whole, at %i by %i", (width, height) => {
    resize(width, height);
    const { rerender } = render(<div className="sp-appshell" />);
    // At rest it scrolls down and never sideways.
    expect(page()).toEqual({
      window: { x: "hidden", y: "visible" },
      body: { x: "visible", y: "visible" },
    });
    rerender(<div className="sp-appshell">{overlay}</div>);
    expect(document.body.hasAttribute("data-scroll-locked")).toBe(true);
    expect(page()).toEqual({
      window: { x: "hidden", y: "hidden" },
      body: { x: "visible", y: "visible" },
    });
  });

  // From 1024 the page scrolls inside the frame, under a body that is clipped.
  it.each([
    [1024, 768],
    [1440, 900],
  ])("is as it was at rest at %i by %i", (width, height) => {
    resize(width, height);
    const { rerender } = render(<div className="sp-appshell" />);
    const rest = page();
    expect(rest).toEqual({
      window: { x: "hidden", y: "hidden" },
      body: { x: "clip", y: "clip" },
    });
    rerender(<div className="sp-appshell">{overlay}</div>);
    expect(document.body.hasAttribute("data-scroll-locked")).toBe(true);
    expect(page()).toEqual(rest);
  });
});

describe("going somewhere from inside a sheet", () => {
  /** Every move of the window, with the address it was made at. */
  const moves: string[] = [];
  beforeEach(() => {
    moves.length = 0;
    window.history.replaceState(null, "", "/template-builder");
    vi.spyOn(window, "scrollTo").mockImplementation(((x: number, y: number) => {
      moves.push(`${window.location.pathname} ${x},${y}`);
    }) as typeof window.scrollTo);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    window.history.replaceState(null, "", "/");
  });

  function Go({ to, replace, open = true }: { to: Route; replace?: boolean; open?: boolean }) {
    const { navigate } = useRouter();
    const go = (
      <button type="button" onClick={() => navigate(to, { replace })}>
        Go
      </button>
    );
    if (!open) return go;
    return (
      <Sheet open onOpenChange={() => {}} title="More actions">
        {go}
      </Sheet>
    );
  }
  const press = async (go: React.ReactElement) => {
    render(<RouterProvider>{go}</RouterProvider>);
    await userEvent.click(screen.getByRole("button", { name: "Go" }));
  };

  // After the address has changed, so the page left keeps its place for Back.
  it("opens the next page at its top", async () => {
    await press(<Go to={{ name: "templateHub", templateId: "t1" }} />);
    expect(moves).toEqual(["/template-builder/t1/overview 0,0"]);
  });

  it.each([
    ["a filter", <Go to={{ name: "adminTemplates", status: "draft" }} />],
    ["an address put in place", <Go to={{ name: "builder", templateId: "t1" }} replace />],
    ["a page opened with no sheet", <Go to={{ name: "builder", templateId: "t1" }} open={false} />],
  ])("%s leaves the window where it is", async (_, go) => {
    await press(go);
    expect(window.location.pathname + window.location.search).not.toBe("/template-builder");
    expect(moves).toEqual([]);
  });
});

describe("handing focus back", () => {
  /** Where the control is on the glass of a window 768 tall. */
  const at = (el: HTMLElement, top: number) => {
    el.getBoundingClientRect = () => ({ top, bottom: top + 40 }) as DOMRect;
    return vi.spyOn(el, "focus");
  };

  function OpensSheet() {
    const [open, setOpen] = useState(false);
    return (
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Sort templates"
        trigger={<button type="button">Sort</button>}
      >
        <p>Newest first</p>
      </Sheet>
    );
  }
  function OpensDialog() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Sort
        </button>
        <Modal open={open} onOpenChange={setOpen} title="Sort templates">
          <ModalBody>Newest first</ModalBody>
        </Modal>
      </>
    );
  }

  it.each([
    ["sheet", <OpensSheet />],
    ["dialog", <OpensDialog />],
  ])("a %s doesn't scroll to an opener the window's edge cuts", async (_, opens) => {
    render(opens);
    const opener = screen.getByRole("button", { name: "Sort" });
    const focus = at(opener, 748);
    await userEvent.click(opener);
    expect(screen.getByRole("dialog", { name: "Sort templates" })).toBeTruthy();
    focus.mockClear();
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(document.activeElement).toBe(opener));
    expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
  });

  it.each([
    ["in view", 300, true],
    ["cut by the top", -20, true],
    ["cut by the foot", 748, true],
    ["above the window", -240, false],
    ["below the window", 800, false],
  ])("a control %s", (_, top, preventScroll) => {
    render(<button type="button">New template</button>);
    const focus = at(screen.getByRole("button"), top);
    focusBack(screen.getByRole("button"));
    expect(focus.mock.calls).toEqual([[{ preventScroll }]]);
  });
});
