// What scrolls a details panel's fields, read from the real components under
// the real style sheet. The same fields sit on the fill page, which scrolls as
// one document below 1024, and in Generate's editor, a fixed sheet below 1180
// with no page behind it. happy-dom has no layout, so this holds the rules and
// not the pixels: the room the fields get is looked at in a browser.

import React from "react";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import type { ChatDraft } from "@/lib/generate/chat";
import type { TemplateSchema } from "@/lib/types";

const templates = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/lib/stores", () => ({ stores: { templates } }));
vi.mock("@/lib/auth/AuthContext", () => ({ useAuth: () => ({ role: "member" }) }));
vi.mock("@/lib/brand/BrandContext", () => ({ useBrand: () => ({ kit: null, assets: [] }) }));
vi.mock("../../router", () => ({
  useRouter: () => ({ route: { name: "template", templateId: "t-1" }, navigate: () => {} }),
  routeToUrl: () => "/templates/t-1",
}));
vi.mock("../SchemaRenderer", () => ({ SchemaRenderer: React.forwardRef(() => null) }));

const { EditorPanel } = await import("../generate/EditorPanel");
const { TemplateUsePage } = await import("../TemplateUsePage");

const TEMPLATE: TemplateSchema = {
  id: "t-1",
  companyId: "co-1",
  name: "Event promo",
  description: "",
  category: "",
  tags: [],
  status: "published",
  canvasWidth: 1080,
  canvasHeight: 1350,
  backgroundUrl: "",
  fields: [
    {
      id: "headline",
      label: "Headline",
      fieldKey: "headline",
      type: "text",
      x: 0,
      y: 0,
      width: 1000,
      height: 120,
    },
  ],
  captionTemplate: "",
  createdAt: "2026-12-31T00:00:00Z",
  updatedAt: "2026-12-31T00:00:00Z",
};
const DRAFT: ChatDraft = {
  id: "a",
  proposal: {
    templateId: "t-1",
    templateName: "Event promo",
    values: { headline: "Paint night" },
    caption: "",
    why: "",
    imageFieldsNeeded: [],
  },
  schema: TEMPLATE,
  canvas: { width: 1080, height: 1350 },
  values: { headline: "Paint night" },
};

const BELOW_1024 = [
  [390, 844],
  [390, 664],
  [768, 1024],
  [1023, 768],
];
const FROM_1024 = [
  [1024, 768],
  [1180, 800],
  [1440, 900],
];

/** The window, as the style sheet's media queries and the components see it. */
const resize = (width: number, height: number) =>
  (
    window as unknown as {
      happyDOM: { setViewport(size: { width: number; height: number }): void };
    }
  ).happyDOM.setViewport({ width, height });

const sheet = document.createElement("style");
beforeEach(() => {
  // happy-dom keeps `overflow` apart from `overflow-y`, so the later of the
  // two wins only once the shorthand is spelled out.
  sheet.textContent = readFileSync("src/styles/brand-templates.css", "utf8").replace(
    /(?<![\w-])overflow:\s*([\w-]+)(?:\s+([\w-]+))?\s*;/g,
    (_, x: string, y = x) => `overflow-x: ${x}; overflow-y: ${y};`,
  );
  document.head.append(sheet);
});
afterEach(() => {
  sheet.remove();
  resize(1024, 768);
});

const fieldsStyle = (container: HTMLElement) =>
  getComputedStyle(container.querySelector(".sp-details__fields")!);

/** Generate's editor as GeneratePage opens it: a sheet below 1180. */
function editorAt(width: number, height: number) {
  resize(width, height);
  const { container } = render(
    <EditorPanel
      drafts={[DRAFT]}
      photo={null}
      selectedDraftId="a"
      onSelectDraft={() => {}}
      onEdit={() => {}}
      onClose={() => {}}
      presentation={width < 1180 ? "sheet" : "inline"}
    />,
  );
  expect(screen.getByLabelText("Headline")).toBeTruthy();
  return fieldsStyle(container);
}

/** The fill page's fields twice: its loading panel's, then its form's. */
async function fillPageAt(width: number, height: number) {
  resize(width, height);
  let land = (_: TemplateSchema) => {};
  templates.get.mockReturnValue(new Promise<TemplateSchema>((resolve) => (land = resolve)));
  const { container } = render(<TemplateUsePage templateId="t-1" />);
  expect(screen.getByRole("status", { name: "Loading template" })).toBeTruthy();
  const loading = fieldsStyle(container).overflowY;
  await act(async () => land(TEMPLATE));
  expect(screen.getByLabelText("Headline")).toBeTruthy();
  return { loading, form: fieldsStyle(container).overflowY };
}

describe("a details panel's fields", () => {
  it.each([...BELOW_1024, ...FROM_1024])(
    "scroll inside Generate's editor at %i by %i",
    (width, height) => {
      expect(editorAt(width, height).overflowY).toBe("auto");
    },
  );

  it.each(BELOW_1024)("scroll with the fill page at %i by %i", async (width, height) => {
    expect(await fillPageAt(width, height)).toEqual({ loading: "visible", form: "visible" });
  });

  it.each(FROM_1024)("scroll inside the fill page's panel at %i by %i", async (width, height) => {
    expect(await fillPageAt(width, height)).toEqual({ loading: "auto", form: "auto" });
  });

  it("start from their own height in the editor on a short phone, so its stage gives way", () => {
    expect(editorAt(390, 664).flexBasis).toBe("auto");
  });
});
