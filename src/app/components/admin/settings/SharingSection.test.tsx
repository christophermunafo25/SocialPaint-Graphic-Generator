import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "@/lib/auth/AuthContext";
import type { Company, CompanyTemplateLink } from "@/lib/types";
import { SharingSection } from "./SharingSection";
import { SettingsToastProvider } from "./settingsToast";

const link = (id: string, name: string, extra: Partial<CompanyTemplateLink> = {}) =>
  ({
    id,
    name,
    templateId: "t1",
    templateName: "Now hiring",
    createdAt: "2026-09-01T00:00:00Z",
    lastUsedAt: "2026-09-30T12:00:00Z",
    expiresAt: null,
    revokedAt: null,
    useCap: null,
    useCount: 37,
    token: `tok_${id}`,
    ...extra,
  }) as CompanyTemplateLink;

const LINKS = [
  link("l1", "Recruiting partners"),
  // Made before migration 0033: no stored token.
  link("l2", "Career fair", {
    useCap: 200,
    useCount: 112,
    expiresAt: "2099-10-15T12:00:00Z",
    token: null,
  }),
  link("l3", "Old campaign", { revokedAt: "2026-09-02T12:00:00Z" }),
];

const stores = vi.hoisted(() => ({
  publicLinks: {
    isAvailable: () => true,
    listAll: vi.fn(async () => [] as CompanyTemplateLink[]),
    revoke: vi.fn(async () => undefined),
    regenerate: vi.fn(async () => ({ token: "tok" })),
  },
  usage: {
    getPublicLinkUsage: vi.fn(async () => [{ linkId: "l1", opens: 40, downloads: 9 }]),
  },
  templates: { get: vi.fn() },
  companies: { update: vi.fn() },
}));
vi.mock("@/lib/stores", () => ({ stores }));

function renderSection() {
  stores.publicLinks.listAll.mockResolvedValue(LINKS);
  const auth = {
    company: { id: "c1", name: "Acme Health" } as Company,
    refresh: async () => {},
  } as unknown as AuthState;
  render(
    <AuthContext.Provider value={auth}>
      <SettingsToastProvider>
        <SharingSection />
      </SettingsToastProvider>
    </AuthContext.Provider>,
  );
}

describe("SharingSection (PHASE-7 §9 D5, PHASE-8 §9 D1)", () => {
  it("lists active links, with the revoked ones behind the filter", async () => {
    renderSection();
    expect(await screen.findByText("Recruiting partners")).toBeTruthy();
    // Opens are the link's own count, against its cap when it has one;
    // exports are the usage store's all-time count.
    const first = screen.getByText("Recruiting partners").closest("tr")!;
    expect(within(first).getByText("37")).toBeTruthy();
    expect(await within(first).findByText("9")).toBeTruthy();
    const fair = screen.getByText("Career fair").closest("tr")!;
    expect(within(fair).getByText("112 of 200")).toBeTruthy();
    expect(within(fair).getByText("0")).toBeTruthy();
    expect(screen.queryByText("Old campaign")).toBeNull();
    // Copy on every active row with a stored token (since 0033); the one
    // made before it offers New address in Copy's place. Each comes twice:
    // the labelled Button, and the Icon button a phone shows instead.
    expect(screen.getAllByRole("button", { name: /^Copy the link for/ })).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "New address for Career fair" })).toHaveLength(2);
    await userEvent.click(screen.getByRole("switch", { name: "Show revoked and expired links" }));
    const row = screen.getByText("Old campaign").closest("tr")!;
    expect(within(row).getByText(/^Revoked /)).toBeTruthy();
    await userEvent.click(
      within(row).getByRole("button", { name: "More actions for Old campaign" }),
    );
    expect(await screen.findByRole("menuitem", { name: "Manage" })).toBeTruthy();
    expect(screen.queryByRole("menuitem", { name: "Revoke" })).toBeNull();
  });

  it("revokes one link from More, after its confirm (J53)", async () => {
    renderSection();
    // Revoke never sits beside Copy.
    expect(screen.queryByRole("button", { name: /^Revoke / })).toBeNull();
    await userEvent.click(
      await screen.findByRole("button", { name: "More actions for Career fair" }),
    );
    await userEvent.click(await screen.findByRole("menuitem", { name: "Revoke" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Revoke link" }));
    expect(stores.publicLinks.revoke).toHaveBeenCalledWith("c1", "l2");
  });

  it("offers Manage and New address in the row menu", async () => {
    renderSection();
    await userEvent.click(
      await screen.findByRole("button", { name: "More actions for Recruiting partners" }),
    );
    expect(await screen.findByRole("menuitem", { name: "Manage" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "New address" })).toBeTruthy();
  });

  it("revokes every active link only once the workspace name is typed", async () => {
    stores.publicLinks.revoke.mockClear();
    renderSection();
    await userEvent.click(await screen.findByRole("button", { name: "Revoke all 2 active links" }));
    const dialog = await screen.findByRole("dialog");
    const go = within(dialog).getByRole("button", { name: "Revoke 2 links" }) as HTMLButtonElement;
    expect(go.disabled).toBe(true);
    await userEvent.type(
      within(dialog).getByLabelText("Type Acme Health to confirm"),
      "Acme Health",
    );
    await userEvent.click(go);
    expect(stores.publicLinks.revoke).toHaveBeenCalledTimes(2);
  });

  it("copies an active link's address, and offers New address for one made before 0033", async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    renderSection();
    const [copy] = await screen.findAllByRole("button", {
      name: "Copy the link for Recruiting partners",
    });
    await userEvent.click(copy);
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("tok_l1"));
    expect(await screen.findByText("Copied")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Copy the link for Career fair" })).toBeNull();
    await userEvent.click(
      screen.getAllByRole("button", { name: "New address for Career fair" })[0],
    );
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });
});
