// One layer pasted from Figma, through both halves of the import: the walk
// turns what it can into elements, and what it leaves lands as pieces. Every
// layer has to come through one of the two, and never both.
import { describe, expect, it } from "vitest";
import { at, pill, text } from "../../../supabase/functions/_shared/autoLayoutFixtures.ts";
import type { FigmaNode } from "../../../supabase/functions/_shared/extract.ts";
import { decomposeFrame, type LayerNode } from "../../../supabase/functions/_shared/figmaLayers.ts";
import { claimedIdsOf, importFrame } from "../../../supabase/functions/_shared/importFrame.ts";
import { speakingPerson } from "../../../supabase/functions/_shared/joinedLineFixtures.ts";
import type { FigmaLayerUnit, TemplateField } from "../types";
import { assembleElementFields } from "./overlayFields";

const solid = (r: number, g: number, b: number, opacity = 1) => ({
  type: "SOLID",
  color: { r, g, b, a: 1 },
  opacity,
});
const NAVY = solid(0, 0, 0.4);
const RED = solid(1, 0, 0);
const PHOTO = { type: "IMAGE", imageRef: "photo", scaleMode: "FILL" };
/** No shape element holds an angular gradient. */
const ANGULAR = {
  type: "GRADIENT_ANGULAR",
  gradientStops: [
    { position: 0, color: { r: 1, g: 0, b: 0, a: 1 } },
    { position: 1, color: { r: 0, g: 0, b: 1, a: 1 } },
  ],
};

type Box = [x: number, y: number, width: number, height: number];

const layer = (type: string, name: string, box: Box, props: Partial<FigmaNode>): FigmaNode => ({
  id: name,
  name,
  type,
  ...at(...box),
  effects: [],
  ...props,
});

const words = (name: string, x: number, y: number): FigmaNode => ({
  ...text(name, name, x, y, 120, 40, "WIDTH_AND_HEIGHT"),
  name,
});

/** A square vector, which imports as an icon. */
const mark = (name: string, x: number): FigmaNode =>
  layer("VECTOR", name, [x, 0, 40, 40], {
    fills: [NAVY],
    fillGeometry: [{ path: "M0 0L40 0L40 40L0 40Z", windingRule: "NONZERO" }],
  });

/** A frame as Figma makes one: it clips what it holds. */
const card = (children: FigmaNode[], props: Partial<FigmaNode> = {}): FigmaNode =>
  layer("FRAME", "Card", [0, 0, 400, 300], {
    clipsContent: true,
    fills: [NAVY],
    children,
    ...props,
  });

/** CJ's Role row, "Title" then "," then "Organization". */
const role = (props: Partial<FigmaNode> = {}): FigmaNode => ({
  ...speakingPerson().children![0].children!.find((n) => n.name === "Role")!,
  ...props,
});

const importOf = (pasted: FigmaNode) => {
  const { fields, lines } = importFrame(pasted, "elements");
  const { units } = decomposeFrame(pasted as LayerNode, claimedIdsOf(fields, lines));
  return { fields, units };
};

/** The elements a pasted layer lands as, bottom to top. */
const land = (pasted: FigmaNode): TemplateField[] => {
  const { fields, units } = importOf(pasted);
  const { width, height } = pasted.absoluteBoundingBox!;
  return assembleElementFields(
    {
      elementWidth: width,
      elementHeight: height,
      fields: fields as TemplateField[],
      // The function renders these before it answers.
      units: units.map((u) => ({
        ...u,
        url: u.kind === "node" ? "piece.png" : u.url,
      })) as FigmaLayerUnit[],
    },
    { x: 500, y: 500 },
    [],
    { width: 1000, height: 1000 },
  );
};

const names = (landed: TemplateField[]) => landed.map((f) => `${f.type} ${f.label}`);

describe("a layer pasted from Figma", () => {
  it.each<[string, FigmaNode, string[]]>([
    ["a rectangle", layer("RECTANGLE", "Box", [0, 0, 200, 100], { fills: [RED] }), ["shape Box"]],
    ["an ellipse", layer("ELLIPSE", "Dot", [0, 0, 100, 100], { fills: [RED] }), ["shape Dot"]],
    [
      "a line",
      layer("LINE", "Rule", [0, 0, 200, 0], { strokes: [RED], strokeWeight: 2 }),
      ["shape Rule"],
    ],
    ["a text layer", words("Title", 0, 0), ["text Title"]],
    ["a photo", layer("RECTANGLE", "Photo", [0, 0, 200, 200], { fills: [PHOTO] }), ["image Photo"]],
    [
      "a masked photo",
      layer("GROUP", "Portrait", [0, 0, 100, 100], {
        children: [
          layer("ELLIPSE", "Mask", [0, 0, 100, 100], { isMask: true, fills: [RED] }),
          layer("RECTANGLE", "Photo", [-20, -20, 140, 140], { fills: [PHOTO] }),
        ],
      }),
      ["image Portrait"],
    ],
    ["an icon", mark("Icon", 0), ["icon Icon"]],
    [
      "a logo",
      layer("GROUP", "Logo", [0, 0, 100, 40], { children: [mark("S", 0), mark("P", 60)] }),
      ["icon Logo"],
    ],
    ["a pill", pill("p", "Full Time", 0, 186, 122), ["text Pill Full Time"]],
    [
      "a filled card with layers in it",
      card([words("Title", 20, 20), words("Body", 20, 80)]),
      ["shape Card", "text Title", "text Body"],
    ],
    [
      "a photo with a layer in it",
      card([words("Title", 20, 20)], { fills: [PHOTO] }),
      ["image Card", "text Title"],
    ],
    ["a joined line's row", role(), ["text Role"]],
    [
      "a joined line's row with a fill",
      role({ fills: [NAVY] }),
      ["shape Role", "text Title", "text Comma", "text Organization"],
    ],
  ])("lands %s once", (_, pasted, landed) => {
    expect(names(land(pasted))).toEqual(landed);
  });

  it("puts a piece over the card it sits on, between the layers it sat between", () => {
    const ring = (name: string, box: Box) => layer("ELLIPSE", name, box, { fills: [ANGULAR] });
    const landed = land(
      card([
        words("Title", 20, 20),
        ring("Ring", [100, 10, 60, 60]),
        ring("Corner", [320, 220, 60, 60]),
        words("Body", 20, 120),
      ]),
    );
    expect(names(landed)).toEqual([
      "shape Card",
      // Over the card alone, so it needs to be no higher.
      "image Corner",
      "text Title",
      "image Ring",
      "text Body",
    ]);
  });

  it("keeps what a photo's element doesn't carry, under and over it as Figma paints it", () => {
    const landed = land(
      card([words("Title", 20, 20)], {
        fills: [NAVY, PHOTO, solid(0, 0, 0, 0.4)],
        strokes: [RED],
        strokeWeight: 8,
        strokeAlign: "OUTSIDE",
      }),
    );
    expect(landed).toHaveLength(5);
    expect(landed[0]).toMatchObject({ type: "shape", colorHex: "#000066" });
    expect(landed[1]).toMatchObject({ type: "image", label: "Card" });
    expect(landed[2]).toMatchObject({ type: "shape", colorHex: "#000000", opacity: 40 });
    expect(landed[3]).toMatchObject({ type: "shape", strokeColor: "#FF0000", strokeWidthPx: 8 });
    expect(landed[4]).toMatchObject({ type: "text", label: "Title" });
  });

  it("says nothing of a clip for a piece inside the card", () => {
    // An element can't be clipped, so the import warns about a piece that is.
    const panel = layer("FRAME", "Panel", [20, 100, 200, 100], {
      fills: [ANGULAR],
      children: [words("Inside", 40, 120)],
    });
    const { units } = importOf(card([panel]));
    expect(units).toMatchObject([{ kind: "gradient", name: "Panel" }]);
    expect(units[0].clip).toBeUndefined();
  });
});
