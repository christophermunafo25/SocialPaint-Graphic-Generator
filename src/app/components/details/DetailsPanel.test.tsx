import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { TemplateField } from "@/lib/types";
import { DetailField, DetailsPanel, type DetailsCaption } from "./DetailsPanel";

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

describe("DetailField, a photo", () => {
  const photo: TemplateField = {
    id: "p",
    label: "Headshot",
    fieldKey: "headshot",
    type: "image",
    x: 0,
    y: 0,
    width: 400,
    height: 400,
  };
  const zone = (uploadSize?: "lg") => {
    const { unmount } = render(
      <DetailField
        field={photo}
        value=""
        onChange={() => {}}
        edited={false}
        uploadSize={uploadSize}
      />,
    );
    const button = screen.getByRole("button", { name: "Headshot: Add a headshot" });
    const size = [
      button.getAttribute("data-size"),
      button.parentElement?.getAttribute("data-size"),
    ];
    unmount();
    return size;
  };

  it("is one row in the panel, and a drop zone only where Large is asked for", () => {
    expect(zone()).toEqual([null, null]);
    expect(zone("lg")).toEqual(["lg", "lg"]);
  });
});

describe("DetailsPanel, the Fill panel", () => {
  it("picks a variation by its numbered Color dot and keeps Download in the form", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <DetailsPanel
        title="Details"
        titleHidden
        footerInFlow
        look={{
          options: [
            { id: "a", label: "Variation 1", color: "white" },
            { id: "b", label: "Variation 2", color: "black" },
          ],
          selectedId: "a",
          onSelect,
        }}
        caption={{
          value: "Meet Chef.",
          onChange: () => {},
          runs: [
            { text: "Meet ", fromField: false },
            { text: "Chef", fromField: true },
            { text: ".", fromField: false },
          ],
        }}
        footer={<button type="button">Download</button>}
      />,
    );
    // The title still names the region.
    expect(screen.getByRole("region", { name: "Details" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Variation 1" }).getAttribute("aria-checked")).toBe(
      "true",
    );
    await user.click(screen.getByRole("radio", { name: "Variation 2" }));
    expect(onSelect).toHaveBeenCalledWith("b");
    // Download is the form's last item, and the caption stays the labelled control.
    const form = screen.getByLabelText("Caption").closest("form");
    expect(form?.lastElementChild?.textContent).toBe("Download");
  });

  it("moves between Color dots with the arrows, one tab stop for the group", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <DetailsPanel
        title="Details"
        titleHidden
        look={{
          options: [
            { id: "a", label: "Variation 1", color: "white" },
            { id: "b", label: "Variation 2", color: "black" },
          ],
          selectedId: "a",
          onSelect,
        }}
        footer={null}
      />,
    );
    const first = screen.getByRole("radio", { name: "Variation 1" });
    expect(first.getAttribute("tabindex")).toBe("0");
    expect(screen.getByRole("radio", { name: "Variation 2" }).getAttribute("tabindex")).toBe("-1");
    first.focus();
    await user.keyboard("{ArrowRight}");
    expect(onSelect).toHaveBeenCalledWith("b");
  });

  it("keeps the caption focused while typing stops it following the fields", async () => {
    const user = userEvent.setup();
    function Harness() {
      const [value, setValue] = React.useState<string | null>(null);
      return (
        <DetailsPanel
          title="Details"
          caption={{
            value: value ?? "Meet Chef.",
            onChange: setValue,
            runs: value === null ? [{ text: "Meet Chef.", fromField: false }] : null,
          }}
          footer={null}
        />
      );
    }
    render(<Harness />);
    const area = screen.getByLabelText("Caption") as HTMLTextAreaElement;
    await user.click(area);
    await user.keyboard("{End} Hi");
    const now = screen.getByLabelText("Caption") as HTMLTextAreaElement;
    expect(now).toBe(area);
    expect(document.activeElement).toBe(area);
    expect(area.value).toBe("Meet Chef. Hi");
  });
});
