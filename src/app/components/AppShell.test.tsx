import { render, screen } from "@testing-library/react";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Route } from "../router";

// The screens are real, the address is the test's.
let route: Route = { name: "generateHistory" };
vi.mock("../router", async (original) => ({
  ...(await original<typeof import("../router")>()),
  useRouter: () => ({ route, navigate: () => {} }),
}));
let role: "admin" | "member" = "admin";
vi.mock("@/lib/auth/AuthContext", () => ({ useAuth: () => ({ role }) }));
vi.mock("./Sidebar", () => ({ Sidebar: () => null, NavDrawer: () => null }));

import { AppShell } from "./AppShell";
import { TopBar } from "./layout/TopBar";

let narrow = false;
beforeEach(() => {
  route = { name: "generateHistory" };
  role = "admin";
  narrow = false;
  window.matchMedia = ((query: string) => ({
    matches: narrow && query.includes("max-width"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});

/** A page that draws no header of its own, as one still loading does. */
const shell = () =>
  render(
    <AppShell>
      <TopBar />
    </AppShell>,
  );

describe("AppShell", () => {
  it("names a page's top bar from its address, under the page Back opens (J81)", () => {
    const { container } = shell();
    const bar = container.querySelector<HTMLElement>(".sp-bar")!;
    expect(bar.querySelector("h1")?.textContent).toBe("History");
    expect(screen.getByRole("link", { name: "Generate" })).toBeTruthy();
  });

  it("goes by the screen that shows: a member at an admin's address is in the Library", () => {
    route = { name: "adminTemplates" };
    role = "member";
    shell();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Library");
  });

  it("calls the editor Create templates until the editor's own bar is up", () => {
    route = { name: "builder", templateId: "t1" };
    shell();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Create templates");
  });

  it("leaves the name to the Phone header below 1024", () => {
    narrow = true;
    const { container } = shell();
    expect(container.querySelector(".sp-bar")).toBeNull();
    expect(screen.getAllByRole("heading").map((h) => h.textContent)).toEqual(["History"]);
  });
});
