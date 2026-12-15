import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React, { useState } from "react";
import { describe, expect, it } from "vitest";
import { OptionCheckboxGroup, OptionRadioGroup } from "./OptionTile";

function Sizes() {
  const [value, setValue] = useState<string>("s");
  return (
    <OptionRadioGroup
      aria-label="Team size"
      layout="chips"
      options={[
        { value: "s", label: "Just me" },
        { value: "m", label: "2 to 10" },
        { value: "l", label: "11 to 50" },
      ]}
      value={value}
      onChange={setValue}
    />
  );
}

describe("option groups as chips", () => {
  it("is a radio group of chips with no aria-pressed, the arrows moving the choice", async () => {
    render(<Sizes />);
    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(3);
    expect(radios[0].getAttribute("aria-checked")).toBe("true");
    for (const r of radios) expect(r.hasAttribute("aria-pressed")).toBe(false);
    expect(radios[0].classList.contains("ui-chip")).toBe(true);
    radios[0].focus();
    await userEvent.keyboard("{ArrowRight}");
    const next = screen.getByRole("radio", { name: "2 to 10" });
    expect(document.activeElement).toBe(next);
    expect(next.getAttribute("aria-checked")).toBe("true");
  });

  it("draws a platform option as a Platform chip", () => {
    render(
      <OptionCheckboxGroup
        aria-label="Where do you post the most?"
        layout="chips"
        options={[{ value: "linkedin", label: "LinkedIn", platform: "linkedin" }]}
        values={["linkedin"]}
        onChange={() => undefined}
      />,
    );
    const box = screen.getByRole("checkbox", { name: "LinkedIn" });
    expect(box.classList.contains("ui-platform-chip")).toBe(true);
    expect(box.getAttribute("aria-checked")).toBe("true");
    expect(box.hasAttribute("aria-pressed")).toBe(false);
  });
});
