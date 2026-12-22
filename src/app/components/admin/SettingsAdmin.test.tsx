import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const navigate = vi.hoisted(() => vi.fn());
vi.mock("../../router", () => ({
  useRouter: () => ({ route: { name: "settings" }, navigate }),
  routeToUrl: () => "/settings",
}));
vi.mock("@/lib/auth/AuthContext", () => ({
  useAuth: () => ({ role: "admin", companies: [{ id: "c1" }], isDevAuth: false }),
}));
const viewport = vi.hoisted(() => ({ narrow: true }));
vi.mock("@/lib/viewport", async (orig) => ({
  ...(await orig<typeof import("@/lib/viewport")>()),
  useNarrowViewport: () => viewport.narrow,
}));
for (const name of [
  "Account",
  "Advanced",
  "Integrations",
  "Sharing",
  "People",
  "Usage",
  "Workspace",
]) {
  vi.doMock(`./settings/${name}Section`, () => ({
    [`${name}Section`]: () => <p>{`${name} section`}</p>,
  }));
}

const { SettingsAdmin } = await import("./SettingsAdmin");

beforeEach(() => {
  vi.clearAllMocks();
  viewport.narrow = true;
});

describe("SettingsAdmin below 1024", () => {
  it("lists the sections at /settings and pushes the one tapped", async () => {
    render(<SettingsAdmin />);
    const people = screen.getByRole("button", { name: /People/ });
    expect(screen.queryByText("Workspace section")).toBeNull();
    expect(navigate).not.toHaveBeenCalled();
    await userEvent.click(people);
    expect(navigate).toHaveBeenCalledWith({ name: "settings", section: "people" });
  });

  it("shows a section on its own, without the rail", () => {
    render(<SettingsAdmin section="people" />);
    expect(screen.getByText("People section")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Workspace/ })).toBeNull();
  });

  it("opens Workspace at /settings on the desktop", () => {
    viewport.narrow = false;
    render(<SettingsAdmin />);
    expect(navigate).toHaveBeenCalledWith(
      { name: "settings", section: "workspace" },
      { replace: true },
    );
  });
});
