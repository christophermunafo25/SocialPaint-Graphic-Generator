import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "@/lib/auth/AuthContext";
import type { Company, InsightEvent } from "@/lib/types";
import { trackInputModality } from "../primitives/inputModality";
import { Dashboard } from "./Dashboard";

const stores = vi.hoisted(() => ({
  templates: { listAll: vi.fn() },
  usage: { getInsightEvents: vi.fn(), getPublicLinkUsage: vi.fn() },
  people: { list: vi.fn() },
  publicLinks: { listAll: vi.fn() },
}));
vi.mock("@/lib/stores", () => ({ stores }));
vi.mock("../../router", () => ({
  useRouter: () => ({ route: { name: "dashboard" }, navigate: vi.fn() }),
  routeToUrl: () => "/insights",
}));

beforeEach(() => {
  stores.templates.listAll.mockResolvedValue([]);
  stores.usage.getPublicLinkUsage.mockResolvedValue([]);
  stores.people.list.mockResolvedValue([]);
  stores.publicLinks.listAll.mockResolvedValue([]);
});
afterEach(() => vi.restoreAllMocks());

const download = () =>
  ({ templateId: "t", action: "download", createdAt: new Date().toISOString() }) as InsightEvent;

function renderInsights() {
  const company = { id: "c1", name: "Acme", timezone: "UTC" } as Company;
  render(
    <AuthContext.Provider value={{ company } as unknown as AuthState}>
      <Dashboard />
    </AuthContext.Provider>,
  );
}

it("brings in each filter the keyboard lands on", async () => {
  trackInputModality();
  stores.usage.getInsightEvents.mockResolvedValue([download()]);
  renderInsights();
  const filters = within(await screen.findByRole("group", { name: "Filters" }));
  const range = filters.getByRole("combobox", { name: "Date range" });
  const last = filters.getByRole("combobox", { name: "Platform" });
  const seen: Array<string | null> = [];
  vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (this: Element) {
    seen.push(this.getAttribute("aria-label") ?? this.textContent);
  });
  while (document.activeElement !== range) await userEvent.tab();
  while (document.activeElement !== last) await userEvent.tab();
  expect(seen).toEqual(["Date range", "Template", "Member", "Platform"]);
});

// D58: a page's buttons sit in the top bar, in every state, so none comes
// and goes as the numbers load.
it("keeps Export CSV in the top bar, and lets it work once there are numbers", async () => {
  let land: (events: InsightEvent[]) => void = () => {};
  stores.usage.getInsightEvents.mockReturnValue(new Promise((resolve) => (land = resolve)));
  renderInsights();
  const button = () => screen.getByRole<HTMLButtonElement>("button", { name: "Export CSV" });
  expect(screen.getByRole("heading", { level: 1, name: "Insights" })).toBeTruthy();
  expect(button().closest("header")).not.toBeNull();
  expect(button().disabled).toBe(true);
  land([download()]);
  await screen.findByRole("group", { name: "Filters" });
  expect(button().disabled).toBe(false);
});

it("has nothing to export with no usage, or when it can't be read", async () => {
  stores.usage.getInsightEvents.mockResolvedValue([]);
  renderInsights();
  await screen.findByText("No usage yet");
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Export CSV" }).disabled).toBe(true);
  cleanup();
  stores.usage.getInsightEvents.mockRejectedValue(new Error("offline"));
  renderInsights();
  await screen.findByText("We couldn't load your usage data.");
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Export CSV" }).disabled).toBe(true);
});
