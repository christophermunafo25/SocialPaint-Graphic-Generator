import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const navigate = vi.fn();
let routeName = "dashboard";
vi.mock("../router", () => ({
  useRouter: () => ({ route: { name: routeName }, navigate }),
  routeToUrl: () => "/templates",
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

const account = vi.hoisted(() => ({
  getProfile: vi.fn(async () => ({
    name: "Jordan Lee",
    jobRole: null,
    avatar: "data:image/png;base64,AA==" as string | null,
  })),
}));
vi.mock("@/lib/stores", () => ({ stores: { account } }));

import { ProfileProvider } from "@/lib/account/ProfileContext";
import { ChromeProvider, useChrome } from "./layout/ChromeContext";
import { TopBar } from "./layout/TopBar";
import { PageHeader } from "./primitives";
import { Sidebar } from "./Sidebar";

// Node's own localStorage global shadows the DOM's here, so whether the
// sidebar was left closed is kept in an in-memory one.
const kept = new Map<string, string>();
const storage = {
  getItem: (k: string) => kept.get(k) ?? null,
  setItem: (k: string, v: string) => void kept.set(k, v),
  removeItem: (k: string) => void kept.delete(k),
};
const leftClosed = () => void kept.set("sp-sidebar-collapsed", "1");

const view = (ui: React.ReactNode = <Sidebar />) => render(<ChromeProvider>{ui}</ChromeProvider>);

describe("Sidebar", () => {
  beforeEach(() => {
    navigate.mockClear();
    kept.clear();
    vi.stubGlobal("localStorage", storage);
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

  afterEach(() => vi.unstubAllGlobals());

  it("holds the logo and Collapse in its header, and no theme switch", async () => {
    view();
    const home = screen.getByRole("button", { name: "SocialPaint home" });
    const collapse = screen.getByRole("button", { name: "Collapse sidebar" });
    expect(home.compareDocumentPosition(collapse) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(collapse.getAttribute("data-variant")).toBe("ghost");
    expect(collapse.getAttribute("aria-expanded")).toBe("true");
    // The switch sits in the top bar (D59).
    expect(screen.queryByRole("button", { name: /Switch to (dark|light) mode/ })).toBeNull();
    await userEvent.click(home);
    expect(navigate).toHaveBeenCalledWith({ name: "adminTemplates" });
  });

  it("shows the name and photo from the profile once it loads", async () => {
    const { container } = view(
      <ProfileProvider>
        <Sidebar />
      </ProfileProvider>,
    );
    expect(await screen.findByText("Jordan Lee")).toBeTruthy();
    expect(screen.queryByText("Jo Doe")).toBeNull();
    const photo = container.querySelector(".sp-shell-account .ui-avatar img");
    expect(photo?.getAttribute("src")).toBe("data:image/png;base64,AA==");
  });

  it("opens Settings from one row that names the person and their role (D60)", async () => {
    view();
    expect(screen.getByText("Jo Doe")).toBeTruthy();
    expect(screen.getByText("Admin")).toBeTruthy();
    const row = screen.getByRole("button", { name: "Jo Doe, Admin, Settings" });
    expect(row.getAttribute("aria-current")).toBeNull();
    await userEvent.click(row);
    expect(navigate).toHaveBeenCalledWith({ name: "settings" });
  });

  it("marks that row as the page while Settings shows, open and closed", () => {
    routeName = "settings";
    const open = view();
    const row = () => screen.getByRole("button", { name: "Jo Doe, Admin, Settings" });
    expect(row().getAttribute("aria-current")).toBe("page");
    expect(row().hasAttribute("data-selected")).toBe(true);
    open.unmount();
    leftClosed();
    view();
    expect(row().getAttribute("aria-current")).toBe("page");
  });

  it("closed, keeps the mark, the workspace's initials and the picture, and no Expand", async () => {
    leftClosed();
    view();
    await userEvent.click(screen.getByRole("button", { name: "SocialPaint home" }));
    expect(navigate).toHaveBeenCalledWith({ name: "adminTemplates" });
    expect(screen.getByRole("button", { name: "Workspace: Example" }).textContent).toBe("EX");
    const person = screen.getByRole("button", { name: "Jo Doe, Admin, Settings" });
    expect(person.textContent).toBe("JO");
    expect(screen.queryByText("Jo Doe")).toBeNull();
    // Expand is the top bar's.
    expect(screen.queryByRole("button", { name: /(Collapse|Expand) sidebar/ })).toBeNull();
  });

  it("hands the focus from Collapse to Expand in the top bar, and back", async () => {
    view(
      <>
        <Sidebar />
        <TopBar header={<PageHeader title="Library" />} />
      </>,
    );
    expect(document.activeElement).toBe(document.body);
    screen.getByRole("button", { name: "Collapse sidebar" }).focus();
    await userEvent.keyboard("{Enter}");
    expect(kept.get("sp-sidebar-collapsed")).toBe("1");
    expect(screen.queryByRole("button", { name: "Collapse sidebar" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Expand sidebar" }));
    await userEvent.keyboard("{Enter}");
    expect(kept.get("sp-sidebar-collapsed")).toBe("0");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Collapse sidebar" }));
  });

  it("gives no focus to an Expand that arrives later, on its own", async () => {
    // A screen with no top bar: the press brings no button to take it.
    const { rerender } = view();
    await userEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    rerender(
      <ChromeProvider>
        <TopBar header={<PageHeader title="Library" />} />
      </ChromeProvider>,
    );
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeTruthy();
    expect(document.activeElement).toBe(document.body);
  });

  it("takes no focus when the editor borrows the sidebar and hands it back", async () => {
    function Borrow() {
      const { overrideSidebarCollapsed } = useChrome();
      return (
        <>
          <button onClick={() => overrideSidebarCollapsed(true)}>Borrow</button>
          <button onClick={() => overrideSidebarCollapsed(false)}>Return</button>
        </>
      );
    }
    view(
      <>
        <Sidebar />
        <TopBar header={<PageHeader title="Library" />} />
        <Borrow />
      </>,
    );
    for (const name of ["Borrow", "Return"]) {
      await userEvent.click(screen.getByRole("button", { name }));
      expect(document.activeElement).toBe(screen.getByRole("button", { name }));
    }
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toBeTruthy();
  });

  it("keeps the same picture on screen as it opens and closes", async () => {
    const { container } = view(
      <ProfileProvider>
        <Sidebar />
        <TopBar header={<PageHeader title="Library" />} />
      </ProfileProvider>,
    );
    await screen.findByText("Jordan Lee");
    const photo = () => container.querySelector(".sp-shell-account .ui-avatar img");
    const before = photo();
    expect(before).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(photo()).toBe(before);
    await userEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(photo()).toBe(before);
  });

  it("keeps every area in the nav, open and closed", () => {
    const names = ["Library", "Generate", "Create templates", "Brand Studio", "Insights"];
    const { unmount } = view();
    for (const name of names) expect(screen.getByRole("button", { name })).toBeTruthy();
    unmount();
    leftClosed();
    view();
    for (const name of names) expect(screen.getByRole("button", { name })).toBeTruthy();
  });

  it("groups Library and Generate as Content, and the admin areas under Studio", () => {
    const { unmount } = view();
    const nav = screen.getByRole("navigation", { name: "Primary" });
    const inGroup = (name: string) =>
      within(within(screen.getByRole("navigation")).getByRole("group", { name }))
        .getAllByRole("button")
        .map((el) => el.getAttribute("aria-label") ?? el.textContent);
    const content = ["Library", "Generate"];
    const studio = ["Create templates", "Brand Studio", "Insights"];
    expect(inGroup("Content")).toEqual(content);
    expect(inGroup("Studio")).toEqual(studio);
    // Only Studio's name is on screen.
    expect(within(nav).getByText("Studio")).toBeTruthy();
    expect(within(nav).queryByText("Content")).toBeNull();
    unmount();
    // Closed, neither is, and both groups keep their names.
    leftClosed();
    view();
    expect(screen.queryByText("Studio")).toBeNull();
    expect(inGroup("Content")).toEqual(content);
    expect(inGroup("Studio")).toEqual(studio);
  });

  it("gives a member the Content items and no Studio", () => {
    role = "member";
    view();
    const nav = screen.getByRole("navigation", { name: "Primary" });
    expect(within(nav).queryByRole("group", { name: "Studio" })).toBeNull();
    expect(
      within(nav)
        .getAllByRole("button")
        .map((el) => el.textContent),
    ).toEqual(["Library", "Generate"]);
  });

  it("shows the workspace name alone on the switcher", () => {
    view();
    const switcher = screen.getByRole("button", { name: "Workspace: Example" });
    expect(switcher.textContent).toBe("Example");
    expect(switcher.getAttribute("aria-haspopup")).toBe("menu");
    expect(switcher.querySelector(".sp-brand-lockup-mark")).toBeNull();
  });

  it("switches to another workspace from the menu, and leaves the current one alone", async () => {
    view();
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
    view();
    await userEvent.click(screen.getByRole("button", { name: "Workspace: Example" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Workspace settings" }));
    expect(navigate).toHaveBeenCalledWith({ name: "settings", section: "workspace" });
  });

  it("offers no Workspace settings to a member who could not open that section", async () => {
    role = "member";
    companyCount = 1;
    view();
    await userEvent.click(screen.getByRole("button", { name: "Workspace: Example" }));
    await screen.findByRole("menuitem", { name: /Example/ });
    expect(screen.queryByRole("menuitem", { name: "Workspace settings" })).toBeNull();
  });
});
