// A filled Figma box with one text in it, through both halves of an import and
// the layout that paints it. However its words sit, what lands is the size
// Figma drew.
import { describe, expect, it } from "vitest";
import type { FigmaNode } from "../../../supabase/functions/_shared/extract.ts";
import {
  decomposeFrame,
  pruneTree,
  type LayerNode,
} from "../../../supabase/functions/_shared/figmaLayers.ts";
import { importFrame } from "../../../supabase/functions/_shared/importFrame.ts";
import { turned } from "../../../supabase/functions/_shared/turnedFixtures.ts";
import type { TemplateField } from "../types";
import { wrapLines, type LineMeasurer } from "../render/autoFit";
import { computeLayout } from "../render/layout";
import { prepareImport } from "./importPrepare";

/** Every glyph is half its font size wide, so widths are easy to read. */
const measure: LineMeasurer = (text, font) =>
  text.length * 0.5 * parseFloat(/(\d+(\.\d+)?)px/.exec(font)![1]);

const CANVAS = { canvasWidth: 1080, canvasHeight: 1080 };
const FONT = 24;
const LINE = 30;
const CAPITALS = 17;

const paint = (v: number) => [{ type: "SOLID", color: { r: v, g: v, b: v } }];

type Gaps = [left: number, right: number, above: number, below: number];

/** What a box is made of: its words, how their layer sizes itself (and how
 * wide it is, when it isn't as wide as they are), and the gaps round it. */
interface Drawn {
  copy: string;
  resizes: "WIDTH_AND_HEIGHT" | "HEIGHT" | "NONE";
  layerWidth: number;
  /** Trimmed to its capitals. */
  trimmed: boolean;
  /** Room Figma puts between two paragraphs, which the app has none of. */
  between: number;
  gaps: Gaps;
}

const longest = (copy: string) => Math.max(...copy.split("\n").map((l) => (l.length * FONT) / 2));

/** The box and its text as Figma sends them. */
function drawn(d: Drawn, extra: Partial<FigmaNode> = {}): FigmaNode {
  const hugged = d.resizes === "WIDTH_AND_HEIGHT";
  const width = hugged ? longest(d.copy) : d.layerWidth;
  const lines = wrapLines(d.copy, width, { fontFamily: "Inter" }, FONT, measure).length;
  const room = (d.copy.split("\n").length - 1) * d.between;
  const height = room + (d.trimmed ? (lines - 1) * LINE + CAPITALS : lines * LINE);
  const [left, right, above, below] = d.gaps;
  return {
    id: "1:1",
    name: "Button",
    type: "FRAME",
    layoutMode: "HORIZONTAL",
    layoutSizingHorizontal: "FIXED",
    fills: paint(0.2),
    absoluteBoundingBox: {
      x: 100,
      y: 100,
      width: left + width + right,
      height: above + height + below,
    },
    children: [
      {
        id: "1:2",
        name: "Label",
        type: "TEXT",
        characters: d.copy,
        fills: paint(1),
        absoluteBoundingBox: { x: 100 + left, y: 100 + above, width, height },
        style: {
          fontFamily: "Inter",
          fontWeight: 600,
          fontSize: FONT,
          lineHeightPx: LINE,
          textAutoResize: d.resizes,
          paragraphSpacing: d.between,
          ...(d.trimmed ? { leadingTrim: "CAP_HEIGHT" } : {}),
        },
      },
    ],
    ...extra,
  };
}

const post = (box: FigmaNode): FigmaNode => ({
  id: "0:1",
  name: "Post",
  type: "FRAME",
  absoluteBoundingBox: { x: 0, y: 0, width: 1080, height: 1080 },
  fills: paint(1),
  children: [box],
});

/** The box as it lands: how much bigger or smaller than Figma drew it, and
 * whether it is still one element. */
function land(box: FigmaNode, root = post(box)) {
  const out = prepareImport(importFrame(root).fields as TemplateField[], {
    kit: null,
    measure,
    faces: () => null,
    ...CANVAS,
    layer: "Post",
  });
  const layout = computeLayout({ fields: out.fields, ...CANVAS }, {}, null, measure);
  const at = layout.fieldRects.get(out.fields.find((f) => f.sourceNodeId === "1:1")!.id)!;
  const figma = box.absoluteBoundingBox!;
  const off = Math.max(Math.abs(at.width - figma.width), Math.abs(at.height - figma.height));
  return { off, whole: out.fields.length === 1 };
}

const COPIES = [
  "Read the report",
  "Read the\nfull report",
  "Doors open at six and the talk starts at seven",
];
const GAPS: Gaps[] = [
  [24, 24, 20, 20],
  [24, 25, 20, 40],
  [25, 24, 20, 20],
  [24.5, 24.5, 0, 0],
  // In hundredths this takes the last of a line's room.
  [62.140625, 62.140625, 20, 20],
  [24, 26.5, 20, 20],
  [27, 24, 20, 20],
  [24, 300, 20, 20],
  [300, 24, 20, 20],
  [24, 24, 5, 5],
  [24, 24, -5, -5],
  [-12, -12, 20, 20],
];
const BOXES: Drawn[] = COPIES.flatMap((copy) =>
  (["WIDTH_AND_HEIGHT", "HEIGHT", "NONE"] as const).flatMap((resizes) =>
    [false, true].flatMap((trimmed) =>
      [0, 16].flatMap((between) =>
        GAPS.map((gaps) => ({ copy, resizes, trimmed, between, gaps, layerWidth: 320 })),
      ),
    ),
  ),
);
const named = (d: Drawn) => JSON.stringify(d);

describe("a filled box with one text in it, landed", () => {
  it("is within 2px of the size Figma drew, whatever its words do", () => {
    const wrong = BOXES.filter((d) => land(drawn(d)).off > 2).map(named);
    expect(wrong).toEqual([]);
    // Held wider than its words by a limit on its width: it says it hugs
    // them, and its padding says it doesn't.
    const held = { layoutSizingHorizontal: "HUG", paddingLeft: 8, paddingRight: 8 };
    expect(BOXES.filter((d) => land(drawn(d, held)).off > 2).map(named)).toEqual([]);
  });

  it("is still one pill wherever a plate comes out at that size", () => {
    // The import can tell from a layer that hugs its words. One of a set width
    // says enough when its lines were broken by hand and a plate, with the
    // left gap on both sides, gives them as much room.
    const measurable = BOXES.filter((d) => {
      const byHand = d.copy.includes("\n");
      const [left, right] = d.gaps;
      if (byHand && d.between > 0) return false;
      if (d.resizes === "HEIGHT") return byHand && left >= 0 && left <= right;
      return d.resizes === "WIDTH_AND_HEIGHT";
    });
    // A faded box is a pill at any size, so its twin says what a plate does.
    const outcomes = measurable.map((d) => ({
      box: named(d),
      whole: land(drawn(d)).whole,
      plateFits: land(drawn(d, { opacity: 0.99 })).off <= 2,
    }));
    expect(outcomes.filter((o) => o.whole !== o.plateFits)).toEqual([]);
    expect(new Set(outcomes.map((o) => o.whole))).toEqual(new Set([true, false]));
  });

  it("is a pill when it hugs its words, even where its padding is uneven", () => {
    for (const d of BOXES.filter((b) => b.resizes === "WIDTH_AND_HEIGHT")) {
      const [left, right] = d.gaps;
      if (left < 0) continue;
      const hugs = { layoutSizingHorizontal: "HUG", paddingLeft: left, paddingRight: right };
      expect(land(drawn(d, hugs)).whole, named(d)).toBe(true);
    }
  });

  it("reads the same to the background, from the tree the browser sends it", () => {
    for (const d of BOXES) {
      const root = post(drawn(d));
      const sent = JSON.parse(JSON.stringify(pruneTree(root as LayerNode))) as LayerNode;
      const { whole } = land(drawn(d));
      // With the words in a face the workspace doesn't have, only the box is
      // lifted, and the background paints them, unless they are inside it.
      const painted = decomposeFrame(sent, ["1:1"]).units.map((u) => u.name);
      expect(painted, named(d)).toEqual(whole ? ["Post"] : ["Post", "Label"]);
    }
  });

  it("is the same box when it is turned, by itself or with the frame around it", () => {
    for (const id of ["1:1", "0:2"]) {
      for (const d of BOXES) {
        const box = drawn(d);
        const frame = { ...post(box), id: "0:2", name: "Frame", fills: [] };
        const root = turned(post(frame), { [id]: 30 });
        const { off, whole } = land(box, root);
        expect(off, named(d)).toBeLessThanOrEqual(2);
        expect(whole, named(d)).toBe(land(box).whole);
        const sent = JSON.parse(JSON.stringify(pruneTree(root as LayerNode))) as LayerNode;
        const painted = decomposeFrame(sent, ["1:1"]).units.map((u) => u.name);
        expect(painted, named(d)).toEqual(whole ? ["Post"] : ["Post", "Label"]);
      }
    }
  });
});
