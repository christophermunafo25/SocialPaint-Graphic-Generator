// A public link's focused page (Studio 06): what Create link and Save
// changes send, the template and backend states that hold Create link back,
// and Close asking before it throws changes away.

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { TemplateLink, TemplateSchema } from "@/lib/types";

const stores = vi.hoisted(() => ({
  templates: { get: vi.fn() },
  publicLinks: {
    isAvailable: vi.fn(() => true),
    list: vi.fn(),
    listAll: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    revoke: vi.fn(),
    regenerate: vi.fn(),
  },
}));
vi.mock("@/lib/stores", () => ({ stores }));
const navigate = vi.hoisted(() => vi.fn());
vi.mock("../../router", () => ({
  useRouter: () => ({ route: { name: "templateLink" }, navigate }),
}));
const auth = vi.hoisted(() => ({
  company: {
    id: "c1",
    name: "Acme Studios",
    linkDefaults: { allowUploads: true, expiryDays: null, useCap: 50 },
  },
}));
vi.mock("@/lib/auth/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("@/lib/brand/BrandContext", () => ({
  useBrand: () => ({ kit: null, assets: [] }),
  useBrandOptional: () => null,
}));
vi.mock("@/lib/stores/supabase/signedUrls", () => ({
  resolveImageUrl: async (src: string) => src,
}));
// The preview's frame and the form inside it are their own business.
vi.mock("./DevicePreview", () => ({
  DevicePreview: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="preview">{children}</div>
  ),
}));
vi.mock("../TemplateFill", () => ({
  TemplateFill: ({ narrow }: { narrow?: boolean }) => (
    <div data-testid="form" data-narrow={String(narrow)} />
  ),
}));

const { TemplateLinkPage } = await import("./TemplateLinkPage");

const T0 = "2026-12-01T10:00:00.000Z";
const template: TemplateSchema = {
  id: "t1",
  companyId: "c1",
  name: "Now hiring",
  description: "",
  category: "Hiring",
  tags: [],
  status: "published",
  canvasWidth: 1080,
  canvasHeight: 1350,
  backgroundUrl: "",
  fields: [],
  variants: [
    { id: "v1", name: "Midnight", isDefault: true, overrides: {} },
    { id: "v2", name: "Paper", overrides: {} },
  ],
  captionTemplate: "",
  createdAt: T0,
  updatedAt: T0,
};
const link: TemplateLink = {
  id: "l1",
  name: "Career fair",
  allowUploads: true,
  pinnedVariantId: null,
  expiresAt: null,
  useCap: null,
  useCount: 3,
  revokedAt: null,
  createdAt: T0,
  lastUsedAt: null,
  heading: "Share the role",
  message: null,
  pageStyle: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  stores.publicLinks.isAvailable.mockReturnValue(true);
  stores.templates.get.mockResolvedValue(template);
  stores.publicLinks.list.mockResolvedValue([link]);
  stores.publicLinks.listAll.mockResolvedValue([{ ...link, templateId: "t1", token: "tok" }]);
  stores.publicLinks.create.mockResolvedValue({ link: { ...link, id: "l2" }, token: "new" });
  stores.publicLinks.update.mockResolvedValue(link);
  stores.publicLinks.revoke.mockResolvedValue(link);
  stores.publicLinks.regenerate.mockResolvedValue({ link, token: "fresh" });
});

describe("TemplateLinkPage", () => {
  it("creates a link with what was set, starting from the workspace's defaults", async () => {
    render(<TemplateLinkPage templateId="t1" linkId={null} />);
    await userEvent.type(await screen.findByLabelText("Name"), "Spring fair");
    await userEvent.type(screen.getByLabelText(/^Heading/), "Share the role you're hiring for");
    await userEvent.click(screen.getByRole("radio", { name: "Pinned" }));
    await userEvent.click(screen.getByRole("button", { name: "Create link" }));
    await waitFor(() => expect(stores.publicLinks.create).toHaveBeenCalled());
    expect(stores.publicLinks.create).toHaveBeenCalledWith("c1", "t1", {
      name: "Spring fair",
      expiresAt: null,
      useCap: 50,
      allowUploads: true,
      pinnedVariantId: "v1",
      heading: "Share the role you're hiring for",
    });
    expect(navigate).toHaveBeenCalledWith(
      { name: "templateLink", templateId: "t1", linkId: "l2" },
      { replace: true },
    );
  });

  it("saves only what changed on an existing link, and shows its address", async () => {
    render(<TemplateLinkPage templateId="t1" linkId="l1" />);
    const name = await screen.findByLabelText("Name");
    expect(screen.getByDisplayValue(/\/l\/tok$/)).toBeTruthy();
    const save = screen.getByRole("button", { name: "Save changes" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    await userEvent.clear(name);
    await userEvent.type(name, "Career fair, spring");
    await userEvent.click(save);
    await waitFor(() =>
      expect(stores.publicLinks.update).toHaveBeenCalledWith("c1", "l1", {
        name: "Career fair, spring",
      }),
    );
    expect(await screen.findByText("Saved")).toBeTruthy();
  });

  it("lays the visitor's page out for the device it is previewed on, not for this window", async () => {
    render(<TemplateLinkPage templateId="t1" linkId={null} />);
    const form = await screen.findByTestId("form");
    expect(form.getAttribute("data-narrow")).toBe("true");
    await userEvent.click(screen.getByRole("radio", { name: "Desktop" }));
    expect(screen.getByTestId("form").getAttribute("data-narrow")).toBe("false");
  });

  it("refuses an open limit that is not a whole number", async () => {
    render(<TemplateLinkPage templateId="t1" linkId={null} />);
    const cap = await screen.findByLabelText(/^Open limit/);
    await userEvent.clear(cap);
    await userEvent.type(cap, "2.5");
    expect(screen.getByText("Enter a whole number above 0.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Create link" }));
    expect(stores.publicLinks.create).not.toHaveBeenCalled();
  });

  it("holds Create link back on a draft template", async () => {
    stores.templates.get.mockResolvedValue({ ...template, status: "draft" });
    render(<TemplateLinkPage templateId="t1" linkId={null} />);
    expect(await screen.findByText(/Publish this template first/)).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Create link" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("asks before Close throws changes away", async () => {
    render(<TemplateLinkPage templateId="t1" linkId={null} />);
    await userEvent.type(await screen.findByLabelText("Name"), "Spring fair");
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(navigate).not.toHaveBeenCalled();
    await userEvent.click(await screen.findByRole("button", { name: "Discard changes" }));
    expect(navigate).toHaveBeenCalledWith({ name: "templateHub", templateId: "t1" });
  });

  it("closes straight to the hub when nothing changed", async () => {
    render(<TemplateLinkPage templateId="t1" linkId={null} />);
    await screen.findByLabelText("Name");
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(navigate).toHaveBeenCalledWith({ name: "templateHub", templateId: "t1" });
  });

  it("says a link that is gone is not available", async () => {
    render(<TemplateLinkPage templateId="t1" linkId="missing" />);
    expect(await screen.findByText("This link isn't available")).toBeTruthy();
  });
  it("ends a link on the last moment of the day chosen, in the admin's timezone", async () => {
    render(<TemplateLinkPage templateId="t1" linkId={null} />);
    const day = (await screen.findByLabelText(/^Stops working/)) as HTMLInputElement;
    await userEvent.type(day, "2031-03-14");
    await userEvent.click(screen.getByRole("button", { name: "Create link" }));
    await waitFor(() => expect(stores.publicLinks.create).toHaveBeenCalled());
    const sent = stores.publicLinks.create.mock.calls[0][2];
    expect(sent.expiresAt).toBe(new Date("2031-03-14T23:59:59").toISOString());
  });

  it("leaves an existing link's end date out of a save that did not touch it", async () => {
    stores.publicLinks.list.mockResolvedValue([
      { ...link, expiresAt: new Date("2031-03-14T23:59:59").toISOString() },
    ]);
    render(<TemplateLinkPage templateId="t1" linkId="l1" />);
    await userEvent.type(await screen.findByLabelText(/^Open limit/), "20");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(stores.publicLinks.update).toHaveBeenCalledWith("c1", "l1", { useCap: 20 }),
    );
  });

  it("shows the new name in the top bar once it is saved", async () => {
    render(<TemplateLinkPage templateId="t1" linkId="l1" />);
    const name = await screen.findByLabelText("Name");
    await userEvent.clear(name);
    await userEvent.type(name, "Spring fair");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByText("Saved");
    expect(screen.getByText("Spring fair", { selector: "[aria-current=page]" })).toBeTruthy();
  });

  it("closes on Escape while nothing changed, and stays once something has", async () => {
    render(<TemplateLinkPage templateId="t1" linkId={null} />);
    const name = await screen.findByLabelText("Name");
    await userEvent.type(name, "Spring fair");
    await userEvent.keyboard("{Escape}");
    expect(navigate).not.toHaveBeenCalled();
    await userEvent.clear(name);
    await userEvent.keyboard("{Escape}");
    expect(navigate).toHaveBeenCalledWith({ name: "templateHub", templateId: "t1" });
  });

  it("asks when Back would throw changes away", async () => {
    render(<TemplateLinkPage templateId="t1" linkId={null} />);
    await userEvent.type(await screen.findByLabelText("Name"), "Spring fair");
    window.dispatchEvent(new PopStateEvent("popstate"));
    expect(await screen.findByRole("dialog", { name: "Discard your changes?" })).toBeTruthy();
  });

  it("revokes a link after asking, and leaves its page", async () => {
    render(<TemplateLinkPage templateId="t1" linkId="l1" />);
    await userEvent.click(await screen.findByRole("button", { name: "Revoke link" }));
    expect(stores.publicLinks.revoke).not.toHaveBeenCalled();
    const dialog = await screen.findByRole("dialog", { name: "Revoke this link?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Revoke link" }));
    await waitFor(() => expect(stores.publicLinks.revoke).toHaveBeenCalledWith("c1", "l1"));
    expect(navigate).toHaveBeenCalledWith({ name: "templateHub", templateId: "t1" });
  });

  it("does not edit a revoked link", async () => {
    stores.publicLinks.list.mockResolvedValue([{ ...link, revokedAt: T0 }]);
    render(<TemplateLinkPage templateId="t1" linkId="l1" />);
    expect(await screen.findByText("This link was revoked")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save changes" })).toBeNull();
  });
});
