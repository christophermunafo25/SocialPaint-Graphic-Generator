import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "@/lib/auth/AuthContext";
import type { Company, TemplateField, TemplateSchema } from "@/lib/types";
import { stubWebfonts } from "@/test/webfonts";

const stores = vi.hoisted(() => ({
  templates: { get: vi.fn(), update: vi.fn() },
  companies: { listCanvasSizes: async () => [] },
  designImport: { isConfigured: () => false },
}));
vi.mock("@/lib/stores", () => ({ stores }));
const brand = vi.hoisted(() => ({ kit: null, assets: [], loading: false }));
vi.mock("@/lib/brand/BrandContext", () => ({ useBrand: () => brand }));
const router = vi.hoisted(() => ({ route: { name: "builder" }, navigate: () => {} }));
vi.mock("../../router", () => ({ useRouter: () => router, routeToUrl: () => "/" }));

import { ChromeProvider } from "../layout/ChromeContext";
import { TemplateBuilder } from "./TemplateBuilder";

/** What a letter measures in the fallback font, and once the template's own
 * font has landed. */
const FALLBACK = 14;
const REAL = 20;
let landed = false;

let webfonts: ReturnType<typeof stubWebfonts>;
beforeEach(() => {
  landed = false;
  brand.loading = false;
  stores.templates.update.mockReset();
  webfonts = stubWebfonts();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    font: "",
    measureText: (line: string) => ({ width: line.length * (landed ? REAL : FALLBACK) }),
  } as unknown as null);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const GAP = 8;
const LEFT = 100;
/** Two texts in a row, as "Speaker, Acme" would sit. */
const row = (fontFamily: string): TemplateSchema => {
  const text = (id: string, label: string, x: number): TemplateField => ({
    id,
    fieldKey: id,
    label,
    type: "text",
    x,
    y: 100,
    width: 200,
    height: 40,
    fontFamily,
    fontWeight: 500,
    fontSizePx: 40,
    lineHeight: 1,
  });
  return {
    id: "t1",
    companyId: "c1",
    name: "Speaker",
    description: "",
    category: "",
    tags: [],
    status: "draft",
    canvasWidth: 1080,
    canvasHeight: 1080,
    backgroundUrl: "",
    captionTemplate: "",
    createdAt: "",
    updatedAt: "",
    fields: [text("title", "Title", LEFT), text("company", "Company", 300)],
    layoutGroups: [
      {
        id: "role",
        name: "Role",
        mode: "stack",
        direction: "horizontal",
        gap: GAP,
        anchor: "start",
        align: "start",
        x: LEFT,
        y: 100,
        crossSize: 40,
        children: ["title", "company"],
      },
    ],
  };
};

/** The builder on a template opened by its address: nothing has loaded its
 * font before. */
async function openBuilder(fontFamily: string) {
  stores.templates.get.mockResolvedValue(row(fontFamily));
  const page = () => (
    <AuthContext.Provider
      value={{ company: { id: "c1", name: "Acme" } as Company } as unknown as AuthState}
    >
      <ChromeProvider>
        <TemplateBuilder templateId="t1" />
      </ChromeProvider>
    </AuthContext.Provider>
  );
  const { container, rerender } = render(page());
  await screen.findByRole("list", { name: "Layers" });
  return {
    /** The brand's uploaded fonts are all in the page. */
    async brandLoaded() {
      brand.loading = false;
      rerender(page());
      await act(async () => {});
    },
    /** Where a text's box starts and how wide it is, on the canvas. */
    box(id: string) {
      const element = container.querySelector<HTMLElement>(`[data-hit="${id}"]`)!;
      const content = element.querySelector<HTMLElement>("[data-field-content]")!;
      const scale = Number(/scale\((.+)\)/.exec(content.style.transform)![1]);
      return {
        x: Math.round(parseFloat(element.style.left) / scale),
        width: parseFloat(content.style.width),
      };
    },
    layer: (name: string) =>
      within(screen.getByRole("list", { name: "Layers" })).getByRole("button", { name }),
  };
}

/** The row laid out with letters this wide. */
const laidOut = (letter: number) => ({
  title: { x: LEFT, width: "Title".length * letter },
  company: { x: LEFT + "Title".length * letter + GAP, width: "Company".length * letter },
});

describe("a stack in the builder, opened before its font is in", () => {
  it("fits its boxes to the letters once the font lands", async () => {
    const { box } = await openBuilder("Builderface One");
    expect({ title: box("title"), company: box("company") }).toEqual(laidOut(FALLBACK));
    landed = true;
    await webfonts.land("Builderface One");
    expect({ title: box("title"), company: box("company") }).toEqual(laidOut(REAL));
  });

  it("does so for a font that lands on its own, as an uploaded one does", async () => {
    const { box } = await openBuilder("Builderface Two");
    landed = true;
    await webfonts.finishLoading();
    expect({ title: box("title"), company: box("company") }).toEqual(laidOut(REAL));
  });

  it("does so for an uploaded one in WebKit, which never says it landed", async () => {
    brand.loading = true;
    const { box, brandLoaded } = await openBuilder("Builderface Four");
    await webfonts.land("Builderface Four"); // Google has no such family.
    expect({ title: box("title"), company: box("company") }).toEqual(laidOut(FALLBACK));
    landed = true;
    await brandLoaded();
    expect({ title: box("title"), company: box("company") }).toEqual(laidOut(REAL));
  });

  it("saves the letters' own widths when it is ungrouped after that", async () => {
    const { layer } = await openBuilder("Builderface Three");
    landed = true;
    await webfonts.land("Builderface Three");

    vi.useFakeTimers();
    stores.templates.update.mockImplementation(async (_id: string, input: object) => input);
    fireEvent.click(layer("Role"));
    fireEvent.keyDown(window, { key: "g", code: "KeyG", metaKey: true, shiftKey: true });
    // A draft saves itself two seconds after a change.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2500);
    });
    const [, saved] = stores.templates.update.mock.calls[0] as [string, TemplateSchema];
    expect(saved.layoutGroups ?? []).toEqual([]);
    const { title, company } = laidOut(REAL);
    expect(saved.fields).toMatchObject([title, company]);
  });

  it("saves nothing when a size field is left untouched after that", async () => {
    const { layer } = await openBuilder("Builderface Five");
    fireEvent.click(layer("Role"));
    const width = screen.getByRole<HTMLInputElement>("textbox", { name: "Width" });
    act(() => width.focus());
    const before = width.value;
    landed = true;
    await webfonts.land("Builderface Five");

    vi.useFakeTimers();
    act(() => width.blur());
    expect(width.value).not.toBe(before);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2500);
    });
    expect(stores.templates.update).not.toHaveBeenCalled();
  });
});
