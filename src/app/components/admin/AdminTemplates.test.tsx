import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "@/lib/auth/AuthContext";
import { SIZE_CATALOG } from "@/lib/templates/platforms";
import type { Company, TemplateSchema } from "@/lib/types";
import { AdminTemplates } from "./AdminTemplates";

vi.mock("../TemplateThumbnail", () => ({
  TemplateThumbnail: () => <span data-testid="thumb" />,
}));
const stores = vi.hoisted(() => ({
  templates: { listAll: vi.fn(), setFamily: vi.fn(), duplicate: vi.fn() },
  usage: { getUsageSummary: vi.fn() },
  companies: { listCanvasSizes: vi.fn() },
}));
vi.mock("@/lib/stores", () => ({ stores }));
vi.mock("@/lib/brand/BrandContext", () => ({ useBrand: () => ({ kit: null, assets: [] }) }));
const navigate = vi.hoisted(() => vi.fn());
const route = vi.hoisted(() => ({
  current: { name: "adminTemplates" } as Record<string, unknown>,
}));
vi.mock("../../router", () => ({
  useRouter: () => ({ route: route.current, navigate }),
  routeToUrl: () => "/template-builder",
}));

/** The window's width for the editor's 1024 minimum. */
let wide = true;

const T0 = "2026-12-01T10:00:00.000Z";
const tpl = (id: string, patch: Partial<TemplateSchema> = {}): TemplateSchema => ({
  id,
  companyId: "c1",
  name: id,
  description: "",
  category: "Hiring",
  tags: [],
  status: "published",
  canvasWidth: 1080,
  canvasHeight: 1350,
  backgroundUrl: "",
  fields: [],
  captionTemplate: "",
  createdAt: T0,
  updatedAt: T0,
  ...patch,
});

beforeEach(() => {
  vi.clearAllMocks();
  wide = true;
  route.current = { name: "adminTemplates" };
  stores.templates.listAll.mockResolvedValue([]);
  stores.templates.setFamily.mockResolvedValue(undefined);
  stores.usage.getUsageSummary.mockResolvedValue(null);
  stores.companies.listCanvasSizes.mockResolvedValue(SIZE_CATALOG);
  window.matchMedia = ((query: string) => ({
    matches: wide,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});

function renderList() {
  render(
    <AuthContext.Provider
      value={{ company: { id: "c1", name: "Acme" } as Company } as unknown as AuthState}
    >
      <AdminTemplates />
    </AuthContext.Provider>,
  );
}

describe("Create templates' library (Studio 01)", () => {
  it("opens the New template page", async () => {
    renderList();
    await userEvent.click(await screen.findByRole("button", { name: "New template" }));
    expect(navigate).toHaveBeenCalledWith({ name: "newTemplate" });
  });

  it("has no New template below the editor's minimum width", async () => {
    wide = false;
    renderList();
    await screen.findByText(/6 templates|templates/);
    expect(screen.queryByRole("button", { name: "New template" })).toBeNull();
  });

  it("counts the templates and the published ones, and shows the latest three drafts", async () => {
    stores.templates.listAll.mockResolvedValue([
      tpl("a"),
      tpl("d1", { status: "draft", updatedAt: "2026-12-01T09:00:00.000Z" }),
      tpl("d2", { status: "draft", updatedAt: "2026-12-03T09:00:00.000Z" }),
      tpl("d3", { status: "draft", updatedAt: "2026-12-02T09:00:00.000Z" }),
      tpl("d4", { status: "draft", updatedAt: "2026-11-01T09:00:00.000Z" }),
    ]);
    renderList();
    expect(await screen.findByText("5 templates · 1 published")).toBeTruthy();
    const progress = screen.getByRole("region", { name: /In progress/ });
    const names = within(progress)
      .getAllByRole("button")
      .map((b) => b.textContent);
    expect(names.map((n) => n?.slice(0, 2))).toEqual(["d2", "d3", "d1"]);
  });

  it("shows a draft's name with no count of member fields (CJ, 2026-12-17)", async () => {
    stores.templates.listAll.mockResolvedValue([
      tpl("d1", {
        status: "draft",
        fields: [
          { id: "f", fieldKey: "f", label: "F", type: "text" } as TemplateSchema["fields"][0],
        ],
      }),
    ]);
    renderList();
    const region = await screen.findByRole("region", { name: /In progress/ });
    expect(within(region).getByText("d1")).toBeTruthy();
    expect(within(region).queryByText(/field/)).toBeNull();
  });

  it("lists drafts alone through the status filter in the address", async () => {
    route.current = { name: "adminTemplates", status: "draft" };
    stores.templates.listAll.mockResolvedValue([tpl("a"), tpl("d1", { status: "draft" })]);
    renderList();
    expect(await screen.findByRole("button", { name: "d1" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "a" })).toBeNull();
  });

  it("hides In progress when nothing is a draft", async () => {
    stores.templates.listAll.mockResolvedValue([tpl("a")]);
    renderList();
    await screen.findByText("1 template · 1 published");
    expect(screen.queryByRole("region", { name: /In progress/ })).toBeNull();
  });

  it("has no use case chips, only search and the selects", async () => {
    stores.templates.listAll.mockResolvedValue([tpl("a"), tpl("c", { category: "Events" })]);
    renderList();
    await screen.findByRole("button", { name: "c" });
    expect(screen.queryByRole("group", { name: "Filter by use case" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^All / })).toBeNull();
  });

  it("opens a template's hub from its card, with its meta line and exports", async () => {
    stores.templates.listAll.mockResolvedValue([tpl("a", { name: "Now hiring" })]);
    stores.usage.getUsageSummary.mockResolvedValue({
      rows: [{ templateId: "a", downloads: 128 }],
      totalDownloads: 128,
    });
    renderList();
    expect(await screen.findByText("Hiring · Portrait")).toBeTruthy();
    expect(await screen.findByText("128 exports")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Now hiring" }));
    expect(navigate).toHaveBeenCalledWith({ name: "templateHub", templateId: "a" });
  });

  it("keeps every row menu action on the card", async () => {
    stores.templates.listAll.mockResolvedValue([tpl("a", { name: "Now hiring" })]);
    renderList();
    await userEvent.click(
      await screen.findByRole("button", { name: "More actions for Now hiring" }),
    );
    const items = (await screen.findAllByRole("menuitem")).map((i) => i.textContent);
    expect(items).toEqual([
      "Edit",
      "Duplicate",
      "Make another size",
      "Sizes",
      "Unpublish",
      "Delete",
    ]);
  });

  describe("size families", () => {
    const family = () => [
      tpl("a", { name: "Now hiring", familyId: "fam" }),
      tpl("b", {
        name: "Now hiring, Story",
        familyId: "fam",
        canvasHeight: 1920,
        createdAt: "2026-12-02T10:00:00.000Z",
      }),
      tpl("c", { name: "Square promo", canvasHeight: 1080 }),
    ];
    const openFromMenu = async (item: string) => {
      await userEvent.click(
        await screen.findByRole("button", { name: "More actions for Now hiring" }),
      );
      await userEvent.click(await screen.findByRole("menuitem", { name: item }));
    };

    it("counts a family's sizes on its cards, and nothing on a template alone", async () => {
      stores.templates.listAll.mockResolvedValue(family());
      renderList();
      expect(await screen.findAllByText("Hiring · 2 sizes")).toHaveLength(2);
      expect(screen.getByText("Hiring · Square")).toBeTruthy();
    });

    it("links and removes sizes, staying open while the list reloads", async () => {
      stores.templates.listAll.mockImplementation(async () => family());
      renderList();
      await openFromMenu("Sizes");
      const dialog = await screen.findByRole("dialog", { name: "Sizes" });
      await userEvent.click(within(dialog).getByRole("button", { name: "Link a template" }));
      await userEvent.click(await screen.findByRole("option", { name: /Square promo/ }));
      expect(stores.templates.setFamily).toHaveBeenCalledWith(["c"], "fam");
      const remove = await within(dialog).findByRole("button", {
        name: "Remove Instagram · 9:16 from this template's sizes",
      });
      await waitFor(() => expect(remove).toHaveProperty("disabled", false));
      await userEvent.click(remove);
      expect(stores.templates.setFamily).toHaveBeenLastCalledWith(["b"], null);
      expect(screen.getByRole("dialog", { name: "Sizes" })).toBeTruthy();
    });

    it("makes another size from Sizes, handing the source to the editor", async () => {
      stores.templates.listAll.mockResolvedValue(family());
      stores.templates.duplicate.mockResolvedValue(tpl("copy"));
      renderList();
      await openFromMenu("Sizes");
      await userEvent.click(await screen.findByRole("button", { name: "Make another size" }));
      const gallery = await screen.findByRole("dialog", { name: "Choose a size" });
      // The family already has the story size, so it isn't offered.
      expect(within(gallery).queryByRole("button", { name: /1080 by 1920/ })).toBeNull();
      await userEvent.click(within(gallery).getAllByRole("button", { name: /1080 by 1080/ })[0]);
      expect(navigate).toHaveBeenCalledWith({
        name: "builder",
        templateId: "copy",
        reflow: "1080x1080",
        family: "a",
      });
    });
  });

  it("offers to clear the filters when they leave nothing", async () => {
    route.current = { name: "adminTemplates", status: "draft", size: "1080x1080" };
    stores.templates.listAll.mockResolvedValue([
      tpl("a", { status: "draft" }),
      tpl("b", { canvasWidth: 1080, canvasHeight: 1080 }),
    ]);
    renderList();
    expect(await screen.findByText("No templates match these filters")).toBeTruthy();
    await userEvent.click(await screen.findByRole("button", { name: "Clear filters" }));
    expect(navigate).toHaveBeenCalledWith(
      { name: "adminTemplates", size: undefined, status: undefined },
      { replace: true },
    );
  });
});
