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
vi.mock("@/lib/brand/BrandContext", () => {
  const brand = { kit: null, assets: [], loading: false };
  return { useBrand: () => brand };
});
vi.mock("../../router", () => {
  const router = { route: { name: "builder" }, navigate: () => {} };
  return { useRouter: () => router, routeToUrl: () => "/" };
});

import { DEFAULT_FILL_HEX } from "../SchemaRenderer";
import { ChromeProvider } from "../layout/ChromeContext";
import { TemplateBuilder } from "./TemplateBuilder";

/** The canvas draws at this zoom while its window has no size. */
const SCALE = 0.4;

const rect = (id: string, label: string, over: Partial<TemplateField>): TemplateField => ({
  id,
  fieldKey: id,
  label,
  type: "shape",
  shape: "rect",
  static: true,
  x: 100,
  y: 100,
  width: 300,
  height: 1.5,
  colorHex: DEFAULT_FILL_HEX,
  ...over,
});
const TEMPLATE: TemplateSchema = {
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
  fields: [
    // Flush with the top of the card, so half a pixel off a whole place.
    rect("line", "Rule", { y: 298.5 }),
    rect("card", "Card", { x: 500, y: 300, width: 200.4, height: 200, zIndex: 2 }),
  ],
};

beforeEach(() => {
  stubWebfonts();
  stores.templates.get.mockResolvedValue(TEMPLATE);
  stores.templates.update.mockReset();
  stores.templates.update.mockImplementation(async (_id: string, input: object) => input);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function openBuilder() {
  const { container } = render(
    <AuthContext.Provider
      value={{ company: { id: "c1", name: "Acme" } as Company } as unknown as AuthState}
    >
      <ChromeProvider>
        <TemplateBuilder templateId="t1" />
      </ChromeProvider>
    </AuthContext.Provider>,
  );
  const layers = within(await screen.findByRole("list", { name: "Layers" }));
  vi.useFakeTimers();
  const boxes = () => [...container.querySelectorAll<HTMLElement>("[data-overlay-root] div")];
  return {
    pick: (name: string, keys = {}) =>
      fireEvent.click(layers.getByRole("button", { name: `${name}, fixed` }), keys),
    element: (id: string) => container.querySelector<HTMLElement>(`[data-hit="${id}"]`)!,
    /** The bottom right handle of what is selected. */
    corner: () =>
      boxes().find(({ style }) => style.left === "100%" && style.top === "100%" && style.cursor)!,
  };
}

/** What the draft saves two seconds after a change. */
async function saved() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(2500);
  });
  const [, draft] = stores.templates.update.mock.lastCall as [string, TemplateSchema];
  return draft.fields.map((f) => [f.x, f.y, f.width, f.height]);
}

/** Pull something this far, in canvas px, and give back what is saved. */
async function pull(from: HTMLElement, x: number, y: number) {
  const at = { pointerId: 1, button: 0 };
  const moved = { ...at, clientX: x * SCALE, clientY: y * SCALE };
  act(() => {
    fireEvent.pointerDown(from, { ...at, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(window, moved);
    fireEvent.pointerUp(window, moved);
  });
  return saved();
}

const FLUSH_AFTER_MOVE = [
  [140, 358.5, 300, 1.5],
  [540, 360, 200, 200],
];

describe("a line with a fraction, as the builder saves it", () => {
  it("keeps it when it is moved, and a card is rounded to whole pixels", async () => {
    const { pick, element } = await openBuilder();
    pick("Rule");
    pick("Card", { shiftKey: true });
    expect(await pull(element("card"), 40.3, 60.4)).toEqual(FLUSH_AFTER_MOVE);
  });

  it("puts one that is centered on the canvas exactly there", async () => {
    const { element } = await openBuilder();
    fireEvent.contextMenu(element("line"));
    fireEvent.click(screen.getByText("Center vertically on canvas"));
    expect((await saved())[0]).toEqual([100, 539.25, 300, 1.5]);
  });

  describe("in a group with the card", () => {
    beforeEach(() => {
      stores.templates.get.mockResolvedValue({
        ...TEMPLATE,
        layoutGroups: [
          {
            id: "g1",
            name: "Header",
            mode: "free",
            direction: "vertical",
            gap: 0,
            anchor: "start",
            align: "start",
            x: 100,
            y: 298.5,
            crossSize: 600.4,
            children: ["line", "card"],
          },
        ],
      });
    });

    it("keeps it when the group is moved", async () => {
      const { element } = await openBuilder();
      const [line, card] = await pull(element("group:g1"), 40.3, 60.4);
      expect([line, card.slice(0, 2)]).toEqual([FLUSH_AFTER_MOVE[0], [540, 360]]);
    });

    it("stays on the card when the group is centered on the canvas", async () => {
      const { element } = await openBuilder();
      fireEvent.contextMenu(element("group:g1"));
      fireEvent.click(screen.getByText("Center on canvas"));
      // The group is 201.5 tall, so its top belongs at 439.25 and the card's at
      // 440.75, which is saved as 441.
      const [line, card] = await saved();
      expect([line, card.slice(0, 2)]).toEqual([
        [240, 439.5, 300, 1.5],
        [640, 441],
      ]);
    });
  });

  // The card is saved on a whole pixel, up to a pixel off, and the line isn't.
  describe("on the edge of a card that is between two pixels", () => {
    const card = { x: 500.5, y: 300.25, width: 200, height: 200.5 };
    const both = (over: Partial<TemplateSchema> = {}, line: Partial<TemplateField> = {}) => {
      stores.templates.get.mockResolvedValue({
        ...TEMPLATE,
        fields: [
          rect("line", "Rule", { x: 500.5, y: 298.75, width: 200, ...line }),
          rect("card", "Card", { ...card, zIndex: 2 }),
        ],
        ...over,
      });
    };
    const grouped: Partial<TemplateSchema> = {
      layoutGroups: [
        {
          id: "g1",
          name: "Header",
          mode: "free",
          direction: "vertical",
          gap: 0,
          anchor: "start",
          align: "start",
          x: 0,
          y: 0,
          crossSize: 0,
          children: ["line", "card"],
        },
      ],
    };
    const pickBoth = async () => {
      const builder = await openBuilder();
      builder.pick("Rule");
      builder.pick("Card", { shiftKey: true });
      return builder;
    };
    beforeEach(() => both());

    it("stays there when the two are dragged", async () => {
      const { element } = await pickBoth();
      // Their left edges stop at the canvas's middle, 540.
      expect(await pull(element("card"), 40.3, 60.4)).toEqual([
        [540, 359.5, 200, 1.5],
        [540, 361, 200, 201],
      ]);
    });

    it("stays there when it is under the card, which ends almost a pixel further", async () => {
      both({}, { y: 500.75 });
      const { element } = await pickBoth();
      // From 361, and 201 tall for 200.5.
      expect(await pull(element("card"), 40.3, 60.4)).toEqual([
        [540, 562, 200, 1.5],
        [540, 361, 200, 201],
      ]);
    });

    it("stays there when they go a pixel at a time", async () => {
      await pickBoth();
      fireEvent.keyDown(window, { key: "ArrowDown" });
      fireEvent.keyDown(window, { key: "ArrowDown", shiftKey: true });
      expect(await saved()).toEqual([
        [501, 309.5, 200, 1.5],
        [501, 311, 200, 201],
      ]);
    });

    it("stays there when they are resized together", async () => {
      const { corner } = await pickBoth();
      const [line, box] = await pull(corner(), -40, -40.5);
      expect(line.slice(0, 2)).toEqual([box[0], box[1] - line[3]]);
      expect(box).toEqual([501, 300, 160, 160]);
    });

    it.each([
      ["over", 298.75, 1.5, 441, 439.5],
      ["under", 500.75, 2.5, 439, 640],
    ])(
      "stays there, %s the card, when their group is centered on the canvas",
      async (_, y, height, cardTo, lineTo) => {
        both(grouped, { y, height });
        const { element } = await openBuilder();
        fireEvent.contextMenu(element("group:g1"));
        fireEvent.click(screen.getByText("Center on canvas"));
        const [line, box] = await saved();
        expect([line.slice(0, 2), box.slice(0, 2)]).toEqual([
          [440, lineTo],
          [440, cardTo],
        ]);
      },
    );
  });

  // The first line's top is the highest. Its card comes up to it, and the
  // second line leaves its own card.
  it("lines up with what it is aligned with, whatever its card does", async () => {
    stores.templates.get.mockResolvedValue({
      ...TEMPLATE,
      fields: [
        rect("line", "Rule", { x: 100, y: 100.5, width: 200 }),
        rect("card", "Card", { x: 100, y: 102, width: 200, height: 200, zIndex: 2 }),
        rect("line2", "Rule two", { x: 500, y: 298.5, width: 200, zIndex: 3 }),
        rect("card2", "Card two", { x: 500, y: 300, width: 200, height: 200, zIndex: 4 }),
      ],
    });
    const { pick, element } = await openBuilder();
    pick("Rule");
    for (const name of ["Card", "Rule two", "Card two"]) pick(name, { shiftKey: true });
    fireEvent.contextMenu(element("card"));
    fireEvent.click(screen.getByText("Align top"));
    const [line, , line2] = await saved();
    expect([line[1], line2[1]]).toEqual([100.5, 100.5]);
  });

  it("keeps two decimals when a selection it is in is resized", async () => {
    const { pick, corner } = await openBuilder();
    pick("Rule");
    pick("Card", { shiftKey: true });
    const [line, card] = await pull(corner(), -60, -40);
    expect(line).toEqual([100, 298.5, 270, 1.2]);
    expect(card).toEqual([460, 300, 180, 160]);
  });
});
