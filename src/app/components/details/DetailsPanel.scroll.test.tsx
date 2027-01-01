// What scrolls a details panel's fields, read from the real components under
// the real style sheets. The same fields sit on the fill page, which scrolls as
// one document below 1024, and in Generate's editor, a fixed sheet below 1180
// that holds the page behind it still, and whose preview gives way on a phone
// held sideways. happy-dom has no layout, so this holds the rules and not the
// pixels: the room the fields get is looked at in a browser.

import React from "react";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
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
const canvas = vi.hoisted(() => ({ warnings: [] as string[] }));
vi.mock("../SchemaRenderer", () => ({
  SchemaRenderer: React.forwardRef<
    unknown,
    { schema: TemplateSchema; onWarnings?(warnings: string[]): void }
  >(({ schema, onWarnings }, _ref) => {
    if (schema.name === "Broken") throw new Error("This one can't be drawn");
    React.useEffect(() => onWarnings?.(canvas.warnings), [onWarnings]);
    return null;
  }),
}));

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
const SIDEWAYS = [
  [844, 390],
  [667, 375],
  [932, 430],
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
  sheet.textContent = ["tokens", "socialpaint", "brand-templates"]
    .map((name) => readFileSync(`src/styles/${name}.css`, "utf8"))
    .join("\n")
    .replace(
      /(?<![\w-])overflow:\s*([\w-]+)(?:\s+([\w-]+))?\s*;/g,
      (_, x: string, y = x) => `overflow-x: ${x}; overflow-y: ${y};`,
    );
  document.head.append(sheet);
});
afterEach(() => {
  sheet.remove();
  canvas.warnings = [];
  resize(1024, 768);
});

const styleIn = (container: HTMLElement, part: string) =>
  getComputedStyle(container.querySelector(part)!);

/** Generate's editor as GeneratePage opens it: a sheet below 1180. */
function editorAt(width: number, height: number, draft = DRAFT, ...others: ChatDraft[]) {
  resize(width, height);
  const editor = (selected: string) => (
    <div className="sp-chat-page" data-state="thread">
      <EditorPanel
        drafts={[draft, ...others]}
        photo={null}
        selectedDraftId={selected}
        onSelectDraft={() => {}}
        onEdit={() => {}}
        onClose={() => {}}
        presentation={width < 1180 ? "sheet" : "inline"}
      />
    </div>
  );
  const { container, unmount, rerender } = render(editor("a"));
  if (draft.schema) expect(screen.getByLabelText("Headline")).toBeTruthy();
  return {
    unmount,
    select: (id: string) => rerender(editor(id)),
    style: (part: string) => styleIn(container, part),
  };
}
const PANEL = ".sp-tchat-details";
const FIELDS = ".sp-details__fields";
const PREVIEW = ".sp-details__stage";
const WARNING = ".sp-details__warning";

/** The fill page's fields twice: its loading panel's, then its form's. */
async function fillPageAt(width: number, height: number) {
  resize(width, height);
  let land = (_: TemplateSchema) => {};
  templates.get.mockReturnValue(new Promise<TemplateSchema>((resolve) => (land = resolve)));
  const { container } = render(<TemplateUsePage templateId="t-1" />);
  expect(screen.getByRole("status", { name: "Loading template" })).toBeTruthy();
  const loading = styleIn(container, FIELDS).overflowY;
  await act(async () => land(TEMPLATE));
  expect(screen.getByLabelText("Headline")).toBeTruthy();
  return { loading, form: styleIn(container, FIELDS).overflowY };
}

describe("a details panel's fields", () => {
  it.each([...BELOW_1024, ...SIDEWAYS, ...FROM_1024])(
    "scroll inside Generate's editor at %i by %i",
    (width, height) => {
      expect(editorAt(width, height).style(FIELDS).overflowY).toBe("auto");
    },
  );

  it.each([...BELOW_1024, ...SIDEWAYS])(
    "scroll with the fill page at %i by %i",
    async (width, height) => {
      expect(await fillPageAt(width, height)).toEqual({ loading: "visible", form: "visible" });
    },
  );

  it.each(FROM_1024)("scroll inside the fill page's panel at %i by %i", async (width, height) => {
    expect(await fillPageAt(width, height)).toEqual({ loading: "auto", form: "auto" });
  });

  it("start from their own height in the editor on a short phone, so its stage gives way", () => {
    expect(editorAt(390, 664).style(FIELDS).flexBasis).toBe("auto");
  });
});

describe("Generate's editor on a phone held sideways", () => {
  it.each(SIDEWAYS)("puts its preview out of sight at %i by %i", (width, height) => {
    const preview = editorAt(width, height).style(PREVIEW);
    expect(preview.position).toBe("absolute");
    expect(preview.inset).toMatch(/^-100000px /);
    // Still laid out: Download PNG exports this canvas, and hiding it any
    // other way changes the picture.
    expect(preview.display).toBe("flex");
    expect(preview.visibility).not.toBe("hidden");
  });

  it.each([...BELOW_1024, ...FROM_1024])("shows it at %i by %i", (width, height) => {
    expect(editorAt(width, height).style(PREVIEW).position).not.toBe("absolute");
  });

  it("keeps a message that is in the preview's place", () => {
    const { style } = editorAt(844, 390, { ...DRAFT, schema: null });
    expect(screen.getByText("Event promo is no longer available.")).toBeTruthy();
    expect(style(PREVIEW).position).not.toBe("absolute");
  });

  it("keeps the message of a size that can't be drawn, opened after one that can", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const broken = { ...DRAFT, id: "b", schema: { ...TEMPLATE, name: "Broken" } };
    const { select, style } = editorAt(844, 390, DRAFT, broken);
    select("b");
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
    expect(style(PREVIEW).position).not.toBe("absolute");
    log.mockRestore();
  });

  it("keeps room for one whole field, and scrolls when a window is too short for that", () => {
    const sideways = editorAt(844, 390);
    expect(sideways.style(PANEL).gap).toBe("12px");
    expect(sideways.style(FIELDS).minHeight).toBe("calc(44px + 24px)");
    expect(sideways.style(PANEL).overflowY).toBe("auto");
    sideways.unmount();
    expect(editorAt(390, 664).style(PANEL).overflowY).not.toBe("auto");
  });

  it("keeps the preview's warning, except while a field shows an error", () => {
    canvas.warnings = ["The group can't shrink to fit."];
    const empty = (optional: boolean): ChatDraft => ({
      ...DRAFT,
      values: { headline: "" },
      schema: { ...TEMPLATE, fields: [{ ...TEMPLATE.fields[0], optional }] },
    });
    const fine = editorAt(844, 390, empty(true));
    expect(fine.style(WARNING).position).not.toBe("absolute");
    expect(fine.style(WARNING).margin).toBe("0px");
    fine.unmount();
    const missing = editorAt(844, 390, empty(false));
    expect(screen.getByLabelText("Headline").getAttribute("aria-invalid")).toBe("true");
    expect(missing.style(WARNING).position).toBe("absolute");
  });

  it("opens a dropdown's list from its foot, and under the field everywhere else", () => {
    const office = { ...TEMPLATE.fields[0], id: "office", fieldKey: "office", label: "Office" };
    const fields = [
      ...TEMPLATE.fields,
      { ...office, type: "select" as const, options: ["Denver"] },
    ];
    const list = (width: number, height: number) => {
      const editor = editorAt(width, height, { ...DRAFT, schema: { ...TEMPLATE, fields } });
      fireEvent.click(screen.getByRole("combobox", { name: "Office" }));
      const { top, bottom, maxHeight } = editor.style("[role=listbox]");
      editor.unmount();
      return { top, bottom, maxHeight };
    };
    const sideways = list(844, 390);
    expect(sideways.top).toBe("auto");
    expect(sideways.bottom).toContain("safe-area-inset-bottom");
    expect(sideways.maxHeight).toContain("100dvh");
    expect(list(390, 664).top).toMatch(/px$/);
  });

  it("takes the app bar's place, which it starts under everywhere else", () => {
    const sideways = editorAt(844, 390);
    const { inset, zIndex, maxHeight } = sideways.style(".sp-chat-editor-sheet");
    // Without the window's height as its limit, Chromium loses the fields'
    // place when the phone turns.
    expect([inset, zIndex, maxHeight]).toEqual(["0", "300", "100dvh"]);
    sideways.unmount();
    expect(editorAt(390, 844).style(".sp-chat-editor-sheet").zIndex).toBe("50");
  });
});

describe("the page behind Generate's editor", () => {
  const page = () => getComputedStyle(document.documentElement);

  it.each([...BELOW_1024, ...SIDEWAYS])("holds still under it at %i by %i", (width, height) => {
    editorAt(width, height);
    expect(page().overflowY).toBe("hidden");
    // The composer's room, which Safari scrolls the page to give a field.
    expect([page().scrollPaddingTop, page().scrollPaddingBottom]).toEqual(["0", "0"]);
  });

  it("scrolls and keeps the composer's room with no editor open", () => {
    resize(390, 844);
    render(<div className="sp-chat-page" data-state="thread" />);
    expect(page().overflowY).not.toBe("hidden");
    expect(page().scrollPaddingBottom).toContain("200px");
  });

  it("does both beside an editor that is not a sheet", () => {
    editorAt(1180, 800);
    expect(page().overflowY).not.toBe("hidden");
    expect(page().scrollPaddingBottom).toContain("200px");
  });
});
