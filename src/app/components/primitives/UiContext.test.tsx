import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { describe, expect, it } from "vitest";
import { Select as InspectorSelect } from "../builder/InspectorSelect";
import { Menu, MenuItem, RowContextMenu, RowMenu } from "./Menu";
import { Select } from "./Select";
import { UiContextProvider, type UiContextName } from "./UiContext";

const GROUPS = [{ items: [{ label: "Rename", onSelect: () => {} }] }];
const OPTIONS = [
  { value: "moss", label: "Moss" },
  { value: "lime", label: "Lime" },
];
const key = () => userEvent.keyboard("{Enter}");

/** Each surface that opens over the page: how to draw it, and how to open it. */
const SURFACES: Array<{
  name: string;
  role: "menu" | "listbox";
  element: React.ReactElement;
  show(): Promise<unknown> | unknown;
}> = [
  {
    name: "Menu",
    role: "menu",
    element: (
      <Menu trigger={<button>Add</button>}>
        <MenuItem>Shadow</MenuItem>
      </Menu>
    ),
    show: () => {
      screen.getByRole("button", { name: "Add" }).focus();
      return key();
    },
  },
  {
    name: "RowMenu",
    role: "menu",
    element: <RowMenu label="More actions" groups={GROUPS} />,
    show: () => {
      screen.getByRole("button", { name: "More actions" }).focus();
      return key();
    },
  },
  {
    name: "RowContextMenu",
    role: "menu",
    element: (
      <RowContextMenu label="More actions" groups={GROUPS}>
        <div>Row</div>
      </RowContextMenu>
    ),
    show: () => fireEvent.contextMenu(screen.getByText("Row")),
  },
  {
    name: "Select",
    role: "listbox",
    element: <Select ariaLabel="Look" value="moss" options={OPTIONS} onSelect={() => {}} />,
    show: () => userEvent.click(screen.getByRole("combobox", { name: "Look" })),
  },
  {
    name: "InspectorSelect",
    role: "listbox",
    element: (
      <InspectorSelect
        id="weight"
        ariaLabel="Weight"
        value="moss"
        options={OPTIONS}
        onSelect={() => {}}
      />
    ),
    show: () => userEvent.click(screen.getByRole("combobox", { name: "Weight" })),
  },
];

describe("The editor's context on what opens over it (J74)", () => {
  const open = async (context: UiContextName, s: (typeof SURFACES)[number]) => {
    render(<UiContextProvider value={context}>{s.element}</UiContextProvider>);
    await s.show();
    return (await screen.findByRole(s.role)).getAttribute("data-context");
  };
  it.each(SURFACES)("$name carries it in the editor", async (s) => {
    expect(await open("editor", s)).toBe("editor");
  });
  it.each(SURFACES)("$name carries none in the app", async (s) => {
    expect(await open("app", s)).toBeNull();
  });
});
