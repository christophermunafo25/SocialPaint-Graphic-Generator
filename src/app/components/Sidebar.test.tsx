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
    user: { id: "u1", email: "jo.doe@example.com" },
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

const account = vi.hoisted(() => ({
  getProfile: vi.fn(async () => ({
    name: "Jordan Lee",
    jobRole: null,
    avatar: "data:image/png;base64,AA==" as string | null,
  })),
}));
vi.mock("@/lib/stores", () => ({ stores: { account } }));

import { ProfileProvider } from "@/lib/account/ProfileContext";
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

  it("keeps Collapse in the open header, with no theme toggle", () => {
    render(<Sidebar />);
    const collapse = screen.getByRole("button", { name: "Collapse sidebar" });
    // Ghost Small, with no fill or edge at rest (CJ, 2026-11-25).
    expect(collapse.getAttribute("data-variant")).toBe("ghost");
    // The theme lives in Settings alone (CJ, 2026-12-15).
    expect(screen.queryByRole("button", { name: /Switch to (dark|light) mode/ })).toBeNull();
    expect(screen.getByRole("button", { name: "SocialPaint home" })).toBeTruthy();
  });

  it("shows the name and photo from the profile once it loads", async () => {
    const { container } = render(
      <ProfileProvider>
        <Sidebar />
      </ProfileProvider>,
    );
    expect(await screen.findByText("Jordan Lee")).toBeTruthy();
    expect(screen.queryByText("Jo Doe")).toBeNull();
    const photo = container.querySelector(".sp-shell-account .ui-avatar img");
    expect(photo?.getAttribute("src")).toBe("data:image/png;base64,AA==");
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

  it("collapsed, draws the mark over Expand and no theme toggle", () => {
    collapsed = true;
    routeName = "settings";
    render(<Sidebar />);
    const expand = screen.getByRole("button", { name: "Expand sidebar" });
    expect(expand.getAttribute("data-variant")).toBe("ghost");
    const home = screen.getByRole("button", { name: "SocialPaint home" });
    expect(home.compareDocumentPosition(expand) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(home);
    expect(navigate).toHaveBeenCalledWith({ name: "adminTemplates" });
    expect(screen.queryByText("Jo Doe")).toBeNull();
    const settings = screen.getByRole("button", { name: "Settings" });
    expect(settings.getAttribute("aria-current")).toBe("page");
    expect(screen.queryByRole("button", { name: /Switch to (dark|light) mode/ })).toBeNull();
    const workspace = screen.getByRole("button", { name: "Workspace: Example" });
    expect(workspace.querySelector('.ui-avatar[data-shape="square"]')?.textContent).toBe("EX");
    fireEvent.click(settings);
    expect(navigate).toHaveBeenCalledWith({ name: "settings" });
  });

  it("keeps every area in the nav, open and collapsed", () => {
    const names = ["Library", "Generate", "Create templates", "Brand Studio", "Insights"];
    const { unmount } = render(<Sidebar />);
    for (const name of names) expect(screen.getByRole("button", { name })).toBeTruthy();
    unmount();
    collapsed = true;
    render(<Sidebar />);
    for (const name of names) expect(screen.getByRole("button", { name })).toBeTruthy();
  });

  it("groups Library and Generate under Content, and the admin areas under Studio", () => {
    render(<Sidebar />);
    const nav = screen.getByRole("navigation", { name: "Primary" });
    const names = within(nav)
      .getAllByRole("button")
      .map((el) => el.textContent);
    expect(names).toEqual(["Library", "Generate", "Create templates", "Brand Studio", "Insights"]);
    const group = within(nav).getByRole("group", { name: "Studio" });
    expect(
      within(group)
        .getAllByRole("button")
        .map((el) => el.textContent),
    ).toEqual(["Create templates", "Brand Studio", "Insights"]);
    const content = within(nav).getByRole("group", { name: "Content" });
    expect(
      within(content)
        .getAllByRole("button")
        .map((el) => el.textContent),
    ).toEqual(["Library", "Generate"]);
  });

  it("gives a member the Content items with no group label", () => {
    role = "member";
    render(<Sidebar />);
    const nav = screen.getByRole("navigation", { name: "Primary" });
    expect(within(nav).queryByText("Content")).toBeNull();
    expect(
      within(nav)
        .getAllByRole("button")
        .map((el) => el.textContent),
    ).toEqual(["Library", "Generate"]);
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
