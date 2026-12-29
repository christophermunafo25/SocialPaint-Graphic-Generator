import { describe, expect, it } from "vitest";
import type { LayoutGroup, TemplateField } from "../types";
import { computeLayout, type Rect } from "../render/layout";
import { fitStacks, type FrameToFit } from "./fitStack";

const CANVAS = { canvasWidth: 1080, canvasHeight: 1350 };

const at = (x: number, y: number, width: number, height: number): Rect => ({
  x,
  y,
  width,
  height,
});

/** A stack as the import proposes it: its settings, held on the frame. */
const stack = (over: Partial<LayoutGroup> & { children: string[] }): LayoutGroup => ({
  id: "g1",
  name: "Stack",
  mode: "stack",
  direction: "vertical",
  gap: 20,
  anchor: "start",
  align: "start",
  x: 0,
  y: 0,
  crossSize: 0,
  ...over,
});

/** The stacks fitted to `painted`, and how far each element moves once the
 * template is laid out with them. */
function fit(stacks: FrameToFit[], painted: Record<string, Rect>) {
  const groups = fitStacks(stacks, (ref) => painted[ref]);
  const fields = Object.entries(painted).map(
    ([key, r]) =>
      ({
        id: key,
        label: key,
        fieldKey: key,
        type: "shape",
        shape: "rect",
        static: true,
        ...r,
      }) as TemplateField,
  );
  const layout = computeLayout({ fields, layoutGroups: groups, ...CANVAS }, {}, null, () => 0);
  const moved = Math.max(
    ...fields.map((f) => {
      const r = layout.fieldRects.get(f.id)!;
      const p = painted[f.fieldKey];
      return Math.max(Math.abs(r.x - p.x), Math.abs(r.y - p.y));
    }),
  );
  return { groups, moved, frame: (id: string) => layout.groupRects.get(id)! };
}

describe("fitStacks", () => {
  it("gives Figma's own numbers back when everything paints in its box", () => {
    const g = stack({
      children: ["a", "b"],
      hugCross: true,
      padding: { top: 12, right: 24, bottom: 16, left: 24 },
    });
    const { groups, moved } = fit([{ group: g, frame: at(100, 100, 348, 168) }], {
      a: at(124, 112, 300, 60),
      b: at(124, 192, 200, 60),
    });
    expect(moved).toBe(0);
    expect(groups).toEqual([{ ...g, x: 100, y: 100, crossSize: 348 }]);
  });

  it("closes the gap by what cap-trimmed text paints past its box", () => {
    // Two lines 40 tall in Figma that paint 60: 10 more above and below.
    const { groups, moved, frame } = fit(
      [{ group: stack({ children: ["a", "b"], hugCross: true }), frame: at(100, 100, 300, 100) }],
      { a: at(100, 90, 300, 60), b: at(100, 150, 200, 60) },
    );
    expect(moved).toBe(0);
    expect(groups[0]).toMatchObject({ gap: 0, y: 90 });
    expect(frame("g1")).toMatchObject({ y: 90, height: 120 });
  });

  it("keeps a hugging frame's padding, and moves its edges", () => {
    const padding = { top: 8, right: 0, bottom: 8, left: 0 };
    const { groups, moved, frame } = fit(
      [{ group: stack({ children: ["a", "b"], padding }), frame: at(100, 100, 300, 116) }],
      { a: at(100, 98, 300, 60), b: at(100, 158, 200, 60) },
    );
    expect(moved).toBe(0);
    expect(groups[0].padding).toEqual(padding);
    expect(frame("g1")).toMatchObject({ y: 90, height: 136 });
  });

  it("does the same across it", () => {
    const padding = { top: 8, right: 0, bottom: 8, left: 0 };
    const row = stack({ children: ["a", "b"], direction: "horizontal", hugCross: true, padding });
    const { groups, moved, frame } = fit([{ group: row, frame: at(100, 100, 320, 56) }], {
      a: at(100, 98, 150, 60),
      b: at(270, 98, 150, 60),
    });
    expect(moved).toBe(0);
    expect(groups[0].padding).toEqual(padding);
    expect(frame("g1")).toMatchObject({ y: 90, height: 76 });
  });

  describe("a frame of a fixed length", () => {
    const fixed = (over: Partial<LayoutGroup>) =>
      stack({ children: ["a", "b"], crossSize: 300, mainSize: 400, ...over });
    const frame = at(100, 100, 300, 400);
    const padding = { top: 40, right: 0, bottom: 40, left: 0 };

    it("takes the difference out of the padding it holds its content with", () => {
      // The content starts 10 higher than the padding puts it.
      const { groups, moved } = fit([{ group: fixed({ padding }), frame }], {
        a: at(100, 130, 300, 60),
        b: at(100, 190, 300, 60),
      });
      expect(moved).toBe(0);
      expect(groups[0]).toMatchObject({
        y: 100,
        mainSize: 400,
        padding: { top: 30, bottom: 40 },
      });
    });

    it("does the same from its far edge", () => {
      const { groups, moved } = fit([{ group: fixed({ padding, anchor: "end" }), frame }], {
        a: at(100, 350, 300, 60),
        b: at(100, 410, 300, 60),
      });
      expect(moved).toBe(0);
      expect(groups[0]).toMatchObject({
        y: 500,
        mainSize: 400,
        padding: { top: 40, bottom: 30 },
      });
    });

    it("does it twice over on one side when it centers its content", () => {
      // The middle is 5 lower than the frame's.
      const { groups, moved } = fit([{ group: fixed({ padding, anchor: "center" }), frame }], {
        a: at(100, 245, 300, 60),
        b: at(100, 305, 300, 60),
      });
      expect(moved).toBe(0);
      expect(groups[0]).toMatchObject({ mainSize: 400, padding: { top: 40, bottom: 30 } });
    });

    it("moves the edge out once the padding is spent", () => {
      const { groups, moved } = fit(
        [{ group: fixed({ padding: { ...padding, top: 4 } }), frame }],
        { a: at(100, 94, 300, 60), b: at(100, 154, 300, 60) },
      );
      expect(moved).toBe(0);
      // Its other edge stays at 500.
      expect(groups[0]).toMatchObject({ y: 94, mainSize: 406, padding: { top: 0, bottom: 40 } });
    });

    it("is never shorter than nothing", () => {
      // Drawn with no height, its content hanging half a pixel off a whole one.
      for (const [anchor, top] of [
        ["start", 230.5],
        ["end", -169.5],
      ] as const) {
        const { groups, moved } = fit(
          [{ group: fixed({ mainSize: 0, anchor }), frame: at(100, 100, 300, 0) }],
          { a: at(100, top, 300, 60), b: at(100, top + 80, 300, 60) },
        );
        expect(moved).toBeLessThanOrEqual(0.5);
        expect(groups[0].mainSize).toBe(0);
      }
    });

    it("stays where Figma drew it when what it holds is under half a pixel off", () => {
      const { groups, moved } = fit([{ group: fixed({ anchor: "center" }), frame }], {
        a: at(100, 230.3, 300, 60),
        b: at(100, 310.3, 300, 60),
      });
      expect(moved).toBeLessThanOrEqual(0.5);
      expect(groups[0]).toMatchObject({ y: 300, mainSize: 400, gap: 20 });
      expect(groups[0].padding).toBeUndefined();
    });
  });

  describe("a frame that wraps", () => {
    const lines = (over: Partial<LayoutGroup>) =>
      stack({
        children: ["a", "b", "c"],
        direction: "horizontal",
        gap: 12,
        wrap: true,
        lineGap: 12,
        mainSize: 400,
        hugCross: true,
        ...over,
      });
    const frame = at(100, 100, 400, 112);

    it.each([
      ["start", [100, 262, 100]],
      ["center", [144, 306, 200]],
      ["end", [188, 350, 300]],
    ] as const)("reads its lines when they are held at the %s", (anchor, [a, b, c]) => {
      // Two pills 150 wide on the first line and one 200 wide on the second,
      // in lines that paint 60 tall where Figma's are 50.
      const { groups, moved } = fit([{ group: lines({ anchor }), frame }], {
        a: at(a, 95, 150, 60),
        b: at(b, 95, 150, 60),
        c: at(c, 157, 200, 60),
      });
      expect(moved).toBeLessThanOrEqual(0.5);
      expect(groups[0]).toMatchObject({ gap: 12, lineGap: 2, mainSize: 400, wrap: true });
    });

    it("starts a line where a child ends before the one above it does", () => {
      // 300 wide, then 100 wide, both centered: the second starts further
      // along and still sits below.
      const { groups, moved } = fit(
        [{ group: lines({ children: ["a", "b"], anchor: "center" }), frame }],
        { a: at(150, 100, 300, 50), b: at(250, 162, 100, 50) },
      );
      expect(moved).toBe(0);
      expect(groups[0]).toMatchObject({ gap: 12, lineGap: 12, mainSize: 400 });
    });

    it("starts a line where a child is back at the edge its line is held at", () => {
      // Further along at both ends, by less than a stack could place it.
      const { groups, moved } = fit([{ group: lines({ children: ["a", "b"] }), frame }], {
        a: at(100, 100, 180, 50),
        b: at(100.4, 162, 250, 50),
      });
      expect(moved).toBeLessThanOrEqual(0.5);
      expect(groups[0]).toMatchObject({ gap: 12, lineGap: 12 });
    });

    it("reads the space between two lines that are not as thick", () => {
      // The first paints 60 tall where Figma's is 50, the second its own 40.
      const { groups, moved } = fit(
        [{ group: lines({ children: ["a", "b"] }), frame: { ...frame, line: 50 } }],
        { a: at(100, 95, 300, 60), b: at(100, 162, 200, 40) },
      );
      expect(moved).toBe(0);
      expect(groups[0].lineGap).toBe(7);
    });

    describe("drawn on one line", () => {
      const onOne = (over: Partial<LayoutGroup>, drawn: FrameToFit["frame"], height = 60) => {
        const { groups, moved } = fit(
          [{ group: lines({ children: ["a", "b"], ...over }), frame: drawn }],
          { a: at(100, 95, 150, height), b: at(262, 95, 150, height) },
        );
        expect(moved).toBe(0);
        return groups[0].lineGap;
      };

      it("takes what that line paints past Figma's off the gap to the next", () => {
        // It paints 60 tall where Figma's is 50, in a frame that hugs it and
        // in one with room for more.
        expect(onOne({}, { ...at(100, 100, 400, 50), line: 50 })).toBe(2);
        expect(onOne({ hugCross: undefined }, { ...at(100, 100, 400, 200), line: 50 })).toBe(2);
      });

      it("keeps Figma's gap where the two are as thick", () => {
        expect(onOne({}, { ...at(100, 95, 400, 60), line: 60 })).toBe(12);
        expect(onOne({}, { ...at(100, 95, 400, 60), line: 60 }, 60.4)).toBe(12);
      });
    });

    it("widens for a line that paints longer than the frame", () => {
      // 210 + 12 + 190 is 412: at 400 the second pill would break.
      const {
        groups,
        moved,
        frame: rect,
      } = fit([{ group: lines({}), frame }], {
        a: at(100, 100, 210, 50),
        b: at(322, 100, 190, 50),
        c: at(100, 162, 200, 50),
      });
      expect(moved).toBe(0);
      expect(groups[0].mainSize).toBe(412);
      expect(rect("g1")).toMatchObject({ x: 100, width: 412 });
    });

    it("breaks columns the same way", () => {
      const { groups, moved } = fit(
        [
          {
            group: lines({ direction: "vertical", mainSize: 112, gap: 12, lineGap: 20 }),
            frame: at(100, 100, 220, 112),
          },
        ],
        {
          a: at(100, 95, 100, 60),
          b: at(100, 157, 80, 60),
          c: at(220, 95, 100, 60),
        },
      );
      expect(moved).toBe(0);
      expect(groups[0]).toMatchObject({ gap: 2, lineGap: 20, mainSize: 122, y: 95 });
    });
  });

  describe("a stack that fills the one it is in", () => {
    const row = stack({
      id: "row",
      direction: "horizontal",
      children: ["b", "c"],
      gap: 12,
      mainSize: 440,
      hugCross: true,
      padding: { top: 0, right: 10, bottom: 0, left: 10 },
    });
    const column = stack({
      id: "column",
      children: ["a", "group:row"],
      crossSize: 480,
      fill: ["group:row"],
      padding: { top: 0, right: 20, bottom: 0, left: 20 },
    });
    const frames = [
      { group: row, frame: at(120, 180, 440, 60) },
      { group: column, frame: at(100, 100, 480, 140) },
    ];
    const painted = {
      a: at(120, 100, 200, 60),
      b: at(130, 180, 100, 60),
      c: at(242, 180, 150, 60),
    };

    it("keeps following it", () => {
      const { groups, moved } = fit(frames, painted);
      expect(moved).toBe(0);
      expect(groups[0]).toMatchObject({ mainSize: 440, padding: row.padding });
      expect(groups[1]).toMatchObject({ crossSize: 480, fill: ["group:row"] });
    });

    it("widens the stack it is in to hold it", () => {
      // 210 + 12 + 190 is 412, in a row that wraps at 400.
      const wide = { ...row, wrap: true, lineGap: 8, mainSize: 400, padding: undefined };
      const { groups, moved } = fit(
        [
          { group: wide, frame: at(100, 180, 400, 50) },
          {
            group: { ...column, crossSize: 400, padding: undefined },
            frame: at(100, 100, 400, 130),
          },
        ],
        { a: at(100, 100, 200, 60), b: at(100, 180, 210, 50), c: at(322, 180, 190, 50) },
      );
      expect(moved).toBe(0);
      expect([groups[0].mainSize, groups[1].crossSize]).toEqual([412, 412]);
    });

    it("takes the inside its parent ends up with, its own content where it was", () => {
      // The line above starts 6 further left, so the column's inside does.
      const { groups, moved } = fit(frames, { ...painted, a: at(114, 100, 200, 60) });
      expect(moved).toBe(0);
      expect(groups[1].padding).toMatchObject({ left: 14, right: 20 });
      expect(groups[0]).toMatchObject({ mainSize: 446, padding: { left: 16, right: 10 } });
    });
  });

  describe("the numbers it picks", () => {
    const column = (painted: Record<string, Rect>, over: Partial<LayoutGroup> = {}) =>
      fit(
        [{ group: stack({ children: Object.keys(painted), ...over }), frame: at(0, 0, 200, 300) }],
        painted,
      ).groups[0];

    it("keeps Figma's gap while the last element stays within half a pixel", () => {
      expect(
        column({ a: at(0, 0, 200, 40), b: at(0, 60.2, 200, 40), c: at(0, 120.4, 200, 40) }).gap,
      ).toBe(20);
    });

    it("takes a whole one next, and the exact one last", () => {
      expect(column({ a: at(0, 0, 200, 40), b: at(0, 47.3, 200, 40) }).gap).toBe(7);
      expect(
        column({ a: at(0, 0, 200, 40), b: at(0, 47.4, 200, 40), c: at(0, 94.8, 200, 40) }).gap,
      ).toBe(7.4);
    });

    it("keeps Figma's alignment unless what paints lines up better on another", () => {
      const centered = { a: at(0, 0, 200, 40), b: at(50.3, 60, 100, 40) };
      expect(column(centered, { align: "center", crossSize: 200 }).align).toBe("center");
      const left = { a: at(0, 0, 200, 40), b: at(0, 60, 100, 40) };
      expect(column(left, { align: "center", crossSize: 200 }).align).toBe("start");
      // Equal lengths line up on all three.
      const even = { a: at(0, 0, 200, 40), b: at(0, 60, 200, 40) };
      expect(column(even, { align: "end", crossSize: 200 }).align).toBe("end");
    });
  });
});
