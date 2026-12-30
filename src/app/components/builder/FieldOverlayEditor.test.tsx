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

// A line is a thin rect: 1.5px from Figma, often, and a drag must leave it so.
describe("a line on the builder's canvas", () => {
  const INK = DEFAULT_FILL_HEX;
  const line = (over: Partial<TemplateField> = {}): TemplateField => ({
    ...box({ type: "shape", shape: "rect", width: 300, height: 1.5, cornerRadius: undefined }),
    colorHex: INK,
    ...over,
  });
  const upright = { width: 1.5, height: 300 };
  const card = line({ id: "card", fieldKey: "card", x: 500, y: 300, width: 200, height: 200 });

  /** Every place a selected box can be pulled by, as the cursor it shows. */
  const pulls = (within: Element) =>
    [...within.querySelectorAll<HTMLElement>("div")]
      .map((el) => el.style.cursor)
      .filter((cursor) => cursor.endsWith("-resize"));

  /** The handle this far along the box and down it. */
  const handle = (within: Element, left: string, top: string) =>
    [...within.querySelectorAll<HTMLElement>("div")].find(
      ({ style }) => style.left === left && style.top === top && style.width === "14px",
    )!;

  /** Pull something this far, in canvas px. */
  const pull = (from: HTMLElement, x: number, y: number, keys: { shiftKey?: boolean } = {}) => {
    const at = { pointerId: 1, button: 0, ...keys };
    act(() => {
      fireEvent.pointerDown(from, { ...at, clientX: 0, clientY: 0 });
      const moved = { ...at, clientX: x * UNSEEN_SCALE, clientY: y * UNSEEN_SCALE };
      fireEvent.pointerMove(window, moved);
      fireEvent.pointerUp(window, moved);
    });
  };
  const sizes = (fields: Array<Partial<TemplateField>>) => fields.map((f) => [f.width, f.height]);

  it("is drawn as the export draws it", () => {
    const { element } = canvas([line()]);
    const { container } = render(
      <FieldBox
        field={line()}
        value={undefined}
        brandKit={null}
        rect={{ x: 80, y: 80, width: 300, height: 1.5 }}
      />,
    );
    const drawn = element("el").querySelector("[data-field-content] svg")!;
    expect(drawn.outerHTML).toBe(container.querySelector("svg")!.outerHTML);
  });

  // Its corners lie on one another: a pull on one also changed the thickness.
  it.each<[string, Partial<TemplateField>, string]>([
    ["1.5px", {}, "ew-resize"],
    ["whole", { height: 3 }, "ew-resize"],
    ["upright", upright, "ns-resize"],
  ])("is pulled by its two ends alone: %s", (_case, over, cursor) => {
    const { element } = canvas([line(over)], { selectedIds: ["el"] });
    expect(new Set(pulls(element("el")))).toEqual(new Set([cursor]));
  });

  it.each([
    ["a card", 200],
    ["a dot", 2],
  ])("leaves %s its corners and its edges", (_case, side) => {
    const { element } = canvas([{ ...card, width: side, height: side }], {
      selectedIds: ["card"],
    });
    expect(new Set(pulls(element("card"))).size).toBe(4);
  });

  it("keeps its thickness while an end is pulled, and says so", () => {
    const onChange = vi.fn();
    const { element } = canvas([line()], { selectedIds: ["el"], onChange });
    expect(element("el").querySelector("[data-size-pill]")!.textContent).toBe("300 × 1.5");
    pull(handle(element("el"), "100%", "50%"), 100.4, 8);
    expect(sizes(onChange.mock.calls[0][0])).toEqual([[400, 1.5]]);
  });

  it.each([
    [1.5, 1.35],
    [2, 2],
  ])("gets shorter with Shift, and no thinner than 1px: %d px", (height, thickness) => {
    const onChange = vi.fn();
    const { element } = canvas([line({ height })], { selectedIds: ["el"], onChange });
    pull(handle(element("el"), "100%", "50%"), -30, 0, { shiftKey: true });
    pull(handle(element("el"), "100%", "50%"), -280, 0, { shiftKey: true });
    expect(onChange.mock.calls.map(([fields]) => sizes(fields)[0])).toEqual([
      [270, thickness],
      [20, 1],
    ]);
  });

  // From Figma a line sits wherever its path puts it, often half a pixel off
  // a whole place, and flush with the edge of a card.
  describe("keeps the fraction of its place", () => {
    const FLUSH = { x: 100, y: 298.5 };
    /** What a drag of a line and what is selected with it saves of its place. */
    const moved = (x: number, y: number, others: TemplateField[] = [], over = {}) => {
      const onMoveSelection = vi.fn();
      const { element } = canvas([line({ ...FLUSH, ...over }), ...others, card], {
        selectedIds: ["el", ...others.map((f) => f.id)],
        onMoveSelection,
      });
      pull(element("el"), x, y);
      const [{ fields }] = onMoveSelection.mock.calls[0];
      return [fields[0].x, fields[0].y];
    };

    it("when it is moved: it goes whole pixels", () => {
      expect(moved(40.3, 60.4)).toEqual([140, 358.5]);
      expect(moved(0, -40.4, [], { anchor: "center", y: 299.25 })).toEqual([100, 259.25]);
    });

    it("when it is slanted, whatever its thickness", () => {
      const slanted = { x: 250.53, y: 299.47, height: 2, rotation: 45, anchor: "center" } as const;
      expect(moved(40.3, 60.4, [], slanted)).toEqual([290.53, 359.47]);
    });

    it("unless a guide stops it, at either edge", () => {
      // The card's lower edge is at 500, and the canvas's middle at 540.
      expect(moved(0, 201.2)).toEqual([100, 500]);
      expect(moved(0, 198.6, [], { y: 300 })).toEqual([100, 498.5]);
    });

    it("and goes as far as what is moved with it, guide or no guide", () => {
      const under = line({ id: "under", fieldKey: "under", x: 100, y: 300, height: 100 });
      // Its upper edge stops on the canvas's: 298.5 up. The box under it is
      // saved at 1.5 rounded, 2, and the line stays on that.
      expect(moved(0, -298, [under])).toEqual([100, 0.5]);
    });

    it("when its end is pulled, level or upright", () => {
      const onChange = vi.fn();
      const ends = (over: Partial<TemplateField>, x: number, y: number) => {
        const { element } = canvas([line(over)], { selectedIds: ["el"], onChange });
        pull(handle(element("el"), "100%", "50%"), x, y);
        const [f] = onChange.mock.lastCall![0];
        return [f.x, f.y, f.width, f.height];
      };
      expect(ends(FLUSH, 40.4, 0)).toEqual([100, 298.5, 340, 1.5]);
      // Turned a quarter, 299.25 across, from 150 to 450 down: to 490.
      const turned = { x: 149.25, y: 299.25, rotation: 90 };
      expect(ends(turned, 0, 40.4)).toEqual([129.25, 319.25, 340, 1.5]);
    });
  });

  // It did: a selection with a line in it grew 8 times larger at a touch.
  it("doesn't hold back the selection it is in", () => {
    const onTransformSelection = vi.fn();
    const { artboard } = canvas([line({ y: 300 }), card], {
      selectedIds: ["el", "card"],
      onTransformSelection,
    });
    const frame = [...artboard.children].find((el) => (el as HTMLElement).style.zIndex === "9997")!;
    pull(handle(frame, "100%", "100%"), -62, -20);
    pull(handle(frame, "100%", "100%"), -310, -100);
    expect(onTransformSelection.mock.calls.map(([{ fields }]) => sizes(fields))).toEqual([
      [
        [270, expect.closeTo(1.35)],
        [180, 180],
      ],
      [
        [150, 1], // no thinner than that
        [100, 100],
      ],
    ]);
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
