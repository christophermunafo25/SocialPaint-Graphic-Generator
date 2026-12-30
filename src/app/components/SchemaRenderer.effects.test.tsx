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
  canvasHeight: 1080,
  backgroundUrl: "",
  fields: [],
  captionTemplate: "",
  createdAt: "",
  updatedAt: "",
  canvasEffects,
});

// Safari's export smooths a tile it has to both scale and repeat, which
// happened to grain on anything wider than its tile. happy-dom paints
// nothing, so these hold the markup; the `grain-wide` fidelity fixture holds
// the picture.
describe("the tile grain is painted from", () => {
  it.each<[string, (effects: FieldEffect[]) => React.ReactElement]>([
    [
      "the canvas",
      (effects) => (
        <SchemaRenderer schema={canvas(effects)} values={{}} brandKit={null} instrument={false} />
      ),
    ],
    [
      "a shape",
      (effects) => <FieldBoxContent field={rect({ effects })} value={undefined} brandKit={null} />,
    ],
    [
      "a photo",
      (effects) => <FieldBoxContent field={photo({ effects })} value={PHOTO} brandKit={null} />,
    ],
  ])("is stored at the size it's drawn up to 3px a grain, on %s", (_name, graphic) => {
    for (const [size, stored, drawn] of [
      [0.5, 128, 128],
      [2, 256, 256],
      // Stored as drawn, this one would repeat in plain sight.
      [8, 128, 1024],
    ] as const) {
      const effects: FieldEffect[] = [{ type: "noise", color: DEFAULT_FILL_HEX, size, density: 1 }];
      const { container } = render(graphic(effects));
      const tiles = [...container.querySelectorAll<HTMLElement>("*")]
        .map(({ style }) => style)
        .filter((style) => style.backgroundImage.startsWith("url("));
      expect(tiles).toHaveLength(1);
      const [{ backgroundImage, backgroundSize }] = tiles;
      const png = Buffer.from(backgroundImage.slice(backgroundImage.indexOf(",") + 1), "base64");
      expect([png.readUInt32BE(16), backgroundSize]).toEqual([stored, `${drawn}px`]);
    }
  });

  // Shapes and icons repeat theirs as an SVG pattern. An icon's is in the
  // units of its viewBox, 4px each here.
  it.each<[string, number, Partial<TemplateField>]>([
    ["an ellipse", 1, { shape: "ellipse" }],
    ["a star", 1, { shape: "star" }],
    [
      "an icon",
      4,
      {
        type: "icon",
        vector: {
          viewBox: [0, 0, 60, 60],
          paths: [{ d: "M0 0h60v60H0z", paint: "fill" }],
        },
      },
    ],
  ])("is a rect shape's own under 1px a grain, on %s", (_name, unit, over) => {
    const draw = (field: Partial<TemplateField>, size: number) => {
      const effects: FieldEffect[] = [{ type: "noise", color: DEFAULT_FILL_HEX, size, density: 1 }];
      return render(
        <FieldBoxContent field={rect({ ...field, effects })} value={undefined} brandKit={null} />,
      ).container;
    };
    const patternOf = (size: number) => {
      const patterns = draw({ width: 240, height: 240, ...over }, size).querySelectorAll("pattern");
      expect(patterns).toHaveLength(1);
      const image = patterns[0].querySelector("image")!;
      expect(image.getAttribute("width")).toBe(patterns[0].getAttribute("width"));
      return {
        url: image.getAttribute("href"),
        drawn: Number(patterns[0].getAttribute("width")) * unit,
      };
    };
    for (const size of [0.05, 0.5, 0.9]) {
      const { backgroundImage } = [...draw({}, size).querySelectorAll<HTMLElement>("*")]
        .map(({ style }) => style)
        .find((style) => style.backgroundImage.startsWith("url("))!;
      const { url, drawn } = patternOf(size);
      expect(backgroundImage).toContain(url);
      expect(drawn).toBe(128);
    }
    // From 1px up, the browser scales the plain tile.
    expect(patternOf(2).drawn).toBe(256);
  });
});
