// One layer pasted from Figma, through both halves of the import: the walk
// turns what it can into elements, and what it leaves lands as pieces. Every
// layer has to come through one of the two, and never both.
import { describe, expect, it } from "vitest";
import { at, pill, text } from "../../../supabase/functions/_shared/autoLayoutFixtures.ts";
import type { FigmaNode } from "../../../supabase/functions/_shared/extract.ts";
import { importFrame } from "../../../supabase/functions/_shared/importFrame.ts";
import { speakingPerson } from "../../../supabase/functions/_shared/joinedLineFixtures.ts";
import { turned } from "../../../supabase/functions/_shared/turnedFixtures.ts";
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
const FADE = { ...ANGULAR, type: "GRADIENT_LINEAR" };
const FADED = [
  { position: 0, color: "rgba(255, 0, 0, 1.000)" },
  { position: 1, color: "rgba(0, 0, 255, 1.000)" },
];
const SHADOW = { type: "DROP_SHADOW", radius: 8, color: { r: 0, g: 0, b: 0, a: 0.5 } };

type Box = [x: number, y: number, width: number, height: number];

const layer = (type: string, name: string, box: Box, props: Partial<FigmaNode>): FigmaNode => ({
  id: name,
  name,
  type,
  ...at(...box),
  effects: [],
  ...props,
});

/** Where Figma says a layer paints, when that is more than its box. */
const inks = (...box: Box) => ({ absoluteRenderBounds: at(...box).absoluteBoundingBox });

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

/** A round mask and the photo under it. */
const portrait = (): FigmaNode[] => [
  layer("ELLIPSE", "Mask", [0, 0, 100, 100], { isMask: true, fills: [RED] }),
  layer("RECTANGLE", "Photo", [-20, -20, 140, 140], { fills: [PHOTO] }),
];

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
  const { fields, leftover } = importFrame(pasted, "elements");
  return { fields, units: leftover!.units, said: leftover!.warnings.map((w) => w.issue) };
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
      layer("GROUP", "Portrait", [0, 0, 100, 100], { children: portrait() }),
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
      "a joined line's row with a photo nobody sees",
      role({ type: "INSTANCE", fills: [{ ...PHOTO, opacity: 0 }] }),
      ["text Role"],
    ],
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

  it("keeps two pieces in order past the card's edge", () => {
    const blob = (name: string, box: Box) => layer("ELLIPSE", name, box, { fills: [ANGULAR] });
    const landed = land(
      card(
        [
          words("Title", 20, 20),
          blob("Over the edge", [340, 100, 120, 120]),
          blob("Outside", [410, 130, 60, 60]),
        ],
        { clipsContent: false },
      ),
    );
    expect(names(landed)).toEqual([
      "shape Card",
      "image Over the edge",
      "image Outside",
      "text Title",
    ]);
  });

  it("keeps what a photo's element doesn't carry, under and over it as Figma paints it", () => {
    const landed = land(
      card([words("Title", 20, 20)], {
        fills: [{ ...PHOTO, visible: false }, NAVY, PHOTO, solid(0, 0, 0, 0.4)],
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

  it("keeps the frame around a photo that is cut to a mask", () => {
    const landed = land(
      card(portrait(), { strokes: [RED], strokeWeight: 8, strokeAlign: "OUTSIDE" }),
    );
    expect(landed).toHaveLength(3);
    expect(landed[0]).toMatchObject({ type: "shape", colorHex: "#000066", width: 400 });
    expect(landed[1]).toMatchObject({ type: "shape", strokeColor: "#FF0000", strokeWidthPx: 8 });
    expect(landed[2]).toMatchObject({ type: "image", label: "Card", width: 100 });
  });

  it("keeps what a photo holds when its element is the photo alone", () => {
    // The walk stays out of a frame that holds a mask, and a shadow makes the
    // photo's element its bare image.
    const landed = land(
      card([...portrait(), words("Title", 20, 20)], { fills: [PHOTO], effects: [SHADOW] }),
    );
    expect(names(landed)).toEqual(["image Card", "image Photo", "image Title"]);
  });

  it("lands what a turned card holds turned with it, its pieces too", () => {
    const panel = layer("FRAME", "Panel", [200, 40, 160, 80], {
      fills: [ANGULAR],
      children: [words("Inside", 220, 60)],
    });
    const dot = layer("ELLIPSE", "Dot", [40, 200, 60, 40], { fills: [ANGULAR] });
    const landed = land(turned(card([words("Title", 20, 20), panel, dot]), { Card: 90 }));
    // The card's middle is at 500, 500. On its side it is 300 wide and 400 tall.
    const middle = { rotation: 90, anchor: "center" };
    expect(landed).toMatchObject([
      { label: "Card", ...middle, x: 500, y: 500, width: 400, height: 300 },
      { label: "Panel", rotation: 90, x: 490, y: 540, width: 160, height: 80 },
      // Figma's picture of the dot is on its side already.
      { label: "Dot", type: "image", x: 410, y: 340, width: 40, height: 60 },
      { label: "Title", ...middle, x: 610, y: 380, width: 120, height: 40 },
      { label: "Inside", ...middle, x: 570, y: 580, width: 120, height: 40 },
    ]);
    expect(landed[2].rotation).toBeUndefined();
  });

  it("says so when a photo lands cropped, and not when Figma drew it", () => {
    const fit = { fills: [{ ...PHOTO, scaleMode: "FIT" }] };
    expect(importOf(card([words("Title", 20, 20)], fit)).said).toEqual([
      "image fill uses FIT — approximated as cover.",
    ]);
    expect(importOf(layer("RECTANGLE", "Photo", [0, 0, 200, 200], fit)).said).toEqual([]);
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

describe("a pasted layer no element can hold", () => {
  const square = (name: string, props: Partial<FigmaNode>) =>
    layer("RECTANGLE", name, [0, 0, 200, 100], props);
  const circle = (name: string, props: Partial<FigmaNode>) =>
    layer("ELLIPSE", name, [0, 0, 100, 100], props);
  const ring = (x = 0, y = 0) =>
    layer("ELLIPSE", "Ring", [x, y, 100, 100], {
      strokes: [RED],
      strokeWeight: 8,
      ...inks(x - 8, y - 8, 116, 116),
    });
  const group = (children: FigmaNode[], props: Partial<FigmaNode> = {}) =>
    layer("GROUP", "Badge", [0, 0, 100, 100], { children, ...props });
  /** Two fills, so it is no element, and room for a ring in the middle. */
  const panel = (children: FigmaNode[], props: Partial<FigmaNode> = {}) =>
    layer("FRAME", "Panel", [0, 0, 200, 200], { fills: [NAVY, FADE], children, ...props });
  const GLASS = { type: "BACKGROUND_BLUR", radius: 20 };
  const MULTIPLY = { blendMode: "MULTIPLY" };
  const GRAY = { ...PHOTO, filters: { exposure: 0, saturation: -1 } };
  const ON_ITS_SIDE = { ...PHOTO, rotation: 90 };
  const FIRST_ON_TOP = { layoutMode: "HORIZONTAL", itemReverseZIndex: true };
  const TWO_RINGS = [
    { ...ring(20, 50), name: "First" },
    { ...ring(80, 50), name: "Second" },
  ];

  it.each<[string, FigmaNode]>([
    ["a circle with only a border", ring()],
    ["a circle with two fills", circle("Dot", { fills: [NAVY, solid(1, 0, 0, 0.4)] })],
    [
      "a line with a gradient border",
      layer("LINE", "Rule", [0, 0, 200, 0], {
        strokes: [FADE],
        strokeWeight: 4,
        ...inks(0, -2, 200, 4),
      }),
    ],
    ["a ring with a gradient border", circle("Ring", { strokes: [FADE], strokeWeight: 8 })],
    [
      "a rectangle with noise over two fills",
      square("Grain", {
        fills: [NAVY, FADE],
        effects: [{ type: "NOISE", noiseSize: 1, density: 0.5, color: { r: 0, g: 0, b: 0, a: 1 } }],
      }),
    ],
    [
      "a rectangle with a blur and two fills",
      square("Glow", {
        fills: [NAVY, FADE],
        effects: [{ type: "LAYER_BLUR", radius: 20 }],
        ...inks(-20, -20, 240, 140),
      }),
    ],
    ["a rectangle with an angular gradient", square("Cone", { fills: [ANGULAR] })],
    ["a rectangle with a blended fill", square("Tint", { fills: [NAVY, { ...RED, ...MULTIPLY }] })],
    [
      "a rectangle that fades two fills as one",
      square("Faded", { fills: [NAVY, RED], opacity: 0.5 }),
    ],
    [
      "a rectangle with a border on one side",
      square("Underline", {
        strokes: [RED],
        // Figma's own answer for one.
        strokeWeight: 0,
        individualStrokeWeights: { top: 0, right: 0, bottom: 4, left: 0 },
      }),
    ],
    [
      "a rectangle with a dashed border",
      square("Coupon", { strokes: [RED], strokeWeight: 4, strokeDashes: [10, 10] }),
    ],
    [
      "a rectangle with a gradient border",
      square("Outline", { strokes: [FADE], strokeWeight: 4, strokeAlign: "INSIDE" }),
    ],
    [
      "a hexagon",
      layer("REGULAR_POLYGON", "Hexagon", [0, 0, 100, 100], {
        fills: [NAVY],
        fillGeometry: [{ path: "M50 0L93.3 25L93.3 75L50 100L6.7 75L6.7 25L50 0Z" }],
      }),
    ],
    [
      "an instance with a photo that is fitted in it",
      layer("INSTANCE", "Avatar", [0, 0, 100, 100], { fills: [{ ...PHOTO, scaleMode: "FIT" }] }),
    ],
    [
      "an instance with a photo made gray",
      layer("INSTANCE", "Avatar", [0, 0, 100, 100], { fills: [GRAY] }),
    ],
    [
      "an instance with a photo on its side",
      layer("INSTANCE", "Avatar", [0, 0, 100, 100], { fills: [ON_ITS_SIDE] }),
    ],
    ["a group cut to a mask", group([circle("Mask", { isMask: true, fills: [RED] }), ring()])],
    ["a faded group", group([ring()], { opacity: 0.5 })],
    [
      "a group with glass in it",
      group([ring(), square("Pane", { fills: [NAVY], effects: [GLASS] })]),
    ],
    ["a group with a blended layer", group([{ ...ring(), ...MULTIPLY }])],
    [
      "a group with a blended border",
      group([circle("Ring", { strokes: [{ ...RED, ...MULTIPLY }] })]),
    ],
    [
      "a group with a blended fill deeper in it",
      group([group([circle("Dot", { fills: [NAVY, { ...RED, ...MULTIPLY }] })]), ring(100)]),
    ],
    [
      "a group with a blended shadow",
      group([{ ...ring(), effects: [{ ...SHADOW, ...MULTIPLY }] }]),
    ],
    [
      "a panel whose rounded corner cuts into a tile",
      panel([layer("RECTANGLE", "Tile", [5, 5, 100, 100], { fills: [NAVY, RED] })], {
        clipsContent: true,
        cornerRadius: 40,
      }),
    ],
    [
      "a panel with a ring under its border on the left",
      panel([ring(10, 50)], { strokes: [RED], strokeWeight: 8 }),
    ],
    [
      "a panel with a ring under its border at the top",
      panel([ring(50, 10)], { strokes: [RED], strokeWeight: 8 }),
    ],
    [
      "a panel with a ring under its border on the right",
      panel([ring(90, 50)], { strokes: [RED], strokeWeight: 8 }),
    ],
    [
      "a panel with a dot under its border at the bottom",
      panel([layer("ELLIPSE", "Dot", [50, 100, 100, 100], { fills: [NAVY, RED] })], {
        strokes: [RED],
        strokeWeight: 8,
      }),
    ],
    [
      "a panel with a ring under a border that is all inside it",
      panel([ring(12, 50)], { strokes: [RED], strokeWeight: 8, strokeAlign: "INSIDE" }),
    ],
    [
      "a turned panel that cuts into a dot",
      panel([layer("ELLIPSE", "Dot", [20, 20, 160, 160], { fills: [NAVY, RED] })], {
        clipsContent: true,
        size: { x: 141.42, y: 141.42 },
        relativeTransform: [
          [0.7071, -0.7071, 100],
          [0.7071, 0.7071, 0],
        ],
      }),
    ],
    [
      "a component with a shadow of its own",
      layer("COMPONENT", "Badge", [0, 0, 100, 100], {
        effects: [SHADOW],
        children: [ring()],
        ...inks(-16, -16, 132, 132),
      }),
    ],
  ])("lands %s as Figma's picture of it, alone and in a card", (_, pasted) => {
    const from = pasted.absoluteBoundingBox!;
    const drawn = pasted.absoluteRenderBounds ?? from;
    const picture = {
      kind: "node",
      nodeId: pasted.id,
      x: drawn.x - from.x,
      y: drawn.y - from.y,
      width: drawn.width,
      height: drawn.height,
    };
    expect(importOf(pasted)).toMatchObject({ fields: [], units: [picture] });
    expect(names(land(pasted))).toEqual([`image ${pasted.name}`]);

    const { units } = importOf(card([pasted, words("Title", 20, 220)]));
    expect(units).toMatchObject([picture]);
  });

  it.each<[string, FigmaNode, string[]]>([
    ["a panel with a ring on it", panel([ring()]), ["shape Panel", "shape Panel", "image Ring"]],
    [
      "a rounded panel that clips, with a ring clear of its corners",
      panel([ring(30, 30)], {
        clipsContent: true,
        cornerRadius: 40,
        strokes: [RED],
        strokeWeight: 1,
      }),
      ["shape Panel", "shape Panel", "shape Panel", "image Ring"],
    ],
    // What Figma says a layer paints, and its picture, stop at the frame.
    [
      "a panel that cuts a ring off at its edge",
      panel([{ ...ring(-20, 50), ...inks(0, 42, 88, 116) }], { clipsContent: true }),
      ["shape Panel", "shape Panel", "image Ring"],
    ],
    [
      "a panel with a ring past its edge and one nobody can see",
      panel([ring(150, 50), { ...ring(300, 50), absoluteRenderBounds: null }]),
      ["shape Panel", "shape Panel", "image Ring"],
    ],
    [
      "a rounded panel with a ring in its corner, and no clip",
      panel([ring()], { cornerRadius: 40 }),
      ["shape Panel", "shape Panel", "image Ring"],
    ],
    [
      "a panel with a hidden ring under its border",
      panel([ring(50, 50), { ...ring(), visible: false }], { strokes: [RED], strokeWeight: 8 }),
      ["shape Panel", "shape Panel", "shape Panel", "image Ring"],
    ],
    [
      "a panel with a ring clear of the border on its edge",
      panel([ring(12, 50)], { strokes: [RED], strokeWeight: 8 }),
      ["shape Panel", "shape Panel", "shape Panel", "image Ring"],
    ],
    [
      "a panel with a ring right inside the border around it",
      panel([ring(8, 50)], { strokes: [RED], strokeWeight: 8, strokeAlign: "OUTSIDE" }),
      ["shape Panel", "shape Panel", "shape Panel", "image Ring"],
    ],
    [
      "a row with two rings in it",
      panel(TWO_RINGS, { layoutMode: "HORIZONTAL" }),
      ["shape Panel", "shape Panel", "image First", "image Second"],
    ],
    [
      "a row that stacks its first ring on top",
      panel(TWO_RINGS, FIRST_ON_TOP),
      ["shape Panel", "shape Panel", "image Second", "image First"],
    ],
    [
      "an outlined frame with a ring in it",
      panel([ring(50, 50)], { fills: [], strokes: [RED], strokeWeight: 8 }),
      ["shape Panel", "image Ring"],
    ],
    [
      "an instance with a photo and a ring",
      layer("INSTANCE", "Avatar", [0, 0, 200, 200], { fills: [PHOTO], children: [ring(50, 50)] }),
      ["image Avatar", "image Ring"],
    ],
    [
      "a section with a ring in it",
      layer("SECTION", "Section", [0, 0, 200, 200], { fills: [NAVY], children: [ring()] }),
      ["shape Section", "image Ring"],
    ],
    [
      "a set of components",
      layer("COMPONENT_SET", "Set", [0, 0, 200, 200], { children: [ring(), ring(100)] }),
      ["image Ring", "image Ring"],
    ],
    ["a group of two rings", group([ring(), ring(100)]), ["image Ring", "image Ring"]],
    [
      "a group with a widget in it",
      group([layer("WIDGET", "Timer", [0, 0, 100, 100], {})]),
      ["image Timer"],
    ],
  ])("lands %s in pieces", (_, pasted, pieces) => {
    expect(names(land(pasted))).toEqual(pieces);
  });

  it("keeps an instance's own photo, with its corners", () => {
    const plain = { ...PHOTO, rotation: 0, filters: { exposure: 0 } };
    const [photo] = land(
      layer("INSTANCE", "Avatar", [0, 0, 100, 100], { fills: [plain], cornerRadius: 50 }),
    );
    const cornerRadius = { tl: 50, tr: 50, br: 50, bl: 50 };
    expect(photo).toMatchObject({ staticValue: "imageref:photo", cornerRadius });
  });

  it.each<[string, FigmaNode, object[]]>([
    [
      "a rectangle with only a border",
      square("Box", { strokes: [RED], strokeWeight: 4, strokeAlign: "INSIDE" }),
      [{ strokeColor: "#FF0000", strokeWidthPx: 4 }],
    ],
    [
      "a rectangle with two fills",
      square("Box", { fills: [NAVY, solid(1, 0, 0, 0.4)] }),
      [{ colorHex: "#000066" }, { colorHex: "#FF0000", opacity: 40 }],
    ],
    [
      "a component with a gradient over a fill",
      layer("COMPONENT", "Box", [0, 0, 200, 100], { fills: [NAVY, FADE] }),
      [{ colorHex: "#000066" }, { textGradient: { stops: FADED } }],
    ],
    [
      "an instance with a radial gradient over a fill",
      layer("INSTANCE", "Box", [0, 0, 200, 100], {
        fills: [NAVY, { ...FADE, type: "GRADIENT_RADIAL" }],
      }),
      [{ colorHex: "#000066" }, { textGradient: { kind: "radial", stops: FADED } }],
    ],
    [
      "a rectangle with a gradient border of no width",
      square("Box", { fills: [NAVY, RED], strokes: [FADE], strokeWeight: 0 }),
      [{ colorHex: "#000066" }, { colorHex: "#FF0000" }],
    ],
    [
      "an empty frame with a border",
      layer("FRAME", "Box", [0, 0, 200, 100], {
        children: [layer("FRAME", "Slot", [20, 20, 40, 40], { fills: [] })],
        strokes: [RED],
        strokeWeight: 4,
        strokeAlign: "INSIDE",
      }),
      [{ strokeColor: "#FF0000", strokeWidthPx: 4 }],
    ],
    [
      "a pane of glass",
      square("Box", {
        fills: [solid(1, 1, 1, 0.2)],
        effects: [GLASS],
      }),
      [{ colorHex: "#FFFFFF", opacity: 20 }],
    ],
  ])("lands %s as shapes that can be edited", (_, pasted, boxes) => {
    const box = { type: "shape", shape: "rect", x: 400, y: 450, width: 200, height: 100 };
    expect(land(pasted)).toMatchObject(boxes.map((b) => ({ ...box, ...b })));
  });

  it("says a pane of glass loses its blur", () => {
    const glass = { fills: [NAVY], effects: [GLASS] };
    const said = "frosted-glass blur can't be reproduced — the panel renders with its tint only.";
    expect(importOf(square("Box", glass)).said).toEqual([said]);
    expect(importOf(circle("Dot", glass)).said).toEqual([said]);
  });

  it("says nothing of a border that has no width", () => {
    const box = square("Box", { fills: [NAVY, RED], strokes: [FADE], strokeWeight: 0 });
    expect(importOf(box).said).toEqual([]);
  });

  it("lands nothing for a layer that paints nothing", () => {
    const slot = layer("FRAME", "Slot", [20, 20, 40, 40], { fills: [{ ...RED, visible: false }] });
    expect(land(card([], { fills: [] }))).toEqual([]);
    expect(land(card([slot], { fills: [] }))).toEqual([]);
    expect(land(group([slot]))).toEqual([]);
    const clear = { ...RED, opacity: 0 };
    const seeThrough = { type: "SOLID", color: { r: 1, g: 0, b: 0, a: 0 } };
    expect(land(circle("Dot", { fills: [clear, seeThrough] }))).toEqual([]);
    expect(land(circle("Dot", { strokes: [RED], strokeWeight: 0 }))).toEqual([]);
    expect(land(group([{ ...ring(), opacity: 0 }]))).toEqual([]);
  });

  it("keeps a card's fills as boxes of their own when a layer in it became an element", () => {
    const landed = land(card([words("Title", 20, 20), ring()], { fills: [NAVY, FADE] }));
    expect(names(landed)).toEqual(["shape Card", "shape Card", "text Title", "image Ring"]);
  });
});
