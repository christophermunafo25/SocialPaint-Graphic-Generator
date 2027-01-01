import React, { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Route } from "../../router";
import { Menu, MenuItem, Select } from "../primitives";
import { Sheet } from "./Sheet";
import { TouchList, TouchRow } from "./TouchRow";
import { barNameFor, phoneChromeFor } from "./phoneChrome";

const realMatchMedia = window.matchMedia;

/** A phone-wide window with a coarse pointer, or the desktop. */
function stubViewport(kind: "phone-touch" | "desktop") {
  window.matchMedia = ((query: string) => ({
    matches:
      kind === "phone-touch" && (query.includes("max-width") || query.includes("pointer: coarse")),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    onchange: null,
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

afterEach(() => {
  window.matchMedia = realMatchMedia;
});

describe("TouchRow", () => {
  it("shows its label and value and acts on a tap", async () => {
    const onClick = vi.fn();
    render(
      <TouchList framed>
        <TouchRow label="Headline" value="I'll be there" onClick={onClick} />
      </TouchList>,
    );
    const row = screen.getByRole("button", { name: /Headline/ });
    expect(row.textContent).toContain("be there");
    await userEvent.click(row);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("leaves an empty value out", () => {
    const { container } = render(<TouchRow label="Name" value="" />);
    expect(container.querySelector(".sp-touch-row__value")).toBeNull();
  });
});

describe("Sheet", () => {
  function Harness() {
    const [open, setOpen] = useState(true);
    return (
      <Sheet open={open} onOpenChange={setOpen} title="Headline" kind="field">
        <p>Body</p>
      </Sheet>
    );
  }

  it("is a titled dialog that Close shuts", async () => {
    render(<Harness />);
    expect(screen.getByRole("dialog", { name: "Headline" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("phoneChromeFor", () => {
  it("makes Library and Generate roots and a chat a pushed screen", () => {
    expect(phoneChromeFor({ name: "portal" }, "portal")).toMatchObject({ kind: "root" });
    expect(phoneChromeFor({ name: "generate" }, "generate")).toMatchObject({ kind: "root" });
    expect(phoneChromeFor({ name: "generate", threadId: "t1" } as never, "generate")).toMatchObject(
      { kind: "pushed", back: { name: "generate" } },
    );
  });

  it("makes every destination in the menu drawer a root, with no Back", () => {
    for (const route of [
      { name: "adminTemplates" },
      { name: "brandStudio" },
      { name: "dashboard" },
    ] as const) {
      const spec = phoneChromeFor(route as never, route.name);
      expect(spec?.kind).toBe("root");
      expect(spec?.back).toBeUndefined();
    }
  });

  it("titles a template open below 1024 Quick edit, back to its hub", () => {
    expect(phoneChromeFor({ name: "builder", templateId: "t1" } as never, "builder")).toMatchObject(
      {
        kind: "pushed",
        title: "Quick edit",
        back: { name: "templateHub", templateId: "t1" },
      },
    );
  });

  it("pushes a Settings section from the Settings list", () => {
    expect(phoneChromeFor({ name: "settings", section: "people" }, "settings")).toMatchObject({
      kind: "pushed",
      title: "People",
      back: { name: "settings" },
    });
    const list = phoneChromeFor({ name: "settings" }, "settings");
    expect(list).toMatchObject({ kind: "root", title: "Settings" });
    expect(list?.back).toBeUndefined();
  });
});

describe("barNameFor", () => {
  const nameOf = (route: Route, screen: Route["name"] = route.name) => {
    const name = barNameFor(route, screen);
    return name && [name.parent?.title, name.title];
  };

  it("names a page under the screen its Back opens (J81)", () => {
    expect(nameOf({ name: "portal" })).toEqual([undefined, "Library"]);
    expect(nameOf({ name: "template", templateId: "t1" })).toEqual(["Library", "Template"]);
    expect(nameOf({ name: "bulk", templateId: "t1" })).toEqual(["Template", "Bulk fill"]);
    expect(nameOf({ name: "generate", threadId: "c1" })).toEqual(["Generate", "Chat"]);
    expect(nameOf({ name: "generateHistory" })).toEqual(["Generate", "History"]);
    expect(nameOf({ name: "newTemplate" })).toEqual(["Create templates", "New template"]);
    expect(nameOf({ name: "templateHub", templateId: "t1" })).toEqual([
      "Create templates",
      "Template",
    ]);
    expect(nameOf({ name: "brandStudio", category: "colors" })).toEqual(["Brand Studio", "Colors"]);
    expect(nameOf({ name: "dashboard" })).toEqual([undefined, "Insights"]);
  });

  it("calls the editor Create templates until its own bar is up", () => {
    expect(nameOf({ name: "builder", templateId: "t1" })).toEqual([undefined, "Create templates"]);
    expect(nameOf({ name: "builder", templateId: null })).toEqual([undefined, "Create templates"]);
  });

  it("goes by the screen a member is shown, and knows no screen outside the shell", () => {
    expect(nameOf({ name: "dashboard" }, "portal")).toEqual([undefined, "Library"]);
    expect(nameOf({ name: "devUi" })).toBeNull();
  });
});

describe("Menu and Select on a phone with touch", () => {
  it("opens a Menu as a Sheet of its items", async () => {
    stubViewport("phone-touch");
    const onSelect = vi.fn();
    render(
      <Menu aria-label="Date range" trigger={<button type="button">Last 30 days</button>}>
        <MenuItem onSelect={onSelect}>Last 7 days</MenuItem>
        <MenuItem selected onSelect={() => {}}>
          Last 30 days
        </MenuItem>
      </Menu>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Last 30 days" }));
    const sheet = screen.getByRole("dialog", { name: "Date range" });
    expect(sheet).toBeTruthy();
    await userEvent.click(screen.getByText("Last 7 days"));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("opens a Select as a Sheet and picks a value", async () => {
    stubViewport("phone-touch");
    const onSelect = vi.fn();
    render(
      <Select
        ariaLabel="Format"
        value="png"
        options={[
          { value: "png", label: "PNG" },
          { value: "jpg", label: "JPG" },
        ]}
        onSelect={onSelect}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /Format|PNG/ }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    await userEvent.click(screen.getByText("JPG"));
    expect(onSelect).toHaveBeenCalledWith("jpg");
  });

  it("keeps the popover on the desktop", async () => {
    stubViewport("desktop");
    render(
      <Menu aria-label="Date range" trigger={<button type="button">Open</button>}>
        <MenuItem onSelect={() => {}}>Last 7 days</MenuItem>
      </Menu>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("menu")).toBeTruthy();
  });
});
