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

  it("leaves the fields exactly as the walk made them", () => {
    const withStack = stacksOf(pillRow());
    const without = stacksOf(pillRow({ layoutMode: undefined }));
    expect(without.groups).toEqual([]);
    const strip = (fs: typeof withStack.fields) => fs.map(({ id: _id, ...rest }) => rest);
    expect(strip(withStack.fields)).toEqual(strip(without.fields));
  });

  it.each([
    [
      "a frame with a shadow",
      { effects: [{ type: "DROP_SHADOW" }] },
      "this auto layout paints a fill, stroke or shadow of its own, so its layers keep fixed positions.",
    ],
    [
      "a wrapping frame",
      { layoutWrap: "WRAP" },
      "this auto layout wraps, so its layers keep fixed positions.",
    ],
  ])("keeps %s as fixed positions, and says why", (_what, props, issue) => {
    const out = stacksOf(pillRow(props as Partial<FigmaNode>));
    expect(out.groups).toEqual([]);
    expect(issuesOf(out)).toEqual([issue]);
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
  });

  it("nests a stack without padding, and keeps one with padding out", () => {
    const inner = (props: Partial<FigmaNode> = {}) =>
      row(
        "2:2",
        [pill("3:2", "Chicago/Remote", 321, 296, 231), pill("3:3", "Hybrid", 629, 150, 90)],
        [321, 107, 458, 54],
        props,
      );
    const outer = (props: Partial<FigmaNode> = {}) =>
      canvas([
        row("2:1", [pill("3:1", "Full Time", 123, 186, 122), inner(props)], [123, 107, 656, 54]),
      ]);

    const nested = stacksOf(outer());
    expect(nested.groups.map((g) => g.sourceNodeId)).toEqual(["2:2", "2:1"]);
    const [inside, outside] = nested.groups;
    expect(outside.children).toEqual([{ nodeId: "3:1" }, { groupId: inside.id }]);

    const paddedOut = stacksOf(outer({ paddingLeft: 8 }));
    expect(paddedOut.groups.map((g) => g.sourceNodeId)).toEqual(["2:2"]);
    expect(issuesOf(paddedOut)).toEqual([
      '"Row 2:2" has padding or a fixed size, so this auto layout keeps fixed positions.',
    ]);

    const fixedOut = stacksOf(outer({ layoutSizingHorizontal: "FIXED" }));
    expect(fixedOut.groups.map((g) => g.sourceNodeId)).toEqual(["2:2"]);
  });

  it("anchors a fixed-size frame from its alignment", () => {
    const centred = stacksOf(
      pillRow({
        primaryAxisSizingMode: "FIXED",
        layoutSizingHorizontal: "FIXED",
        primaryAxisAlignItems: "CENTER",
      }),
    );
    expect(centred.groups[0]).toMatchObject({ anchor: "center", x: (123 + 617) / 2 });
    const right = stacksOf(
      pillRow({
        primaryAxisSizingMode: "FIXED",
        layoutSizingHorizontal: "FIXED",
        primaryAxisAlignItems: "MAX",
      }),
    );
    expect(right.groups[0]).toMatchObject({ anchor: "end", x: 617 });
  });

  it("anchors a hug frame from its constraint", () => {
    const out = stacksOf(pillRow({ constraints: { horizontal: "RIGHT", vertical: "TOP" } }));
    expect(out.groups[0]).toMatchObject({ anchor: "end", x: 617 });
    const mid = stacksOf(pillRow({ constraints: { horizontal: "CENTER", vertical: "TOP" } }));
    expect(mid.groups[0]).toMatchObject({ anchor: "center", x: 370 });
  });

  it("reads the cross axis from the frame less its padding, baseline as top", () => {
    const out = stacksOf(
      pillRow({
        paddingTop: 10,
        paddingBottom: 6,
        counterAxisAlignItems: "BASELINE",
        ...at(113, 97, 514, 70),
      }),
    );
    expect(out.groups[0]).toMatchObject({ align: "start", y: 107, crossSize: 54 });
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
