import React from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { InspectorSection, PropertyRow, SwitchRow } from "./InspectorControls";

// One label style for the inspector's fields (D19 a): sections in
// Mono/Eyebrow, and every field label under them in Label/XS, a switch's
// name included.
describe("Inspector labels", () => {
  it("heads a section in Mono/Eyebrow and labels its fields in Label/XS", () => {
    render(
      <InspectorSection id="layout" title="Layout">
        <PropertyRow label="Rotation">
          <input aria-label="Rotation" />
        </PropertyRow>
      </InspectorSection>,
    );
    const heading = screen.getByRole("heading", { name: "Layout" });
    expect(heading.className).toBe("t-mono-eyebrow");
    const label = screen.getByText("Rotation");
    expect(label.classList.contains("t-label-xs")).toBe(true);
  });

  it("names a switch in Label/XS too", () => {
    render(<SwitchRow label="Auto layout" checked={false} onChange={() => {}} />);
    const name = screen.getByText("Auto layout");
    expect(name.classList.contains("t-label-xs")).toBe(true);
    expect(name.classList.contains("t-label-s")).toBe(false);
    expect(screen.getByRole("switch", { name: "Auto layout" })).toBeTruthy();
  });

  it("draws no label for a row that would repeat its section", () => {
    const { container } = render(
      <InspectorSection id="canvas-size" title="Size">
        <PropertyRow>
          <button type="button">1080 × 1080</button>
        </PropertyRow>
      </InspectorSection>,
    );
    expect(container.querySelector(".sp-insp-row__label")).toBeNull();
    expect(screen.getAllByText("Size")).toHaveLength(1);
  });
});
