import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DetailsPanel, type DetailsCaption } from "./DetailsPanel";

function panel(caption: Partial<DetailsCaption> = {}) {
  return render(
    <DetailsPanel
      title="Details"
      caption={{ value: "Meet Acme Pro.", onChange: () => {}, ...caption }}
      footer={null}
    />,
  );
}

describe("DetailsPanel, Caption", () => {
  it("carries one copy control, Copy in the label row (D19 b)", () => {
    panel();
    expect(screen.getByRole("button", { name: "Copy" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copy caption" })).toBeNull();
    // The Text Area keeps no room for a button it no longer has.
    expect(screen.getByLabelText("Caption").hasAttribute("data-copy")).toBe(false);
  });

  it("copies the caption from the label row and says so for a moment", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    panel();
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(writeText).toHaveBeenCalledWith("Meet Acme Pro.");
    expect(await screen.findByRole("button", { name: "Copied" })).toBeTruthy();
    writeText.mockRestore();
  });

  it("keeps the in-field button for a generated caption (the template chat)", () => {
    panel({ copyInField: true });
    expect(screen.getByRole("button", { name: "Copy" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copy caption" })).toBeTruthy();
  });

  it("offers no in-field button on an empty generated caption", () => {
    panel({ copyInField: true, value: "  " });
    expect(screen.queryByRole("button", { name: "Copy caption" })).toBeNull();
  });
});
