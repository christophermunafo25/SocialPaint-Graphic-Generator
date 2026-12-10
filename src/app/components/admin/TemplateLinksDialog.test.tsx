// The Public links dialog's body (new look, 168:758): the form, the rows,
// the confirmations that guard Revoke and New address, and Customize page
// (migration 0053), which edits the link's page where it stands.

import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { BrandKit, TemplateField, TemplateLink, TemplateSchema } from "@/lib/types";
import type { PageContext } from "./linkPage";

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

// The graphic is the renderer's business, and happy-dom draws none.
vi.mock("../SchemaRenderer", () => ({
  SchemaRenderer: React.forwardRef(function Stub() {
    return <div data-testid="graphic" />;
  }),
}));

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

const T0 = "2026-10-04T10:00:00.000Z";
const field = (fieldKey: string, over: Partial<TemplateField> = {}): TemplateField => ({
  id: fieldKey,
  label: fieldKey[0].toUpperCase() + fieldKey.slice(1),
  fieldKey,
  type: "text",
  x: 0,
  y: 0,
  width: 400,
  height: 60,
  ...over,
});
const TEMPLATE: TemplateSchema = {
  id: "tpl-1",
  companyId: "co-1",
  name: "Product launch",
  description: "",
  category: "",
  tags: [],
  status: "published",
  canvasWidth: 1080,
  canvasHeight: 1350,
  backgroundUrl: "",
  fields: [field("headline")],
  captionTemplate: "{headline}",
  createdAt: T0,
  updatedAt: T0,
};
/** A workspace with no logos, whose logos are known. */
const NO_LOGOS: PageContext = {
  workspaceName: "Acme Studios",
  logos: [],
  primaryLogoId: null,
  logosKnown: true,
};
/** Only the palette: the editor's swatches read nothing else of the kit. */
const KIT = { colors: [{ key: "ink", name: "Ink", hex: "#13233A" }] } as unknown as BrandKit;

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

describe("Customize page", () => {
  const openCustomize = async (name = "Customize the page for Recruiting partners") => {
    await userEvent.click(screen.getByRole("button", { name }));
    return screen.findByRole("dialog", { name: "Customize page" });
  };
  /** The link's page as the editor draws it. */
  const pageOf = (dialog: HTMLElement) => dialog.querySelector<HTMLElement>(".sp-public")!;
  const closed = (name: string) =>
    waitFor(() => expect(screen.queryByRole("dialog", { name })).toBeNull());

  it("saves the words typed on the page and closes", async () => {
    const props = setup();
    const dialog = await openCustomize();
    await userEvent.type(within(dialog).getByLabelText("Heading"), "  Tell people you're going ");
    await userEvent.type(within(dialog).getByLabelText("Message"), "Add your photo.");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save page" }));
    expect(props.onSavePage).toHaveBeenCalledWith(LINK, {
      heading: "Tell people you're going",
      message: "Add your photo.",
      pageStyle: null,
    });
    await closed("Customize page");
  });

  it("keeps the heading to one paragraph and the message's line breaks", async () => {
    const props = setup();
    const dialog = await openCustomize();
    const heading = within(dialog).getByLabelText("Heading") as HTMLTextAreaElement;
    await userEvent.type(heading, "Show you're{Enter}");
    await userEvent.paste("\nspeaking");
    expect(heading.value).toBe("Show you're speaking");
    await userEvent.type(
      within(dialog).getByLabelText("Message"),
      "Add your photo.{Enter}Then post it.",
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Save page" }));
    expect(props.onSavePage).toHaveBeenCalledWith(LINK, {
      heading: "Show you're speaking",
      message: "Add your photo.\nThen post it.",
      pageStyle: null,
    });
  });

  it("keeps Customize page open with the reason when the save fails", async () => {
    setup({
      onSavePage: vi.fn(async () => {
        throw new Error("That logo is no longer in your workspace. Choose another one.");
      }),
    });
    const dialog = await openCustomize();
    await userEvent.click(within(dialog).getByRole("button", { name: "Save page" }));
    expect((await within(dialog).findByRole("alert")).textContent).toBe(
      "That logo is no longer in your workspace. Choose another one.",
    );
    expect(screen.getByRole("dialog", { name: "Customize page" })).toBeTruthy();
  });

  it("leaves on Escape only while nothing has changed", async () => {
    const props = setup();
    await openCustomize();
    await userEvent.keyboard("{Escape}");
    await closed("Customize page");
    const dialog = await openCustomize();
    await userEvent.type(within(dialog).getByLabelText("Heading"), "Show you're speaking");
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("dialog", { name: "Customize page" })).toBeTruthy();
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await closed("Customize page");
    expect(props.onSavePage).not.toHaveBeenCalled();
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
    const dialog = await openCustomize();
    await userEvent.click(within(dialog).getByRole("button", { name: "Logo: Primary logo" }));
    const items = (await screen.findAllByRole("menuitem")).map((o) => o.textContent);
    expect(items).toEqual(["Primary logo", "Monogram", "Workspace name", "No logo or name"]);
    await userEvent.click(screen.getByRole("menuitem", { name: "Monogram" }));
    // The page heads itself with the logo chosen.
    const logo = await within(dialog).findByRole("button", { name: "Logo: Monogram" });
    expect(logo.querySelector("img")?.getAttribute("src")).toBe("https://x.test/b.png");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save page" }));
    expect(props.onSavePage).toHaveBeenCalledWith(LINK, {
      heading: null,
      message: null,
      pageStyle: { logo: "logo-b" },
    });
  });

  it("signs a logo stored in the workspace's storage before the page shows it", async () => {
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
    const dialog = await openCustomize();
    const logo = within(dialog).getByRole("button", { name: "Logo: Primary logo" });
    expect(logo.querySelector("img")?.getAttribute("src")).toBe(
      "https://signed.test/brand-assets/company-1/wordmark.png",
    );
    // A logo tagged for no surface sits on either, as on the page.
    expect(logo.querySelector(".sp-public__plate")?.getAttribute("data-surfaces")).toBe(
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
    const dialog = await openCustomize("Edit the page for Recruiting partners");
    // The primary stands in its place, as on the page.
    expect(within(dialog).getByRole("button", { name: "Logo: Primary logo" })).toBeTruthy();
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
    const dialog = await openCustomize("Edit the page for Recruiting partners");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save page" }));
    expect(props.onSavePage).toHaveBeenCalledWith(link, {
      heading: null,
      message: null,
      pageStyle: { logo: "0b5e8f4c-7d3a-4b8e-9c1f-2a6d7e8f9a0b" },
    });
  });

  it("colors the page, and gives it the theme its color needs", async () => {
    setup();
    const dialog = await openCustomize();
    const page = pageOf(dialog);
    expect(page.hasAttribute("data-theme")).toBe(false);
    await userEvent.click(within(dialog).getByRole("button", { name: "Page color" }));
    const editor = await screen.findByRole("dialog", { name: "Page color" });
    await userEvent.type(within(editor).getByLabelText("Page color hex value"), "#0F172A{Enter}");
    await closed("Page color");
    expect(page.getAttribute("data-theme")).toBe("dark");
    expect(page.style.getPropertyValue("--_public-page")).toBe("#0F172A");
    // Each color's Clear names its color, so the three are told apart.
    await userEvent.click(within(dialog).getByRole("button", { name: "Page color" }));
    await userEvent.click(await screen.findByRole("button", { name: "Clear page color" }));
    expect(page.hasAttribute("data-theme")).toBe(false);
  });

  it("colors the stage and the button from the form's own parts", async () => {
    const props = setup({ pageContext: { ...NO_LOGOS, template: TEMPLATE } });
    const dialog = await openCustomize();
    // The form is the one visitors fill, and nothing in it can be used here.
    expect(within(dialog).getByTestId("graphic")).toBeTruthy();
    expect(dialog.querySelector(".sp-fill")?.closest("[inert]")).not.toBeNull();
    await userEvent.click(within(dialog).getByRole("button", { name: "Color behind the graphic" }));
    let editor = await screen.findByRole("dialog", { name: "Color behind the graphic" });
    await userEvent.type(
      within(editor).getByLabelText("Color behind the graphic hex value"),
      "#E8DCC8{Enter}",
    );
    await closed("Color behind the graphic");
    await userEvent.click(within(dialog).getByRole("button", { name: "Button color" }));
    editor = await screen.findByRole("dialog", { name: "Button color" });
    await userEvent.type(within(editor).getByLabelText("Button color hex value"), "c2410c{Enter}");
    await closed("Button color");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save page" }));
    expect(props.onSavePage).toHaveBeenCalledWith(LINK, {
      heading: null,
      message: null,
      pageStyle: { stageColor: "#E8DCC8", buttonColor: "#C2410C" },
    });
  });

  it("offers the brand's colors, and Escape puts back the color it opened on", async () => {
    setup({ pageContext: { ...NO_LOGOS, brandKit: KIT } });
    const dialog = await openCustomize();
    const page = pageOf(dialog);
    await userEvent.click(within(dialog).getByRole("button", { name: "Page color" }));
    const editor = await screen.findByRole("dialog", { name: "Page color" });
    await userEvent.click(within(editor).getByRole("button", { name: "Use brand color Ink" }));
    expect(page.style.getPropertyValue("--_public-page")).toBe("#13233A");
    await userEvent.keyboard("{Escape}");
    await closed("Page color");
    expect(page.style.getPropertyValue("--_public-page")).toBe("");
    // Escape closed the color's editor only.
    expect(screen.getByRole("dialog", { name: "Customize page" })).toBeTruthy();
  });

  it("keeps a hex typed in a color's editor when Save page closes it", async () => {
    const props = setup();
    const dialog = await openCustomize();
    await userEvent.click(within(dialog).getByRole("button", { name: "Page color" }));
    const editor = await screen.findByRole("dialog", { name: "Page color" });
    await userEvent.type(within(editor).getByLabelText("Page color hex value"), "0f172a");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save page" }));
    expect(props.onSavePage).toHaveBeenCalledWith(LINK, {
      heading: null,
      message: null,
      pageStyle: { pageColor: "#0F172A" },
    });
  });

  it("only closes a color's editor when the page is pressed while it is open", async () => {
    setup();
    const dialog = await openCustomize();
    const ground = within(dialog).getByRole("button", { name: "Page color" });
    await userEvent.click(ground);
    await screen.findByRole("dialog", { name: "Page color" });
    await userEvent.click(ground);
    await closed("Page color");
    await userEvent.click(ground);
    expect(await screen.findByRole("dialog", { name: "Page color" })).toBeTruthy();
  });

  it("keeps focus in a color's editor once Clear is pressed", async () => {
    setup({ links: [{ ...LINK, pageStyle: { pageColor: "#0F172A" } }] });
    const dialog = await openCustomize("Edit the page for Recruiting partners");
    await userEvent.click(within(dialog).getByRole("button", { name: "Page color" }));
    const editor = await screen.findByRole("dialog", { name: "Page color" });
    await userEvent.click(within(editor).getByRole("button", { name: "Clear page color" }));
    expect(document.activeElement).toBe(within(editor).getByLabelText("Page color hex value"));
  });

  it("leaves on Escape when the only difference is a logo that has left", async () => {
    const link: TemplateLink = {
      ...LINK,
      pageStyle: { logo: "0b5e8f4c-7d3a-4b8e-9c1f-2a6d7e8f9a0b" },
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
    await openCustomize("Edit the page for Recruiting partners");
    await userEvent.keyboard("{Escape}");
    await closed("Customize page");
    expect(props.onSavePage).not.toHaveBeenCalled();
  });
});
