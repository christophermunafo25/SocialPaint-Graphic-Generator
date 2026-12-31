import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React, { useState } from "react";
import { createPortal } from "react-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { trackInputModality } from "./inputModality";
import { revealCard, revealFocused } from "./revealFocused";
import { SegmentedControl } from "./Toggles";

/** Which elements were scrolled to, and how. */
function watchScrolls() {
  const seen: Array<{ text: string; options: unknown }> = [];
  vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (
    this: Element,
    options?: boolean | ScrollIntoViewOptions,
  ) {
    seen.push({ text: this.textContent ?? "", options });
  });
  return seen;
}

// `:focus-visible` is true of whatever has the focus here, a pointer's press
// included, as it is in a browser once a menu opens. How the member last
// acted is what tells the two apart.
beforeEach(() => trackInputModality());
afterEach(() => vi.restoreAllMocks());

const nearest = { block: "nearest", inline: "nearest" };

describe("revealFocused", () => {
  const row = () =>
    render(
      <div onFocus={revealFocused}>
        <button type="button">First</button>
        <button type="button">Last</button>
      </div>,
    );

  it("brings in each control the keyboard lands on", async () => {
    const seen = watchScrolls();
    row();
    await userEvent.tab();
    await userEvent.tab();
    expect(document.activeElement?.textContent).toBe("Last");
    expect(seen).toEqual([
      { text: "First", options: nearest },
      { text: "Last", options: nearest },
    ]);
  });

  it("leaves the row still under a pointer's press", async () => {
    const seen = watchScrolls();
    row();
    await userEvent.click(screen.getByRole("button", { name: "Last" }));
    expect(document.activeElement?.textContent).toBe("Last");
    expect(document.activeElement?.matches(":focus-visible")).toBe(true);
    expect(seen).toEqual([]);
  });
});

describe("revealCard", () => {
  /** A card whose menu is drawn in the page's body, as every menu is. */
  const card = () =>
    render(
      <article onFocus={revealCard}>
        <button type="button">Spring sale</button> edited today
        {createPortal(<button type="button">Delete</button>, document.body)}
      </article>,
    );

  it("brings in the whole card when the keyboard lands on its name", async () => {
    const seen = watchScrolls();
    card();
    await userEvent.tab();
    expect(seen).toEqual([{ text: "Spring sale edited today", options: nearest }]);
  });

  it("stays put when the focus goes to its menu, however it got there", async () => {
    const seen = watchScrolls();
    card();
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(document.activeElement?.textContent).toBe("Delete");
    expect(seen).toEqual([]);
    screen.getByRole("button", { name: "Delete" }).blur();
    await userEvent.keyboard("{Enter}");
    screen.getByRole("button", { name: "Delete" }).focus();
    expect(document.activeElement?.textContent).toBe("Delete");
    expect(seen).toEqual([]);
  });
});

describe("useRovingSelect", () => {
  it("brings the item the arrows move to into view", async () => {
    function Sizes() {
      const [id, setId] = useState("social");
      return (
        <SegmentedControl
          aria-label="Size"
          options={[
            { id: "social", label: "Social" },
            { id: "email", label: "Email" },
          ]}
          selectedId={id}
          onSelect={setId}
        />
      );
    }
    const seen = watchScrolls();
    render(<Sizes />);
    screen.getByRole("radio", { name: "Social" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement?.textContent).toBe("Email");
    expect(seen).toEqual([{ text: "Email", options: { block: "nearest", inline: "nearest" } }]);
  });
});
