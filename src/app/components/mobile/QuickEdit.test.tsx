import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthContext, type AuthState } from "@/lib/auth/AuthContext";
import type { Company, TemplateField, TemplateSchema } from "@/lib/types";

const stores = vi.hoisted(() => ({
  templates: { get: vi.fn(), update: vi.fn(), uploadBackground: vi.fn() },
}));
vi.mock("@/lib/stores", () => ({ stores }));
const navigate = vi.hoisted(() => vi.fn());
vi.mock("../../router", () => ({
  useRouter: () => ({ route: { name: "builder" }, navigate }),
  routeToUrl: () => "/",
}));
vi.mock("@/lib/brand/BrandContext", () => ({ useBrand: () => ({ kit: null, assets: [] }) }));
vi.mock("../SchemaRenderer", () => ({ SchemaRenderer: () => <span data-testid="graphic" /> }));

const { QuickEdit } = await import("./QuickEdit");

const T0 = "2026-12-15T10:00:00.000Z";
const field = (f: Partial<TemplateField>): TemplateField =>
  ({ x: 0, y: 0, width: 100, height: 40, ...f }) as TemplateField;
const TEMPLATE: TemplateSchema = {
  id: "t1",
  companyId: "c1",
  name: "Attendee badge",
  description: "",
  category: "",
  tags: [],
  status: "published",
  canvasWidth: 1080,
  canvasHeight: 1080,
  backgroundUrl: "",
  captionTemplate: "",
  createdAt: T0,
  updatedAt: T0,
  fields: [
    field({
      id: "f1",
      label: "Headline",
      type: "text",
      fieldKey: "headline",
      static: true,
      staticValue: "I'll be there",
    }),
    field({ id: "f2", label: "Name", type: "text", fieldKey: "name", placeholder: "Your name" }),
    field({ id: "f3", label: "Shape", type: "shape", fieldKey: "shape" }),
  ],
};

const COMPANY = { id: "c1", name: "Acme" } as Company;
const renderQuickEdit = (onDirtyChange?: (dirty: boolean) => void) =>
  render(
    <AuthContext.Provider value={{ company: COMPANY, role: "admin" } as unknown as AuthState}>
      <QuickEdit templateId="t1" onDirtyChange={onDirtyChange} />
    </AuthContext.Provider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  stores.templates.get.mockResolvedValue(TEMPLATE);
  stores.templates.update.mockImplementation(async (_id: string, input: object) => ({
    ...TEMPLATE,
    ...input,
  }));
});

describe("QuickEdit", () => {
  it("edits a joined line's entries one by one", async () => {
    const role = field({
      id: "f4",
      label: "Role",
      type: "text",
      fieldKey: "role",
      entries: [
        { key: "title", label: "Title", placeholder: "Founder" },
        { key: "organization", label: "Organization" },
      ],
    });
    stores.templates.get.mockResolvedValue({ ...TEMPLATE, fields: [role] });
    renderQuickEdit();
    expect((await screen.findByRole("button", { name: /Title/ })).textContent).toContain("Founder");
    await userEvent.click(screen.getByRole("button", { name: /Organization/ }));
    const sheet = screen.getByRole("dialog", { name: "Organization" });
    await userEvent.type(within(sheet).getByRole("textbox"), "Acme");
    await userEvent.click(within(sheet).getByRole("button", { name: "Done" }));

    await userEvent.click(screen.getByRole("button", { name: "Publish" }));
    const [, payload] = stores.templates.update.mock.calls[0];
    expect(payload.fields[0].entries).toEqual([
      { key: "title", label: "Title", placeholder: "Founder" },
      { key: "organization", label: "Organization", placeholder: "Acme" },
    ]);
    expect(payload.fields[0].placeholder).toBeUndefined();
  });

  it("lists the words a template holds, not its shapes", async () => {
    renderQuickEdit();
    expect(await screen.findByRole("button", { name: /Headline/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Name/ }).textContent).toContain("Your name");
    expect(screen.queryByRole("button", { name: /Shape/ })).toBeNull();
  });

  it("edits a text in a Sheet and publishes it", async () => {
    renderQuickEdit();
    await userEvent.click(await screen.findByRole("button", { name: /Headline/ }));
    const sheet = screen.getByRole("dialog", { name: "Headline" });
    const area = within(sheet).getByRole("textbox");
    await userEvent.clear(area);
    await userEvent.type(area, "See you there");
    await userEvent.click(within(sheet).getByRole("button", { name: "Done" }));
    expect(screen.getByRole("button", { name: /Headline/ }).textContent).toContain("See you there");

    await userEvent.click(screen.getByRole("button", { name: "Publish" }));
    expect(stores.templates.update).toHaveBeenCalledTimes(1);
    const [id, payload] = stores.templates.update.mock.calls[0];
    expect(id).toBe("t1");
    expect(payload.status).toBe("published");
    expect(payload.fields[0].staticValue).toBe("See you there");
    expect(payload).not.toHaveProperty("id");
  });

  it("keeps Publish off until something changes on a published template", async () => {
    const onDirty = vi.fn();
    renderQuickEdit(onDirty);
    const publish = await screen.findByRole("button", { name: "Publish" });
    expect((publish as HTMLButtonElement).disabled).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: /Headline/ }));
    await userEvent.type(screen.getByRole("textbox"), " now");
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect((screen.getByRole("button", { name: "Publish" }) as HTMLButtonElement).disabled).toBe(
      false,
    );
    expect(onDirty).toHaveBeenLastCalledWith(true);
  });

  it("asks before publishing a draft", async () => {
    stores.templates.get.mockResolvedValue({ ...TEMPLATE, status: "draft" });
    renderQuickEdit();
    await userEvent.click(await screen.findByRole("button", { name: "Publish" }));
    expect(stores.templates.update).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog", { name: "Publish this template?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Publish" }));
    expect(stores.templates.update).toHaveBeenCalledTimes(1);
  });

  it("writes a fixed text a variation overrides to that variation", async () => {
    stores.templates.get.mockResolvedValue({
      ...TEMPLATE,
      variants: [
        { id: "v1", name: "1", isDefault: true, overrides: {} },
        { id: "v2", name: "2", overrides: { headline: { staticValue: "Hola" } } },
      ],
    });
    renderQuickEdit();
    await userEvent.click(await screen.findByRole("radio", { name: "Variation 2" }));
    const row = screen.getByRole("button", { name: /Headline/ });
    expect(row.textContent).toContain("Hola");
    await userEvent.click(row);
    const area = within(screen.getByRole("dialog", { name: "Headline" })).getByRole("textbox");
    await userEvent.clear(area);
    await userEvent.type(area, "Adios");
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    await userEvent.click(screen.getByRole("button", { name: "Publish" }));
    const payload = stores.templates.update.mock.calls[0][1];
    expect(payload.variants[1].overrides.headline.staticValue).toBe("Adios");
    expect(payload.fields[0].staticValue).toBe("I'll be there");
  });
});
