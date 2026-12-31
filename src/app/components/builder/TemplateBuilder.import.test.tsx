import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "@/lib/auth/AuthContext";
import type {
  Company,
  DesignImportResult,
  ElementImportResult,
  TemplateField,
  TemplateSchema,
} from "@/lib/types";
import { stubWebfonts } from "@/test/webfonts";

const stores = vi.hoisted(() => ({
  templates: { get: vi.fn(), create: vi.fn(), update: vi.fn() },
  companies: { listCanvasSizes: async () => [] },
  designImport: { isConfigured: () => true, importElementsFromUrl: vi.fn() },
}));
vi.mock("@/lib/stores", () => ({ stores }));
vi.mock("@/lib/brand/BrandContext", () => ({
  useBrand: () => ({ kit: null, assets: [], loading: false }),
}));
const router = vi.hoisted(() => ({ route: { name: "builder" }, navigate: () => {} }));
vi.mock("../../router", () => ({ useRouter: () => router, routeToUrl: () => "/" }));

import { ChromeProvider } from "../layout/ChromeContext";
import { TemplateBuilder } from "./TemplateBuilder";
import { clearStart, handOffStart } from "./startHandoff";

// An import into the builder, from Figma's answer to the canvas. What the
// width of a font is read off is lib/figma/drawnWidth.ts's, tested there.

const COPY = "Doors open at six";
/** What a letter takes at the font's normal width. */
const LETTER = 20;
/** The width its designer narrowed the headline to. */
const DRAWN = 82.25;

let webfonts: ReturnType<typeof stubWebfonts>;
beforeEach(() => {
  webfonts = stubWebfonts();
  // The font has every letter, at every width down to condensed.
  const file = { weight: "600", style: "normal", stretch: "75% 100%" } as FontFace;
  vi.mocked(document.fonts.load).mockResolvedValue([file]);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    font: "",
    measureText: (line: string) => ({ width: line.length * LETTER }),
  } as unknown as null);
  // The page is what measures a narrow width.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    const percent = parseFloat(this.style.fontStretch) || 100;
    return new DOMRect(0, 0, (this.textContent!.length * LETTER * percent) / 100, 0);
  });
});
afterEach(() => {
  clearStart();
  vi.restoreAllMocks();
});

const width = Math.ceil((COPY.length * LETTER * DRAWN) / 100);
const headline = (fontFamily: string): TemplateField => ({
  id: "f1",
  sourceNodeId: "1:2",
  fieldKey: "headline",
  label: "Headline",
  type: "text",
  placeholder: COPY,
  x: 0,
  y: 0,
  width,
  height: 48,
  fontFamily,
  fontWeight: 600,
  fontSizePx: 40,
  lineHeight: 1.2,
});
/** The same text as it stands in Figma, as wide as its words. */
const layer = {
  id: "1:2",
  type: "TEXT",
  absoluteBoundingBox: { x: 0, y: 0, width, height: 48 },
  style: { textAutoResize: "WIDTH_AND_HEIGHT" },
  lines: { count: 1 },
};

const poster: TemplateSchema = {
  id: "t1",
  companyId: "c1",
  name: "Event",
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
  fields: [
    { id: "f0", fieldKey: "note", label: "Note", type: "text", x: 0, y: 0, width: 9, height: 9 },
  ],
};

const open = (templateId?: string) =>
  render(
    <AuthContext.Provider
      value={{ company: { id: "c1", name: "Acme" } as Company } as unknown as AuthState}
    >
      <ChromeProvider>
        <TemplateBuilder templateId={templateId ?? null} />
      </ChromeProvider>
    </AuthContext.Provider>,
  );

const openHeadline = async () => {
  const layers = await screen.findByRole("list", { name: "Layers" });
  fireEvent.click(await within(layers).findByRole("button", { name: "Headline" }));
};

/** The style the inspector gives for the headline, once the font is in at its
 * normal width and then at every other. */
async function styleOnLanding(fontFamily: string) {
  await webfonts.land(fontFamily);
  await webfonts.land(fontFamily);
  await openHeadline();
  return screen.getByRole("combobox", { name: "Font style" }).textContent;
}

const imported = (fontFamily: string, tree: unknown): DesignImportResult => ({
  backgroundUrl: "",
  canvasWidth: 1080,
  canvasHeight: 1080,
  suggestedFields: [headline(fontFamily)],
  warnings: [],
  tree,
});

it("sets a graphic's text at the font width Figma drew it at", async () => {
  const tree = { id: "0:1", type: "FRAME", children: [layer] };
  handOffStart({ kind: "import", result: imported("Bricolage Grotesque", tree) });
  open();
  await act(async () => {});
  expect(await styleOnLanding("Bricolage Grotesque")).toBe("SemiBold 82.25%");
});

it("lands it with everything else measured when the drawing can't be read", async () => {
  const said = vi.spyOn(console, "error").mockImplementation(() => {});
  const tree = { id: "0:1", type: "FRAME", children: [null] };
  handOffStart({ kind: "import", result: imported("Archivo", tree) });
  open();
  await act(async () => {});
  await webfonts.land("Archivo");
  await openHeadline();
  expect(screen.getByRole("combobox", { name: "Font style" }).textContent).toBe("SemiBold");
  // The limit is measured after the width is read.
  const inspector = screen.getByRole("region", { name: "Inspector" });
  fireEvent.click(within(inspector).getByRole("radio", { name: "Form" }));
  const limit = screen.getByLabelText<HTMLInputElement>("Max characters");
  expect(Number(limit.value)).toBeGreaterThan(0);
  expect(said).toHaveBeenCalledWith("Font widths not read", expect.any(TypeError));
});

it("does so for a layer pasted on its own", async () => {
  stores.templates.get.mockResolvedValue(poster);
  const result: ElementImportResult = {
    elementWidth: width,
    elementHeight: 48,
    fields: [headline("Open Sans")],
    units: [],
    warnings: [],
    sourceUrl: "",
    tree: layer,
  };
  stores.designImport.importElementsFromUrl.mockResolvedValue(result);
  open("t1");
  await screen.findByRole("list", { name: "Layers" });
  const url = "https://www.figma.com/design/abcdefghijklmnopqrstuv/File?node-id=1-2";
  const paste = Object.assign(new Event("paste"), {
    clipboardData: { items: [], getData: () => url },
  });
  await act(async () => void window.dispatchEvent(paste));
  expect(await styleOnLanding("Open Sans")).toBe("SemiBold 82.25%");
});
