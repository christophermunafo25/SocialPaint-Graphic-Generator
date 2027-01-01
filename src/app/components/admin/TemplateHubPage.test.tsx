import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "@/lib/auth/AuthContext";
import { SIZE_CATALOG } from "@/lib/templates/platforms";
import type { Company, TemplateField, TemplateSchema } from "@/lib/types";
import { fieldKindLine, TemplateHubPage } from "./TemplateHubPage";

vi.mock("../TemplateThumbnail", () => ({
  TemplateThumbnail: ({ variantId }: { variantId?: string }) => (
    <span data-testid="thumb" data-variant={variantId ?? ""} />
  ),
}));
const stores = vi.hoisted(() => ({
  templates: { get: vi.fn(), listAll: vi.fn() },
  usage: { getUsageSummary: vi.fn() },
  companies: { listCanvasSizes: vi.fn() },
  publicLinks: { isAvailable: vi.fn(() => true), listAll: vi.fn() },
}));
vi.mock("@/lib/stores", () => ({ stores }));
const navigate = vi.hoisted(() => vi.fn());
vi.mock("../../router", () => ({
  useRouter: () => ({ route: { name: "templateHub", templateId: "t1" }, navigate }),
  routeToUrl: () => "/template-builder",
}));

const field = (patch: Partial<TemplateField>): TemplateField =>
  ({ id: patch.fieldKey, x: 0, y: 0, width: 10, height: 10, label: "", ...patch }) as TemplateField;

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
  fields: [
    field({ fieldKey: "role", label: "Role", type: "text", maxLength: 32 }),
    field({ fieldKey: "photo", label: "Photo", type: "image", optional: true }),
    field({ fieldKey: "rule", label: "Rule", type: "shape", static: true }),
  ],
  variants: [
    { id: "v2", name: "Paper", overrides: {} },
    { id: "v1", name: "Midnight", isDefault: true, overrides: {} },
  ],
  captionTemplate: "We're hiring a {role}.",
  createdAt: T0,
  updatedAt: T0,
};

beforeEach(() => {
  vi.clearAllMocks();
  stores.templates.get.mockResolvedValue(template);
  stores.templates.listAll.mockResolvedValue([template]);
  stores.usage.getUsageSummary.mockResolvedValue(null);
  stores.companies.listCanvasSizes.mockResolvedValue(SIZE_CATALOG);
  stores.publicLinks.listAll.mockResolvedValue([
    {
      id: "l1",
      templateId: "t1",
      templateName: "Now hiring",
      name: "Career fair",
      token: "tok",
      allowUploads: true,
      pinnedVariantId: null,
      expiresAt: null,
      useCap: null,
      useCount: 41,
      revokedAt: null,
    },
    {
      id: "l2",
      templateId: "t1",
      templateName: "Now hiring",
      name: "Old one",
      token: "old",
      allowUploads: true,
      pinnedVariantId: null,
      expiresAt: null,
      useCap: null,
      useCount: 3,
      revokedAt: "2026-11-01T00:00:00.000Z",
    },
  ]);
});

function renderHub() {
  render(
    <AuthContext.Provider
      value={{ company: { id: "c1", name: "Acme" } as Company } as unknown as AuthState}
    >
      <TemplateHubPage templateId="t1" />
    </AuthContext.Provider>,
  );
}

describe("A template's hub (Studio 03)", () => {
  it("names the template with its status, under a trail back to Create templates", async () => {
    renderHub();
    expect(await screen.findByRole("heading", { level: 1, name: "Now hiring" })).toBeTruthy();
    expect(screen.getByText("Published")).toBeTruthy();
    await userEvent.click(screen.getByRole("link", { name: "Create templates" }));
    expect(navigate).toHaveBeenCalledWith({ name: "adminTemplates" });
  });

  it("opens with its facts, each on its own, and leaves out what it doesn't know (J78)", async () => {
    const facts = () =>
      [...document.querySelectorAll(".sp-facts > li")].map((li) => li.textContent);
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-03T10:00:00.000Z") });
    try {
      stores.usage.getUsageSummary.mockResolvedValue({
        rows: [{ templateId: "t1", downloads: 138 }],
      });
      renderHub();
      await waitFor(() => expect(facts()).toEqual(["Hiring", "Edited 2 days ago", "138 exports"]));
      const first = document.querySelector(".sp-facts")!;
      const cards = screen.getByText("Sizes and variations");
      expect(first.compareDocumentPosition(cards) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      cleanup();
      stores.usage.getUsageSummary.mockRejectedValue(new Error("offline"));
      stores.templates.get.mockResolvedValue({ ...template, category: " " });
      renderHub();
      await waitFor(() => expect(facts()).toEqual(["Edited 2 days ago"]));
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens the editor and the member's fill page", async () => {
    renderHub();
    await userEvent.click(await screen.findByRole("button", { name: "Edit design" }));
    expect(navigate).toHaveBeenCalledWith({ name: "builder", templateId: "t1" });
    // Words, and a round one that stands in for it while the bar is narrow.
    const previews = screen.getAllByRole("button", { name: "Preview as member" });
    expect(previews.map((b) => b.hasAttribute("data-round"))).toEqual([false, true]);
    for (const preview of previews) {
      navigate.mockClear();
      await userEvent.click(preview);
      expect(navigate).toHaveBeenCalledWith({ name: "template", templateId: "t1" });
    }
  });

  it("renders a row per variation, the default first", async () => {
    renderHub();
    await screen.findByText("Sizes and variations");
    const cells = screen.getAllByTestId("thumb").map((t) => t.dataset.variant);
    expect(cells).toEqual(["v1", "v2"]);
    expect(screen.getByText("1 size · 2 variations")).toBeTruthy();
  });

  it("lists what members fill, and the caption with its field as a chip", async () => {
    renderHub();
    expect(await screen.findByText("2 fields")).toBeTruthy();
    expect(screen.getByText("Text · up to 32 characters")).toBeTruthy();
    expect(screen.getAllByText("Optional")).toHaveLength(1);
    expect(screen.getAllByText("Required")).toHaveLength(1);
    expect(screen.queryByText("Rule")).toBeNull();
    expect(document.querySelector(".sp-hub-token")?.textContent).toBe("Role");
  });

  it("lists the live public links only, each with copy, and Bulk fill", async () => {
    renderHub();
    expect(await screen.findByText("Career fair")).toBeTruthy();
    expect(screen.queryByText("Old one")).toBeNull();
    expect(screen.getByText("1 active")).toBeTruthy();
    expect(screen.getByText("41 opens · No end date")).toBeTruthy();
    expect(screen.getByText(/\/tok$/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copy Career fair" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Bulk fill" }));
    expect(navigate).toHaveBeenCalledWith({ name: "bulk", templateId: "t1" });
  });

  it("opens a link's own page from its name, and a new one from New link", async () => {
    renderHub();
    await userEvent.click(await screen.findByRole("button", { name: "Career fair" }));
    expect(navigate).toHaveBeenCalledWith({ name: "templateLink", templateId: "t1", linkId: "l1" });
    await userEvent.click(screen.getByRole("button", { name: "New link" }));
    expect(navigate).toHaveBeenCalledWith({ name: "templateLink", templateId: "t1", linkId: null });
  });

  it("keeps Edit off its More menu, since Edit design is right there", async () => {
    renderHub();
    await userEvent.click(
      await screen.findByRole("button", { name: "More actions for Now hiring" }),
    );
    const items = (await screen.findAllByRole("menuitem")).map((i) => i.textContent);
    expect(items).toEqual(["Duplicate", "Make another size", "Unpublish", "Delete"]);
  });

  it("offers a retry when the template fails to load", async () => {
    stores.templates.get.mockRejectedValue(new Error("offline"));
    renderHub();
    expect(await screen.findByText("We couldn't load this template.")).toBeTruthy();
  });

  it("says a template is gone when it is", async () => {
    stores.templates.get.mockResolvedValue(null);
    renderHub();
    expect(await screen.findByText("This template is gone")).toBeTruthy();
  });
});

describe("fieldKindLine", () => {
  it("names a choice's options", () => {
    expect(
      fieldKindLine(field({ type: "select", options: ["Full time", "Part time", "Contract"] })),
    ).toBe("Choice of Full time, Part time or Contract");
  });

  it("names a joined line's entries", () => {
    expect(
      fieldKindLine(
        field({
          type: "text",
          maxLength: 40,
          entries: [
            { key: "title", label: "Title" },
            { key: "organization", label: "Organization" },
          ],
        }),
      ),
    ).toBe("Title and Organization on one line · up to 40 characters");
  });
});
