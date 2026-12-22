import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { TemplateField } from "@/lib/types";
import { EntriesSection } from "./EntriesSection";

const role: TemplateField = {
  id: "f-role",
  label: "Role",
  fieldKey: "role",
  type: "text",
  x: 0,
  y: 0,
  width: 936,
  height: 52,
};

const joined: TemplateField = {
  ...role,
  entries: [
    { key: "title", label: "Title" },
    { key: "organization", label: "Organization", optional: true },
  ],
};

describe("EntriesSection", () => {
  it("offers Add entries on a field that takes one value", async () => {
    const onChange = vi.fn();
    render(<EntriesSection field={role} allFields={[role]} onChange={onChange} />);
    expect(screen.queryByRole("group", { name: "Entry 1" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Add entries" }));
    expect(onChange).toHaveBeenCalledWith({
      entries: [
        { key: "role_2", label: "Role" },
        { key: "entry_2", label: "Entry 2" },
      ],
      placeholder: undefined,
    });
  });

  it("lists each entry with its name, placeholder and Required", () => {
    render(<EntriesSection field={joined} allFields={[joined]} onChange={() => {}} />);
    const first = within(screen.getByRole("group", { name: "Entry 1" }));
    expect((first.getByRole("textbox", { name: "Entry 1 name" }) as HTMLInputElement).value).toBe(
      "Title",
    );
    expect((first.getByRole("switch", { name: "Required" }) as HTMLInputElement).checked).toBe(
      true,
    );
    const second = within(screen.getByRole("group", { name: "Entry 2" }));
    expect((second.getByRole("switch", { name: "Required" }) as HTMLInputElement).checked).toBe(
      false,
    );
    expect(screen.getByRole("button", { name: "Remove entries" })).toBeTruthy();
  });

  it("hides each entry's Required while the field is optional", () => {
    const optional = { ...joined, optional: true };
    render(<EntriesSection field={optional} allFields={[optional]} onChange={() => {}} />);
    expect(screen.queryByRole("switch", { name: "Required" })).toBeNull();
  });

  it("renames an entry when its name is committed, and its key follows", async () => {
    const onChange = vi.fn();
    render(<EntriesSection field={joined} allFields={[joined]} onChange={onChange} />);
    const name = screen.getByRole("textbox", { name: "Entry 2 name" });
    await userEvent.clear(name);
    await userEvent.type(name, "Company");
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledWith({
      entries: [
        { key: "title", label: "Title" },
        { key: "company", label: "Company", optional: true },
      ],
    });
  });
});
