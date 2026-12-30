import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { FieldEffect, TemplateField, TemplateSchema } from "@/lib/types";
import { DEFAULT_FILL_HEX, FieldBoxContent, SchemaRenderer } from "./SchemaRenderer";

/** One pixel. A data URL paints at once, with no fetch. */
const PHOTO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

const CROP = { x: -0.3, y: -0.4, width: 1.6, height: 1.6 };
const DROP_SHADOW: FieldEffect = {
  type: "dropShadow",
  x: 8,
  y: 12,
  blur: 24,
  color: DEFAULT_FILL_HEX,
};
const LAYER_BLUR: FieldEffect = { type: "layerBlur", radius: 8 };
/** An inner shadow with no blur: its frame carries no filter of its own. */
const HARD_INNER_SHADOW: FieldEffect = {
  type: "innerShadow",
  x: 0,
  y: 6,
  blur: 0,
  spread: 6,
  color: DEFAULT_FILL_HEX,
};

/** The same shadow blurred: its frame carries a filter of its own. */
const SOFT_INNER_SHADOW: FieldEffect = { ...HARD_INNER_SHADOW, blur: 16 };

const photo = (over: Partial<TemplateField>): TemplateField => ({
  id: "f1",
  label: "Photo",
  fieldKey: "photo",
  type: "image",
  x: 0,
  y: 0,
  width: 280,
  height: 280,
  objectFit: "cover",
  cornerRadius: { tl: 40, tr: 40, br: 40, bl: 40 },
  ...over,
});

/** The field's content as the canvas, the builder and the export draw it:
 * the outermost element, the box that clips the photo, and the photo. */
function renderPhoto(field: TemplateField) {
  const { container } = render(<FieldBoxContent field={field} value={PHOTO} brandKit={null} />);
  const root = container.firstElementChild as HTMLElement;
  const box = container.querySelector<HTMLElement>("[data-field-label]")!;
  const image = box.querySelector<HTMLImageElement>("img")!;
  return { root, box, image };
}

// Safari before 26 draws a positioned descendant of a filtered element with
// no clip unless it paints inside a clipping stacking context (WebKit bug
// 219520). No fidelity row can see that: the harness's WebKit is 26. These
// tests hold the markup that keeps a crop and an inner shadow inside the
// photo's frame there.
describe("an image field's clipping box under an effects wrapper", () => {
  it("is a stacking context under a drop shadow, with the crop inside it", () => {
    const { root, box, image } = renderPhoto(photo({ imageRect: CROP, effects: [DROP_SHADOW] }));
    expect(root.style.filter).toContain("drop-shadow(");
    expect(box.parentElement).toBe(root);
    expect(box.style.overflow).toBe("hidden");
    expect(box.style.isolation).toBe("isolate");
    // The crop is the positioned layer Safari would otherwise paint whole.
    expect(image.style.position).toBe("absolute");
    expect(image.parentElement).toBe(box);
  });

  it("is a stacking context under a layer blur", () => {
    const { root, box } = renderPhoto(photo({ imageRect: CROP, effects: [LAYER_BLUR] }));
    expect(root.style.filter).toContain("blur(");
    expect(box.parentElement).toBe(root);
    expect(box.style.isolation).toBe("isolate");
  });

  it("holds an unblurred inner shadow's frame inside the box's stacking context", () => {
    const { root, box } = renderPhoto(photo({ effects: [DROP_SHADOW, HARD_INNER_SHADOW] }));
    expect(root.style.filter).toContain("drop-shadow(");
    expect(box.style.isolation).toBe("isolate");
    const overlay = box.lastElementChild as HTMLElement;
    expect(overlay.style.overflow).toBe("hidden");
    // With no blur the frame has no filter of its own, so it is one more
    // positioned layer Safari would paint whole under the wrapper.
    const frame = overlay.firstElementChild as HTMLElement;
    expect(frame.style.position).toBe("absolute");
    expect(frame.style.filter).toBe("");
  });

  it("keeps a field with no effects on the markup it had: one box, no wrapper", () => {
    const { root, box, image } = renderPhoto(photo({ imageRect: CROP }));
    expect(box).toBe(root);
    expect(box.style.isolation).toBe("");
    expect(box.style.filter).toBe("");
    expect(image.style.position).toBe("absolute");
  });
});

const rect = (over: Partial<TemplateField>): TemplateField => ({
  id: "s1",
  label: "Card",
  fieldKey: "card",
  type: "shape",
  shape: "rect",
  x: 0,
  y: 0,
  width: 280,
  height: 200,
  colorHex: DEFAULT_FILL_HEX,
  cornerRadius: { tl: 40, tr: 40, br: 40, bl: 40 },
  ...over,
});

// A rect shape carries its drop shadow or blur itself, so the same Safari
// fault reaches an inner shadow's frame with no blur: a positioned layer
// under the filter with no filter of its own and a clip to receive from the
// overlay. The overlay is a stacking context when it holds such a frame,
// which keeps the frame's ring inside the shape.
describe("the inner shadow overlay of a rect shape", () => {
  it("is a stacking context that clips, under the shape's own drop shadow", () => {
    const { container } = render(
      <FieldBoxContent
        field={rect({ effects: [DROP_SHADOW, HARD_INNER_SHADOW] })}
        value={undefined}
        brandKit={null}
      />,
    );
    const shape = container.firstElementChild as HTMLElement;
    expect(shape.style.filter).toContain("drop-shadow(");
    const overlay = shape.firstElementChild as HTMLElement;
    expect(overlay.style.overflow).toBe("hidden");
    expect(overlay.style.isolation).toBe("isolate");
    const frame = overlay.firstElementChild as HTMLElement;
    expect(frame.style.position).toBe("absolute");
    expect(frame.style.filter).toBe("");
  });

  it("is a stacking context under the shape's own layer blur too", () => {
    const { container } = render(
      <FieldBoxContent
        field={rect({ effects: [LAYER_BLUR, HARD_INNER_SHADOW] })}
        value={undefined}
        brandKit={null}
      />,
    );
    const shape = container.firstElementChild as HTMLElement;
    expect(shape.style.filter).toContain("blur(");
    const overlay = shape.firstElementChild as HTMLElement;
    expect(overlay.style.isolation).toBe("isolate");
  });

  it("keeps the markup it had when every frame is blurred", () => {
    // A blurred frame carries its own filter, and Safari clips a filtered
    // layer when it applies the filter.
    const { container } = render(
      <FieldBoxContent
        field={rect({ effects: [DROP_SHADOW, SOFT_INNER_SHADOW] })}
        value={undefined}
        brandKit={null}
      />,
    );
    const overlay = container.firstElementChild!.firstElementChild as HTMLElement;
    expect(overlay.style.overflow).toBe("hidden");
    expect(overlay.style.isolation).toBe("");
    expect((overlay.firstElementChild as HTMLElement).style.filter).toContain("blur(");
  });

  it("is a stacking context when one frame of several has no blur", () => {
    const { container } = render(
      <FieldBoxContent
        field={rect({ effects: [DROP_SHADOW, SOFT_INNER_SHADOW, HARD_INNER_SHADOW] })}
        value={undefined}
        brandKit={null}
      />,
    );
    const overlay = container.firstElementChild!.firstElementChild as HTMLElement;
    expect(overlay.children).toHaveLength(2);
    expect(overlay.style.isolation).toBe("isolate");
  });

  it("keeps the markup it had when it holds only grain", () => {
    const grain: FieldEffect = {
      type: "noise",
      color: DEFAULT_FILL_HEX,
      size: 1,
      density: 1,
      seed: 1,
    };
    const { container } = render(
      <FieldBoxContent
        field={rect({ effects: [DROP_SHADOW, grain] })}
        value={undefined}
        brandKit={null}
      />,
    );
    const overlay = container.firstElementChild!.firstElementChild as HTMLElement;
    expect(overlay.children).toHaveLength(0);
    expect(overlay.style.overflow).toBe("hidden");
    expect(overlay.style.isolation).toBe("");
  });
});

/** A canvas of its own effects and no fields. */
const canvas = (canvasEffects: FieldEffect[]): TemplateSchema => ({
  id: "t1",
  companyId: "c1",
  name: "Grain",
  description: "",
  category: "",
  tags: [],
  status: "published",
  canvasWidth: 1080,
  canvasHeight: 1920,
  backgroundUrl: "",
  fields: [],
  captionTemplate: "",
  createdAt: "",
  updatedAt: "",
  canvasEffects,
});

const grain = (size: number, color = DEFAULT_FILL_HEX): FieldEffect => ({
  type: "noise",
  color,
  size,
  density: 1,
});

/** A PNG data URL's width and height. */
const pngSize = (url: string) => {
  const png = Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
  return [png.readUInt32BE(16), png.readUInt32BE(20)];
};

// Safari's export smooths a tile it has to both scale and repeat, which
// happened to grain on anything wider than its tile. happy-dom paints
// nothing, so these hold the markup; the `grain-wide` and `grain-coarse`
// fidelity fixtures hold the picture.
describe("grain over an area", () => {
  const WIDE = { width: 1000, height: 300 };
  const GRAPHICS: [string, number[], (effects: FieldEffect[]) => React.ReactElement][] = [
    [
      "the canvas",
      [1080, 1920],
      (effects) => (
        <SchemaRenderer schema={canvas(effects)} values={{}} brandKit={null} instrument={false} />
      ),
    ],
    [
      "a shape",
      [1000, 300],
      (effects) => (
        <FieldBoxContent field={rect({ ...WIDE, effects })} value={undefined} brandKit={null} />
      ),
    ],
    [
      "a photo",
      [1000, 300],
      (effects) => (
        <FieldBoxContent field={photo({ ...WIDE, effects })} value={PHOTO} brandKit={null} />
      ),
    ],
  ];

  /** The backgrounds and the images that paint grain, in paint order. */
  const painted = (container: HTMLElement) =>
    [...container.querySelectorAll<HTMLElement>("*")].filter((el) =>
      el instanceof HTMLImageElement ? el.src !== PHOTO : el.style.backgroundImage.includes("url("),
    );

  it.each(GRAPHICS)(
    "is a tile stored at the size it's drawn up to 3px, on %s",
    (_name, _area, graphic) => {
      for (const [size, drawn] of [
        [0.5, 128],
        [2, 256],
        [3, 348],
      ]) {
        const { container } = render(graphic([grain(size)]));
        const [tile, ...more] = painted(container);
        expect(more).toEqual([]);
        expect(tile.style.backgroundSize).toBe(`${drawn}px`);
        expect(pngSize(tile.style.backgroundImage)).toEqual([drawn, drawn]);
      }
    },
  );

  it.each(GRAPHICS)("is one image, not repeated, over 3px, on %s", (_name, area, graphic) => {
    for (const size of [3.3, 4, 8]) {
      const { container } = render(graphic([grain(size)]));
      const [image, ...more] = painted(container);
      expect(more).toEqual([]);
      const cells = area.map((side) => 128 * Math.ceil(side / (128 * size)));
      expect(pngSize((image as HTMLImageElement).src)).toEqual(cells);
      const drawn = cells.map((n) => `${Math.round(n * size)}px`);
      expect([image.style.width, image.style.height]).toEqual(drawn);
      expect(image.style.imageRendering).toBe("pixelated");
      // The app's stylesheet keeps images inside their parent.
      expect(image.style.maxWidth).toBe("none");
      expect(image.parentElement!.style.overflow).toBe("hidden");
    }
  });

  it("keeps its layers in order when one of them is an image", () => {
    const effects = [grain(1), grain(4), grain(2)];
    const { container } = render(
      <FieldBoxContent field={rect({ effects })} value={undefined} brandKit={null} />,
    );
    expect(painted(container).map((el) => el.style.backgroundSize || el.tagName)).toEqual([
      "128px",
      "IMG",
      "256px",
    ]);
  });

  // The image is positioned, as an unblurred inner shadow's frame is, and
  // Safari before 26 clips neither under a filter without this.
  it("is held in its box by a stacking context when it is an image", () => {
    const effects = [DROP_SHADOW, grain(4), SOFT_INNER_SHADOW];
    const { container } = render(
      <FieldBoxContent field={rect({ effects })} value={undefined} brandKit={null} />,
    );
    const overlay = container.firstElementChild!.firstElementChild as HTMLElement;
    expect(overlay.style.isolation).toBe("isolate");
    expect(overlay.style.overflow).toBe("hidden");
    // The inner shadow lies over the grain, as it does over fine grain.
    expect([...overlay.children].map((el) => el.tagName)).toEqual(["IMG", "DIV"]);
  });
});

// The `grain-shapes` fidelity fixture holds the picture, all but one thing:
// Safari 18 smooths any SVG image it has to scale, and the harness's older
// WebKit does not.
describe("grain on a shape or an icon", () => {
  const ART = { viewBox: [0, 0, 24, 24], paths: [{ d: "M0 0H24V24H0Z", paint: "fill" }] };
  const icon = (over: Partial<TemplateField>) =>
    photo({ type: "icon", vector: ART as TemplateField["vector"], ...over });
  /** The number in each of an element's attributes. */
  const of = (el: Element, ...names: string[]) => names.map((n) => Number(el.getAttribute(n)));
  const draw = (field: TemplateField) =>
    render(<FieldBoxContent field={field} value={undefined} brandKit={null} />).container;

  const WIDE = { width: 1000, height: 300 };
  /** Each with where its art lies: x and width, then y and height. */
  const KINDS: [string, (effects: FieldEffect[]) => TemplateField, number[][]][] = [
    [
      "an ellipse",
      (effects) => rect({ shape: "ellipse", ...WIDE, effects }),
      [
        [0, 1000],
        [0, 300],
      ],
    ],
    [
      "a star",
      (effects) => rect({ shape: "star", ...WIDE, effects }),
      [
        [0, 1000],
        [0, 300],
      ],
    ],
    [
      "an icon",
      (effects) => icon({ ...WIDE, effects }),
      [
        [350, 300],
        [0, 300],
      ],
    ],
    [
      "an icon that starts between two px",
      (effects) => icon({ width: 201, height: 200, effects }),
      [
        [0.5, 200],
        [0, 200],
      ],
    ],
  ];

  /** The grain's SVG has canvas px for units: no viewBox, or the field's. */
  const expectCanvasPx = (el: Element) =>
    expect([null, "0 0 1000 300"]).toContain(el.closest("svg")!.getAttribute("viewBox"));

  // A browser draws a pattern's tile once, in whole px, and blends it back to
  // its size when that is a fraction.
  it.each(KINDS)("is a rect shape's own tile, with nothing to scale, on %s", (_name, field) => {
    for (const [size, side] of [
      [0.05, 128],
      [0.9, 128],
      [1.1, 141],
      [2.2, 282],
      [2.7, 346],
    ]) {
      const container = draw(field([grain(size)]));
      expect(container.querySelector("img")).toBeNull();
      const [pattern, ...more] = container.querySelectorAll("pattern");
      expect(more).toEqual([]);
      const image = pattern.querySelector("image")!;
      expect(of(pattern, "width", "height")).toEqual([side, side]);
      expect(of(image, "width", "height")).toEqual([side, side]);
      expect(pngSize(image.getAttribute("href")!)).toEqual([side, side]);
      expect(of(pattern, "x", "y").every(Number.isInteger)).toBe(true);
      expectCanvasPx(pattern);
      const box = draw(rect({ effects: [grain(size)] })).firstElementChild!;
      const { backgroundImage } = (box.firstElementChild as HTMLElement).style;
      expect(backgroundImage === `url("${image.getAttribute("href")}")`).toBe(true);
    }
  });

  it.each(KINDS)("is one HTML image over 2.7px, cut to the art, on %s", (_name, field, art) => {
    for (const size of [2.8, 3, 3.3, 4, 8]) {
      const container = draw(field([grain(size)]));
      expect(container.querySelector("pattern")).toBeNull();
      const [image, ...more] = container.querySelectorAll("img");
      expect(more).toEqual([]);
      const [across, down] = pngSize(image.src);
      expect([across % 128, down % 128]).toEqual([0, 0]);
      const [width, height] = [across, down].map((cells) => Math.round(cells * size));
      expect([image.style.width, image.style.height]).toEqual([`${width}px`, `${height}px`]);
      expect(image.style.imageRendering).toBe("pixelated");
      expect(image.style.maxWidth).toBe("none");
      // Safari 18 paints a positioned element in a foreignObject elsewhere.
      expect(image.style.position).toBe("");
      const holder = image.parentElement!;
      expect(holder.tagName.toLowerCase()).toBe("foreignobject");
      expect(of(holder, "width", "height")).toEqual([width, height]);
      const start = of(holder, "x", "y");
      expect(start.every(Number.isInteger)).toBe(true);
      art.forEach(([from, length], i) => {
        expect(start[i]).toBeLessThanOrEqual(from);
        expect(start[i] + [width, height][i]).toBeGreaterThanOrEqual(from + length);
      });
      expectCanvasPx(holder);
      const cut = holder.parentElement!;
      const by = cut.getAttribute("clip-path") ?? cut.getAttribute("mask");
      expect(container.querySelector(by!.slice(4, -1))).not.toBeNull();
    }
  });

  it("starts where the art does, on an icon that isn't as wide as its box", () => {
    // 20 units in 200 px, centred in 303: 51.5 px in, and its 0,0 lies 4
    // units left and 2 up of that.
    const field = icon({
      width: 303,
      height: 200,
      vector: { ...ART, viewBox: [4, 2, 20, 20] } as TemplateField["vector"],
      effects: [grain(1), grain(4)],
    });
    const container = draw(field);
    const mask = container.querySelector("mask > g")!;
    expect(mask.getAttribute("transform")).toBe("translate(11.5 -20) scale(10)");
    expect(of(container.querySelector("pattern")!, "x", "y")).toEqual([12, -20]);
    // From the same px, whole tiles of 512 px back until it covers the art.
    expect(of(container.querySelector("img")!.parentElement!, "x", "y")).toEqual([12, -20]);
  });

  it.each(KINDS)("keeps its layers in order, on %s", (_name, field) => {
    const container = draw(field([grain(1), grain(4), grain(2)]));
    const painted = [...container.querySelectorAll("img, [fill^='url(#']")];
    expect(painted.map((el) => el.getAttribute("fill")?.slice(-3, -1) ?? el.tagName)).toEqual([
      "-0",
      "IMG",
      "-2",
    ]);
  });

  it("is named for its own element, so two of the same graphic don't share one", () => {
    const effects = [grain(1), grain(4), grain(2)];
    const fields = [icon({ effects }), rect({ shape: "star", effects })];
    const { container } = render(
      <>
        {[...fields, ...fields].map((field, i) => (
          <FieldBoxContent key={i} field={field} value={undefined} brandKit={null} />
        ))}
      </>,
    );
    const ids = [...container.querySelectorAll("[id]")].map((el) => el.id);
    // Two patterns and what cuts the image, each of the four times.
    expect(ids).toHaveLength(12);
    expect(new Set(ids).size).toBe(ids.length);
    // And every reference is to a name that is there.
    const used = [...container.innerHTML.matchAll(/url\(#([^)]+)\)/g)].map(([, id]) => id);
    expect(new Set(used)).toEqual(new Set(ids));
  });
});
