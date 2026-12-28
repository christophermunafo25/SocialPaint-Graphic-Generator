import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { LayoutGroup } from "@/lib/types";
import { groupChildRef } from "@/lib/types";
import type { GroupRect } from "@/lib/render/layout";
import { GroupInspector } from "./GroupInspector";

const stack = (over: Partial<LayoutGroup> = {}): LayoutGroup => ({
  id: "g",
  name: "Person",
  mode: "stack",
  direction: "vertical",
  gap: 16,
  anchor: "start",
  align: "center",
  x: 72,
  y: 400,
  crossSize: 936,
  children: ["name", "role"],
  ...over,
});

const drawn = (r: Partial<GroupRect> = {}): Map<string, GroupRect> =>
  new Map([["g", { x: 72, y: 400, width: 936, height: 180, overflows: false, ...r }]]);

function setup(
  group: LayoutGroup,
  opts: { parent?: LayoutGroup; rects?: Map<string, GroupRect> } = {},
) {
  const props = {
    onChange: vi.fn(),
    onGroupsChange: vi.fn(),
    onFlowChange: vi.fn(),
    onUngroup: vi.fn(),
    onDelete: vi.fn(),
  };
  render(
    <GroupInspector group={group} rects={opts.rects ?? drawn()} parent={opts.parent} {...props} />,
  );
  return props;
}

const commit = (name: string, value: string) => {
  const input = screen.getByRole("textbox", { name });
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value } });
  fireEvent.keyDown(input, { key: "Enter" });
};

describe("GroupInspector's Auto layout", () => {
  it("shows a stack's flow, sizes, cell, gap and padding", () => {
    setup(stack({ padding: { top: 24, right: 32, bottom: 24, left: 32 } }));
    const panel = within(screen.getByRole("region", { name: "Auto layout" }));
    expect(panel.getByRole("button", { name: "Vertical" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(panel.getByRole("button", { name: "Wrap" }).getAttribute("aria-pressed")).toBe("false");
    // Fixed across shows its length alone; the main axis hugs.
    expect((panel.getByRole("textbox", { name: "Width" }) as HTMLInputElement).value).toBe("936");
    const height = panel.getByRole("textbox", { name: "Height" });
    expect((height as HTMLInputElement).value).toBe("180");
    expect(height.closest(".sp-numfield")?.textContent).toContain("Hug");
    expect(panel.getByRole("radio", { name: "Top center" }).getAttribute("aria-checked")).toBe(
      "true",
    );
    expect(
      (panel.getByRole("textbox", { name: "Gap between items" }) as HTMLInputElement).value,
    ).toBe("16");
    expect(
      (panel.getByRole("textbox", { name: "Horizontal padding" }) as HTMLInputElement).value,
    ).toBe("32");
    expect(panel.getByRole("switch", { name: "Clip content" })).toBeTruthy();
  });

  it("puts X and Y on the frame's top left corner, and moves the stack by the difference", () => {
    // Anchored at its centre, the stack's y is the frame's middle.
    const props = setup(stack({ anchor: "center", y: 490 }));
    expect((screen.getByRole("textbox", { name: "Y position" }) as HTMLInputElement).value).toBe(
      "400",
    );
    commit("Y position", "420");
    expect(props.onChange).toHaveBeenCalledWith({ y: 510 });
  });

  it("leaves X and Y to the stack a stack sits in", () => {
    setup(stack(), { parent: stack({ id: "p", children: [groupChildRef("g")] }) });
    expect((screen.getByRole("textbox", { name: "X position" }) as HTMLInputElement).disabled).toBe(
      true,
    );
  });

  it("hands Flow to the builder", async () => {
    const props = setup(stack());
    await userEvent.click(screen.getByRole("button", { name: "Horizontal" }));
    expect(props.onFlowChange).toHaveBeenCalledWith("horizontal");
    await userEvent.click(screen.getByRole("button", { name: "Freeform" }));
    expect(props.onFlowChange).toHaveBeenCalledWith("free");
  });

  it("shows only Flow for a plain group", () => {
    setup(stack({ mode: "free" }));
    const panel = within(screen.getByRole("region", { name: "Auto layout" }));
    expect(panel.getByRole("button", { name: "Freeform" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(panel.queryByText("Resizing")).toBeNull();
    expect(panel.queryByRole("button", { name: "Wrap" })).toBeNull();
  });

  it("picks a cell without moving the frame, and moves with the arrows", () => {
    const props = setup(stack());
    fireEvent.click(screen.getByRole("radio", { name: "Center" }));
    expect(props.onChange).toHaveBeenLastCalledWith({
      anchor: "center",
      align: "center",
      x: 72,
      y: 490,
      crossSize: 936,
    });
    fireEvent.keyDown(screen.getByRole("radio", { name: "Top center" }), { key: "ArrowRight" });
    expect(props.onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ anchor: "start", align: "end" }),
    );
  });

  it("turns Wrap on at the length the stack has, and asks for a gap between lines", () => {
    const props = setup(stack({ direction: "horizontal" }), {
      rects: drawn({ width: 640, height: 80 }),
    });
    fireEvent.click(screen.getByRole("button", { name: "Wrap" }));
    expect(props.onChange).toHaveBeenCalledWith({ wrap: true, mainSize: 640 });
  });

  it("keeps a stack inside a stack a stack", () => {
    setup(stack(), { parent: stack({ id: "outer", children: [groupChildRef("g")] }) });
    expect(screen.getByRole("button", { name: "Freeform" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("button", { name: "Horizontal" })).toHaveProperty("disabled", false);
  });

  it("takes a negative gap, as Figma does", () => {
    const props = setup(stack({ wrap: true, mainSize: 600 }));
    commit("Gap between items", "-8");
    commit("Gap between lines", "-13");
    expect(props.onChange).toHaveBeenCalledWith({ gap: -8 });
    expect(props.onChange).toHaveBeenCalledWith({ lineGap: -13 });
  });

  it("shrinks text to fit a fixed frame", () => {
    setup(stack({ mainSize: 300 }));
    expect(screen.getByRole("switch", { name: "Shrink text to fit the frame" })).toBeTruthy();
  });

  it("drops Shrink text to fit while the stack wraps, and shows the gap between lines", () => {
    setup(stack({ wrap: true, mainSize: 600, lineGap: 10 }));
    expect(screen.queryByRole("switch", { name: "Shrink text to fit the canvas" })).toBeNull();
    expect(
      (screen.getByRole("textbox", { name: "Gap between lines" }) as HTMLInputElement).value,
    ).toBe("10");
  });

  it("fixes a side at a typed length, through the groups", () => {
    const props = setup(stack({ hugCross: true }));
    commit("Width", "500");
    const [update] = props.onGroupsChange.mock.calls[0];
    const [next] = update([stack({ hugCross: true })]);
    expect(next.crossSize).toBe(500);
    expect(next.hugCross).toBeUndefined();
  });

  it("offers Fill only across the stack it sits in", async () => {
    const parent = stack({ id: "p", children: [groupChildRef("g")] });
    setup(stack({ direction: "horizontal" }), { parent });
    await userEvent.click(screen.getByRole("button", { name: "Horizontal resizing" }));
    expect(await screen.findByRole("menuitem", { name: "Fill container" })).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(screen.getByRole("button", { name: "Vertical resizing" }));
    expect(await screen.findByRole("menuitem", { name: "Hug contents" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "Fill container" })).toBeNull();
  });

  it("splits padding into each side, and writes one side at a time", () => {
    const props = setup(stack({ padding: { top: 8, right: 8, bottom: 8, left: 8 } }));
    fireEvent.click(screen.getByRole("button", { name: "Padding on each side" }));
    expect(screen.queryByRole("textbox", { name: "Horizontal padding" })).toBeNull();
    commit("Left padding", "20");
    expect(props.onChange).toHaveBeenCalledWith({
      padding: { top: 8, right: 8, bottom: 8, left: 20 },
    });
  });

  it("shows uneven sides on their own from the start", () => {
    setup(stack({ padding: { top: 0, right: 0, bottom: 12, left: 0 } }));
    expect(screen.getByRole("textbox", { name: "Bottom padding" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Padding on each side" }).getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("turns Clip content on and off", () => {
    const props = setup(stack());
    fireEvent.click(screen.getByRole("switch", { name: "Clip content" }));
    expect(props.onChange).toHaveBeenCalledWith({ clip: true });
  });
});
