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
type Mode = "template" | "elements";

const RED = { type: "SOLID", color: { r: 1, g: 0, b: 0, a: 1 } };
const NAVY = { type: "SOLID", color: { r: 0, g: 0, b: 0.4, a: 1 } };
const PHOTO = { type: "IMAGE", imageRef: "photo", scaleMode: "FILL" };
const STOPS = [
  { position: 0, color: { r: 1, g: 0, b: 0, a: 1 } },
  { position: 1, color: { r: 0, g: 0, b: 1, a: 1 } },
];
/** No element holds an angular gradient. */
const ANGULAR = { type: "GRADIENT_ANGULAR", gradientStops: STOPS };
/** Straight down the page. */
const SHADOW = {
  type: "DROP_SHADOW",
  color: { r: 0, g: 0, b: 0, a: 0.5 },
  offset: { x: 0, y: 10 },
  radius: 4,
};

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
  const { units } = leftover ?? decomposeFrame(pruneTree(root as LayerNode), claimed);
  return { ...made, units };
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

  it("lands a line turned, as long as it is and as thick as its stroke", () => {
    const line = layer("LINE", "Rule", [320, 240, 200, 0], { strokes: [NAVY], strokeWeight: 4 });
    const [rule] = land(mode, [line, NOTE]).fields;
    expect(rule).toMatchObject({ type: "shape", ...tilted(20, 445.35, 216.26, 200, 4) });
  });

  it.each(["FRAME", "GROUP"])(
    "adds up the turns of a %s in a frame and the layer in it",
    (type) => {
      const inner = layer(type, "Inner", [300, 200, 400, 200], { children: [BOX] });
      const { fields } = land(mode, [inner], { Badge: 20, Inner: -50, Box: 10 });
      expect(fields).toMatchObject([tilted(-20, 393.4, 315.36, 160, 80)]);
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

  it("keeps a photo's crop, which turns with it", () => {
    const crop = [
      [0.5, 0, 0.25],
      [0, 0.5, 0.1],
    ];
    const cropped = { ...PHOTO, scaleMode: "STRETCH", imageTransform: crop };
    const { fields } = land(mode, [{ ...PORTRAIT, fills: [cropped] }]);
    expect(fields).toMatchObject([
      { rotation: 20, fillImageRef: "photo", imageRect: { x: -0.5, y: -0.2, width: 2, height: 2 } },
    ]);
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
    const { fields, units } = land(mode, [faded, NOTE], { Badge: 90 }, flips);
    // As large as what it paints. On its side, that is as tall as it was wide.
    const margin = node.absoluteRenderBounds ? 8 : 0;
    expect(fields).toHaveLength(2);
    expect(fields[0]).toEqual({
      id: expect.any(String),
      label: node.name,
      fieldKey: node.name.toLowerCase(),
      type: "image",
      sourceNodeId: node.id,
      x: near(460 - margin),
      y: near(320 - margin),
      width: 120 + 2 * margin,
      height: 160 + 2 * margin,
      objectFit: "cover",
      static: true,
    });
    expect(units).toEqual([]);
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

    const picture = { type: "image", x: near(460), y: near(320), width: 120, height: 160 };

    it("lands as Figma's picture in any other, cut out by the mask's own", () => {
      const { fields } = land(mode, [group({ type: "ELLIPSE" })], { Badge: 90 });
      expect(fields).toMatchObject([{ ...picture, maskNodeId: "Mask" }]);
      expect(fields[0].rotation).toBeUndefined();
      expect(fields[0].opacity).toBeUndefined();
    });

    it("lands as Figma's picture alone where the photo doesn't fill the mask, or is mirrored", () => {
      const half = group({ type: "ELLIPSE" }, [520, 220, 80, 120]);
      for (const { fields } of [
        land(mode, [half], { Badge: 90 }),
        land(mode, [group({})], { Badge: 90 }, ["Badge"]),
        // Top to bottom, inside its mask.
        land(mode, [group({})], { Badge: 90, Portrait: 180 }, ["Portrait"]),
      ]) {
        expect(fields).toHaveLength(1);
        expect(fields[0]).toMatchObject({ type: "image", width: 120, height: 160 });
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
  type Landed = Pick<SuggestedField, "x" | "y" | "width" | "height" | "rotation" | "anchor">;

  /** Every layer's corners on the page, from its transforms alone. */
  const drawnCorners = (root: FigmaNode) => {
    const found = new Map<string, Point[]>();
    const visit = (node: FigmaNode, around: Matrix) => {
      const inside = multiply(around, matrixOf(node.relativeTransform));
      const { x: w, y: h } = node.size!;
      const corners = [
        [0, 0],
        [w, 0],
        [w, h],
        [0, h],
      ].map(([x, y]) => multiply(inside, [1, 0, 0, 1, x, y]));
      found.set(
        node.id,
        corners.map((c) => [c[4], c[5]]),
      );
      for (const child of node.children ?? []) visit(child, inside);
    };
    visit(root, IDENTITY);
    return found;
  };

  /** The frames that paint something, from the outside in. */
  const paintedFrames = ({ name, fills, children }: FigmaNode): string[] =>
    children ? [...(fills?.length ? [name] : []), ...children.flatMap(paintedFrames)] : [];

  const landedCorners = (f: Landed, from: { x: number; y: number }): Point[] => {
    const radians = ((f.rotation ?? 0) * Math.PI) / 180;
    const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
    const half: Point = [f.width / 2, f.height / 2];
    const middle = f.anchor === "center" ? [f.x, f.y] : [f.x + half[0], f.y + half[1]];
    return [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([i, j]) => [
      from.x + middle[0] + i * half[0] * cos - j * half[1] * sin,
      from.y + middle[1] + i * half[0] * sin + j * half[1] * cos,
    ]);
  };

  const apart = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  /** From behind, or half round, a box covers the same four corners. */
  const covers = (a: Point[], b: Point[], room: number) =>
    a.every((p) => b.some((q) => apart(p, q) < room));

  it("lands every box, text and piece on the corners Figma draws", () => {
    const pick = numbers(20);
    const between = (low: number, high: number) => Math.round(low + pick() * (high - low));
    const seen = new Set<string>();
    const wrong: string[] = [];
    for (let n = 0; n < 400; n++) {
      const turns: Record<string, number> = {};
      const flips: string[] = [];
      const turn = (id: string) => {
        if (pick() < 0.6) turns[id] = between(-180, 180);
        if (pick() < 0.25) flips.push(id);
        return id;
      };
      let held = [
        layer("RECTANGLE", turn("Box"), [between(200, 500), 300, between(20, 400), 60], {
          fills: [NAVY],
        }),
        words(turn("Title"), between(200, 500), 420, between(60, 400)),
      ];
      const depth = between(1, 4);
      for (let d = 0; d < depth; d++) {
        const [type, fills] = pick() < 0.5 ? ["FRAME", [ANGULAR]] : ["GROUP", []];
        held = [layer(type, turn(`Holder ${d}`), [200, 200, 700, 400], { fills, children: held })];
      }
      const mode: Mode = pick() < 0.5 ? "template" : "elements";
      const drawn = turned(post(held), turns, flips);
      const root = mode === "template" ? drawn : drawn.children![0];
      const { fields, units } = importBoth(root, mode);
      const corners = drawnCorners(drawn);
      // A layer turned or mirrored by itself in upright ones lands as it always has.
      const holders = Array.from({ length: depth }, (_, d) => `Holder ${d}`);
      if (!holders.some((id) => turns[id] || flips.includes(id))) continue;
      seen.add(JSON.stringify([mode, turns, flips, held]));
      expect(fields).toHaveLength(2);
      expect(units.map((u) => u.name)).toEqual(paintedFrames(root));
      const from = root.absoluteBoundingBox!;
      for (const piece of units) {
        // A piece's corner is a whole pixel.
        if (covers(corners.get(piece.name!)!, landedCorners(piece, from), 1)) continue;
        wrong.push(`${piece.name} ${JSON.stringify({ turns, flips })}`);
      }
      for (const field of fields) {
        const figma = corners.get(field.sourceNodeId)!;
        const ours = landedCorners(field, from);
        const mirrored = flips.filter((id) => id !== "Box" && id !== "Title");
        if (flips.includes(field.sourceNodeId)) mirrored.push(field.sourceNodeId);
        // Unmirrored, each corner of the words is the one Figma draws. Mirrored,
        // they at least read the right way up.
        const reads =
          mirrored.length % 2
            ? Math.abs(field.rotation ?? 0) <= 90
            : figma.every((p, i) => apart(p, ours[i]) < 0.1);
        if (covers(figma, ours, 0.1) && reads) continue;
        wrong.push(`${field.label} ${JSON.stringify({ turns, flips })}`);
      }
    }
    expect(wrong).toEqual([]);
    expect(seen.size).toBeGreaterThan(300);
  });
});
