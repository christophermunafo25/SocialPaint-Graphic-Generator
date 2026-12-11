import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const navigate = vi.fn();
let routeName = "dashboard";
vi.mock("../router", () => ({
  useRouter: () => ({ route: { name: routeName }, navigate }),
}));
const setCompany = vi.fn(async () => undefined);
let role: "admin" | "member" = "admin";
let companyCount = 2;
const COMPANIES = [
  { id: "c1", name: "Example", website: "example.com/about" },
  { id: "c2", name: "Second Studio" },
];
vi.mock("@/lib/auth/AuthContext", () => ({
  useAuth: () => ({
    role,
    isDevAuth: false,
    user: { email: "jo.doe@example.com" },
    company: COMPANIES[0],
    companies: COMPANIES.slice(0, companyCount),
    setCompany,
  }),
}));
vi.mock("@/lib/colorScheme", () => ({
  useColorScheme: () => ({ resolved: "light", setScheme: () => {} }),
}));
let collapsed = false;
const setSidebarCollapsed = vi.fn();
vi.mock("./layout/ChromeContext", () => ({
  useChrome: () => ({ sidebarCollapsed: collapsed, setSidebarCollapsed }),
}));

import { Sidebar } from "./Sidebar";

describe("Sidebar", () => {
  beforeEach(() => {
    navigate.mockClear();
    collapsed = false;
    routeName = "dashboard";
    role = "admin";
    companyCount = 2;
    setCompany.mockClear();
    // The desktop rail: the window is wider than 1023.
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
  });

  it("puts the theme toggle beside Collapse in the open header", () => {
    render(<Sidebar />);
    const toggle = screen.getByRole("button", { name: "Switch to dark mode" });
    const collapse = screen.getByRole("button", { name: "Collapse sidebar" });
    expect(toggle.parentElement).toBe(collapse.parentElement);
    // Both are Ghost Small, with no fill or edge at rest (CJ, 2026-11-25).
    expect(toggle.getAttribute("data-variant")).toBe("ghost");
    expect(collapse.getAttribute("data-variant")).toBe("ghost");
    expect(screen.getByRole("button", { name: "SocialPaint home" })).toBeTruthy();
  });

  it("shows the account's name and role beside Settings when open", () => {
    render(<Sidebar />);
    expect(screen.getByText("Jo Doe")).toBeTruthy();
    expect(screen.getByText("Admin")).toBeTruthy();
    const settings = screen.getByRole("button", { name: "Settings" });
    expect(settings.getAttribute("data-variant")).toBe("ghost");
    fireEvent.click(settings);
    expect(navigate).toHaveBeenCalledWith({ name: "settings" });
  });

  it("collapsed, draws the mark as the home link above Expand and makes the avatar the Settings button", () => {
    collapsed = true;
    routeName = "settings";
    render(<Sidebar />);
    const expand = screen.getByRole("button", { name: "Expand sidebar" });
    expect(expand.getAttribute("data-variant")).toBe("ghost");
    expect(screen.queryByRole("button", { name: "Switch to dark mode" })).toBeNull();
    const home = screen.getByRole("button", { name: "SocialPaint home" });
    expect(home.compareDocumentPosition(expand) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(home);
    expect(navigate).toHaveBeenCalledWith({ name: "adminTemplates" });
    expect(screen.queryByText("Jo Doe")).toBeNull();
    const settings = screen.getByRole("button", { name: "Settings" });
    expect(settings.getAttribute("aria-current")).toBe("page");
    expect(settings.querySelector(".ui-avatar")).not.toBeNull();
    fireEvent.click(settings);
    expect(navigate).toHaveBeenCalledWith({ name: "settings" });
  });

  it("keeps every area in the nav, open and collapsed", () => {
    const names = ["Brand Templates", "Generate", "Creator", "Brand Studio", "Insights"];
    const { unmount } = render(<Sidebar />);
    for (const name of names) expect(screen.getByRole("button", { name })).toBeTruthy();
    unmount();
    collapsed = true;
    render(<Sidebar />);
    for (const name of names) expect(screen.getByRole("button", { name })).toBeTruthy();
  });

  it("groups Creator, Brand Studio and Insights under the Studio label, in the frame's order", () => {
    render(<Sidebar />);
    const nav = screen.getByRole("navigation", { name: "Primary" });
    const names = within(nav)
      .getAllByRole("button")
      .map((el) => el.textContent);
    expect(names).toEqual(["Brand Templates", "Generate", "Creator", "Brand Studio", "Insights"]);
    const group = within(nav).getByRole("group", { name: "Studio" });
    expect(
      within(group)
        .getAllByRole("button")
        .map((el) => el.textContent),
    ).toEqual(["Creator", "Brand Studio", "Insights"]);
  });

  it("shows the workspace name alone on the switcher", () => {
    render(<Sidebar />);
    const switcher = screen.getByRole("button", { name: "Workspace: Example" });
    expect(switcher.textContent).toBe("Example");
    expect(switcher.getAttribute("aria-haspopup")).toBe("menu");
    expect(switcher.querySelector(".sp-brand-lockup-mark")).toBeNull();
  });

  it("switches to another workspace from the menu, and leaves the current one alone", async () => {
    render(<Sidebar />);
    await userEvent.click(screen.getByRole("button", { name: "Workspace: Example" }));
    const current = await screen.findByRole("menuitem", { name: /Example/ });
    expect(current.textContent).toContain("Current");
    await userEvent.click(current);
    expect(setCompany).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Workspace: Example" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Second Studio" }));
    expect(setCompany).toHaveBeenCalledWith("c2");
  });

  it("opens the workspace section of Settings from the menu", async () => {
    render(<Sidebar />);
    await userEvent.click(screen.getByRole("button", { name: "Workspace: Example" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Workspace settings" }));
    expect(navigate).toHaveBeenCalledWith({ name: "settings", section: "workspace" });
  });

  it("offers no Workspace settings to a member who could not open that section", async () => {
    role = "member";
    companyCount = 1;
    render(<Sidebar />);
    await userEvent.click(screen.getByRole("button", { name: "Workspace: Example" }));
    await screen.findByRole("menuitem", { name: /Example/ });
    expect(screen.queryByRole("menuitem", { name: "Workspace settings" })).toBeNull();
  });
});
