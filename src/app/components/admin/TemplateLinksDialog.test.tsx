// The Public links dialog's body (new look, 168:758): the rows, the way to
// a link's own page (Studio 06), and the confirmations that guard Revoke
// and New address.

import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { TemplateLink } from "@/lib/types";

const { PublicLinksBody } = await import("./TemplateLinksDialog");

const LINK: TemplateLink = {
  id: "link-1",
  name: "Recruiting partners",
  allowUploads: true,
  pinnedVariantId: null,
  expiresAt: null,
  useCap: null,
  useCount: 37,
  revokedAt: null,
  createdAt: "2026-09-14T12:00:00.000Z",
  lastUsedAt: null,
  heading: null,
  message: null,
  pageStyle: null,
};

function setup(over: Partial<React.ComponentProps<typeof PublicLinksBody>> = {}) {
  const props: React.ComponentProps<typeof PublicLinksBody> = {
    state: "ready",
    links: [LINK],
    loadError: false,
    onRetryLoad: vi.fn(),
    busy: false,
    error: null,
    freshUrl: null,
    missingAssets: null,
    onRevoke: vi.fn(),
    onRegenerate: vi.fn(),
    onNew: vi.fn(),
    onEdit: vi.fn(),
    ...over,
  };
  render(<PublicLinksBody {...props} />);
  return props;
}

describe("PublicLinksBody", () => {
  it("opens the page for a new link", async () => {
    const props = setup();
    await userEvent.click(screen.getByRole("button", { name: "New link" }));
    expect(props.onNew).toHaveBeenCalled();
  });

  it("opens a link's own page from Edit", async () => {
    const props = setup();
    await userEvent.click(screen.getByRole("button", { name: "Edit Recruiting partners" }));
    expect(props.onEdit).toHaveBeenCalledWith(LINK);
  });

  it("offers no Edit on a revoked link", () => {
    setup({ links: [{ ...LINK, revokedAt: "2026-09-20T12:00:00.000Z" }] });
    expect(screen.queryByRole("button", { name: "Edit Recruiting partners" })).toBeNull();
  });

  it("shows a link's state and stats", () => {
    setup();
    expect(screen.getByText("Recruiting partners")).toBeTruthy();
    expect(screen.getByText("Active")).toBeTruthy();
    expect(screen.getByText("37")).toBeTruthy();
  });

  it("asks before revoking", async () => {
    const props = setup();
    await userEvent.click(screen.getByRole("button", { name: "Revoke" }));
    expect(props.onRevoke).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole("button", { name: "Revoke link" }));
    expect(props.onRevoke).toHaveBeenCalledWith(LINK);
  });

  it("shows a fresh address once, with Copy link focused", async () => {
    setup({ freshUrl: "https://example.test/l/abc" });
    expect(
      (screen.getByDisplayValue("https://example.test/l/abc") as HTMLInputElement).readOnly,
    ).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Copy link" }));
  });

  it("explains a backend with no links", () => {
    setup({ state: "unavailable" });
    expect(screen.queryByRole("button", { name: "New link" })).toBeNull();
  });
});
