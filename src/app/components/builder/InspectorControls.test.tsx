import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { LayoutGroup } from "@/lib/types";
import { GroupInspector } from "./GroupInspector";
import { InspectorSection, NumericField, PropertyRow, SwitchRow } from "./InspectorControls";

// The inspector's label styles (D19 a): sections in Compact/Section, the
// fields under them in Compact/Field label, and a switch's name in
// Compact/Row label.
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

// A stack's width changes under the field when the stack's font lands.
describe("A number field whose number moves while it has the focus", () => {
  function focused(value: number) {
    const onCommit = vi.fn();
    const field = (now: number) => (
      <NumericField ariaLabel="Width" value={now} onCommit={onCommit} />
    );
    const { rerender } = render(field(value));
    const input = screen.getByRole<HTMLInputElement>("textbox", { name: "Width" });
    fireEvent.focus(input);
    return { input, onCommit, moveTo: (now: number) => rerender(field(now)) };
  }

  it.each<[string, (input: HTMLInputElement) => void]>([
    ["left", (input) => fireEvent.blur(input)],
    ["confirmed with Enter", (input) => fireEvent.keyDown(input, { key: "Enter" })],
  ])("saves nothing when it is %s without typing", (_how, leave) => {
    const { input, onCommit, moveTo } = focused(176);
    moveTo(248);
    leave(input);
    expect(onCommit).not.toHaveBeenCalled();
    expect(input.value).toBe("248");
  });

  it("steps from where the number is now, and saves nothing more after that", () => {
    const { input, onCommit, moveTo } = focused(176);
    moveTo(248);
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(onCommit.mock.calls).toEqual([[249]]);
    moveTo(249);
    moveTo(310);
    fireEvent.blur(input);
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it("saves what was typed", () => {
    const { input, onCommit, moveTo } = focused(176);
    fireEvent.change(input, { target: { value: "300" } });
    moveTo(248);
    expect(input.value).toBe("300");
    fireEvent.blur(input);
    expect(onCommit.mock.calls).toEqual([[300]]);
  });
});
