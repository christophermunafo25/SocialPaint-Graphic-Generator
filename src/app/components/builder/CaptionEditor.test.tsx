import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { TemplateField } from "@/lib/types";
import { CaptionEditor } from "./CaptionEditor";

const field = (f: Partial<TemplateField>): TemplateField =>
  ({ x: 0, y: 0, width: 100, height: 40, type: "text", ...f }) as TemplateField;

describe("CaptionEditor on a joined line", () => {
  const fields = [
    field({ id: "f1", label: "Name", fieldKey: "name" }),
    field({
      id: "f2",
      label: "Source",
      fieldKey: "source",
      entries: [
        { key: "source_2", label: "Source" },
        { key: "period", label: "Period" },
      ],
    }),
  ];

  it("offers the whole line by its entries' names, then each entry", async () => {
    const onChange = vi.fn();
    render(<CaptionEditor value="" fields={fields} onChange={onChange} />);
    const chips = screen.getAllByRole("button", { name: /^Insert / });
    expect(chips.map((c) => c.getAttribute("aria-label"))).toEqual([
      "Insert Name",
      "Insert Source and Period",
      "Insert Source",
      "Insert Period",
    ]);
    await userEvent.click(chips[1]);
    expect(onChange).toHaveBeenLastCalledWith("{source}");
    await userEvent.click(chips[2]);
    expect(onChange).toHaveBeenLastCalledWith("{source_2}");
  });
});
