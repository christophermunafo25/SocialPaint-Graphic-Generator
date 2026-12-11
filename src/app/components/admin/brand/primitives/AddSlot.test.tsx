import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AddSlot } from "./AddSlot";

describe("AddSlot", () => {
  it("is named by its label alone, with Label/M on the label's own element", () => {
    const onClick = vi.fn();
    render(<AddSlot label="Add color" onClick={onClick} />);
    const button = screen.getByRole("button", { name: "Add color" });
    // A trim needs a block: the text style sits on the label's own span,
    // not on the row that also holds the plus.
    const text = screen.getByText("Add color");
    expect(text.className).toBe("t-label-m");
    expect(text.parentElement?.querySelector("svg")).toBeTruthy();
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("a file slot opens a picker named by its label and passes the files on", () => {
    const onFiles = vi.fn();
    render(<AddSlot label="Add logo" detail="SVG or PNG" onFiles={onFiles} />);
    const input = screen.getByLabelText("Add logo") as HTMLInputElement;
    expect(input.type).toBe("file");
    const file = new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" });
    fireEvent.change(input, { target: { files: [file] } });
    expect(onFiles).toHaveBeenCalledWith([file]);
  });
});
