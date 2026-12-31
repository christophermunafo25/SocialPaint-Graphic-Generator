import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React, { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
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

afterEach(() => vi.restoreAllMocks());

describe("revealFocused", () => {
  const row = () =>
    render(
      <div onFocus={revealFocused}>
        <button type="button">First</button>
        <button type="button">Last</button>
      </div>,
    );

  it("brings in a control the keyboard lands on", () => {
    const seen = watchScrolls();
    row();
    const last = screen.getByRole("button", { name: "Last" });
    vi.spyOn(last, "matches").mockImplementation((s) => s === ":focus-visible");
    last.focus();
    expect(seen).toEqual([{ text: "Last", options: { block: "nearest", inline: "nearest" } }]);
  });

  it("leaves the row still under a pointer's press", () => {
    const seen = watchScrolls();
    row();
    const last = screen.getByRole("button", { name: "Last" });
    vi.spyOn(last, "matches").mockReturnValue(false);
    last.focus();
    expect(document.activeElement).toBe(last);
    expect(seen).toEqual([]);
  });
});

describe("revealCard", () => {
  it("brings in the whole card when the keyboard lands on its name", () => {
    const seen = watchScrolls();
    render(
      <article onFocus={revealCard}>
        <button type="button">Spring sale</button> edited today
      </article>,
    );
    const name = screen.getByRole("button", { name: "Spring sale" });
    const keyboard = vi.spyOn(name, "matches").mockReturnValue(false);
    name.focus();
    expect(seen).toEqual([]);
    name.blur();
    keyboard.mockImplementation((s) => s === ":focus-visible");
    name.focus();
    expect(seen.map((s) => s.text)).toEqual(["Spring sale edited today"]);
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
