import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const navigate = vi.fn();
let routeName = "dashboard";
vi.mock("../router", () => ({
  useRouter: () => ({ route: { name: routeName }, navigate }),
}));
const setCompany = vi.fn(async () => undefined);
const COMPANIES = [
  { id: "c1", name: "Example", website: "example.com/about" },
  { id: "c2", name: "Second Studio" },
];
vi.mock("@/lib/auth/AuthContext", () => ({
  useAuth: () => ({
    role: "admin",
    user: { email: "jo.doe@example.com" },
    company: COMPANIES[0],
    companies: COMPANIES,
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

  it("labels the Studio group before Creator, in the frame's order", () => {
    render(<Sidebar />);
    const nav = screen.getByRole("navigation", { name: "Primary" });
    const text = Array.from(nav.children).map((el) => el.textContent);
    expect(text).toEqual([
      "Brand Templates",
      "Generate",
      "Studio",
      "Creator",
      "Brand Studio",
      "Insights",
    ]);
  });

  it("shows the workspace and its domain on the switcher", () => {
    render(<Sidebar />);
    const switcher = screen.getByRole("button", { name: "Workspace: Example" });
    expect(switcher.textContent).toContain("example.com");
    expect(switcher.textContent).not.toContain("/about");
    expect(switcher.getAttribute("aria-haspopup")).toBe("menu");
  });
});
