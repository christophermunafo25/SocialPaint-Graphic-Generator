import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import type { TemplateField } from "@/lib/types";
import { FillPicker } from "./FillPicker";

vi.mock("../../router", () => ({
  useRouter: () => ({ route: { name: "builder" }, navigate: vi.fn() }),
}));

const field = {
  id: "canvas-background",
  label: "Background",
  type: "shape",
  fieldKey: "canvas_background",
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  colorHex: "#ffffff",
} as TemplateField;

function Picker({ onClose }: { onClose(): void }) {
  const anchor = React.useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={anchor}>Background color</button>
      <FillPicker
        anchorRef={anchor}
        field={field}
        kit={null}
        companyId={undefined}
        locked={false}
        solidOnly
        onChange={() => {}}
        onClose={onClose}
      />
    </>
  );
}

/** The picker on a color the builder can change under it, as undo does. */
function held(colorHex: string) {
  const now = { colorHex, set: (_: string) => {} };
  function Host() {
    const anchor = React.useRef<HTMLButtonElement>(null);
    const [hex, setHex] = React.useState(colorHex);
    now.colorHex = hex;
    now.set = setHex;
    return (
      <>
        <button ref={anchor}>Fill</button>
        <FillPicker
          anchorRef={anchor}
          field={{ ...field, colorHex: hex }}
          kit={null}
          companyId={undefined}
          locked={false}
          onChange={(patch) => patch.colorHex && setHex(patch.colorHex)}
          onClose={() => {}}
        />
      </>
    );
  }
  render(<Host />);
  return now;
}

const setOpacity = async (to: string) => {
  const opacity = screen.getByRole("textbox", { name: "Color opacity" });
  await userEvent.clear(opacity);
  await userEvent.type(opacity, `${to}{Enter}`);
  return opacity;
};

describe("FillPicker", () => {
  it("shows the color an undo and a redo bring back", async () => {
    const now = held("#3D7BFF");
    const opacity = await setOpacity("50");
    expect(now.colorHex).toBe("#3D7BFF80");
    act(() => now.set("#3D7BFF"));
    expect(opacity).toHaveProperty("value", "100");
    act(() => now.set("#3D7BFF80"));
    expect(opacity).toHaveProperty("value", "50");
  });

  // A gray has no hue to read back from its hex.
  it("keeps the hue it was given while the color is a gray", async () => {
    const now = held("#808080");
    const hue = screen.getByRole("slider", { name: "Hue" });
    hue.getBoundingClientRect = () => new DOMRect(0, 0, 360, 12);
    hue.setPointerCapture = () => {};
    hue.releasePointerCapture = () => {};
    fireEvent.pointerDown(hue, { clientX: 200 });
    fireEvent.pointerUp(hue, { clientX: 200 });
    expect(hue.getAttribute("aria-valuenow")).toBe("200");
    await setOpacity("50");
    expect(now.colorHex).toBe("#80808080");
    expect(hue.getAttribute("aria-valuenow")).toBe("200");
  });

  it("Escape in the open format menu closes the menu, not the picker", async () => {
    const onClose = vi.fn();
    render(<Picker onClose={onClose} />);
    const format = screen.getByRole("combobox", { name: "Color format" });
    await userEvent.click(format);
    expect(screen.getByRole("listbox")).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(format);
    expect(screen.getByRole("dialog", { name: "Fill picker" })).toBeTruthy();
  });

  it("Escape anywhere else closes the picker", async () => {
    const onClose = vi.fn();
    render(<Picker onClose={onClose} />);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
