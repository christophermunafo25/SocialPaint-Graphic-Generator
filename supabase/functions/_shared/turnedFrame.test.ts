// What a turned Figma frame holds, through both halves of the import. Figma's
// API says how far a layer is turned in the node around it, and gives the box
// round it on the page, so an element has to add up every turn it lies in.
import { describe, expect, it } from "vitest";
import { at, FRAME_X, FRAME_Y, pill, pillRow, text } from "./autoLayoutFixtures.ts";
import type { FigmaNode, SuggestedField } from "./extract.ts";
import { decomposeFrame, pruneTree, type LayerNode } from "./figmaLayers.ts";
import { IDENTITY, matrixOf, multiply, type Matrix } from "./figmaVector.ts";
import { claimedIdsOf, importFrame } from "./importFrame.ts";
import { speakingPerson } from "./joinedLineFixtures.ts";
import { turned } from "./turnedFixtures.ts";

type Box = [x: number, y: number, width: number, height: number];
type Point = { x: number; y: number };
type Mode = "template" | "elements";

const RED = { type: "SOLID", color: { r: 1, g: 0, b: 0, a: 1 } };
const NAVY = { type: "SOLID", color: { r: 0, g: 0, b: 0.4, a: 1 } };
const PHOTO = { type: "IMAGE", imageRef: "photo", scaleMode: "FILL" };
const STOPS = [
  { position: 0, color: { r: 1, g: 0, b: 0, a: 1 } },
  { position: 1, color: { r: 0, g: 0, b: 1, a: 1 } },
];
/** From the top left corner of a layer of this size to its bottom right, with
 * its bands square to that. */
const linear = (width: number, height: number) => ({
  type: "GRADIENT_LINEAR",
  gradientStops: STOPS,
  gradientHandlePositions: [
    { x: 0, y: 0 },
    { x: 1, y: 1 },
    { x: -height / width / 2, y: width / height / 2 },
  ],
});
/** Clockwise round the middle, from the bottom right corner. No element holds
 * one of these. */
const ANGULAR = {
  type: "GRADIENT_ANGULAR",
  gradientStops: [STOPS[0], { position: 0.2, color: { r: 1, g: 1, b: 1, a: 1 } }, STOPS[1]],
  gradientHandlePositions: [
    { x: 0.5, y: 0.5 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ],
};
/** From a point left of the middle and over it. */
const RADIAL = {
  type: "GRADIENT_RADIAL",
  gradientStops: STOPS,
  gradientHandlePositions: [
    { x: 0.2, y: 0.4 },
    { x: 0.7, y: 0.4 },
    { x: 0.2, y: 0.9 },
  ],
};
/** Straight down the page. */
const SHADOW = {
  type: "DROP_SHADOW",
  color: { r: 0, g: 0, b: 0, a: 0.5 },
  offset: { x: 0, y: 10 },
  radius: 4,
};
const INNER_SHADOW = { ...SHADOW, type: "INNER_SHADOW" };
const FROSTED = { type: "BACKGROUND_BLUR", radius: 8 };

const layer = (type: string, name: string, box: Box, props: Partial<FigmaNode> = {}) =>
  ({ id: name, name, type, ...at(...box), effects: [], ...props }) as FigmaNode;

const words = (name: string, x: number, y: number, width: number, height = 40): FigmaNode => ({
  ...text(name, name, x, y, width, height, "WIDTH_AND_HEIGHT"),
  name,
});

/** Where a layer paints, when that is more than its box. */
const inks = (...box: Box) => ({ absoluteRenderBounds: at(...box).absoluteBoundingBox });

/** A frame that paints nothing, 400 by 200, with its middle at 500, 300. */
const badge = (children: FigmaNode[], props: Partial<FigmaNode> = {}): FigmaNode =>
  layer("FRAME", "Badge", [300, 200, 400, 200], { children, ...props });

const post = (children: FigmaNode[], props: Partial<FigmaNode> = {}): FigmaNode =>
  layer("FRAME", "Post", [0, 0, 1080, 1080], { fills: [RED], children, ...props });

const BOX = layer("RECTANGLE", "Box", [320, 220, 160, 80], { fills: [NAVY] });
const TITLE = words("Title", 320, 320, 200);
const PORTRAIT = layer("RECTANGLE", "Portrait", [520, 220, 160, 120], { fills: [PHOTO] });
/** Its tip is at the top right. */
const ARROW = layer("VECTOR", "Arrow", [320, 220, 80, 40], {
  fills: [NAVY],
  fillGeometry: [{ path: "M0 40L80 0L40 40Z", windingRule: "NONZERO" }],
});
/** A frame that holds nothing but vector art is one piece of it. This makes
 * it hold something else too. */
const NOTE = words("Note", 620, 350, 60);

const near = (value: number) => expect.closeTo(value, 1) as number;

/** An element turned round its middle, which is at `x` and `y`. */
const tilted = (rotation: number, x: number, y: number, width: number, height: number) => ({
  ...{ rotation, anchor: "center", x: near(x), y: near(y), width, height },
});

/** A tree through both halves of the import: the elements, and the pieces of
 * what no element took. */
function importBoth(root: FigmaNode, mode: Mode) {
  const { leftover, ...made } = importFrame(root, mode);
  const claimed = claimedIdsOf(made.fields, made.lines);
  const rest = leftover ?? decomposeFrame(pruneTree(root as LayerNode), claimed);
  return { ...made, units: rest.units, warnings: [...made.warnings, ...rest.warnings] };
}

/** The badge as it lands in a post, or pasted by itself, with every place
 * counted from the corner of the post. */
function land(
  mode: Mode,
  held: FigmaNode[],
  turns: Record<string, number> = { Badge: 20 },
  flips: string[] = [],
) {
  const drawn = turned(post([badge(held)]), turns, flips);
  const root = mode === "template" ? drawn : drawn.children![0];
  const { fields, units, lines, groups, warnings } = importBoth(root, mode);
  const from = root.absoluteBoundingBox!;
  const onPost = <T extends { x: number; y: number }>(e: T): T => ({
    ...e,
    x: e.x + from.x - FRAME_X,
    y: e.y + from.y - FRAME_Y,
  });
  return {
    fields: fields.map(onPost),
    units: units.map(onPost).filter((u) => u.name !== "Post"),
    lines,
    groups,
    said: warnings.map((w) => w.issue),
  };
}

const MODES: Array<[string, Mode]> = [
  ["in a template", "template"],
  ["pasted by itself", "elements"],
];

describe.each(MODES)("what a turned frame holds, %s", (_, mode) => {
  it("lands a box, a text and a photo turned, at their own size", () => {
    const { fields, units } = land(mode, [BOX, TITLE, PORTRAIT]);
    expect(fields).toMatchObject([
      { type: "shape", label: "Box", ...tilted(20, 419.71, 228.21, 160, 80) },
      { type: "text", label: "Title", ...tilted(20, 411.14, 310.23, 200, 40) },
      { type: "image", label: "Portrait", ...tilted(20, 600.81, 315.41, 160, 120) },
    ]);
    // Figma's own picture of the photo has the turn in it already.
    expect(fields[2].fillImageRef).toBe("photo");
    expect(units).toEqual([]);
  });

  const RULE = layer("LINE", "Rule", [320, 240, 200, 0], { strokes: [NAVY], strokeWeight: 4 });
  const RULE_BETWEEN = { ...RULE, ...at(320, 280, 200, 0) };

  it("lands a line turned, as long as it is and as thick as its stroke", () => {
    const [rule] = land(mode, [RULE, NOTE]).fields;
    expect(rule).toMatchObject({ type: "shape", ...tilted(20, 446.03, 214.38, 200, 4) });
    // Mirrored, it paints on the other side of its path.
    const [mirrored] = land(mode, [RULE, NOTE], { Badge: 160 }, ["Badge"]).fields;
    expect(mirrored).toMatchObject(tilted(-20, 446.03, 385.62, 200, 4));
  });

  // Figma paints a line above its path, as the line is turned or mirrored by
  // everything around it. A level or an upright one lands with no turn.
  it.each<[string, Record<string, number>, string[], Box]>([
    ["a quarter", { Badge: 90 }, [], [560, 120, 4, 200]],
    ["a quarter the other way", { Badge: -90 }, [], [436, 280, 4, 200]],
    ["upside down", { Badge: 180 }, [], [480, 360, 200, 4]],
    ["a quarter in two steps", { Badge: 20, Rule: 70 }, [], [445.35, 116.26, 4, 200]],
    ["mirrored", {}, ["Badge"], [480, 236, 200, 4]],
    ["mirrored and upside down", { Badge: 180 }, ["Badge"], [320, 360, 200, 4]],
  ])("lands a line on the side of its path Figma paints, %s", (_name, turns, flips, box) => {
    const [rule] = land(mode, [RULE, NOTE], turns, flips).fields;
    const [x, y, width, height] = box;
    expect(rule).toMatchObject({ type: "shape", x: near(x), y: near(y), width, height });
    expect(rule.rotation).toBeUndefined();
  });

  // Left to right and then half a turn is top to bottom.
  it.each<[string, string[], "above" | "below"]>([
    ["level", [], "above"],
    ["in a frame mirrored top to bottom", ["Badge"], "below"],
    ["mirrored top to bottom with its column", ["Column"], "below"],
    ["in a column that is mirrored back", ["Badge", "Column"], "above"],
  ])("knows the side of its path a line in a column paints on, %s", (_name, flips, side) => {
    const column = layer("FRAME", "Column", [320, 220, 200, 120], {
      layoutMode: "VERTICAL",
      itemSpacing: 20,
      children: [words("One", 320, 220, 100), RULE_BETWEEN, words("Two", 320, 300, 100)],
    });
    const turns = Object.fromEntries(flips.map((id) => [id, 180]));
    const { groups } = land(mode, [column, NOTE], turns, flips);
    expect(groups).toHaveLength(1);
    expect(groups![0].children).toContainEqual({ nodeId: "Rule", line: side });
  });

  it("drops the shadow of a line down the page, with a turn and without", () => {
    const lands = (turn: number) =>
      land(mode, [{ ...RULE, effects: [SHADOW] }, NOTE], { Badge: turn }).fields[0];
    const upright = lands(90);
    expect(upright).toMatchObject({ x: near(560), y: near(120), width: 4, height: 200 });
    expect(upright.rotation).toBeUndefined();
    expect(upright.effects).toMatchObject([{ type: "dropShadow", x: 0, y: 10 }]);
    // The renderer turns a shadow with its element.
    expect(lands(30)).toMatchObject({ rotation: 30, effects: [{ x: 5, y: 8.66 }] });
  });

  it.each(["FRAME", "GROUP"])(
    "adds up the turns of a %s in a frame and the layer in it",
    (type) => {
      const inner = layer(type, "Inner", [300, 200, 400, 200], { children: [BOX, RULE] });
      const { fields } = land(mode, [inner], { Badge: 20, Inner: -50, Box: 10, Rule: 30 });
      expect(fields).toMatchObject([
        tilted(-20, 393.4, 315.36, 160, 80),
        { x: near(300.72), y: near(284.04), width: 200, height: 4 },
      ]);
      expect(fields[1].rotation).toBeUndefined();
    },
  );

  it("lands a layer that is turned back upright", () => {
    const { fields } = land(mode, [BOX, TITLE], { Badge: 20, Box: -20, Title: -20 });
    expect(fields).toMatchObject([
      { x: near(339.71), y: near(188.21), width: 160, height: 80 },
      { x: near(311.14), y: near(290.23), width: 200, height: 40 },
    ]);
    for (const field of fields) expect(field.rotation).toBeUndefined();
  });

  it("keeps words the right way up in a mirrored frame", () => {
    // Mirrored with the frame and then back, they read as they did.
    const back = land(mode, [TITLE], {}, ["Badge", "Title"]).fields[0];
    expect(back).toMatchObject({ x: near(480), y: near(320), width: 200, height: 40 });
    expect(back.rotation).toBeUndefined();
    const { fields } = land(mode, [TITLE], { Badge: 20 }, ["Badge", "Title"]);
    expect(fields).toMatchObject([tilted(20, 561.49, 364.95, 200, 40)]);
    // Left mirrored, they land unmirrored, at the turn nearest upright.
    for (const [turn, rotation] of [
      [20, 20],
      [170, -10],
      [-100, 80],
    ]) {
      expect(land(mode, [TITLE], { Badge: turn }, ["Badge"]).fields).toMatchObject([{ rotation }]);
    }
  });

  it("lands what a mirrored layer shows on the sides Figma draws it", () => {
    const fills = [linear(160, 80)];
    const rectangleCornerRadii = [1, 2, 3, 4];
    // An icon draws only a straight one the way a box does.
    const straight = (...gradientHandlePositions: Array<{ x: number; y: number }>) => [
      { ...fills[0], gradientHandlePositions },
    ];
    const across = straight({ x: 0, y: 0.5 }, { x: 1, y: 0.5 }, { x: 0, y: 1 });
    const down = straight({ x: 0.5, y: 0 }, { x: 0.5, y: 1 }, { x: 0, y: 0 });
    const outline = { strokes: down, strokeGeometry: ARROW.fillGeometry };
    const held = [
      { ...ARROW, fills: across },
      { ...ARROW, id: "Outline", name: "Outline", fills: [], ...outline },
      { ...BOX, fills, rectangleCornerRadii },
      { ...words("Title", 320, 320, 160, 80), fills },
      layer("FRAME", "Card", [520, 220, 160, 80], {
        ...{ fills, rectangleCornerRadii },
        children: [words("Note", 540, 230, 60), words("Name", 540, 260, 60)],
      }),
      layer("ELLIPSE", "Dot", [620, 340, 40, 40], { fills: [RADIAL] }),
      layer("FRAME", "Panel", [520, 320, 160, 60], {
        ...{ fills: [ANGULAR], strokes: [NAVY], strokeWeight: 4, rectangleCornerRadii },
        children: [words("Date", 540, 330, 60)],
      }),
    ];
    const all = held.map(({ id }) => id);
    const looks = (turns: Record<string, number>, flips: string[]) => {
      const { fields, units } = land(mode, held, turns, flips);
      const shown = fields.filter(({ sourceNodeId }) => all.includes(sourceNodeId!));
      const [arrow, line, box, title, card, dot] = shown;
      const [panel, border] = units;
      return {
        turns: [...shown, ...units].map((e) => e.rotation),
        paths: [arrow, line].map((f) => f.vector!.paths[0].d),
        angles: [arrow, line, box, title, card].map((f) => f.textGradient!.angle),
        middle: dot.textGradient!.center,
        corners: [box, card, panel, border].map((e) => Object.values(e.cornerRadius!)),
        sweep: [panel.handles![1], ...panel.stops!.map((stop) => [stop.position, stop.color])],
      };
    };
    const [red, white, blue] = ["255, 0, 0", "255, 255, 255", "0, 0, 255"].map(
      (rgb) => `rgba(${rgb}, 1.000)`,
    );
    const seen = (
      path: string,
      [arrow, line, box]: number[],
      middle: object,
      corners: number[],
      sweep: unknown[],
    ) => {
      return (turn?: number) => ({
        turns: Array(8).fill(turn),
        paths: [path, path],
        angles: [arrow, line, box, box, box],
        middle,
        corners: Array(4).fill(corners),
        sweep,
      });
    };
    const asDrawn = seen(
      "M0 40L80 0L40 40Z",
      [90, 180, 117],
      { x: 0.2, y: 0.4 },
      [1, 2, 3, 4],
      [
        { x: 1, y: 1 },
        ...[
          [0, red],
          [0.2, white],
          [1, blue],
        ],
      ],
    );
    const sideToSide = seen(
      "M80 40L0 0L40 40Z",
      [270, 180, 243],
      { x: 0.8, y: 0.4 },
      [2, 1, 4, 3],
      [
        { x: 0, y: 1 },
        ...[
          [0, blue],
          [0.8, white],
          [1, red],
        ],
      ],
    );
    const topToBottom = seen(
      "M0 0L80 40L40 0Z",
      [90, 0, 63],
      { x: 0.2, y: 0.6 },
      [4, 3, 2, 1],
      [
        { x: 1, y: 0 },
        ...[
          [0, blue],
          [0.8, white],
          [1, red],
        ],
      ],
    );
    const each = (turn: number) => Object.fromEntries(all.map((id) => [id, turn]));
    expect(looks({ Badge: 20 }, [])).toEqual(asDrawn(20));
    // Of a mirror's two readings, the one nearer upright.
    for (const flips of [all, ["Badge"]]) {
      expect(looks({ Badge: 20 }, flips)).toEqual(sideToSide(20));
      expect(looks({ Badge: 160 }, flips)).toEqual(topToBottom(-20));
    }
    // Turned back upright, and turned in a frame that is only mirrored.
    expect(looks({ Badge: 20, ...each(-20) }, all)).toEqual(sideToSide());
    expect(looks(each(20), ["Badge"])).toEqual(sideToSide(-20));
    // With a mirror, half a turn reads as none.
    expect(looks({ Badge: 180 }, all)).toEqual(topToBottom());
    expect(looks(each(180), ["Badge"])).toEqual(topToBottom());
    // Mirrored twice they are as drawn. In a frame nobody turned they land as
    // they always have.
    expect(looks({ Badge: 20 }, ["Badge", ...all])).toEqual(asDrawn(20));
    expect(looks({}, ["Badge"])).toEqual(asDrawn());
    expect(looks(each(20), all)).toEqual(asDrawn(-160));
  });

  it("keeps words at the end of a wider box where Figma draws them", () => {
    const set = (ends: [string?, string?], turn: number, flips: string[]) => {
      const [textAlignHorizontal, textAlignVertical] = ends;
      const style = { ...TITLE.style, textAlignHorizontal, textAlignVertical };
      const [title] = land(mode, [{ ...TITLE, style }, NOTE], { Badge: turn }, flips).fields;
      return [title.rotation, title.align, title.verticalAlign];
    };
    for (const flips of [["Title"], ["Badge"]]) {
      expect(set(["LEFT", "TOP"], 20, flips)).toEqual([20, "right", "top"]);
      expect(set(["RIGHT", "BOTTOM"], 20, flips)).toEqual([20, "left", "bottom"]);
      expect(set(["LEFT", "TOP"], 160, flips)).toEqual([-20, "left", "bottom"]);
      expect(set(["RIGHT", "BOTTOM"], 160, flips)).toEqual([-20, "right", "top"]);
      expect(set(["CENTER", "CENTER"], 20, flips)).toEqual([20, "center", "middle"]);
      expect(set(["CENTER", "CENTER"], 160, flips)).toEqual([-20, "center", "middle"]);
      // Lines that fill the width end at the left, and Figma's own ends are
      // left and top.
      expect(set(["JUSTIFIED", "TOP"], 20, flips)).toEqual([20, "right", "top"]);
      expect(set([], 20, flips)).toEqual([20, "right", undefined]);
      expect(set([], 160, flips)).toEqual([-20, "left", "bottom"]);
    }
    // Not mirrored, mirrored twice, and in a frame nobody turned.
    expect(set(["LEFT", "TOP"], 20, [])).toEqual([20, "left", "top"]);
    expect(set(["LEFT", "TOP"], 20, ["Badge", "Title"])).toEqual([20, "left", "top"]);
    expect(set(["LEFT", "TOP"], 0, ["Badge"])).toEqual([undefined, "left", "top"]);
  });

  it("keeps a gradient's colors on the same letters where words change ends", () => {
    const filled = (box: Box, from: Point, to: Point, style: FigmaNode["style"]): FigmaNode => ({
      ...words("Title", ...box),
      fills: [
        { type: "GRADIENT_LINEAR", gradientStops: STOPS, gradientHandlePositions: [from, to] },
      ],
      style: { ...TITLE.style, textAutoResize: "NONE", ...style },
    });
    const drawn = (node: FigmaNode, turns: Record<string, number>, flips: string[]) => {
      const [title] = land(mode, [node, NOTE], turns, flips).fields;
      const { angle, stops } = title.textGradient!;
      return { ends: [title.align, title.verticalAlign], angle, stops };
    };
    // From the top of a layer three lines tall to its bottom, over one line.
    for (const [end, was, is] of [
      ["TOP", "top", "bottom"],
      ["BOTTOM", "bottom", "top"],
    ]) {
      const box: Box = [320, 220, 160, 120];
      const tall = filled(box, { x: 0.5, y: 0 }, { x: 0.5, y: 1 }, { textAlignVertical: end });
      const { stops, ...rest } = drawn(tall, { Badge: 20 }, []);
      expect(rest).toEqual({ ends: ["left", was], angle: 180 });
      expect(drawn(tall, { Badge: 160 }, ["Badge"])).toEqual({
        ends: ["left", is],
        angle: 0,
        stops,
      });
    }
    // In a layer twice as wide as its words, which only shows in what they
    // paint. It still does where a mirror leaves no turn to read.
    const wide = {
      ...filled([320, 320, 200, 40], { x: 0.25, y: 0.5 }, { x: 1, y: 0.5 }, {}),
      ...inks(320, 325, 100, 30),
    };
    const { stops } = drawn(wide, {}, []);
    expect(stops).toEqual([
      { position: 0.5, color: "#FF0000" },
      { position: 1, color: "#AA0055" },
    ]);
    const mirroredBack = drawn(wide, { Badge: 180, Title: 180 }, ["Title"]);
    expect(mirroredBack).toEqual({ ends: ["right", "top"], angle: 270, stops });
  });

  it("grows a text trimmed to its capitals round its own middle", () => {
    const trimmed = words("Title", 320, 330, 200, 23);
    trimmed.style = { ...trimmed.style, leadingTrim: "CAP_HEIGHT" };
    const { fields } = land(mode, [trimmed]);
    expect(fields).toMatchObject([{ type: "text", ...tilted(20, 410.62, 311.64, 200, 40) }]);
    // One turned by itself keeps its box, as it always has.
    expect(land(mode, [trimmed], { Title: 20 }).fields).toMatchObject([
      tilted(20, 420, 341.5, 200, 23),
    ]);
  });

  it("drops every shadow the way it falls on the page", () => {
    const shadowed = (node: FigmaNode): FigmaNode => ({ ...node, effects: [SHADOW] });
    const path = (d: string) => ({ fillGeometry: [{ path: d, windingRule: "NONZERO" }] });
    const held: FigmaNode[] = [
      BOX,
      TITLE,
      PORTRAIT,
      layer("FRAME", "Card", [320, 220, 160, 80], { fills: [NAVY], children: [BOX, TITLE] }),
      layer("VECTOR", "Mark", [320, 220, 40, 40], { fills: [NAVY], ...path("M0 0L40 0L40 40Z") }),
      layer("REGULAR_POLYGON", "Tip", [320, 220, 64, 58], {
        fills: [NAVY],
        ...path("M32 0L59.7 43.5L4.3 43.5L32 0Z"),
      }),
      layer("GROUP", "Cut out", [520, 220, 160, 120], {
        children: [{ ...PORTRAIT, id: "Mask", fills: [NAVY], isMask: true }, PORTRAIT],
      }),
      {
        ...pill("Pill", "Full Time", 320, 186, 122, 220),
        children: [shadowed(text("Label", "Full Time", 352, 227, 122, 40, "WIDTH_AND_HEIGHT"))],
      },
    ];
    for (const node of held) {
      const holder = node.id === "Pill" ? node : shadowed(node);
      // On its side, down the page is to the element's own right.
      const [field] = land(mode, [holder, NOTE], { Badge: 90 }).fields;
      expect(field.rotation, node.id).toBe(90);
      expect(field.effects, node.id).toMatchObject([{ type: "dropShadow", x: 10, y: 0 }]);
    }
    const [inner] = land(mode, [{ ...BOX, effects: [INNER_SHADOW] }], { Badge: 90 }).fields;
    expect(inner.effects).toMatchObject([{ type: "innerShadow", x: 10, y: 0 }]);
    // Flipped top to bottom, a triangle lands turned right over.
    const tip = held.find((node) => node.id === "Tip")!;
    const [over] = land(mode, [shadowed(tip), NOTE], { Badge: 180 }, ["Badge"]).fields;
    expect(over).toMatchObject({ rotation: 180, effects: [{ x: 0, y: -10 }] });
    // One turned by itself, in a frame that isn't, lands as it always has.
    const [alone] = land(mode, [shadowed(BOX)], { Box: 90 }).fields;
    expect(alone).toMatchObject({ rotation: 90, effects: [{ x: 0, y: 10 }] });
  });

  it("lands a pill whole where a plate keeps its size, and as a box and a text where not", () => {
    const whole = land(mode, [pill("Pill", "Full Time", 320, 186, 122, 220)]);
    expect(whole.fields).toMatchObject([
      { type: "text", rotation: 20, width: 186, height: 54, platePaddingX: 32, platePaddingY: 7 },
    ]);
    // Words held to a size may not fill it, or be cut off by it.
    const label = whole.fields[0].width - 64;
    for (const held of [{ minWidth: label }, { minHeight: 40 }, { maxHeight: 40 }]) {
      const box = pill("Pill", "Full Time", 320, 186, 122, 220);
      box.children = box.children!.map((words) => ({ ...words, ...held }));
      expect(land(mode, [box]).fields.map((f) => f.type)).toEqual(["shape", "text"]);
    }
    // Its words are at the left of a box held wider than they are.
    const wide = {
      ...pill("Pill", "Full Time", 320, 300, 122, 220),
      children: [text("Label", "Full Time", 340, 227, 122, 40, "WIDTH_AND_HEIGHT")],
    };
    for (const id of ["Badge", "Pill"]) {
      const { fields, units } = land(mode, [wide], { [id]: 20 });
      expect(fields).toMatchObject([
        { type: "shape", rotation: 20, width: 300, height: 54 },
        { type: "text", rotation: 20, width: 122, height: 40 },
      ]);
      expect(fields[1].plateColor).toBeUndefined();
      expect(units).toEqual([]);
    }
  });

  it("keeps a mirrored pill's words the right way up", () => {
    const box = { ...pill("Pill", "Full Time", 320, 186, 122, 220) };
    for (const flips of [["Pill"], ["Pill", "Pillt"], ["Badge", "Pillt"], ["Badge", "Pill"]]) {
      const { fields } = land(mode, [box], {}, flips);
      expect(fields, flips.join()).toMatchObject([{ type: "text", width: 186, height: 54 }]);
      expect(fields[0].rotation, flips.join()).toBeUndefined();
    }
  });

  it("lands what a photo or a filled card holds turned with it, its pieces too", () => {
    const panel = layer("FRAME", "Panel", [320, 320, 200, 40], {
      fills: [ANGULAR],
      children: [TITLE],
    });
    for (const [type, fills] of [
      ["image", [PHOTO]],
      // The photo isn't all this one paints, and it still is no picture: that
      // would have the layers in it too.
      ["image", [NAVY, PHOTO]],
      ["shape", [NAVY]],
    ] as const) {
      const card = layer("FRAME", "Card", [300, 200, 400, 200], {
        fills: [...fills],
        children: [BOX, panel],
      });
      const { fields, units } = land(mode, [card]);
      expect(fields).toMatchObject([
        { type, ...tilted(20, 500, 300, 400, 200) },
        { type: "shape", ...tilted(20, 419.71, 228.21, 160, 80) },
        { type: "text", ...tilted(20, 411.14, 310.23, 200, 40) },
      ]);
      expect(fields[0].fillImageRef).toBe(type === "image" ? "photo" : undefined);
      expect(units).toMatchObject([
        { kind: "gradient", name: "Panel", rotation: 20, width: 200, height: 40 },
      ]);
    }
  });

  it("keeps a photo's crop, fade and rounded corners, which turn with it", () => {
    const crop = [
      [0.5, 0, 0.25],
      [0, 0.5, 0.1],
    ];
    const cropped = { ...PHOTO, scaleMode: "STRETCH", imageTransform: crop };
    const faded = { opacity: 0.5, rectangleCornerRadii: [12, 0, 0, 0] };
    const photo = { ...PORTRAIT, ...faded, fills: [cropped] };
    const hidden = { type: "FRAME", children: [{ ...TITLE, visible: false }] };
    for (const drawn of [photo, { ...photo, ...hidden }]) {
      expect(land(mode, [drawn]).fields).toMatchObject([
        {
          rotation: 20,
          fillImageRef: "photo",
          imageRect: { x: -0.5, y: -0.2, width: 2, height: 2 },
          opacity: 50,
          cornerRadius: { tl: 12, tr: 0, br: 0, bl: 0 },
        },
      ]);
    }
  });

  it.each<[string, FigmaNode, string[]?]>([
    [
      "a photo with a border",
      { ...PORTRAIT, strokes: [NAVY], strokeWeight: 8, ...inks(512, 212, 176, 136) },
    ],
    ["a round photo", { ...PORTRAIT, type: "ELLIPSE" }],
    ["a photo tiled over its box", { ...PORTRAIT, fills: [{ ...PHOTO, scaleMode: "TILE" }] }],
    ["a photo on its side in its box", { ...PORTRAIT, fills: [{ ...PHOTO, rotation: 90 }] }],
    [
      "a photo with its colors changed",
      { ...PORTRAIT, fills: [{ ...PHOTO, filters: { exposure: 0.4 } }] },
    ],
    ["a photo Figma mirrors", PORTRAIT, ["Portrait"]],
    ["a photo with no source of its own", { ...PORTRAIT, fills: [{ type: "IMAGE" }] }],
    [
      "a photo card with a photo in a mask on it",
      {
        ...PORTRAIT,
        type: "FRAME",
        children: [
          layer("ELLIPSE", "Mask", [540, 230, 40, 40], { fills: [NAVY], isMask: true }),
          layer("RECTANGLE", "Face", [530, 220, 60, 60], { fills: [PHOTO] }),
          words("Name", 540, 290, 60),
        ],
      },
    ],
    [
      "vector art in two gradients",
      layer("GROUP", "Art", [520, 220, 160, 120], {
        children: [0, 80].map((x) =>
          layer("VECTOR", `Half ${x}`, [520 + x, 220, 80, 120], {
            fills: [{ type: "GRADIENT_LINEAR", gradientStops: STOPS }],
            fillGeometry: [{ path: "M0 0L80 0L80 120Z", windingRule: "NONZERO" }],
          }),
        ),
      }),
    ],
  ])("lands %s as Figma's picture of it, which has the turn in it", (_what, node, flips) => {
    const faded = { ...node, opacity: 0.5, cornerRadius: 12, effects: [SHADOW] };
    const margin = node.absoluteRenderBounds ? 8 : 0;
    // On its side it is as tall as it was wide. Half round and mirrored, it is
    // turned as well, though no turn is left to read.
    for (const [turn, mirrors, [x, y, width, height]] of [
      [90, flips, [460, 320, 120, 160]],
      [180, [node.id], [320, 260, 160, 120]],
    ] as const) {
      const { fields, units } = land(mode, [faded, NOTE], { Badge: turn }, [...(mirrors ?? [])]);
      expect(fields).toHaveLength(2);
      expect(fields[0]).toEqual({
        id: expect.any(String),
        label: node.name,
        fieldKey: node.name.toLowerCase(),
        type: "image",
        sourceNodeId: node.id,
        // As large as what it paints.
        x: near(x - margin),
        y: near(y - margin),
        width: width + 2 * margin,
        height: height + 2 * margin,
        objectFit: "cover",
        static: true,
      });
      expect(units).toEqual([]);
    }
  });

  it("says what Figma's picture of a layer can't show", () => {
    const card = layer("FRAME", "Card", [520, 220, 160, 120], {
      ...{ fills: [PHOTO], effects: [FROSTED] },
      children: [TITLE],
    });
    for (const turn of [0, 20]) {
      const { fields, said } = land(mode, [card, NOTE], { Badge: turn });
      expect(fields.map((f) => f.fillImageRef)).toEqual([undefined, undefined]);
      expect(said).toEqual(["background blur isn't reproduced on this layer."]);
    }
  });

  it("says so where a photo with layers on it lands unmirrored", () => {
    for (const type of ["FRAME", "INSTANCE"]) {
      const card = { ...PORTRAIT, type, children: [words("Name", 540, 240, 60)] };
      const unmirrored = ({ said }: ReturnType<typeof land>) =>
        said.filter((note) => note.includes("mirrored")).length;
      expect(unmirrored(land(mode, [card], { Badge: 20 }, ["Badge"]))).toBe(1);
      expect(unmirrored(land(mode, [card], { Badge: 20 }))).toBe(0);
      // Nothing is said where nobody turned the frame, as always.
      expect(unmirrored(land(mode, [card], {}, ["Badge"]))).toBe(0);
    }
  });

  describe("a photo in a mask", () => {
    const group = (mask: Partial<FigmaNode>, photo: Box = [500, 200, 200, 160]): FigmaNode =>
      layer("GROUP", "Cut out", [520, 220, 160, 120], {
        opacity: 0.5,
        ...inks(520, 220, 160, 120),
        children: [
          layer("RECTANGLE", "Mask", [520, 220, 160, 120], {
            fills: [NAVY],
            isMask: true,
            ...mask,
          }),
          layer("RECTANGLE", "Portrait", photo, { fills: [PHOTO] }),
        ],
      });

    it("lands turned in a square one, still a photo a member can change", () => {
      for (const [badge, own] of [
        [20, 0],
        [0, 20],
        [50, -30],
      ]) {
        const turns = { Badge: badge, "Cut out": own };
        const { fields } = land(mode, [group({ cornerRadius: 12 })], turns);
        expect(fields).toMatchObject([
          {
            type: "image",
            rotation: 20,
            width: 160,
            height: 120,
            opacity: 50,
            fillImageRef: "photo",
            imageRect: { x: -0.125, y: -0.1667, width: 1.25, height: 1.3333 },
            cornerRadius: { tl: 12, tr: 12, br: 12, bl: 12 },
          },
        ]);
      }
    });

    it("lands turned in a whole circle too, its shadow with it", () => {
      const round = { type: "ELLIPSE", ...at(540, 220, 120, 120) };
      const cut = { ...group(round), effects: [SHADOW] };
      const { fields } = land(mode, [cut], { Badge: 90 });
      expect(fields).toMatchObject([
        {
          type: "image",
          ...tilted(90, 520, 400, 120, 120),
          opacity: 50,
          fillImageRef: "photo",
          imageRect: { x: -0.3333, y: -0.1667, width: 1.6667, height: 1.3333 },
          cornerRadius: { tl: 60, tr: 60, br: 60, bl: 60 },
          effects: [{ type: "dropShadow", x: 10, y: 0 }],
        },
      ]);
      expect(fields[0].maskNodeId).toBeUndefined();
      const [level] = land(mode, [cut], {}).fields;
      expect(level).toMatchObject({ type: "image", maskNodeId: "Mask" });
      expect(level.cornerRadius).toBeUndefined();
      // Part of a circle, or one a picture's own see-through parts cut out,
      // needs the mask.
      const arc = { startingAngle: 0, endingAngle: Math.PI, innerRadius: 0 };
      for (const other of [{ arcData: arc }, { maskType: "ALPHA" }]) {
        const [field] = land(mode, [group({ ...round, ...other })], { Badge: 90 }).fields;
        expect(field).toMatchObject({ type: "image", maskNodeId: "Mask" });
        expect(field.rotation).toBeUndefined();
      }
    });

    it("lands as it always has where only the mask is turned", () => {
      const [field] = land(mode, [group({})], { Mask: 20 }).fields;
      expect(field).toMatchObject({ type: "image", ...tilted(20, 600, 280, 160, 120) });
      expect(field.fillImageRef).toBeUndefined();
    });

    const picture = { type: "image", x: near(460), y: near(320), width: 120, height: 160 };

    it("lands as Figma's picture in any other, cut out by the mask's own", () => {
      const { fields } = land(mode, [group({ type: "ELLIPSE" })], { Badge: 90 });
      expect(fields).toMatchObject([{ ...picture, maskNodeId: "Mask" }]);
      expect(fields[0].rotation).toBeUndefined();
      expect(fields[0].opacity).toBeUndefined();
      // Also where the group is what is turned.
      const [alone] = land(mode, [group({ type: "ELLIPSE" })], { "Cut out": 90 }).fields;
      expect(alone).toMatchObject({ ...picture, x: near(540), y: near(200), maskNodeId: "Mask" });
      expect(alone.fillImageRef).toBeUndefined();
      // With a shadow the picture is larger than the mask, which would stretch.
      const cut = { ...group({ type: "ELLIPSE" }), effects: [SHADOW], ...inks(516, 226, 168, 128) };
      const [larger] = land(mode, [cut], { Badge: 90 }).fields;
      expect(larger).toMatchObject({ type: "image", width: 128, height: 168 });
      expect(larger.maskNodeId).toBeUndefined();
    });

    it("lands as Figma's picture alone where the photo doesn't fill the mask, or is mirrored", () => {
      const half = group({ type: "ELLIPSE" }, [520, 220, 80, 120]);
      const onItsSide = { type: "image", width: 120, height: 160 };
      for (const [{ fields }, shown] of [
        [land(mode, [half], { Badge: 90 }), onItsSide],
        [land(mode, [group({})], { Badge: 90 }, ["Badge"]), onItsSide],
        // Top to bottom, inside its mask.
        [land(mode, [group({})], { Badge: 90, Portrait: 180 }, ["Portrait"]), onItsSide],
        // In a mask that is turned back upright.
        [land(mode, [group({})], { Badge: 90, Mask: -90 }), onItsSide],
        // Half round and mirrored, it is turned with no turn left to read.
        [land(mode, [group({})], { Badge: 180 }, ["Cut out"]), { width: 160, height: 120 }],
      ] as const) {
        expect(fields).toHaveLength(1);
        expect(fields[0]).toMatchObject(shown);
        for (const key of ["rotation", "opacity", "maskNodeId", "fillImageRef"] as const) {
          expect(fields[0][key], key).toBeUndefined();
        }
      }
    });
  });

  it("points a triangle and a star where Figma draws their tips", () => {
    const outlined = (type: string, name: string, path: string, box: Box) =>
      layer(type, name, box, { fills: [NAVY], fillGeometry: [{ path, windingRule: "NONZERO" }] });
    const triangle = outlined(
      "REGULAR_POLYGON",
      "Triangle",
      "M32 0L59.7128 43.5L4.28719 43.5L32 0Z",
      [320, 220, 64, 58],
    );
    const star = outlined(
      "STAR",
      "Star",
      "M50 0L61.23 34.55L97.55 34.55L68.16 55.9L79.39 90.45L50 69.1L20.61 90.45L31.84 55.9L2.45 34.55L38.77 34.55L50 0Z",
      [520, 220, 100, 100],
    );
    // The triangle's middle is 7.25 above its layer's.
    expect(land(mode, [triangle, star], { Badge: 90 }).fields).toMatchObject([
      { shape: "triangle", ...tilted(90, 558.25, 152, 55.43, 43.5) },
      { shape: "star", ...tilted(90, 530, 370, 100, 100) },
    ]);
    // Turned right over it points down. A mirrored badge turns what is in it
    // the other way.
    const [over] = land(mode, [triangle, star], { Badge: 120, Triangle: 60 }).fields;
    expect(over.rotation).toBe(180);
    const [back] = land(mode, [triangle, star], { Badge: 120, Triangle: 60 }, ["Badge"]).fields;
    expect(back.rotation).toBe(60);
  });

  it("leaves what no element holds where Figma paints it, turned once", () => {
    const panel = layer("FRAME", "Panel", [320, 220, 200, 100], {
      fills: [ANGULAR],
      strokes: [RED],
      strokeWeight: 4,
      strokeAlign: "INSIDE",
      cornerRadius: 12,
      children: [
        words("Title", 340, 230, 122),
        layer("ELLIPSE", "Dot", [340, 280, 60, 30], { fills: [NAVY, RED] }),
      ],
    });
    const { fields, units } = land(mode, [panel]);
    expect(fields).toMatchObject([{ label: "Title", rotation: 20 }]);
    // A piece's corner is a whole pixel.
    const pixel = (value: number) => expect.closeTo(value, 0) as number;
    const at = (x: number, y: number) => ({ x: pixel(x), y: pixel(y) });
    expect(units).toMatchObject([
      { kind: "gradient", rotation: 20, ...at(335.09, 194.45), width: 200, height: 100 },
      { kind: "stroke", rotation: 20, ...at(337.09, 196.45), width: 196, height: 96 },
      // Figma's picture of the dot is as large as the box round it.
      { kind: "node", name: "Dot", width: 67, height: 49 },
    ]);
    expect(units[2].rotation).toBeUndefined();
  });

  it.each<[string, string[], number, number, string]>([
    ["turned", [], 336.65, 196.5, "tl"],
    ["turned and mirrored", ["Badge"], 486.53, 251.06, "tr"],
  ])("leaves an outline with no fill where Figma draws it, %s", (_name, flips, x, y, round) => {
    const card = layer("FRAME", "Card", [320.25, 220.5, 200, 100], {
      strokes: [NAVY],
      strokeWeight: 3,
      strokeAlign: "INSIDE",
      rectangleCornerRadii: [12, 0, 0, 0],
      children: [words("Title", 340, 230, 122)],
    });
    const { units } = land(mode, [card], { Badge: 20 }, flips);
    // A piece's box runs along the middle of its line, 1.5px in.
    expect(units).toMatchObject([
      { kind: "stroke", rotation: 20, x: near(x), y: near(y), width: 197, height: 97 },
    ]);
    expect(units[0].cornerRadius).toEqual({ tl: 0, tr: 0, br: 0, bl: 0, [round]: 10.5 });
  });

  it("keeps a piece over the element it covers, and not over one beside it", () => {
    const bar = layer("FRAME", "Bar", [420, 290, 260, 20], {
      fills: [ANGULAR],
      children: [words("Note", 660, 290, 10)],
    });
    const over = (x: number, y: number) =>
      land(mode, [words("Title", x, y, 60), bar], { Badge: 90 }).units;
    expect(over(420, 280)).toMatchObject([{ name: "Bar", rotation: 90, afterExcluded: 1 }]);
    // The bar would only cover this one if it lay flat round its own middle.
    const [beside] = over(520, 360);
    expect(beside).toMatchObject({ name: "Bar", rotation: 90 });
    expect(beside.afterExcluded).toBeUndefined();
    // One turned by itself is still taken to lie flat.
    const alone = [words("Title", 420, 280, 60), bar];
    expect(land(mode, alone, { Bar: 90 }).units).toMatchObject([
      { name: "Bar", rotation: 90, afterExcluded: 1 },
    ]);
  });

  it("keeps the layers of a row that isn't level on the page in fixed positions", () => {
    const pills = pillRow().children![0];
    // Round photos land as Figma's pictures, which don't say they are turned.
    const faces = [123, 189].map((x) => ({ ...PORTRAIT, id: `${x}`, ...at(x, 107, 54, 54) }));
    const photos = { ...pills, children: faces.map((f) => ({ ...f, type: "ELLIPSE" })) };
    for (const row of [pills, photos]) {
      const inner = layer("FRAME", "Inner", [100, 80, 600, 120], { children: [row] });
      const stacks = (turns: Record<string, number>) => land(mode, [inner], turns).groups.length;
      for (const id of ["Badge", "Inner", row.id]) expect(stacks({ [id]: 20 }), id).toBe(0);
      expect(stacks({})).toBe(1);
      expect(stacks({ Badge: 20, Inner: -20 })).toBe(1);
      expect(land(mode, [inner]).said).toEqual([]);
    }
  });

  it("leaves a member's text in the box it was drawn in", () => {
    const headline = { ...TITLE, name: "headline · text · edit=member" };
    const column = layer("FRAME", "Column", [300, 200, 400, 200], {
      layoutMode: "VERTICAL",
      primaryAxisSizingMode: "FIXED",
      children: [headline],
    });
    const lands = (turns: Record<string, number>) => land(mode, [column], turns).fields;
    // Upright, it takes the room its column has left below it.
    expect(lands({})).toMatchObject([{ label: "Headline", width: 200, height: 80 }]);
    const inner = layer("GROUP", "Inner", [320, 320, 200, 40], { children: [headline] });
    const outer = layer("GROUP", "Outer", [320, 320, 200, 40], { children: [inner] });
    const wrapped = { ...column, children: [outer] };
    for (const flips of [[], ["Outer"]]) {
      expect(land(mode, [wrapped], {}, flips).fields).toMatchObject([{ height: 80 }]);
    }
    // Two turns that cancel each other out still move it in its column.
    expect(land(mode, [wrapped], { Outer: 20, Inner: -20 }).fields).toMatchObject([{ height: 40 }]);
    for (const id of ["Badge", "Column"]) {
      for (const back of [0, -20]) {
        expect(lands({ [id]: 20, Title: back })).toMatchObject([{ width: 200, height: 40 }]);
      }
    }
  });

  it("keeps the texts of a turned row apart", () => {
    // Placed where the badge is, the person's two rows each read as one line.
    const person = speakingPerson().children![0];
    expect(land(mode, [person], {}).lines).toHaveLength(2);
    const { fields, lines } = land(mode, [person]);
    expect(lines).toEqual([]);
    expect(fields.map((f) => [f.type, f.rotation])).toEqual(Array(5).fill(["text", 20]));
  });
});

describe("a turned frame that is imported itself", () => {
  it("lands as it looks on the page, with what it holds turned with it", () => {
    const row = pillRow().children![0];
    const drawn = turned(post([BOX, TITLE, row]), { Post: 20 });
    const { fields, units, groups } = importBoth(drawn, "template");
    expect(fields.map((f) => f.rotation)).toEqual([20, 20, 20, 20]);
    expect(groups).toEqual([]);
    // Its canvas is the box round it, so its middle is the middle of that.
    const { width, height } = drawn.absoluteBoundingBox!;
    expect(fields[0]).toMatchObject({
      x: near(width / 2 - 140 * 0.9397 + 280 * 0.342),
      y: near(height / 2 - 140 * 0.342 - 280 * 0.9397),
      width: 160,
      height: 80,
    });
    expect(units).toMatchObject([{ name: "Post", rotation: 20, width: 1080, height: 1080 }]);
  });
});

/** mulberry32: the same numbers in every run. */
function numbers(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("frames and groups in one another, turned and mirrored at random", () => {
  type Point = [number, number];
  /** Where on the page a point of a layer is, from 0 to 1 each way over its
   * box. At 0 and 0 is its top left corner. */
  type Place = (across: number, down: number) => Point;
  type Landed = Pick<SuggestedField, "x" | "y" | "width" | "height" | "rotation" | "anchor">;

  const isMirrored = ([a, b, c, d]: Matrix) => a * d - b * c < 0;
  /** A mirror alone turns nothing. */
  const isTurned = ([a, b, , d]: Matrix) => Math.abs(b) > 1e-6 || (a < 0 && d < 0);

  /** Every layer as its transforms alone draw it. `held` is for what a turned
   * frame holds: any other layer lands as it always has. */
  const drawnLayers = (root: FigmaNode) => {
    const found = new Map<string, { at: Place; mirrored: boolean; held: boolean }>();
    const visit = (node: FigmaNode, around: Matrix) => {
      const inside = multiply(around, matrixOf(node.relativeTransform));
      const { x: width, y: height } = node.size!;
      found.set(node.id, {
        at: (across, down) => {
          const point = multiply(inside, [1, 0, 0, 1, across * width, down * height]);
          return [point[4], point[5]];
        },
        mirrored: isMirrored(inside),
        held:
          isTurned(around) ||
          (isMirrored(around) && (isTurned(inside) || isTurned(matrixOf(node.relativeTransform)))),
      });
      for (const child of node.children ?? []) visit(child, inside);
    };
    visit(root, IDENTITY);
    return found;
  };

  /** The frames that paint something, from the outside in. */
  const paintedFrames = ({ name, fills, children }: FigmaNode): string[] =>
    children ? [...(fills?.length ? [name] : []), ...children.flatMap(paintedFrames)] : [];

  const landedAt = (f: Landed, from: { x: number; y: number }): Place => {
    const radians = ((f.rotation ?? 0) * Math.PI) / 180;
    const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
    const half: Point = [f.width / 2, f.height / 2];
    const middle = f.anchor === "center" ? [f.x, f.y] : [f.x + half[0], f.y + half[1]];
    return (across, down) => {
      const [x, y] = [across * f.width - half[0], down * f.height - half[1]];
      return [from.x + middle[0] + x * cos - y * sin, from.y + middle[1] + x * sin + y * cos];
    };
  };

  const CORNERS: Point[] = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  const cornersOf = (at: Place) => CORNERS.map((corner) => at(...corner));
  const apart = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  /** From behind, or half round, a box covers the same four corners. */
  const covers = (a: Point[], b: Point[], room: number) =>
    a.every((p) => b.some((q) => apart(p, q) < room));
  /** The one round corner of an element, on the page. */
  const roundCorner = ({ cornerRadius: r }: Pick<SuggestedField, "cornerRadius">, at: Place) =>
    at(...CORNERS[[r!.tl, r!.tr, r!.br, r!.bl].findIndex(Boolean)]);
  /** Degrees between a gradient's angle and the way from one point to another. */
  const offBy = (angle: number, a: Point, b: Point) => {
    const way = (Math.atan2(b[0] - a[0], a[1] - b[1]) * 180) / Math.PI;
    return Math.abs(((((angle - way) % 360) + 540) % 360) - 180);
  };

  it("lands every box, text, mark and piece as Figma draws it", () => {
    const pick = numbers(20);
    const between = (low: number, high: number) => Math.round(low + pick() * (high - low));
    const seen = new Set<string>();
    const wrong: string[] = [];
    let looks = 0;
    const rectangleCornerRadii = [10, 0, 0, 0];
    for (let n = 0; n < 400; n++) {
      const turns: Record<string, number> = {};
      const flips: string[] = [];
      const turn = (id: string) => {
        if (pick() < 0.6) turns[id] = pick() < 0.3 ? 180 : between(-180, 180);
        if (pick() < 0.25) flips.push(id);
        return id;
      };
      const width = between(20, 400);
      let held = [
        layer("RECTANGLE", turn("Box"), [between(200, 500), 300, width, 60], {
          ...{ fills: [linear(width, 60)], rectangleCornerRadii },
        }),
        words(turn("Title"), between(200, 500), 420, between(60, 400)),
        { ...ARROW, id: turn("Arrow"), ...at(between(200, 500), 500, 80, 40) },
      ];
      const depth = between(1, 4);
      for (let d = 0; d < depth; d++) {
        const [type, fills] = pick() < 0.5 ? ["FRAME", [ANGULAR]] : ["GROUP", []];
        held = [
          layer(type, turn(`Holder ${d}`), [200, 200, 700, 400], {
            ...{ fills, rectangleCornerRadii, children: held },
          }),
        ];
      }
      const mode: Mode = pick() < 0.5 ? "template" : "elements";
      const drawn = turned(post(held), turns, flips);
      const root = mode === "template" ? drawn : drawn.children![0];
      const { fields, units } = importBoth(root, mode);
      const layers = drawnLayers(drawn);
      if (![...layers.values()].some((l) => l.held)) continue;
      seen.add(JSON.stringify([mode, turns, flips, held]));
      expect(fields.map((f) => f.type)).toEqual(["shape", "text", "icon"]);
      expect(units.map((u) => u.name)).toEqual(paintedFrames(root));
      const from = root.absoluteBoundingBox!;
      for (const e of [...fields, ...units]) {
        const piece = "kind" in e;
        const figma = layers.get(piece ? e.name! : e.sourceNodeId)!;
        const at = landedAt(e, from);
        // A piece's corner is a whole pixel.
        const room = piece ? 1 : 0.1;
        const check = (what: string, right: boolean) => {
          if (!right)
            wrong.push(
              `${what} of ${piece ? e.name : e.label} ${mode} ${JSON.stringify({ turns, flips })}`,
            );
        };
        check("place", covers(cornersOf(figma.at), cornersOf(at), room));
        // The post is one flat red.
        if (!figma.held || (piece && e.kind !== "gradient")) continue;
        looks++;
        if (!piece && e.type === "text") {
          // Unmirrored, each corner of the words is the one Figma draws.
          // Mirrored, they read the right way up. Either way they start at
          // the corner where Figma starts them.
          const words = cornersOf(at);
          const asDrawn = cornersOf(figma.at).every((p, i) => apart(p, words[i]) < room);
          check("words", figma.mirrored ? Math.abs(e.rotation ?? 0) <= 90 : asDrawn);
          const start = at(Number(e.align === "right"), Number(e.verticalAlign === "bottom"));
          check("start of the words", apart(start, figma.at(0, 0)) < room);
        } else if (!piece && e.vector) {
          const [, , x, y] = e.vector.paths[0].d.match(/[\d.]+/g)!.map(Number);
          check("tip", apart(at(x / 80, y / 40), figma.at(1, 0)) < room);
        } else {
          check("round corner", apart(roundCorner(e, at), figma.at(0, 0)) < room);
        }
        if (piece) {
          const [, start] = e.handles!;
          check("gradient", apart(at(start.x, start.y), figma.at(1, 1)) < room);
          // Seen from behind, it runs the other way round.
          check("direction", e.stops![0].color.startsWith("rgba(255") !== figma.mirrored);
        } else if (e.type === "shape") {
          const angle = e.textGradient!.angle + (e.rotation ?? 0);
          check("gradient", offBy(angle, figma.at(0, 0), figma.at(1, 1)) < 0.6);
        }
      }
    }
    expect(wrong).toEqual([]);
    expect(seen.size).toBeGreaterThan(300);
    expect(looks).toBeGreaterThan(1000);
  });
});
