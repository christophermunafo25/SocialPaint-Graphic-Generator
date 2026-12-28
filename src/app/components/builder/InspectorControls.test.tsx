import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import type { LayoutGroup } from "@/lib/types";
import { GroupInspector } from "./GroupInspector";
import { InspectorSection, PropertyRow, SwitchRow } from "./InspectorControls";

// One label style for the inspector's fields (D19 a): sections in
// Label/XS, and every field label under them in Label/XS, a switch's
// name included.
describe("Inspector labels", () => {
  it("heads a section in Compact/Section and labels its fields in Compact/Field label", () => {
    render(
      <InspectorSection id="layout" title="Layout">
        <PropertyRow label="Rotation">
          <input aria-label="Rotation" />
        </PropertyRow>
      </InspectorSection>,
    );
    const heading = screen.getByRole("heading", { name: "Layout" });
    expect(heading.classList.contains("t-compact-section")).toBe(true);
    const label = screen.getByText("Rotation");
    expect(label.classList.contains("t-compact-field-label")).toBe(true);
  });

  it("names a switch in Compact/Row label too", () => {
    render(<SwitchRow label="Auto layout" checked={false} onChange={() => {}} />);
    const name = screen.getByText("Auto layout");
    expect(name.classList.contains("t-compact-row-label")).toBe(true);
    expect(name.classList.contains("t-label-s")).toBe(false);
    expect(screen.getByRole("switch", { name: "Auto layout" })).toBeTruthy();
  });

  it("names a group's Position once, in its heading, with Resizing labelled under Auto layout", () => {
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
        rects={new Map()}
        onChange={vi.fn()}
        onGroupsChange={vi.fn()}
        onFlowChange={vi.fn()}
        onUngroup={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    const position = within(screen.getByRole("region", { name: "Position" }));
    expect(position.getAllByText("Position")).toHaveLength(1);
    expect(position.getByLabelText("X position")).toBeTruthy();
    const autoLayout = within(screen.getByRole("region", { name: "Auto layout" }));
    expect(autoLayout.getByText("Resizing").classList.contains("t-compact-field-label")).toBe(true);
  });
});
