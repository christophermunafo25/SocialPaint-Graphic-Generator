import { describe, expect, it } from "vitest";
import { walk, type FigmaNode, type SuggestedField } from "./extract.ts";
import { decomposeFrame, pruneTree, warningStrings, type LayerNode } from "./figmaLayers.ts";
import { importFrame } from "./importFrame.ts";

// Fixture modeled on the "AI Event Speaker" carousel frame: a cropped
// image-fill background, a glass info panel, a white card under a photo, a
// fade gradient painted OVER the photo, name texts above the fade, and a
// logo group painted last. Node ids mirror the real file for readability.
const box = (x: number, y: number, width: number, height: number) => ({
  x: x + 86,
  y: y + 78,
  width,
  height,
});

const text = (id: string, name: string, b: ReturnType<typeof box>): LayerNode => ({
  id,
  name,
  type: "TEXT",
  absoluteBoundingBox: b,
});

const text2 = (
  id: string,
  name: string,
  b: { x: number; y: number; width: number; height: number },
): LayerNode => ({ id, name, type: "TEXT", absoluteBoundingBox: b });

const frame: LayerNode = {
  id: "3:358",
  name: "AI Event Speaker",
  type: "FRAME",
  absoluteBoundingBox: box(0, 0, 1080, 1350),
  fills: [
    { type: "SOLID", color: { r: 1, g: 1, b: 1 } },
    {
      type: "IMAGE",
      imageRef: "bg-texture",
      scaleMode: "STRETCH",
      imageTransform: [
        [0.696, 0, 0.152],
        [0, 1, 0],
      ],
    },
  ],
  children: [
    { id: "3:465", name: "Vector", type: "VECTOR", absoluteBoundingBox: box(126, 367, 814, 589) },
    {
      id: "3:359",
      name: "Portrait Background",
      type: "GROUP",
      absoluteBoundingBox: box(654, 593, 357, 581),
      children: [
        {
          id: "3:360",
          name: "Portrait Frame",
          type: "RECTANGLE",
          absoluteBoundingBox: box(654, 593, 357, 581),
          fills: [{ type: "SOLID", color: { r: 1, g: 1, b: 1, a: 0.1 } }],
        },
      ],
    },
    {
      id: "3:361",
      name: "Portrait Container",
      type: "RECTANGLE",
      absoluteBoundingBox: box(71, 547, 541, 748),
      fills: [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }],
    },
    {
      id: "3:362",
      name: "portrait photo",
      type: "RECTANGLE",
      absoluteBoundingBox: box(84, 559, 515, 724),
      fills: [{ type: "IMAGE", imageRef: "photo" }],
    },
    text("3:363", "I'm Attending!", box(106, 217, 868, 165)),
    {
      id: "3:374",
      name: "Date Container",
      type: "GROUP",
      absoluteBoundingBox: box(694, 648, 246, 77),
      children: [
        text("3:375", "11/15/26 - 11/16/26", box(694, 690, 246, 39)),
        text("3:376", "Date:", box(694, 648, 70, 24)),
      ],
    },
    {
      id: "3:386",
      name: "Button Container",
      type: "GROUP",
      absoluteBoundingBox: box(664, 1080, 338, 85),
      effects: [{ type: "DROP_SHADOW" }],
      children: [
        {
          id: "3:387",
          name: "Button Background",
          type: "RECTANGLE",
          absoluteBoundingBox: box(664, 1080, 338, 85),
          fills: [
            {
              type: "GRADIENT_LINEAR",
              gradientStops: [
                { position: 0, color: { r: 0, g: 1, b: 0.6 } },
                { position: 1, color: { r: 0.71, g: 1, b: 0.42 } },
              ],
              gradientHandlePositions: [
                { x: 0, y: 1 },
                { x: 1, y: 0 },
              ],
            },
          ],
        },
        text("3:388", "Join Me!", box(664, 1090, 338, 66)),
      ],
    },
    {
      id: "3:389",
      name: "Portrait Border",
      type: "RECTANGLE",
      absoluteBoundingBox: box(84, 993, 515, 290),
      fills: [
        {
          type: "GRADIENT_LINEAR",
          gradientStops: [
            { position: 0, color: { r: 0.03, g: 0.03, b: 0.03, a: 0 } },
            { position: 1, color: { r: 0.03, g: 0.03, b: 0.03 } },
          ],
          gradientHandlePositions: [
            { x: 0.5, y: 0 },
            { x: 0.5, y: 1 },
          ],
        },
      ],
    },
    text("3:393", "First Name", box(108, 1162, 323, 27)),
    text("3:394", "Last Name", box(108, 1194, 323, 72)),
    {
      id: "3:466",
      name: "Logo",
      type: "GROUP",
      absoluteBoundingBox: box(365, 87, 353, 83),
      children: [],
    },
  ],
};

// Excluded in walk (paint) order: photo, headline, date value, date label,
// join-me text, first name, last name.
const excluded = ["3:362", "3:363", "3:375", "3:376", "3:388", "3:393", "3:394"];

describe("decomposeFrame on the event-speaker shape", () => {
  const { units, warnings } = decomposeFrame(frame, excluded);
  const strings = warningStrings(warnings);

  it("keeps the frame's own fills as background, crop transform intact", () => {
    const [white, bg] = units;
    expect(white.kind).toBe("solid");
    expect(white.afterExcluded).toBeUndefined();
    expect(bg).toMatchObject({
      kind: "imageFill",
      url: "imageref:bg-texture",
      transform: [
        [0.696, 0, 0.152],
        [0, 1, 0],
      ],
    });
    expect(bg.afterExcluded).toBeUndefined();
    // STRETCH is exact now — no approximation warning for it.
    expect(strings.some((w) => w.includes("STRETCH"))).toBe(false);
  });

  it("renders untouched subtrees as single node units in the background", () => {
    const nodeIds = units.filter((u) => u.kind === "node").map((u) => u.nodeId);
    expect(nodeIds).toContain("3:465"); // echo vector
    expect(nodeIds).toContain("3:359"); // glass panel group, whole
    expect(nodeIds).toContain("3:361"); // white card
    expect(nodeIds).toContain("3:387"); // button gradient (under its text)
    expect(nodeIds).toContain("3:466"); // logo
  });

  it("anchors the fade gradient at the lifted photo it actually overlaps", () => {
    const fade = units.find((u) => u.name === "Portrait Border");
    expect(fade).toBeDefined();
    expect(fade!.kind).toBe("node"); // no excluded inside → node render
    // It paints after five lifted elements but only OVERLAPS the photo
    // (the 1st) — anchoring at the most recent excluded node would z-place
    // it above the join-me text it never touches.
    expect(fade!.afterExcluded).toBe(1);
  });

  it("does not lift layers that never overlap a lifted element", () => {
    const logo = units.find((u) => u.nodeId === "3:466");
    const button = units.find((u) => u.nodeId === "3:387");
    expect(logo!.afterExcluded).toBeUndefined();
    expect(button!.afterExcluded).toBeUndefined();
  });

  it("warns about container effects it cannot reproduce", () => {
    expect(strings.some((w) => w.includes("Button Container"))).toBe(true);
  });

  it("emits no units for excluded nodes themselves", () => {
    expect(units.some((u) => u.nodeId && excluded.includes(u.nodeId))).toBe(false);
  });
});

describe("decomposeFrame edge behavior", () => {
  it("still warns for genuinely approximate image scale modes", () => {
    const f: LayerNode = {
      id: "1:1",
      name: "Frame",
      type: "FRAME",
      absoluteBoundingBox: { x: 0, y: 0, width: 100, height: 100 },
      fills: [{ type: "IMAGE", imageRef: "tile", scaleMode: "TILE" }],
      children: [
        {
          id: "1:2",
          name: "t",
          type: "TEXT",
          absoluteBoundingBox: { x: 0, y: 0, width: 10, height: 10 },
        },
      ],
    };
    const { warnings } = decomposeFrame(f, ["1:2"]);
    expect(warningStrings(warnings).some((w) => w.includes("TILE"))).toBe(true);
  });

  it("marks a container fill painted above an excluded sibling it overlaps", () => {
    const f: LayerNode = {
      id: "1:1",
      name: "Frame",
      type: "FRAME",
      absoluteBoundingBox: { x: 0, y: 0, width: 100, height: 100 },
      children: [
        {
          id: "1:2",
          name: "photo",
          type: "RECTANGLE",
          absoluteBoundingBox: { x: 0, y: 0, width: 50, height: 50 },
        },
        {
          id: "1:3",
          name: "Scrim",
          type: "FRAME",
          absoluteBoundingBox: { x: 10, y: 10, width: 50, height: 50 },
          fills: [{ type: "SOLID", color: { r: 0, g: 0, b: 0, a: 0.4 } }],
          children: [
            {
              id: "1:4",
              name: "caption",
              type: "TEXT",
              absoluteBoundingBox: { x: 12, y: 12, width: 20, height: 10 },
            },
          ],
        },
      ],
    };
    const { units } = decomposeFrame(f, ["1:2", "1:4"]);
    const scrim = units.find((u) => u.name === "Scrim");
    expect(scrim!.afterExcluded).toBe(1);
  });

  it("anchors a late unit at the excluded node it overlaps, not the last one passed", () => {
    const f: LayerNode = {
      id: "1:1",
      name: "Frame",
      type: "FRAME",
      absoluteBoundingBox: { x: 0, y: 0, width: 200, height: 100 },
      children: [
        text2("1:2", "left", { x: 0, y: 0, width: 50, height: 50 }),
        text2("1:3", "right", { x: 150, y: 0, width: 50, height: 50 }),
        {
          id: "1:4",
          name: "Badge",
          type: "RECTANGLE",
          absoluteBoundingBox: { x: 10, y: 10, width: 20, height: 20 },
          fills: [{ type: "SOLID", color: { r: 1, g: 0, b: 0 } }],
        },
      ],
    };
    const { units } = decomposeFrame(f, ["1:2", "1:3"]);
    const badge = units.find((u) => u.name === "Badge");
    // Painted after BOTH lifted texts, but only overlaps the first.
    expect(badge!.afterExcluded).toBe(1);
  });
});

describe("masks and clipping", () => {
  it("emits no unit for a mask and clips the siblings painted above it", () => {
    const f: LayerNode = {
      id: "1:1",
      name: "Frame",
      type: "FRAME",
      absoluteBoundingBox: { x: 0, y: 0, width: 400, height: 400 },
      children: [
        {
          id: "1:2",
          name: "Masked Group",
          type: "GROUP",
          absoluteBoundingBox: { x: 50, y: 50, width: 300, height: 300 },
          children: [
            {
              id: "1:3",
              name: "Mask",
              type: "RECTANGLE",
              isMask: true,
              absoluteBoundingBox: { x: 50, y: 50, width: 200, height: 200 },
            },
            {
              id: "1:4",
              name: "Photo",
              type: "RECTANGLE",
              absoluteBoundingBox: { x: 0, y: 0, width: 400, height: 400 },
              fills: [{ type: "IMAGE", imageRef: "photo" }],
            },
            text2("1:5", "caption", { x: 60, y: 60, width: 100, height: 20 }),
          ],
        },
      ],
    };
    const { units } = decomposeFrame(f, ["1:5"]);
    expect(units.some((u) => u.name === "Mask")).toBe(false);
    const photo = units.find((u) => u.name === "Photo");
    expect(photo!.clip).toEqual({ x: 50, y: 50, width: 200, height: 200 });
  });

  it("folds the clip into a clipped axis-aligned solid's geometry", () => {
    // Fields have no clip concept, so a solid that may later lift as an
    // overlay field must already BE its clipped rect.
    const f: LayerNode = {
      id: "1:1",
      name: "Frame",
      type: "FRAME",
      absoluteBoundingBox: { x: 0, y: 0, width: 400, height: 400 },
      children: [
        {
          id: "1:2",
          name: "Window",
          type: "FRAME",
          clipsContent: true,
          absoluteBoundingBox: { x: 100, y: 100, width: 100, height: 100 },
          children: [
            {
              id: "1:3",
              name: "Wide Panel",
              type: "FRAME",
              absoluteBoundingBox: { x: 50, y: 120, width: 300, height: 40 },
              fills: [{ type: "SOLID", color: { r: 0, g: 0, b: 1 } }],
              children: [text2("1:4", "t", { x: 110, y: 125, width: 10, height: 10 })],
            },
          ],
        },
      ],
    };
    const { units } = decomposeFrame(f, ["1:4"]);
    const panel = units.find((u) => u.name === "Wide Panel" && u.kind === "solid");
    expect(panel).toMatchObject({ x: 100, y: 120, width: 100, height: 40 });
    expect(panel!.clip).toBeUndefined();
  });

  it("warns when a non-rectangular mask is approximated", () => {
    const f: LayerNode = {
      id: "1:1",
      name: "Frame",
      type: "FRAME",
      absoluteBoundingBox: { x: 0, y: 0, width: 400, height: 400 },
      children: [
        {
          id: "1:2",
          name: "Avatar",
          type: "GROUP",
          absoluteBoundingBox: { x: 0, y: 0, width: 100, height: 100 },
          children: [
            {
              id: "1:3",
              name: "Circle",
              type: "ELLIPSE",
              isMask: true,
              absoluteBoundingBox: { x: 0, y: 0, width: 100, height: 100 },
            },
            text2("1:4", "t", { x: 0, y: 0, width: 10, height: 10 }),
          ],
        },
      ],
    };
    const { warnings } = decomposeFrame(f, ["1:4"]);
    expect(warnings.some((w) => w.layer === "Circle" && w.issue.includes("rectangular clip"))).toBe(
      true,
    );
  });

  it("clips descendants of a clipsContent container to its box", () => {
    const f: LayerNode = {
      id: "1:1",
      name: "Frame",
      type: "FRAME",
      absoluteBoundingBox: { x: 0, y: 0, width: 400, height: 400 },
      children: [
        {
          id: "1:2",
          name: "Window",
          type: "FRAME",
          clipsContent: true,
          absoluteBoundingBox: { x: 100, y: 100, width: 100, height: 100 },
          children: [
            {
              id: "1:3",
              name: "Oversize",
              type: "RECTANGLE",
              absoluteBoundingBox: { x: 50, y: 50, width: 300, height: 300 },
              fills: [{ type: "SOLID", color: { r: 0, g: 0, b: 1 } }],
            },
            text2("1:4", "t", { x: 110, y: 110, width: 10, height: 10 }),
          ],
        },
      ],
    };
    const { units } = decomposeFrame(f, ["1:4"]);
    const oversize = units.find((u) => u.name === "Oversize");
    expect(oversize!.clip).toEqual({ x: 100, y: 100, width: 100, height: 100 });
  });
});

describe("excluded containers", () => {
  it("descends into a lifted container so leftover decoration still paints", () => {
    const f: LayerNode = {
      id: "1:1",
      name: "Frame",
      type: "FRAME",
      absoluteBoundingBox: { x: 0, y: 0, width: 400, height: 400 },
      children: [
        {
          id: "1:2",
          name: "Photo Card",
          type: "FRAME",
          absoluteBoundingBox: { x: 0, y: 0, width: 200, height: 200 },
          fills: [{ type: "IMAGE", imageRef: "photo" }],
          children: [
            {
              id: "1:3",
              name: "Corner Flourish",
              type: "RECTANGLE",
              absoluteBoundingBox: { x: 10, y: 10, width: 30, height: 30 },
              fills: [{ type: "SOLID", color: { r: 1, g: 0, b: 0 } }],
            },
            text2("1:4", "headline", { x: 20, y: 150, width: 100, height: 30 }),
          ],
        },
      ],
    };
    // Both the card and its headline were lifted (nested descent).
    const { units } = decomposeFrame(f, ["1:2", "1:4"]);
    const flourish = units.find((u) => u.name === "Corner Flourish");
    expect(flourish).toBeDefined();
    // It paints above the lifted card, so it can't bake into the plate.
    expect(flourish!.afterExcluded).toBe(1);
  });

  it("descends into a lifted solid-container (pill) so leftover decoration survives", () => {
    // The pill's backdrop lifted as a shape field and its text as a text
    // field; a decorative child nobody lifted must still paint — above the
    // lifted pill, never into the plate beneath it.
    const f: LayerNode = {
      id: "1:1",
      name: "Frame",
      type: "FRAME",
      absoluteBoundingBox: { x: 0, y: 0, width: 400, height: 400 },
      children: [
        {
          id: "1:2",
          name: "Pill",
          type: "FRAME",
          cornerRadius: 999,
          absoluteBoundingBox: { x: 50, y: 50, width: 200, height: 74 },
          fills: [{ type: "SOLID", color: { r: 0.03, g: 0.18, b: 0.09 } }],
          children: [
            {
              id: "1:3",
              name: "Dot",
              type: "ELLIPSE",
              absoluteBoundingBox: { x: 60, y: 80, width: 10, height: 10 },
              fills: [
                { type: "SOLID", color: { r: 1, g: 1, b: 1 } },
                { type: "SOLID", color: { r: 0, g: 0, b: 0, a: 0.2 } },
              ],
            },
            text2("1:4", "Typescript", { x: 90, y: 70, width: 140, height: 30 }),
          ],
        },
      ],
    };
    // Pill backdrop + its text both lifted; the two-fill dot was not.
    const { units } = decomposeFrame(f, ["1:2", "1:4"]);
    const dot = units.find((u) => u.name === "Dot");
    expect(dot).toBeDefined();
    expect(dot!.afterExcluded).toBe(1);
  });

  it("does NOT descend into a lifted all-vector group (it lifted whole)", () => {
    const f: LayerNode = {
      id: "1:1",
      name: "Frame",
      type: "FRAME",
      absoluteBoundingBox: { x: 0, y: 0, width: 400, height: 400 },
      children: [
        {
          id: "1:2",
          name: "Logo",
          type: "GROUP",
          absoluteBoundingBox: { x: 50, y: 50, width: 299, height: 52 },
          children: [
            {
              id: "1:3",
              name: "Union",
              type: "VECTOR",
              absoluteBoundingBox: { x: 50, y: 50, width: 48, height: 48 },
              fillGeometry: [{ path: "M0 0Z" }],
            },
          ],
        },
        text2("1:5", "t", { x: 300, y: 300, width: 10, height: 10 }),
      ],
    };
    const { units } = decomposeFrame(f, ["1:2", "1:5"]);
    expect(units.some((u) => u.name === "Union")).toBe(false);
  });

  it("does NOT descend into a lifted image container whose fill has no imageRef", () => {
    // Without a resolvable imageRef the field walk keeps a whole-node render
    // (children baked in) — decompose must match, or the children paint
    // twice: once inside the field's pixels, once as overlay units.
    const f: LayerNode = {
      id: "1:1",
      name: "Frame",
      type: "FRAME",
      absoluteBoundingBox: { x: 0, y: 0, width: 400, height: 400 },
      children: [
        {
          id: "1:2",
          name: "Photo Card",
          type: "FRAME",
          absoluteBoundingBox: { x: 0, y: 0, width: 200, height: 200 },
          fills: [{ type: "IMAGE" }], // no imageRef
          children: [
            {
              id: "1:3",
              name: "Corner Flourish",
              type: "RECTANGLE",
              absoluteBoundingBox: { x: 10, y: 10, width: 30, height: 30 },
              fills: [{ type: "SOLID", color: { r: 1, g: 0, b: 0 } }],
            },
          ],
        },
        text2("1:5", "t", { x: 300, y: 300, width: 10, height: 10 }),
      ],
    };
    const { units } = decomposeFrame(f, ["1:2", "1:5"]);
    expect(units.some((u) => u.name === "Corner Flourish")).toBe(false);
  });

  it("does NOT descend into a lifted raster leaf (its children are in the render)", () => {
    const f: LayerNode = {
      id: "1:1",
      name: "Frame",
      type: "FRAME",
      absoluteBoundingBox: { x: 0, y: 0, width: 400, height: 400 },
      children: [
        {
          id: "1:2",
          name: "Masked Card",
          type: "FRAME",
          absoluteBoundingBox: { x: 0, y: 0, width: 200, height: 200 },
          children: [
            {
              id: "1:3",
              name: "Mask",
              type: "RECTANGLE",
              isMask: true,
              absoluteBoundingBox: { x: 0, y: 0, width: 200, height: 200 },
            },
            {
              id: "1:4",
              name: "Inside",
              type: "RECTANGLE",
              absoluteBoundingBox: { x: 0, y: 0, width: 100, height: 100 },
              fills: [{ type: "SOLID", color: { r: 0, g: 1, b: 0 } }],
            },
          ],
        },
        text2("1:5", "t", { x: 300, y: 300, width: 10, height: 10 }),
      ],
    };
    const { units } = decomposeFrame(f, ["1:2", "1:5"]);
    expect(units.some((u) => u.name === "Inside")).toBe(false);
  });
});

describe("fills, strokes, and gradients", () => {
  const withChild = (over: Partial<LayerNode>): LayerNode => ({
    id: "1:1",
    name: "Frame",
    type: "FRAME",
    absoluteBoundingBox: { x: 0, y: 0, width: 400, height: 400 },
    children: [
      {
        id: "1:2",
        name: "Panel",
        type: "FRAME",
        absoluteBoundingBox: { x: 100, y: 100, width: 200, height: 100 },
        children: [text2("1:3", "t", { x: 110, y: 110, width: 10, height: 10 })],
        ...over,
      },
    ],
  });

  it("carries corner radius and rotation on a container's solid fill", () => {
    const deg = (8 * Math.PI) / 180;
    const { units } = decomposeFrame(
      withChild({
        cornerRadius: 16,
        // A clockwise-on-screen 8° tilt: m10 = +sin(8°) → CSS rotation +8.
        relativeTransform: [
          [Math.cos(deg), -Math.sin(deg), 100],
          [Math.sin(deg), Math.cos(deg), 100],
        ],
        size: { x: 190, y: 90 },
        fills: [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }],
      }),
      ["1:3"],
    );
    const panel = units.find((u) => u.name === "Panel" && u.kind === "solid");
    expect(panel).toMatchObject({
      cornerRadius: { tl: 16, tr: 16, br: 16, bl: 16 },
      rotation: 8,
      width: 190,
      height: 90,
    });
  });

  it("emits a stroke unit for a uniform solid border, honoring INSIDE alignment", () => {
    const { units, warnings } = decomposeFrame(
      withChild({
        strokes: [{ type: "SOLID", color: { r: 0, g: 0, b: 0 } }],
        strokeWeight: 4,
        strokeAlign: "INSIDE",
      }),
      ["1:3"],
    );
    const stroke = units.find((u) => u.kind === "stroke");
    expect(stroke).toMatchObject({
      x: 102,
      y: 102,
      width: 196,
      height: 96,
      strokeWeight: 4,
      color: "rgba(0, 0, 0, 1.000)",
    });
    expect(warningStrings(warnings).some((w) => w.includes("border"))).toBe(false);
  });

  it("runs the stroke's path down the middle of the border, its corners with it", () => {
    const path = (strokeWeight: number, strokeAlign: string, cornerRadius: number) => {
      const { units } = decomposeFrame(
        withChild({
          strokes: [{ type: "SOLID", color: { r: 0, g: 0, b: 0 } }],
          strokeWeight,
          strokeAlign,
          cornerRadius,
        }),
        ["1:3"],
      );
      const u = units.find((unit) => unit.kind === "stroke")!;
      expect(u.strokeWeight).toBe(strokeWeight);
      expect([u.y, u.height]).toEqual([u.x, u.width - 100]);
      return [u.x, u.width, u.cornerRadius?.tl ?? 0];
    };
    expect(path(1.5, "INSIDE", 12)).toEqual([100.75, 198.5, 11.25]);
    expect(path(1.5, "CENTER", 12)).toEqual([100, 200, 12]);
    expect(path(1.5, "OUTSIDE", 12)).toEqual([99.25, 201.5, 12.75]);
    expect(path(1, "INSIDE", 12)).toEqual([100.5, 199, 11.5]);
    // A square corner stays square, and a round one is never 0, which would be
    // square: past its center it goes under.
    expect(path(5, "OUTSIDE", 0)).toEqual([97.5, 205, 0]);
    expect(path(24, "INSIDE", 0)[2]).toBe(0);
    expect(path(24, "INSIDE", 8)[2]).toBe(-4);
    expect(path(16, "INSIDE", 8)[2]).toBe(-0.001);
  });

  it("keeps the box of an outline on its own, and lays one around a fill on the fill", () => {
    const between = {
      absoluteBoundingBox: { x: 100.4, y: 100.6, width: 200.3, height: 100.2 },
      strokes: [{ type: "SOLID", color: { r: 0, g: 0, b: 0 } }],
      strokeWeight: 2,
      strokeAlign: "INSIDE",
    };
    const boxes = (over: Partial<LayerNode>) =>
      decomposeFrame(withChild({ ...between, ...over }), ["1:3"]).units.map((u) => {
        const past = u.kind === "stroke" ? u.strokeWeight! / 2 : 0;
        const edges = [u.x - past, u.y - past, u.width + past * 2, u.height + past * 2];
        return [u.kind, ...edges.map((v) => Math.round(v * 1000) / 1000)];
      });
    expect(boxes({})).toEqual([["stroke", 100.4, 100.6, 200.3, 100.2]]);
    expect(boxes({ fills: [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }] })).toEqual([
      ["solid", 100, 101, 200, 100],
      ["stroke", 100, 101, 200, 100],
    ]);
  });

  it("builds radial and angular gradients as gradient units, diamond as flat + warning", () => {
    const stops = [
      { position: 0, color: { r: 1, g: 0, b: 0 } },
      { position: 1, color: { r: 0, g: 0, b: 1 } },
    ];
    const radial = decomposeFrame(
      withChild({ fills: [{ type: "GRADIENT_RADIAL", gradientStops: stops }] }),
      ["1:3"],
    );
    expect(radial.units.find((u) => u.kind === "gradient")).toMatchObject({
      gradientType: "radial",
    });

    const angular = decomposeFrame(
      withChild({ fills: [{ type: "GRADIENT_ANGULAR", gradientStops: stops }] }),
      ["1:3"],
    );
    expect(angular.units.find((u) => u.kind === "gradient")).toMatchObject({
      gradientType: "angular",
    });

    const diamond = decomposeFrame(
      withChild({ fills: [{ type: "GRADIENT_DIAMOND", gradientStops: stops }] }),
      ["1:3"],
    );
    expect(diamond.units.find((u) => u.name === "Panel")!.kind).toBe("solid");
    expect(warningStrings(diamond.warnings).some((w) => w.includes("GRADIENT_DIAMOND"))).toBe(true);
  });

  it("records vector path data on the unit for a future vector pass", () => {
    const f: LayerNode = {
      id: "1:1",
      name: "Frame",
      type: "FRAME",
      absoluteBoundingBox: { x: 0, y: 0, width: 400, height: 400 },
      children: [
        {
          id: "1:2",
          name: "Logo Mark",
          type: "VECTOR",
          absoluteBoundingBox: { x: 10, y: 10, width: 50, height: 50 },
          fillGeometry: [{ path: "M0 0L50 50Z" }, { path: "M10 0L10 50Z" }],
        },
        text2("1:3", "t", { x: 300, y: 300, width: 10, height: 10 }),
      ],
    };
    const { units } = decomposeFrame(f, ["1:3"]);
    const logo = units.find((u) => u.name === "Logo Mark");
    expect(logo!.pathData).toBe("M0 0L50 50Z M10 0L10 50Z");
    expect(units.filter((u) => u.name === "Logo Mark")).toHaveLength(1);
  });
});

describe("large frames", () => {
  it("decomposes an 80-layer frame instead of refusing it", () => {
    const children: LayerNode[] = [text2("t:0", "lifted", { x: 0, y: 0, width: 10, height: 10 })];
    for (let i = 1; i <= 80; i++) {
      children.push({
        id: `r:${i}`,
        name: `Piece ${i}`,
        type: "VECTOR",
        absoluteBoundingBox: {
          x: (i % 10) * 40,
          y: 100 + Math.floor(i / 10) * 40,
          width: 30,
          height: 30,
        },
      });
    }
    const f: LayerNode = {
      id: "1:1",
      name: "Big Frame",
      type: "FRAME",
      absoluteBoundingBox: { x: 0, y: 0, width: 400, height: 500 },
      children,
    };
    const { units } = decomposeFrame(f, ["t:0"]);
    expect(units.filter((u) => u.kind === "node")).toHaveLength(80);
  });
});

describe("effects geometry", () => {
  const mk = (over: Partial<LayerNode>): LayerNode => ({
    id: "1:1",
    name: "Frame",
    type: "FRAME",
    absoluteBoundingBox: { x: 100, y: 100, width: 400, height: 400 },
    children: [
      {
        id: "1:2",
        name: "t",
        type: "TEXT",
        absoluteBoundingBox: { x: 110, y: 110, width: 50, height: 20 },
      },
      ...(over.children ?? []),
    ],
    ...over,
  });

  it("places a shadowed node at its render bounds, where the PNG paints", () => {
    // A pill with a drop shadow: layout box 200×50, render bounds spill
    // 30px on every side — Figma's PNG covers the spilled box.
    const frame = mk({
      children: [
        {
          id: "1:3",
          name: "Pill",
          type: "RECTANGLE",
          absoluteBoundingBox: { x: 200, y: 300, width: 200, height: 50 },
          absoluteRenderBounds: { x: 170, y: 270, width: 260, height: 110 },
          effects: [{ type: "DROP_SHADOW" }],
        },
      ],
    });
    const { units } = decomposeFrame(frame, ["1:2"]);
    const pill = units.find((u) => u.name === "Pill")!;
    expect(pill).toMatchObject({ x: 70, y: 170, width: 260, height: 110 });
  });

  it("warns when a rendered subtree contains a background blur", () => {
    const frame = mk({
      children: [
        {
          id: "1:4",
          name: "Glass Panel",
          type: "RECTANGLE",
          absoluteBoundingBox: { x: 120, y: 120, width: 100, height: 100 },
          effects: [{ type: "BACKGROUND_BLUR" }],
        },
      ],
    });
    const { warnings } = decomposeFrame(frame, ["1:2"]);
    const strings = warningStrings(warnings);
    expect(strings.some((w) => w.includes("Glass Panel") && w.includes("frosted"))).toBe(true);
  });

  it("keeps layout-box placement when render bounds are absent", () => {
    const { units } = decomposeFrame(mk({}), ["1:2"]);
    expect(units.length).toBe(0); // only the excluded text — nothing else
  });
});

describe("a lifted stroked, shadowed container (brand-system Phase 4)", () => {
  // The walk lifts it as a shape with its stroke and shadow, and its text as
  // its own field. The plate must hold neither the backdrop nor the stroke,
  // and must still decompose what the walk didn't lift.
  const card: LayerNode = {
    id: "2:1",
    name: "Card",
    type: "FRAME",
    absoluteBoundingBox: { x: 10, y: 10, width: 200, height: 100 },
    fills: [{ type: "SOLID", color: { r: 1, g: 1, b: 1 } }],
    strokes: [{ type: "SOLID", color: { r: 0, g: 0, b: 0 } }],
    strokeWeight: 2,
    effects: [{ type: "DROP_SHADOW" }],
    children: [
      {
        id: "2:2",
        name: "Title",
        type: "TEXT",
        absoluteBoundingBox: { x: 20, y: 20, width: 100, height: 20 },
      },
      {
        id: "2:3",
        name: "Rule",
        type: "RECTANGLE",
        absoluteBoundingBox: { x: 20, y: 60, width: 100, height: 2 },
        fills: [{ type: "SOLID", color: { r: 0, g: 0, b: 0 } }],
      },
    ],
  };
  const root: LayerNode = {
    id: "1:1",
    name: "Frame",
    type: "FRAME",
    absoluteBoundingBox: { x: 0, y: 0, width: 400, height: 300 },
    children: [card],
  };

  it("paints nothing for the lifted card and still decomposes its other children", () => {
    const { units } = decomposeFrame(root, ["2:1", "2:2"]);
    expect(units.some((u) => u.name === "Card")).toBe(false);
    expect(units.map((u) => u.name)).toEqual(["Rule"]);
  });
});

describe("boxed text through both passes", () => {
  // One frame, imported and then painted: whatever the field walk keeps for
  // itself, the background must leave out, and nothing else.
  const white = { r: 1, g: 1, b: 1 };
  const line = { type: "SOLID", opacity: 0.16, color: white };
  const boxed = (
    id: string,
    x: number,
    extra: Partial<FigmaNode> = {},
    labelExtra: Partial<FigmaNode> = {},
  ): FigmaNode => ({
    id,
    name: `Box ${id}`,
    type: "FRAME",
    cornerRadius: 999,
    layoutMode: "HORIZONTAL",
    layoutSizingHorizontal: "HUG",
    absoluteBoundingBox: { x, y: 100, width: 200, height: 70 },
    fills: [{ type: "SOLID", opacity: 0.08, color: white }],
    strokes: [line],
    strokeWeight: 1.5,
    strokeAlign: "INSIDE",
    children: [
      {
        id: `${id}t`,
        name: "Label",
        type: "TEXT",
        characters: "Design",
        absoluteBoundingBox: { x: x + 28, y: 120, width: 144, height: 30 },
        style: { fontSize: 24, lineHeightPx: 30, textAutoResize: "WIDTH_AND_HEIGHT" },
        fills: [{ type: "SOLID", color: white }],
        ...labelExtra,
      },
    ],
    ...extra,
  });
  const stretched = { style: { fontSize: 24, lineHeightPx: 30, textAutoResize: "HEIGHT" } };
  const setWidth: Partial<FigmaNode> = { layoutSizingHorizontal: "FIXED" };
  const root: FigmaNode = {
    id: "0:1",
    name: "Post",
    type: "FRAME",
    absoluteBoundingBox: { x: 0, y: 0, width: 1080, height: 1080 },
    fills: [{ type: "SOLID", color: { r: 0, g: 0, b: 0 } }],
    children: [
      boxed("1:1", 0),
      boxed("1:2", 210, { fills: [] }),
      boxed("1:3", 420, {}, stretched),
      boxed("1:4", 630, { ...setWidth, fills: [] }),
    ],
  };
  const fields: SuggestedField[] = [];
  for (const child of root.children!) {
    walk(child, root.absoluteBoundingBox!, fields, [], new Set(), new Set());
  }
  const lifted = fields.map((f) => f.sourceNodeId);

  it("lifts a pill whole, and a box a plate would resize as a shape and its text", () => {
    expect(lifted).toEqual(["1:1", "1:2", "1:3", "1:3t", "1:4t"]);
  });

  it("paints only the outline the walk left behind, from any tree", () => {
    const full = decomposeFrame(root as LayerNode, lifted).units;
    // As the browser gets it and sends it back.
    const pruned = JSON.parse(JSON.stringify(pruneTree(root as LayerNode))) as LayerNode;
    expect(decomposeFrame(pruned, lifted).units).toEqual(full);
    // The frame's own black, then the one box with no fill to lift.
    expect(full.map((u) => [u.kind, u.name])).toEqual([
      ["solid", "Post"],
      ["stroke", "Box 1:4"],
    ]);
  });

  it("still paints an import from before outlined pills once", () => {
    // Every box was a shape and its text then, or just its text, and the
    // tree that came with them says nothing of how either sizes.
    const before = ["1:1", "1:1t", "1:2t", "1:3", "1:3t", "1:4t"];
    const bare = ({ layoutMode, layoutSizingHorizontal, ...n }: LayerNode): LayerNode => ({
      ...n,
      style: undefined,
      children: n.children?.map(bare),
    });
    const { units } = decomposeFrame(bare(pruneTree(root as LayerNode)), before);
    expect(units.map((u) => [u.kind, u.name])).toEqual([
      ["solid", "Post"],
      ["stroke", "Box 1:2"],
      ["stroke", "Box 1:4"],
    ]);
  });

  // Boxes with a fill and no line, at a size of their own: one pill where a
  // plate draws them as Figma did, a shape and its text where it wouldn't.
  const plain = { ...setWidth, strokes: [] };
  const lines = { characters: "Design\nteam" };
  const badge = { absoluteBoundingBox: { x: 630, y: 108, width: 200, height: 24 } };
  const filledRoot: FigmaNode = {
    ...root,
    children: [
      boxed("2:1", 0, plain),
      boxed("2:2", 210, plain, stretched),
      boxed("2:3", 420, plain, {
        ...stretched,
        ...lines,
        absoluteBoundingBox: { x: 448, y: 105, width: 144, height: 60 },
      }),
      // Trimmed to its capitals, its line is taller than the box.
      boxed(
        "2:4",
        630,
        { ...plain, ...badge },
        {
          absoluteBoundingBox: { x: 658, y: 111.5, width: 144, height: 17 },
          style: {
            fontSize: 24,
            lineHeightPx: 30,
            leadingTrim: "CAP_HEIGHT",
            textAutoResize: "WIDTH_AND_HEIGHT",
          },
        },
      ),
      // Whole, whatever its size: a plate fades with its text.
      boxed("2:5", 840, { ...plain, opacity: 0.5 }, stretched),
      // Wrapped where its layer ends, which a wider plate wouldn't do.
      boxed(
        "2:6",
        0,
        { ...plain, absoluteBoundingBox: { x: 0, y: 300, width: 260, height: 70 } },
        {
          ...stretched,
          characters: "Design team",
          absoluteBoundingBox: { x: 28, y: 305, width: 144, height: 60 },
        },
      ),
    ],
  };
  const sent = JSON.parse(JSON.stringify(pruneTree(filledRoot as LayerNode))) as LayerNode;

  it("agrees with the walk on which filled boxes are pills, from any tree", () => {
    const ids = importFrame(filledRoot).fields.map((f) => f.sourceNodeId);
    expect(ids.join(" ")).toBe("2:1 2:2 2:2t 2:3 2:4 2:4t 2:5 2:6 2:6t");
    // Text in a face the workspace doesn't have stays with the background,
    // which paints it over the box it came out of. A pill's is inside it.
    const boxes = ids.filter((id) => !id.endsWith("t"));
    for (const tree of [filledRoot as LayerNode, sent]) {
      expect(decomposeFrame(tree, ids).units.map((u) => u.name)).toEqual(["Post"]);
      expect(
        decomposeFrame(tree, boxes).units.map((u) => [u.kind, u.nodeId, u.afterExcluded]),
      ).toEqual([
        ["solid", undefined, undefined],
        ["node", "2:2t", 2],
        ["node", "2:4t", 4],
        ["node", "2:6t", 6],
      ]);
    }
  });

  it("agrees on a text that doesn't say how its lines stand, which stays in its pill", () => {
    const style = { ...stretched.style, textAutoResize: "WIDTH_AND_HEIGHT", lineHeightPx: 0 };
    const trimmed = { ...stretched.style, lineHeightPx: 0, leadingTrim: "CAP_HEIGHT" };
    const untold: FigmaNode = {
      ...root,
      children: [
        boxed("3:1", 0, plain, { style }),
        boxed("3:2", 210, plain, { style: trimmed }),
        boxed("3:3", 420, plain, { ...stretched, characters: undefined }),
      ],
    };
    const boxes = ["3:1", "3:2", "3:3"];
    expect(importFrame(untold).fields.map((f) => f.sourceNodeId)).toEqual(boxes);
    const tree = JSON.parse(JSON.stringify(pruneTree(untold as LayerNode))) as LayerNode;
    expect(decomposeFrame(tree, boxes).units.map((u) => u.name)).toEqual(["Post"]);
  });

  it("still paints an import from when every filled box was a pill once", () => {
    const uncounted = ({ lines: _, ...n }: LayerNode): LayerNode => ({
      ...n,
      children: n.children?.map(uncounted),
    });
    const before = ["2:1", "2:2", "2:3", "2:4", "2:5", "2:6"];
    expect(decomposeFrame(uncounted(sent), before).units.map((u) => u.name)).toEqual(["Post"]);
  });

  it("keeps of a style how the box and its text size themselves, and how the text is set", () => {
    const read = {
      textAlignHorizontal: "JUSTIFIED",
      textDecoration: "UNDERLINE",
      fontVariantPosition: "SUB",
      opentypeFlags: { PNUM: 1 },
    };
    const styled = boxed("4:2", 0, {}, { style: { ...stretched.style, ...read } });
    expect(pruneTree(styled as LayerNode).children![0].style).toEqual({
      textAutoResize: "HEIGHT",
      ...read,
    });
    // Raised letters with a line under them in one part of a text, and
    // neither in the rest.
    const parts = {
      characters: "21st of May",
      characterStyleOverrides: [0, 0, 7, 7],
      styleOverrideTable: {
        7: {
          opentypeFlags: { SS01: 1 },
          textDecoration: "UNDERLINE",
          fontVariantPosition: "SUPER",
        },
        8: { opentypeFlags: { FRAC: 1 }, textDecoration: "STRIKETHROUGH" },
      },
    };
    const plain = { textDecoration: "NONE", fontVariantPosition: "NORMAL" };
    const styledIn = (style: object, more: object = parts) =>
      pruneTree(boxed("4:3", 0, {}, { ...more, style } as object) as LayerNode).children![0].style;
    expect(styledIn(plain)).toEqual({
      opentypeFlags: { SS01: 1 },
      textDecoration: "UNDERLINE",
      fontVariantPosition: "SUPER",
    });
    expect(styledIn({ opentypeFlags: { PNUM: 1 } })?.opentypeFlags).toEqual({ PNUM: 1, SS01: 1 });
    expect(styledIn(plain, {})).toEqual({});
    const [pill, , stretch, set] = pruneTree(root as LayerNode).children!;
    expect(stretch.children![0].style).toEqual({ textAutoResize: "HEIGHT" });
    expect(stretch.children![0].lines).toEqual({ count: 1, height: 30, drawn: 30 });
    expect(sent.children![2].children![0].lines).toEqual({ count: 2, height: 60, drawn: 60 });
    expect(sent.children![3].children![0].style).toEqual({
      textAutoResize: "WIDTH_AND_HEIGHT",
      leadingTrim: "CAP_HEIGHT",
    });
    const roomy = boxed(
      "4:1",
      0,
      { paddingLeft: 28, paddingRight: 20 },
      {
        characters: "Design team",
        absoluteBoundingBox: { x: 28, y: 105, width: 144, height: 60 },
        style: { ...stretched.style, maxLines: 2 },
      },
    );
    expect(pruneTree(roomy as LayerNode)).toMatchObject({
      paddingLeft: 28,
      paddingRight: 20,
      children: [{ lines: { count: 2, height: 60, drawn: 60, unsure: true } }],
    });
    // Counted once: what is kept can't be counted again.
    expect(pruneTree(sent)).toEqual(sent);
    expect(pill).toMatchObject({ layoutMode: "HORIZONTAL", layoutSizingHorizontal: "HUG" });
    expect(set.layoutSizingHorizontal).toBe("FIXED");
    // As Figma says it without the newer key.
    const axes = { primaryAxisSizingMode: "FIXED", counterAxisSizingMode: "AUTO" };
    expect(pruneTree({ ...pill, ...axes })).toMatchObject(axes);
  });

  // A pasted layer is walked and painted from the layer itself, with no
  // frame round it.
  const paste = (layer: FigmaNode) => {
    const { fields, leftover } = importFrame(layer, "elements");
    return [fields.map((f) => f.sourceNodeId), leftover!.units.map((u) => [u.kind, u.name])];
  };

  it.each([
    ["a fill and a line", {}],
    ["a line alone", { fills: [] }],
    ["a fill alone", { strokes: [] }],
  ])("lands a pasted pill with %s as one element", (_, look) => {
    expect(paste(boxed("1:1", 0, look))).toEqual([["1:1"], []]);
  });

  it("says when a part of a text may be in another cut of its font", () => {
    const bold = { fontStyle: "Bold", fontPostScriptName: "Roboto-Bold", fontWeight: 700 };
    const mixed = (part: object, set = [0, 0, 7, 7], other: object = {}) => {
      const text = {
        characters: "Doors at six",
        style: { ...stretched.style, ...bold },
        characterStyleOverrides: set,
        styleOverrideTable: { 7: part, 8: { fontStyle: "Condensed Bold" }, 9: other },
      };
      return pruneTree(boxed("4:4", 0, {}, text as object) as LayerNode).children![0].style;
    };
    const cut = { textAutoResize: "HEIGHT", mixedCuts: true };
    expect(mixed({ fontStyle: "Condensed Bold" })).toEqual(cut);
    expect(mixed({ ...bold, fontPostScriptName: "Roboto-CondensedBold" })).toEqual(cut);
    // The API leaves out the width of a font, so it may be that.
    expect(mixed({})).toEqual(cut);
    expect(mixed(bold)).toEqual(cut);
    // What it is a part of its own for is said, and isn't its font.
    const red = [{ type: "SOLID", color: { r: 1, g: 0, b: 0 } }];
    for (const why of [
      { fills: red },
      { hyperlink: { type: "URL", url: "https://example.com" } },
      { opentypeFlags: { SS01: 1 } },
      { textDecoration: "UNDERLINE" },
      { fontVariantPosition: "SUPER" },
    ]) {
      expect(mixed({ ...bold, ...why })?.mixedCuts).toBeUndefined();
      expect(mixed(why)?.mixedCuts).toBeUndefined();
      expect(mixed({ ...bold, ...why, fontStyle: "Condensed Bold" })?.mixedCuts).toBe(true);
      const byName = { ...bold, ...why, fontPostScriptName: "Roboto-CondensedBold" };
      expect(mixed(byName)?.mixedCuts).toBe(true);
      // One such part among others is enough.
      expect(mixed(why, [0, 7, 9, 9], { fontStyle: "Condensed Bold" })?.mixedCuts).toBe(true);
    }
    // The table can name a style that no letter is set in.
    expect(mixed({ fontStyle: "Condensed Bold" }, [])).toEqual({ textAutoResize: "HEIGHT" });
  });
  it("lands a pasted box a plate would resize as a shape and its text, each once", () => {
    expect(paste(boxed("1:1", 0, plain, stretched))).toEqual([["1:1", "1:1t"], []]);
    // With its line too, which the shape draws.
    expect(paste(boxed("1:1", 0, setWidth, stretched))).toEqual([["1:1", "1:1t"], []]);
  });

  it("paints the line of a pasted box that isn't a pill beside its text", () => {
    expect(paste(boxed("1:4", 0, { ...setWidth, fills: [] }))).toEqual([
      ["1:4t"],
      [["stroke", "Box 1:4"]],
    ]);
  });
});
