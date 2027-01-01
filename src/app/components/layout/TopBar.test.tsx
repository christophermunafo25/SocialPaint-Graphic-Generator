import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ColorSchemeProvider } from "@/lib/colorScheme";
import { BarNameProvider, type BarName } from "../mobile/phoneChrome";
import { PageHeader } from "../primitives";
import { ChromeProvider } from "./ChromeContext";
import { TopBar } from "./TopBar";

const navigate = vi.hoisted(() => vi.fn());
vi.mock("../../router", () => ({
  useRouter: () => ({ route: { name: "portal" }, navigate }),
  routeToUrl: () => "/templates",
}));

// Node's own localStorage global shadows the DOM's here, so what a person
// chose is kept in an in-memory one.
const kept = new Map<string, string>();
const storage = {
  getItem: (k: string) => kept.get(k) ?? null,
  setItem: (k: string, v: string) => void kept.set(k, v),
  removeItem: (k: string) => void kept.delete(k),
};

/** What the window answers for each media query it is asked about. */
let matching: string[] = [];
const listeners = new Set<() => void>();
function setMatching(next: string[]) {
  matching = next;
  act(() => listeners.forEach((l) => l()));
}

beforeEach(() => {
  kept.clear();
  navigate.mockClear();
  matching = [];
  vi.stubGlobal("localStorage", storage);
  Object.defineProperty(window, "localStorage", { value: storage, configurable: true });
  window.matchMedia = ((query: string) => ({
    get matches() {
      return matching.some((m) => query.includes(m));
    },
    media: query,
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  })) as unknown as typeof window.matchMedia;
});
afterEach(() => {
  listeners.clear();
  vi.unstubAllGlobals();
});

/** The bar as the shell draws it. */
const inShell = (bar: React.ReactNode, name: BarName | null = { title: "Library" }) =>
  render(
    <ColorSchemeProvider>
      <ChromeProvider>
        <BarNameProvider value={name}>{bar}</BarNameProvider>
      </ChromeProvider>
    </ColorSchemeProvider>,
  );

describe("TopBar", () => {
  it("names a page that draws no header, under the screen Back opens (J81)", async () => {
    inShell(<TopBar />, {
      title: "Template",
      parent: { title: "Library", route: { name: "portal" } },
    });
    expect(screen.getByRole("heading", { level: 1, name: "Template" })).toBeTruthy();
    await userEvent.click(screen.getByRole("link", { name: "Library" }));
    expect(navigate).toHaveBeenCalledWith({ name: "portal" });
  });

  it("takes the page's own header over the address's name", () => {
    inShell(<TopBar header={<PageHeader title="Hiring post" />} />);
    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual(["Hiring post"]);
  });

  it("holds Expand only while the sidebar is closed, before the name", async () => {
    kept.set("sp-sidebar-collapsed", "1");
    inShell(<TopBar />);
    const expand = screen.getByRole("button", { name: "Expand sidebar" });
    expect(expand.getAttribute("aria-expanded")).toBe("false");
    const heading = screen.getByRole("heading", { name: "Library" });
    expect(expand.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await userEvent.click(expand);
    expect(screen.queryByRole("button", { name: "Expand sidebar" })).toBeNull();
    expect(kept.get("sp-sidebar-collapsed")).toBe("0");
  });

  it("leaves the focus alone when a page loads with the sidebar closed", () => {
    kept.set("sp-sidebar-collapsed", "1");
    inShell(<TopBar />);
    expect(document.activeElement).toBe(document.body);
  });

  it("draws only a page's own header below 1024, where the Phone header names it", () => {
    // With the sidebar left closed, so Expand would be here on a desktop.
    kept.set("sp-sidebar-collapsed", "1");
    matching = ["max-width"];
    const { container } = inShell(<TopBar />);
    expect(container.firstChild).toBeNull();
    inShell(<TopBar header={<PageHeader title="Hiring post" />} />);
    expect(screen.getByRole("heading", { name: "Hiring post" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Expand sidebar" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Switch to/ })).toBeNull();
  });

  it("draws nothing for a page with no header outside the shell", () => {
    const { container } = render(<TopBar />);
    expect(container.firstChild).toBeNull();
  });
});

describe("the theme switch", () => {
  const lit = () =>
    [...document.querySelectorAll(".sp-theme-switch__half")].map((h) => h.hasAttribute("data-lit"));

  it("sets the other theme at once, keeps it, and names what a press does (D59, J82)", async () => {
    kept.set("sp-color-scheme", "light");
    inShell(<TopBar />);
    expect(lit()).toEqual([true, false]);
    await userEvent.click(screen.getByRole("button", { name: "Switch to dark mode" }));
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(kept.get("sp-color-scheme")).toBe("dark");
    expect(lit()).toEqual([false, true]);
    await userEvent.click(screen.getByRole("button", { name: "Switch to light mode" }));
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(kept.get("sp-color-scheme")).toBe("light");
  });

  it("starts from the computer's theme on System, and follows it", () => {
    matching = ["prefers-color-scheme: dark"];
    inShell(<TopBar />);
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeTruthy();
    setMatching([]);
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeTruthy();
    expect(kept.has("sp-color-scheme")).toBe(false);
  });
});
