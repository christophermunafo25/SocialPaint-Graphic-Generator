import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "@/lib/auth/AuthContext";
import type { Company, InsightEvent } from "@/lib/types";
import { trackInputModality } from "../primitives/inputModality";
import { Dashboard } from "./Dashboard";

const stores = vi.hoisted(() => ({
  templates: { listAll: vi.fn().mockResolvedValue([]) },
  usage: {
    getInsightEvents: vi.fn(),
    getPublicLinkUsage: vi.fn().mockResolvedValue([]),
  },
  people: { list: vi.fn().mockResolvedValue([]) },
  publicLinks: { listAll: vi.fn().mockResolvedValue([]) },
}));
vi.mock("@/lib/stores", () => ({ stores }));
vi.mock("../../router", () => ({
  useRouter: () => ({ route: { name: "dashboard" }, navigate: vi.fn() }),
  routeToUrl: () => "/insights",
}));

afterEach(() => vi.restoreAllMocks());

it("brings in each filter the keyboard lands on", async () => {
  trackInputModality();
  stores.usage.getInsightEvents.mockResolvedValue([
    { templateId: "t", action: "download", createdAt: new Date().toISOString() } as InsightEvent,
  ]);
  const company = { id: "c1", name: "Acme", timezone: "UTC" } as Company;
  render(
    <AuthContext.Provider value={{ company } as unknown as AuthState}>
      <Dashboard />
    </AuthContext.Provider>,
  );
  const filters = within(await screen.findByRole("group", { name: "Filters" }));
  const range = filters.getByRole("combobox", { name: "Date range" });
  const last = filters.getByRole("button", { name: "Export CSV" });
  const seen: Array<string | null> = [];
  vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(function (this: Element) {
    seen.push(this.getAttribute("aria-label") ?? this.textContent);
  });
  while (document.activeElement !== range) await userEvent.tab();
  while (document.activeElement !== last) await userEvent.tab();
  expect(seen).toEqual(["Date range", "Template", "Member", "Platform", "Export CSV"]);
});
