import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FieldEffect, LayoutGroup, TemplateField } from "@/lib/types";
import { createCanvasMeasurer } from "@/lib/render/autoFit";
import { clipPathFor } from "@/lib/render/clip";
import { computeLayout } from "@/lib/render/layout";

vi.mock("@/lib/brand/BrandContext", () => ({ useBrand: () => ({ kit: null }) }));

import { DEFAULT_FILL_HEX, FieldBox, SchemaRenderer } from "../SchemaRenderer";
import { FieldOverlayEditor, type CanvasViewApi } from "./FieldOverlayEditor";

const CANVAS = { width: 1080, height: 1080 };
/** The canvas draws at this zoom until its window has a size, and in
 * happy-dom it never gets one unless a test gives it one. */
const UNSEEN_SCALE = 0.4;

/** One pixel. A data URL paints at once, with no fetch. */
const PHOTO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

/** A fixed text trimmed to its capitals: the g hangs below the box. */
const TIGHT: TemplateField = {
  id: "el",
  fieldKey: "el",
  label: "Name",
  type: "text",
  static: true,
  staticValue: "Evangeline",
  x: 80,
  y: 80,
  width: 285,
  height: 39,
  fontSizePx: 56,
  lineHeight: 0.7,
};
const box = (over: Partial<TemplateField>): TemplateField => ({
  ...TIGHT,
  staticValue: undefined,
  width: 200,
  height: 200,
  cornerRadius: { tl: 24, tr: 24, br: 24, bl: 24 },
  colorHex: DEFAULT_FILL_HEX,
  ...over,
});

const ignore = () => {};

/** The builder's canvas over these fields, and its parts. */
function canvas(
  fields: TemplateField[],
  over: Partial<React.ComponentProps<typeof FieldOverlayEditor>> = {},
) {
  const groups = over.groups ?? [];
  const layout = computeLayout(
    { fields, layoutGroups: groups, canvasWidth: CANVAS.width, canvasHeight: CANVAS.height },
    {},
    null,
    createCanvasMeasurer(),
  );
  const editor = (more: typeof over = {}) => (
    <FieldOverlayEditor
      canvasWidth={CANVAS.width}
      canvasHeight={CANVAS.height}
      backgroundUrl=""
      fields={fields}
      groups={groups}
      layout={layout}
      overflowGroupIds={[]}
      selectedIds={[]}
      onSelect={ignore}
      onChange={ignore}
      onMoveSelection={ignore}
      onReorderChildren={ignore}
      tool="move"
      onDraw={ignore}
      onDropElement={ignore}
      onDropFiles={ignore}
      onContextMenu={ignore}
      onRequestLabelFocus={ignore}
      onTransformSelection={ignore}
      {...over}
      {...more}
    />
  );
  const { container, rerender } = render(editor());
  const find = (selector: string) => container.querySelector<HTMLElement>(selector)!;
  return {
    layout,
    viewport: find(".sp-canvas-viewport"),
    artboard: find("[data-overlay-root]"),
    element: (id: string) => find(`[data-hit="${id}"]`),
    /** What Enter on a selected fixed text does. */
    edit: (id: string) => rerender(editor({ selectedIds: [id], editRequest: { id, at: 1 } })),
  };
}

/** Everything in an element, itself included, that cuts what it holds. */
const clips = (root: HTMLElement): string[] =>
  [root, ...root.querySelectorAll<HTMLElement>("*")]
    .map(({ style }) => ({
      overflow: style.overflow,
      at: style.borderRadius,
      path: style.clipPath,
    }))
    .filter(({ overflow, path }) => (overflow && overflow !== "visible") || path)
    .map(({ overflow, at, path }) => [overflow, at, path].filter(Boolean).join(" "));

describe("what the builder's canvas cuts", () => {
  it.each<[string, TemplateField]>([
    ["a line of text", TIGHT],
    ["lines of text", { ...TIGHT, type: "multiline", staticValue: "Typography\njumping" }],
    ["text on a plate", { ...TIGHT, plateColor: DEFAULT_FILL_HEX }],
  ])("is nothing of %s, so letters hang past a tight box", (_name, field) => {
    expect(clips(canvas([field]).element("el"))).toEqual([]);
  });

  it.each<[string, TemplateField]>([
    ["text", TIGHT],
    ["a photo", box({ type: "image", staticValue: PHOTO })],
    [
      "a cropped photo",
      box({
        type: "image",
        staticValue: PHOTO,
        imageRect: { x: -0.3, y: -0.4, width: 1.6, height: 1.6 },
      }),
    ],
    ["a rectangle", box({ type: "shape", shape: "rect" })],
    [
      "a rectangle with an inner shadow",
      box({
        type: "shape",
        shape: "rect",
        effects: [{ type: "innerShadow", x: 0, y: 6, blur: 16, color: DEFAULT_FILL_HEX }],
      }),
    ],
    ["an ellipse", box({ type: "shape", shape: "ellipse" })],
  ])("is what the renderer cuts, for %s", (_name, field) => {
    const { container } = render(<FieldBox field={field} value={undefined} brandKit={null} />);
    expect(clips(canvas([field]).element("el"))).toEqual(clips(container));
  });

  it("is a photo at its own frame and corners", () => {
    const photo = box({ type: "image", staticValue: PHOTO });
    expect(clips(canvas([photo]).element("el"))).toEqual(["hidden 24px"]);
  });

  it("is a field in a stack that clips its content, at the stack's frame", () => {
    const stack: LayoutGroup = {
      id: "stack",
      name: "Stack",
      mode: "stack",
      direction: "vertical",
      gap: 24,
      anchor: "start",
      align: "start",
      x: 80,
      y: 80,
      crossSize: 160,
      mainSize: 30,
      clip: true,
      children: ["el"],
    };
    const { element, layout } = canvas([TIGHT], { groups: [stack] });
    const frame = layout.clipRects.get("el")!;
    const at = layout.fieldRects.get("el")!;
    expect(clips(element("el"))).toEqual([clipPathFor(at, frame, 0, UNSEEN_SCALE)]);
  });
});

describe("a pill's outline on the builder's canvas", () => {
  it("is the export's, at the size the words give the pill", () => {
    const pill = { ...TIGHT, plateColor: DEFAULT_FILL_HEX, strokeColor: DEFAULT_FILL_HEX };
    const { element, layout } = canvas([pill]);
    const rect = layout.fieldRects.get("el")!;
    expect(rect.width).not.toBe(pill.width);
    const { container } = render(
      <FieldBox field={pill} value={undefined} brandKit={null} rect={rect} />,
    );
    // The same drawing, but for the name each gives its clip.
    const drawn = (within: Element) => {
      const svg = within.querySelector("svg")!;
      return svg.outerHTML.split(svg.querySelector("clipPath")!.id).join("clip");
    };
    expect(drawn(element("el").querySelector("[data-field-content]")!)).toBe(drawn(container));
  });
});

describe("grain on the builder's canvas", () => {
  it.each([0.5, 2, 8])("is the export's, at %d px a grain", (size) => {
    const canvasEffects: FieldEffect[] = [
      { type: "noise", color: DEFAULT_FILL_HEX, size, density: 1, seed: 1 },
    ];
    /** How the one element that paints grain paints it: a background, or
     * an image laid from the canvas's corner and cut at its edge. */
    const grainOf = (root: HTMLElement) => {
      const painted = [...root.querySelectorAll<HTMLElement>("*")].filter(
        (el) => el.tagName === "IMG" || el.style.backgroundImage.startsWith("url("),
      );
      expect(painted).toHaveLength(1);
      const [el] = painted;
      if (el.tagName === "IMG") return [el.outerHTML, el.parentElement!.style.overflow];
      const { backgroundImage, backgroundSize, backgroundRepeat, imageRendering } = el.style;
      return { backgroundImage, backgroundSize, backgroundRepeat, imageRendering };
    };
    const graphic = {
      id: "t1",
      companyId: "c1",
      name: "Grain",
      description: "",
      category: "",
      tags: [],
      status: "published" as const,
      canvasWidth: CANVAS.width,
      canvasHeight: CANVAS.height,
      backgroundUrl: "",
      fields: [],
      captionTemplate: "",
      createdAt: "",
      updatedAt: "",
      canvasEffects,
    };
    const { container } = render(
      <SchemaRenderer schema={graphic} values={{}} brandKit={null} instrument={false} />,
    );
    expect(grainOf(canvas([], { canvasEffects }).artboard)).toEqual(grainOf(container));
  });
});

describe("editing a text in place", () => {
  const size = (width: number, height: number) => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(height);
  };
  afterEach(() => vi.restoreAllMocks());

  /** A window smaller than the artboard at 100%, with the text open. */
  const zoomedIn = () => {
    size(400, 300);
    const api: { current: CanvasViewApi | null } = { current: null };
    const view = canvas([TIGHT], { apiRef: api });
    act(() => api.current!.zoomActual());
    const pan = () =>
      /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/
        .exec(view.artboard.style.transform)!
        .slice(1)
        .map(Number);
    /** The browser scrolling the window to where the caret went. */
    const scroll = (left: number, top: number) => {
      view.viewport.scrollLeft = left;
      view.viewport.scrollTop = top;
      fireEvent.scroll(view.viewport);
    };
    return { ...view, pan, scroll };
  };

  it("cuts nothing at the text's box", () => {
    const { edit, element } = canvas([TIGHT]);
    edit("el");
    expect(screen.getByRole("textbox", { name: "Edit Name content" }).textContent).toBe(
      "Evangeline",
    );
    expect(clips(element("el"))).toEqual([]);
  });

  // With nothing clipped at the box, the next thing out that can scroll is
  // what a browser moves to keep the caret in sight. An artboard that
  // scrolls takes every element with it and stays there.
  it("cuts at the artboard's edge without making the artboard a scroller", () => {
    const { artboard } = canvas([TIGHT]);
    expect(artboard.classList).toContain("overflow-clip");
    expect(artboard.classList).not.toContain("overflow-hidden");
  });

  it("pans to follow the caret, and leaves no scroll behind", () => {
    const { edit, pan, scroll, viewport } = zoomedIn();
    edit("el");
    const [x, y] = pan();
    scroll(120, 40);
    expect(pan()).toEqual([x - 120, y - 40]);
    expect([viewport.scrollLeft, viewport.scrollTop]).toEqual([0, 0]);
  });

  it("follows the caret no further than the artboard's edge, where the line is cut", () => {
    const { edit, pan, scroll } = zoomedIn();
    edit("el");
    scroll(5000, 5000);
    expect(pan()).toEqual([400 - CANVAS.width, 300 - CANVAS.height]);
  });
});
