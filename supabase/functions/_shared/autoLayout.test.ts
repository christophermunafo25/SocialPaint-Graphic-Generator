import { describe, expect, it } from "vitest";
import type { FigmaNode } from "./extract.ts";
import { importFrame } from "./importFrame.ts";
import { at, canvas, pill, pillRow, row, text } from "./autoLayoutFixtures.ts";

const stacksOf = (root: FigmaNode, mode: "template" | "elements" = "template") =>
  importFrame(root, mode);

const issuesOf = (out: ReturnType<typeof importFrame>) =>
  out.warnings.filter((w) => w.issue.includes("auto layout")).map((w) => w.issue);

describe("auto layout imports as stacks (D4)", () => {
  it("turns CJ's row into one stack, gap 12, held at the first pill's left edge", () => {
    const out = stacksOf(pillRow());
    expect(out.groups).toHaveLength(1);
    const [g] = out.groups;
    expect(g).toMatchObject({
      name: "Row 2:1",
      mode: "stack",
      direction: "horizontal",
      gap: 12,
      anchor: "start",
      align: "center",
      x: 123,
      y: 107,
      crossSize: 54,
      sourceNodeId: "2:1",
    });
    // Ordered along the row, not by Figma's child order.
    expect(g.children).toEqual([{ nodeId: "3:1" }, { nodeId: "3:2" }]);
    // The pills already hug: D3 leaves them alone.
    expect(issuesOf(out)).toEqual([]);
  });

  describe("a line, which Figma gives no room", () => {
    const line = (id: string, weight: number, x: number, y: number): FigmaNode => ({
      id,
      name: "Rule",
      type: "LINE",
      strokes: [{ type: "SOLID", color: { r: 0, g: 0, b: 0, a: 1 } }],
      strokeWeight: weight,
      ...at(x, y, 60, 0),
    });

    const order = (frame: FigmaNode) =>
      stacksOf(canvas([frame])).groups[0].children.map((c) => ("nodeId" in c ? c.nodeId : ""));

    it("is named, with the side of its path it paints on", () => {
      const flipped = {
        relativeTransform: [
          [1, 0, 0],
          [0, -1, 0],
        ],
      };
      const kids = [
        pill("3:1", "Full Time", 123, 186, 122),
        line("3:2", 6, 257, 134),
        { ...line("3:3", 6, 329, 134), ...flipped },
      ];
      const [g] = stacksOf(canvas([row("2:1", kids, [123, 107, 266, 54])])).groups;
      expect(g.children).toEqual([
        { nodeId: "3:1" },
        { nodeId: "3:2", line: "above" },
        { nodeId: "3:3", line: "below" },
      ]);
    });

    it("comes in the order of its path, not of what it paints", () => {
      // From 98 to 102 is drawn the second, over the first at 99 to 100.
      const kids = [line("3:1", 1, 40, 100), line("3:2", 4, 40, 102)];
      const column = row("2:1", kids, [40, 100, 60, 2], {
        layoutMode: "VERTICAL",
        counterAxisAlignItems: "MIN",
        itemSpacing: 2,
      });
      expect(order(column)).toEqual(["3:1", "3:2"]);
    });

    describe("in a column with no gap", () => {
      const box = (id: string, top: number, height: number): FigmaNode => ({
        id,
        name: "Box",
        type: "RECTANGLE",
        fills: [{ type: "SOLID", color: { r: 0, g: 0, b: 0, a: 1 } }],
        ...at(40, top, 60, height),
      });
      const column = (kids: FigmaNode[], height: number) =>
        row("2:1", kids, [40, 40, 60, height], {
          layoutMode: "VERTICAL",
          counterAxisAlignItems: "MIN",
          itemSpacing: 0,
        });

      it("comes before what follows it, on a fraction Figma can't hold", () => {
        const y = Math.fround(68.8); // 68.80000305, and the layer after it is read as 68.8
        const kids = [box("3:1", 40, Math.fround(28.8)), line("3:2", 1, 40, y), box("3:3", y, 40)];
        expect(order(column(kids, y))).toEqual(["3:1", "3:2", "3:3"]);
      });

      it("comes after what follows it once the column is flipped top to bottom", () => {
        // A hair thick, as Figma can send a turned line's path.
        const rule = { ...line("3:2", 1, 40, 80), ...at(40, 80, 60, 5e-6) };
        const kids = [box("3:1", 80, 40), rule, box("3:3", 40, 40)];
        const relativeTransform = [
          [1, 0, 40],
          [0, -1, 120],
        ];
        expect(order({ ...column(kids, 80), relativeTransform })).toEqual(["3:3", "3:2", "3:1"]);
      });
    });
  });

  it("leaves the fields exactly as the walk made them", () => {
    const withStack = stacksOf(pillRow());
    const without = stacksOf(pillRow({ layoutMode: undefined }));
    expect(without.groups).toEqual([]);
    const strip = (fs: typeof withStack.fields) => fs.map(({ id: _id, ...rest }) => rest);
    expect(strip(withStack.fields)).toEqual(strip(without.fields));
  });

  it("keeps a frame with a shadow as fixed positions, and says why", () => {
    const out = stacksOf(pillRow({ effects: [{ type: "DROP_SHADOW" }] }));
    expect(out.groups).toEqual([]);
    expect(issuesOf(out)).toEqual([
      "this auto layout paints a fill, stroke or shadow of its own, so its layers keep fixed positions.",
    ]);
  });

  it("keeps a filled frame as fixed positions: its fill lifts as a shape of its own", () => {
    const out = stacksOf(
      pillRow({ fills: [{ type: "SOLID", color: { r: 1, g: 0, b: 0, a: 1 } }] }),
    );
    expect(out.groups).toEqual([]);
    expect(out.fields.find((f) => f.sourceNodeId === "2:1")?.type).toBe("shape");
    expect(issuesOf(out)).toEqual([]);
  });

  it("keeps a frame with a child that fills it as fixed positions", () => {
    const grow = pill("3:1", "Full Time", 123, 186, 122);
    grow.layoutGrow = 1;
    const out = stacksOf(
      canvas([
        row("2:1", [grow, pill("3:2", "Chicago/Remote", 321, 296, 231)], [123, 107, 494, 54]),
      ]),
    );
    expect(out.groups).toEqual([]);
    expect(issuesOf(out)).toEqual([
      '"Pill Full Time" fills this auto layout, so its layers keep fixed positions.',
    ]);
  });

  it("keeps a space-between frame as import intent places it, without a line", () => {
    const out = stacksOf(
      pillRow({ primaryAxisAlignItems: "SPACE_BETWEEN", primaryAxisSizingMode: "FIXED" }),
    );
    expect(out.groups).toEqual([]);
    expect(issuesOf(out)).toEqual([]);
  });

  it("keeps a frame with a rotated child as fixed positions", () => {
    const turned = pill("3:1", "Full Time", 123, 186, 122);
    turned.relativeTransform = [
      [0.966, 0.259, 0],
      [-0.259, 0.966, 0],
    ];
    const out = stacksOf(
      canvas([
        row("2:1", [turned, pill("3:2", "Chicago/Remote", 321, 296, 231)], [123, 107, 494, 54]),
      ]),
    );
    expect(out.groups).toEqual([]);
    expect(issuesOf(out)).toEqual([
      '"Pill Full Time" is rotated, so this auto layout keeps fixed positions.',
    ]);
  });

  it("keeps a frame whose spacer made no field as fixed positions", () => {
    const spacer: FigmaNode = {
      id: "3:9",
      name: "Spacer",
      type: "FRAME",
      fills: [],
      ...at(309, 107, 12, 54),
    };
    const out = stacksOf(
      canvas([
        row(
          "2:1",
          [
            pill("3:1", "Full Time", 123, 186, 122),
            spacer,
            pill("3:2", "Chicago/Remote", 333, 296, 231),
          ],
          [123, 107, 506, 54],
          { itemSpacing: 0 },
        ),
      ]),
    );
    expect(out.groups).toEqual([]);
    expect(issuesOf(out)).toEqual([
      '"Spacer" doesn\'t import as an element of its own, so this auto layout keeps fixed positions.',
    ]);
  });

  it("leaves an absolutely positioned child out of the flow", () => {
    const badge = text("3:9", "New", 600, 20, 60, 23, "WIDTH_AND_HEIGHT");
    badge.layoutPositioning = "ABSOLUTE";
    const out = stacksOf(
      canvas([
        row(
          "2:1",
          [
            pill("3:1", "Full Time", 123, 186, 122),
            badge,
            pill("3:2", "Chicago/Remote", 321, 296, 231),
          ],
          [123, 107, 494, 54],
        ),
      ]),
    );
    expect(out.groups).toHaveLength(1);
    expect(out.groups[0].children).toEqual([{ nodeId: "3:1" }, { nodeId: "3:2" }]);
    expect(out.fields.some((f) => f.sourceNodeId === "3:9")).toBe(true);
  });

  it("needs two in-flow children", () => {
    const out = stacksOf(
      canvas([row("2:1", [pill("3:1", "Full Time", 123, 186, 122)], [123, 107, 186, 54])]),
    );
    expect(out.groups).toEqual([]);
    expect(issuesOf(out)).toEqual([]);
  });

  it("counts a child whose layers lift as several fields as more than one element", () => {
    // A filled card whose label lifts on top of its backdrop: the composer's
    // Platform control.
    const card: FigmaNode = {
      id: "3:5",
      name: "Card",
      type: "FRAME",
      fills: [{ type: "SOLID", color: { r: 0.9, g: 0.9, b: 0.9, a: 1 } }],
      cornerRadius: 8,
      ...at(321, 107, 296, 54),
      children: [
        text("3:6", "Label", 331, 122, 80, 23, "WIDTH_AND_HEIGHT"),
        {
          id: "3:7",
          name: "Dot",
          type: "ELLIPSE",
          fills: [{ type: "SOLID", color: { r: 0, g: 0, b: 0, a: 1 } }],
          ...at(590, 127, 14, 14),
        },
      ],
    };
    const out = stacksOf(
      canvas([row("2:1", [pill("3:1", "Full Time", 123, 186, 122), card], [123, 107, 494, 54])]),
    );
    expect(out.groups).toEqual([]);
    expect(issuesOf(out)).toEqual([
      '"Card" imports as more than one element, so this auto layout keeps fixed positions.',
    ]);
    // Two of them are two things in the way, and a container.
    const cards = [card, { ...structuredClone(card), id: "3:8" }];
    expect(issuesOf(stacksOf(canvas([row("2:1", cards, [321, 107, 296, 54])])))).toEqual([]);
  });

  it("says so when boxes that land apart from their text hold a stack back, however many", () => {
    // Its words at the left, so a plate would draw it 90 narrower.
    const wide = (id: string, name: string, x: number, y = 107): FigmaNode => {
      const box = pill(id, name, x, 200, 110, y);
      box.children![0].absoluteBoundingBox!.x -= 45;
      return box;
    };
    const small = (id: string, x: number, y = 107) => pill(id, "Remote", x, 186, 122, y);
    const said = (children: FigmaNode[]) => {
      const out = stacksOf(canvas(children));
      expect(out.groups).toEqual([]);
      return out.warnings.map((w) => `${w.layer}: ${w.issue}`);
    };
    const fixed = "so this auto layout keeps fixed positions.";
    const across: [number, number, number, number] = [100, 107, 624, 54];
    expect(
      said([row("2:1", [small("3:1", 100), wide("3:2", "Plan", 298), small("3:3", 510)], across)]),
    ).toEqual([`Row 2:1: "Pill Plan" imports as more than one element, ${fixed}`]);
    const three = [wide("3:1", "Plan", 100), wide("3:2", "Build", 312), wide("3:3", "Ship", 524)];
    expect(said([row("2:1", three, across)])).toEqual([
      `Row 2:1: 3 of its layers import as more than one element, ${fixed}`,
    ]);
    // The one other thing in the way is still what it says, as it was before
    // these boxes landed in two.
    const shadow = { effects: [{ type: "DROP_SHADOW" }] };
    expect(said([row("2:1", three, across, shadow)])).toEqual([
      "Row 2:1: this auto layout paints a fill, stroke or shadow of its own, so its layers keep fixed positions.",
    ]);
    // Boxes with an outline are two things in the way, as they were.
    const line = { type: "SOLID", color: { r: 0, g: 0, b: 0, a: 1 } };
    const outlined = three.map((box) => ({ ...box, strokes: [line], strokeWeight: 2 }));
    expect(said([row("2:1", outlined, across)])).toEqual([]);
    // Rows that lost theirs hold back the column they are in.
    const column = { layoutMode: "VERTICAL" };
    const rows = (props = {}) =>
      [0, 1].map((i) => {
        const y = 40 + 66 * i;
        const pair = [wide(`4:${i}`, "Plan", 100, y), small(`5:${i}`, 312, y)];
        return row(`2:${i + 2}`, pair, [100, y, 398, 54], props);
      });
    expect(said([row("2:1", rows(), [100, 40, 398, 120], column)])).toEqual([
      `Row 2:2: "Pill Plan" imports as more than one element, ${fixed}`,
      `Row 2:3: "Pill Plan" imports as more than one element, ${fixed}`,
      `Row 2:1: 2 of its layers import as more than one element, ${fixed}`,
    ]);
    // Rows that never had one don't.
    expect(said([row("2:1", rows(shadow), [100, 40, 398, 120], column)])).toEqual([
      "Row 2:2: this auto layout paints a fill, stroke or shadow of its own, so its layers keep fixed positions.",
      "Row 2:3: this auto layout paints a fill, stroke or shadow of its own, so its layers keep fixed positions.",
    ]);
  });

  it("nests a stack in another, whatever its padding and size", () => {
    const outer = (props: Partial<FigmaNode> = {}) =>
      canvas([
        row(
          "2:1",
          [
            pill("3:1", "Full Time", 123, 186, 122),
            row(
              "2:2",
              [pill("3:2", "Chicago/Remote", 321, 296, 231), pill("3:3", "Hybrid", 629, 150, 90)],
              [321, 107, 458, 54],
              props,
            ),
          ],
          [123, 107, 656, 54],
        ),
      ]);

    for (const props of [
      {},
      { paddingLeft: 8, ...at(313, 107, 466, 54) },
      { layoutSizingHorizontal: "FIXED" },
    ]) {
      const out = stacksOf(outer(props));
      expect(out.groups.map((g) => g.sourceNodeId)).toEqual(["2:2", "2:1"]);
      const [inside, outside] = out.groups;
      expect(outside.children).toEqual([{ nodeId: "3:1" }, { groupId: inside.id }]);
      expect(issuesOf(out)).toEqual([]);
    }
  });

  it("anchors a fixed-size frame from its alignment", () => {
    const centred = stacksOf(
      pillRow({
        primaryAxisSizingMode: "FIXED",
        layoutSizingHorizontal: "FIXED",
        primaryAxisAlignItems: "CENTER",
      }),
    );
    expect(centred.groups[0]).toMatchObject({
      anchor: "center",
      x: (123 + 617) / 2,
      mainSize: 494,
    });
    const right = stacksOf(
      pillRow({
        primaryAxisSizingMode: "FIXED",
        layoutSizingHorizontal: "FIXED",
        primaryAxisAlignItems: "MAX",
      }),
    );
    expect(right.groups[0]).toMatchObject({ anchor: "end", x: 617, mainSize: 494 });
  });

  it("anchors a hug frame from its constraint", () => {
    const out = stacksOf(pillRow({ constraints: { horizontal: "RIGHT", vertical: "TOP" } }));
    expect(out.groups[0]).toMatchObject({ anchor: "end", x: 617 });
    const mid = stacksOf(pillRow({ constraints: { horizontal: "CENTER", vertical: "TOP" } }));
    expect(mid.groups[0]).toMatchObject({ anchor: "center", x: 370 });
  });

  it("reads the frame with its padding inside it, baseline as top", () => {
    const out = stacksOf(
      pillRow({
        paddingTop: 10,
        paddingRight: 12,
        paddingBottom: 6,
        paddingLeft: 8,
        counterAxisAlignItems: "BASELINE",
        ...at(115, 97, 514, 70),
      }),
    );
    expect(out.groups[0]).toMatchObject({
      align: "start",
      x: 115,
      y: 97,
      crossSize: 70,
      hugCross: true,
      padding: { top: 10, right: 12, bottom: 6, left: 8 },
      frame: { x: 115, y: 97, width: 514, height: 70 },
    });
    expect(issuesOf(out)).toEqual([
      "this auto layout aligns to the baseline, which imports as top.",
    ]);
  });

  it("never stacks the imported frame, and stacks a pasted one", () => {
    const pasted = row(
      "2:1",
      [pill("3:1", "Full Time", 123, 186, 122), pill("3:2", "Chicago/Remote", 321, 296, 231)],
      [123, 107, 494, 54],
    );
    expect(stacksOf(pasted, "template").groups).toEqual([]);
    const elements = stacksOf(pasted, "elements");
    expect(elements.groups).toHaveLength(1);
    // Elements mode is relative to the pasted node's own box.
    expect(elements.groups[0]).toMatchObject({ x: 0, y: 0 });
  });
});

describe("a frame's own settings (D4, 2026-12-28)", () => {
  /** What a stack says of its frame, apart from where it is. */
  const settings = (root: FigmaNode) => {
    const out = stacksOf(root);
    expect(issuesOf(out)).toEqual([]);
    const { wrap, lineGap, mainSize, hugCross, padding, clip } = out.groups[out.groups.length - 1];
    return { wrap, lineGap, mainSize, hugCross, padding, clip };
  };
  const none = {
    wrap: undefined,
    lineGap: undefined,
    mainSize: undefined,
    hugCross: undefined,
    padding: undefined,
    clip: undefined,
  };

  /** Three pills over two lines, 12 apart both ways, in a frame 360 wide. */
  const wrapping = (props: Partial<FigmaNode> = {}) =>
    canvas([
      row(
        "2:1",
        [
          pill("3:1", "Full Time", 123, 186, 122),
          pill("3:3", "Hybrid", 321, 150, 90),
          pill("3:2", "Chicago/Remote", 123, 296, 231, 173),
        ],
        [123, 107, 360, 120],
        {
          layoutWrap: "WRAP",
          counterAxisSpacing: 12,
          layoutSizingHorizontal: "FIXED",
          ...props,
        },
      ),
    ]);

  it("hugs or keeps its size on each side as Figma has it", () => {
    expect(settings(pillRow())).toEqual({ ...none, hugCross: true });
    expect(settings(pillRow({ layoutSizingHorizontal: "FIXED" }))).toEqual({
      ...none,
      mainSize: 494,
      hugCross: true,
    });
    expect(settings(pillRow({ layoutSizingVertical: "FIXED" }))).toEqual(none);
    // A file saved before layoutSizing says it on the axes.
    expect(
      settings(
        pillRow({
          layoutSizingHorizontal: undefined,
          layoutSizingVertical: undefined,
          primaryAxisSizingMode: "FIXED",
          counterAxisSizingMode: "AUTO",
        }),
      ),
    ).toEqual({ ...none, mainSize: 494, hugCross: true });
  });

  it("clips where Figma does", () => {
    expect(settings(pillRow({ clipsContent: true }))).toEqual({
      ...none,
      hugCross: true,
      clip: true,
    });
    expect(settings(pillRow({ clipsContent: false }))).toEqual({ ...none, hugCross: true });
  });

  it("wraps at the frame's own length, in the order Figma lays its lines out", () => {
    const root = wrapping();
    expect(settings(root)).toEqual({
      ...none,
      wrap: true,
      lineGap: 12,
      mainSize: 360,
      hugCross: true,
    });
    // By position the second line's pill would come before the first line's
    // last.
    expect(stacksOf(root).groups[0].children).toEqual([
      { nodeId: "3:1" },
      { nodeId: "3:3" },
      { nodeId: "3:2" },
    ]);
  });

  it("reads a line gap Figma leaves out as the gap along the line", () => {
    const { lineGap } = settings(wrapping({ counterAxisSpacing: undefined, itemSpacing: 9 }));
    expect(lineGap).toBe(9);
    expect(settings(wrapping({ counterAxisSpacing: 0, itemSpacing: 9 })).lineGap).toBe(0);
  });

  it("never wraps a frame that hugs along it", () => {
    expect(settings(pillRow({ layoutWrap: "WRAP" }))).toEqual({ ...none, hugCross: true });
  });

  /** A column holding a line and CJ's row, which fills its width. */
  const column = (props: Partial<FigmaNode> = {}) =>
    canvas([
      row(
        "2:9",
        [
          text("3:9", "Open role", 123, 40, 140, 40, "WIDTH_AND_HEIGHT"),
          row(
            "2:1",
            [pill("3:1", "Full Time", 123, 186, 122), pill("3:2", "Chicago/Remote", 321, 296, 231)],
            [123, 92, 600, 54],
            { layoutSizingHorizontal: "FILL" },
          ),
        ],
        [123, 40, 600, 106],
        { layoutMode: "VERTICAL", layoutSizingHorizontal: "FIXED", ...props },
      ),
    ]);
  const nestedIn = (root: FigmaNode) => {
    const [inside, outside] = stacksOf(root).groups;
    return { inside, ref: outside.children.find((c) => "groupId" in c) };
  };

  it("fills the stack it is in where Figma says so", () => {
    const { inside, ref } = nestedIn(column());
    expect(ref).toEqual({ groupId: inside.id, fill: true });
    // The length it fills to is the one it was drawn at.
    expect(inside).toMatchObject({ mainSize: 600, anchor: "start" });
  });

  it("keeps the length it was drawn at in a stack that has none to fill", () => {
    const hugging = nestedIn(column({ layoutSizingHorizontal: "HUG" }));
    expect(hugging.ref).toEqual({ groupId: hugging.inside.id });
    const lines = nestedIn(column({ layoutWrap: "WRAP", layoutSizingVertical: "FIXED" }));
    expect(lines.ref).toEqual({ groupId: lines.inside.id });
  });

  it("keeps it too where a maximum width holds it short of the frame", () => {
    const capped = nestedIn(column(at(123, 40, 900, 106)));
    expect(capped.ref).toEqual({ groupId: capped.inside.id });
    expect(capped.inside).toMatchObject({ mainSize: 600 });
    // The frame's padding is no part of the length it fills.
    const padded = nestedIn(
      column({ ...at(103, 40, 640, 106), paddingLeft: 20, paddingRight: 20 }),
    );
    expect(padded.ref).toEqual({ groupId: padded.inside.id, fill: true });
  });

  it("says where Figma drew the frame, and how thick the lines of one that wraps are", () => {
    const drawn = { x: 123, y: 107, width: 360, height: 120 };
    expect(stacksOf(wrapping()).groups[0].frame).toEqual({ ...drawn, line: 54 });
    expect(stacksOf(pillRow()).groups[0].frame).toEqual({ ...drawn, width: 494, height: 54 });
  });
});

describe("text in an imported stack (D3)", () => {
  const column = (resize: Array<string | undefined>) =>
    canvas([
      {
        ...row(
          "2:1",
          resize.map((r, i) => text(`4:${i}`, `Line ${i}`, 100, 40 + i * 50, 300, 40, r)),
          [100, 40, 300, 40 * resize.length + 10 * (resize.length - 1)],
        ),
        layoutMode: "VERTICAL",
        itemSpacing: 10,
      },
    ]);

  it("marks auto width and auto height text Free, and leaves fixed size text", () => {
    const out = stacksOf(column(["WIDTH_AND_HEIGHT", "HEIGHT", "NONE", undefined, "TRUNCATE"]));
    expect(out.groups).toHaveLength(1);
    expect(out.groups[0].direction).toBe("vertical");
    expect(out.groups[0].children).toEqual([
      { nodeId: "4:0", textSizing: "free" },
      { nodeId: "4:1", textSizing: "free" },
      { nodeId: "4:2" },
      { nodeId: "4:3" },
      { nodeId: "4:4" },
    ]);
  });
});
