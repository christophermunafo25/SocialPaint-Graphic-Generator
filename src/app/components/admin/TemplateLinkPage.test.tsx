// A public link's focused page (Studio 06): what Create link and Save
// changes send, the template and backend states that hold Create link back,
// and Close asking before it throws changes away.

import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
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
vi.mock("../TemplateFill", () => ({ TemplateFill: () => <div data-testid="form" /> }));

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
});
