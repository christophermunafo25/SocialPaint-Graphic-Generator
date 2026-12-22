import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  BuildingIcon,
  GenerateIcon,
  ImageIcon,
  MoreIcon,
  PenIcon,
  PlusIcon,
  TrashIcon,
} from "@/app/components/icons";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IconButton } from "./IconButton";
import { Menu, MenuDivider, MenuItem, MenuLabel } from "./Menu";
import { Avatar, NavItem, SettingsRailItem } from "./Navigation";
import { Toast, Tooltip } from "./Overlays";

describe("NavItem and SettingsRailItem", () => {
  it("mark the page showing with aria-current", () => {
    render(
      <>
        <NavItem icon={GenerateIcon} selected>
          Generate
        </NavItem>
        <SettingsRailItem icon={BuildingIcon}>Workspace</SettingsRailItem>
      </>,
    );
    expect(screen.getByRole("button", { name: "Generate" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(screen.getByRole("button", { name: "Workspace" }).hasAttribute("aria-current")).toBe(
      false,
    );
  });
});

describe("NavItem's icon", () => {
  it("is 18 at the navigation stroke, hidden from assistive tech", () => {
    const { container } = render(<NavItem icon={GenerateIcon}>Generate</NavItem>);
    const svg = container.querySelector("svg");
    expect(svg?.getAttribute("width")).toBe("18");
    expect(svg?.querySelector("[stroke-width]")?.getAttribute("stroke-width")).toBe("1.5");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
  });

  it("SettingsRailItem with an address is a real link", () => {
    render(
      <SettingsRailItem icon={BuildingIcon} href="/settings/workspace" selected>
        Workspace
      </SettingsRailItem>,
    );
    const link = screen.getByRole("link", { name: "Workspace" });
    expect(link.getAttribute("href")).toBe("/settings/workspace");
    expect(link.getAttribute("aria-current")).toBe("page");
  });
});

describe("NavItem without its label", () => {
  it("is named by its label and shows the icon alone", () => {
    render(
      <NavItem icon={GenerateIcon} showLabel={false}>
        Generate
      </NavItem>,
    );
    const item = screen.getByRole("button", { name: "Generate" });
    expect(item.textContent).toBe("");
    expect(item.dataset.iconOnly).toBe("true");
  });
});

describe("Avatar", () => {
  it("is decorative unless it carries a label", () => {
    const { container } = render(<Avatar initials="AS" />);
    expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
    render(<Avatar initials="AS" label="Acme Studios" />);
    expect(screen.getByRole("img", { name: "Acme Studios" })).toBeTruthy();
  });

  it("lays a photo over the initials and drops it if it fails", () => {
    const { container } = render(<Avatar initials="JL" photo="https://x.test/jl.jpg" size="xl" />);
    const avatar = container.firstElementChild as HTMLElement;
    const img = avatar.querySelector("img")!;
    expect(img.getAttribute("src")).toBe("https://x.test/jl.jpg");
    expect(avatar.dataset.size).toBe("xl");
    expect(avatar.textContent).toBe("JL");
    fireEvent.error(img);
    expect(avatar.querySelector("img")).toBeNull();
    expect(avatar.dataset.photo).toBeUndefined();
  });
});

describe("Menu", () => {
  it("opens on Enter, moves with the arrows and selects", async () => {
    const onRename = vi.fn();
    const onDelete = vi.fn();
    render(
      <Menu trigger={<IconButton variant="ghost" size="sm" icon={MoreIcon} label="More actions" />}>
        <MenuLabel>Template</MenuLabel>
        <MenuItem icon={PenIcon} onSelect={onRename}>
          Rename
        </MenuItem>
        <MenuDivider />
        <MenuItem icon={TrashIcon} onSelect={onDelete}>
          Delete
        </MenuItem>
      </Menu>,
    );
    const trigger = screen.getByRole("button", { name: "More actions" });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const items = screen.getAllByRole("menuitem");
    expect(items.map((i) => i.textContent)).toEqual(["Rename", "Delete"]);
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement?.textContent).toBe("Delete");
    await userEvent.keyboard("{Enter}");
    expect(onDelete).toHaveBeenCalled();
    expect(onRename).not.toHaveBeenCalled();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("marks the selected item", async () => {
    render(
      <Menu trigger={<IconButton icon={PlusIcon} label="Attach" />}>
        <MenuItem icon={ImageIcon} selected>
          Photo
        </MenuItem>
      </Menu>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Attach" }));
    expect(screen.getByRole("menuitem", { name: "Photo" }).dataset.selected).toBe("true");
  });
});

describe("Tooltip and Toast", () => {
  it("Tooltip reads its label and value", () => {
    render(<Tooltip label="Tue, Sep 8" value="56 exports" />);
    expect(screen.getByRole("tooltip").textContent).toBe("Tue, Sep 856 exports");
  });

  it("Tooltip's value is optional", () => {
    render(<Tooltip label="Attach" />);
    expect(screen.getByRole("tooltip").textContent).toBe("Attach");
  });

  it("Toast is a status with an optional action", async () => {
    const onAction = vi.fn();
    render(<Toast message="Added “Custom 1”" actionLabel="Undo" onAction={onAction} />);
    expect(screen.getByRole("status").textContent).toContain("Added");
    const undo = screen.getByRole("button", { name: "Undo" });
    // The action is a text button in Label/M (9:304).
    expect(undo.className).toContain("ui-toast__action");
    expect(undo.className).toContain("t-label-m");
    await userEvent.click(undo);
    expect(onAction).toHaveBeenCalled();
  });

  it("Toast without an action is the message alone", () => {
    render(<Toast message="Link copied" />);
    expect(screen.getByRole("status").textContent).toBe("Link copied");
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("Tooltip as a control's hint", () => {
  afterEach(() => vi.useRealTimers());

  const hint = (suppressed = false) => (
    <Tooltip label="Attach" suppressed={suppressed}>
      <button type="button">+</button>
    </Tooltip>
  );
  const rest = () =>
    act(() => {
      vi.advanceTimersByTime(500);
    });

  it("is shut until the keyboard rests on the control, then closes on blur", () => {
    vi.useFakeTimers();
    render(hint());
    const button = screen.getByRole("button", { name: "+" });
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.keyDown(window, { key: "Tab" });
    fireEvent.focus(button);
    // Not before the 500 ms delay.
    act(() => {
      vi.advanceTimersByTime(499);
    });
    expect(screen.queryByRole("tooltip")).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByRole("tooltip").textContent).toBe("Attach");
    fireEvent.blur(button);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("does not open on focus that did not come from Tab", () => {
    vi.useFakeTimers();
    render(hint());
    const button = screen.getByRole("button", { name: "+" });
    fireEvent.pointerDown(window);
    fireEvent.focus(button);
    rest();
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("stays shut while suppressed", () => {
    vi.useFakeTimers();
    render(hint(true));
    const button = screen.getByRole("button", { name: "+" });
    fireEvent.keyDown(window, { key: "Tab" });
    fireEvent.focus(button);
    rest();
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});
