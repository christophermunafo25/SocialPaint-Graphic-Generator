// The Public links dialog's body (new look, 168:758): the form, the rows,
// the confirmations that guard Revoke and New address, and Customize page
// (migration 0053).

import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { TemplateLink } from "@/lib/types";
import type { PageContext } from "./LinkPageEditor";

// The color control offers the brand's palette, which lives in a provider
// the dialog's body does not mount here.
vi.mock("@/lib/brand/BrandContext", () => ({
  useBrand: () => ({ kit: null, assets: [] }),
  useBrandOptional: () => null,
}));

// On the Supabase backend a logo's url is a storage reference that has to
// be signed before an <img> can load it. Signing here stands in for it.
vi.mock("@/lib/render/useSignedUrl", () => ({
  useSignedUrl: (src: string | undefined) => ({
    url: !src ? null : src.startsWith("brand-assets/") ? `https://signed.test/${src}` : src,
    failed: false,
  }),
}));

const { PublicLinksBody } = await import("./TemplateLinksDialog");
const { pageChanges } = await import("./LinkPageEditor");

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
    defaults: { allowUploads: true, expiryDays: null, useCap: null },
    links: [LINK],
    loadError: false,
    onRetryLoad: vi.fn(),
    busy: false,
    error: null,
    freshUrl: null,
    missingAssets: null,
    onCreate: vi.fn(),
    onRevoke: vi.fn(),
    onRegenerate: vi.fn(),
    onPin: vi.fn(),
    onToggleUploads: vi.fn(),
    onSavePage: vi.fn(async () => {}),
    ...over,
  };
  render(<PublicLinksBody {...props} />);
  return props;
}

describe("PublicLinksBody", () => {
  it("creates a link from the form", async () => {
    const props = setup();
    await userEvent.type(screen.getByLabelText("Name"), "Speakers");
    await userEvent.click(screen.getByRole("button", { name: "Create link" }));
    expect(props.onCreate).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Speakers", allowUploads: true, useCap: null }),
    );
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

  it("shows Customize on a link whose page is the default", () => {
    setup();
    const customize = screen.getByRole("button", {
      name: "Customize the page for Recruiting partners",
    });
    const row = customize.closest(".sp-links__toggle") as HTMLElement;
    expect(within(row).getByText("Page")).toBeTruthy();
    expect(screen.queryByText("Customized")).toBeNull();
  });

  it("marks a link with a page of its own Customized, with Edit", () => {
    setup({ links: [{ ...LINK, heading: "Tell people you're going" }] });
    expect(screen.getAllByText("Customized")).toHaveLength(1);
    expect(
      screen.getByRole("button", { name: "Edit the page for Recruiting partners" }),
    ).toBeTruthy();
  });

  it("saves a link's page from Customize page and closes it", async () => {
    const props = setup();
    await userEvent.click(
      screen.getByRole("button", { name: "Customize the page for Recruiting partners" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Customize page" });
    await userEvent.type(within(dialog).getByLabelText("Heading"), "  Tell people you're going ");
    await userEvent.type(within(dialog).getByLabelText("Message"), "Add your photo.");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save page" }));
    expect(props.onSavePage).toHaveBeenCalledWith(LINK, {
      heading: "Tell people you're going",
      message: "Add your photo.",
      pageStyle: null,
    });
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Customize page" })).toBeNull(),
    );
  });

  it("keeps Customize page open with the reason when the save fails", async () => {
    setup({
      onSavePage: vi.fn(async () => {
        throw new Error("That logo is no longer in your workspace. Choose another one.");
      }),
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Customize the page for Recruiting partners" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Customize page" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Save page" }));
    expect((await within(dialog).findByRole("alert")).textContent).toBe(
      "That logo is no longer in your workspace. Choose another one.",
    );
    expect(screen.getByRole("dialog", { name: "Customize page" })).toBeTruthy();
  });

  it("offers the workspace's logos, its name, or nothing, and keeps the choice", async () => {
    const pageContext: PageContext = {
      workspaceName: "Acme Studios",
      primaryLogoId: "logo-a",
      logos: [
        { id: "logo-a", name: "Wordmark", url: "https://x.test/a.png", createdAt: "2026-01-02" },
        { id: "logo-b", name: "Monogram", url: "https://x.test/b.png", createdAt: "2026-01-01" },
      ],
      logosKnown: true,
    };
    const props = setup({ pageContext });
    await userEvent.click(
      screen.getByRole("button", { name: "Customize the page for Recruiting partners" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Customize page" });
    await userEvent.click(within(dialog).getByRole("combobox", { name: "Logo" }));
    const options = screen.getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Primary logo", "Monogram", "Workspace name", "No logo or name"]);
    await userEvent.click(screen.getByRole("option", { name: "Monogram" }));
    // The picture heads the page with the logo chosen.
    const preview = within(dialog).getByTestId("page-preview");
    expect(preview.querySelector("img")?.getAttribute("src")).toBe("https://x.test/b.png");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save page" }));
    expect(props.onSavePage).toHaveBeenCalledWith(LINK, {
      heading: null,
      message: null,
      pageStyle: { logo: "logo-b" },
    });
  });

  it("signs a logo stored in the workspace's storage before the picture shows it", async () => {
    setup({
      pageContext: {
        workspaceName: "Acme Studios",
        primaryLogoId: "logo-a",
        logos: [
          {
            id: "logo-a",
            name: "Wordmark",
            url: "brand-assets/company-1/wordmark.png",
            surfaces: [],
            createdAt: "2026-01-02",
          },
        ],
        logosKnown: true,
      },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Customize the page for Recruiting partners" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Customize page" });
    const preview = within(dialog).getByTestId("page-preview");
    expect(preview.querySelector("img")?.getAttribute("src")).toBe(
      "https://signed.test/brand-assets/company-1/wordmark.png",
    );
    // A logo tagged for no surface sits on either, as on the page.
    expect(preview.querySelector(".sp-public__plate")?.getAttribute("data-surfaces")).toBe(
      "dark light",
    );
  });

  it("drops a logo that has left the workspace, so the save goes through", async () => {
    const link: TemplateLink = {
      ...LINK,
      pageStyle: { logo: "0b5e8f4c-7d3a-4b8e-9c1f-2a6d7e8f9a0b", pageColor: "#13233A" },
    };
    const props = setup({
      links: [link],
      pageContext: {
        workspaceName: "Acme Studios",
        primaryLogoId: "logo-a",
        logos: [
          { id: "logo-a", name: "Wordmark", url: "https://x.test/a.png", createdAt: "2026-01-02" },
        ],
        logosKnown: true,
      },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Edit the page for Recruiting partners" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Customize page" });
    // The editor shows the primary in its place, as the page does.
    expect(within(dialog).getByRole("combobox", { name: "Logo" }).textContent).toContain(
      "Primary logo",
    );
    await userEvent.type(within(dialog).getByLabelText("Heading"), "Show you're speaking");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save page" }));
    expect(props.onSavePage).toHaveBeenCalledWith(link, {
      heading: "Show you're speaking",
      message: null,
      pageStyle: { pageColor: "#13233A" },
    });
  });

  it("keeps a logo it cannot see while the workspace's logos are not known", async () => {
    const link: TemplateLink = {
      ...LINK,
      pageStyle: { logo: "0b5e8f4c-7d3a-4b8e-9c1f-2a6d7e8f9a0b" },
    };
    const props = setup({ links: [link] });
    await userEvent.click(
      screen.getByRole("button", { name: "Edit the page for Recruiting partners" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Customize page" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Save page" }));
    expect(props.onSavePage).toHaveBeenCalledWith(link, {
      heading: null,
      message: null,
      pageStyle: { logo: "0b5e8f4c-7d3a-4b8e-9c1f-2a6d7e8f9a0b" },
    });
  });

  it("gives the picture the theme its page color needs", async () => {
    setup();
    await userEvent.click(
      screen.getByRole("button", { name: "Customize the page for Recruiting partners" }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Customize page" });
    const preview = within(dialog).getByTestId("page-preview");
    expect(preview.hasAttribute("data-theme")).toBe(false);
    const hex = within(dialog).getByLabelText("Page color hex value");
    await userEvent.type(hex, "#0F172A{Enter}");
    expect(preview.getAttribute("data-theme")).toBe("dark");
    expect(preview.style.getPropertyValue("--_public-page")).toBe("#0F172A");
    // Each color's Clear names its color, so the three are told apart.
    await userEvent.click(within(dialog).getByRole("button", { name: "Clear page color" }));
    expect(preview.hasAttribute("data-theme")).toBe(false);
  });

  it("sends a new link's page with Create link", async () => {
    const props = setup();
    await userEvent.click(screen.getByRole("button", { name: "Customize the page" }));
    const dialog = await screen.findByRole("dialog", { name: "Customize page" });
    await userEvent.type(within(dialog).getByLabelText("Heading"), "Show you're speaking");
    await userEvent.click(within(dialog).getByRole("button", { name: "Done" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Customize page" })).toBeNull(),
    );
    expect(screen.getByRole("button", { name: "Edit the page" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Create link" }));
    expect(props.onCreate).toHaveBeenCalledWith(
      expect.objectContaining({ heading: "Show you're speaking", message: null, pageStyle: null }),
    );
    // The form starts the next link on the default page.
    expect(screen.getByRole("button", { name: "Customize the page" })).toBeTruthy();
  });

  it("creates a link without a page when none was set", async () => {
    const props = setup();
    await userEvent.click(screen.getByRole("button", { name: "Create link" }));
    const input = vi.mocked(props.onCreate).mock.calls[0][0];
    expect("heading" in input).toBe(false);
    expect("pageStyle" in input).toBe(false);
  });

  it("explains a backend with no links", () => {
    setup({ state: "unavailable" });
    expect(screen.queryByRole("button", { name: "Create link" })).toBeNull();
  });
});

describe("pageChanges", () => {
  const page = { heading: "Hi", message: null, pageStyle: { pageColor: "#13233A", logo: "name" } };

  it("finds nothing when the save changes nothing", () => {
    expect(pageChanges(page, { ...page })).toEqual({});
    // The same settings in another order are the same style.
    expect(
      pageChanges(page, { ...page, pageStyle: { logo: "name", pageColor: "#13233A" } }),
    ).toEqual({});
    // No style and an empty one are both the default.
    expect(
      pageChanges(
        { heading: null, message: null, pageStyle: null },
        { heading: null, message: null, pageStyle: {} },
      ),
    ).toEqual({});
  });

  it("names only what moved", () => {
    expect(pageChanges(page, { ...page, heading: "Hello" })).toEqual({ heading: "Hello" });
    expect(pageChanges(page, { ...page, message: "Add your photo." })).toEqual({
      message: "Add your photo.",
    });
    expect(pageChanges(page, { ...page, pageStyle: { pageColor: "#13233A" } })).toEqual({
      pageStyle: { pageColor: "#13233A" },
    });
    expect(pageChanges(page, { ...page, pageStyle: null })).toEqual({ pageStyle: null });
  });
});
