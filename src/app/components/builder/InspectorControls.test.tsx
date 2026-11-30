import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type { LayoutGroup } from "@/lib/types";
import { GroupInspector } from "./GroupInspector";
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
    expect(heading.classList.contains("t-mono-eyebrow")).toBe(true);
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

  it("names a group's Position once, in its heading, with Size labelled under it", () => {
    const group: LayoutGroup = {
      id: "g1",
      name: "Stack",
      mode: "stack",
      direction: "vertical",
      gap: 16,
      anchor: "start",
      align: "start",
      x: 40,
      y: 80,
      crossSize: 400,
      children: [],
    };
    render(
      <GroupInspector
        group={group}
        onChange={vi.fn()}
        onModeChange={vi.fn()}
        onUngroup={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    const position = within(screen.getByRole("region", { name: "Position" }));
    expect(position.getAllByText("Position")).toHaveLength(1);
    expect(position.getByLabelText("X position")).toBeTruthy();
    expect(position.getByText("Size").classList.contains("t-label-xs")).toBe(true);
  });
});
