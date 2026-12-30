import { describe, expect, it } from "vitest";
import {
  imagePosition,
  withImagePosition,
  PALETTE_ITEMS,
  applyPaintOrder,
  paintOrder,
  setLayerOrder,
  TOOL_KEYS,
  TOOL_LETTER,
  TOOL_PALETTE_ID,
  applyClipboardStyle,
  cascadePoint,
  clearStyleClipboard,
  clipboardHasStyle,
  copyStyle,
  copyToClipboard,
  fieldFromPalette,
  fixedPatch,
  isSvgSource,
  logoFieldFromAsset,
  pasteFromClipboard,
  svgIntrinsicSize,
} from "./fieldOps";
import { renderedText } from "@/lib/render/layout";
import type { TemplateField } from "@/lib/types";

const asset = {
  id: "asset-1",
  name: "SocialPaint-Primary.png",
  url: "https://cdn.example.com/logo.png",
};
const canvas = { width: 1440, height: 1440 };
const center = { x: 720, y: 720 };

describe("logoFieldFromAsset", () => {
  it("always defaults to contain — a logo never crops", () => {
    const f = logoFieldFromAsset(asset, { width: 800, height: 400 }, center, [], canvas);
    expect(f.objectFit).toBe("contain");
  });

  it("lands fixed with the artwork as its static value", () => {
    const f = logoFieldFromAsset(asset, null, center, [], canvas);
    expect(f.type).toBe("image");
    expect(f.static).toBe(true);
    expect(f.staticValue).toBe(asset.url);
  });

  it("sizes the box to the artwork's aspect ratio (landscape)", () => {
    const f = logoFieldFromAsset(asset, { width: 800, height: 400 }, center, [], canvas);
    expect(f.width).toBe(360);
    expect(f.height).toBe(180);
    expect(f.aspectRatio).toBe(2);
  });

  it("sizes the box to the artwork's aspect ratio (portrait)", () => {
    const f = logoFieldFromAsset(asset, { width: 300, height: 600 }, center, [], canvas);
    expect(f.width).toBe(180);
    expect(f.height).toBe(360);
  });

  it("falls back to a square box when the natural size is unknown", () => {
    const f = logoFieldFromAsset(asset, null, center, [], canvas);
    expect(f.width).toBe(360);
    expect(f.height).toBe(360);
    expect(f.aspectRatio).toBeUndefined();
  });

  it("clamps into a small canvas without distorting the ratio", () => {
    const small = { width: 200, height: 400 };
    const f = logoFieldFromAsset(asset, { width: 800, height: 400 }, center, [], small);
    expect(f.width).toBeLessThanOrEqual(small.width);
    expect(f.height).toBeLessThanOrEqual(small.height);
    expect(f.width / f.height).toBeCloseTo(2, 1);
    expect(f.x).toBeGreaterThanOrEqual(0);
    expect(f.y).toBeGreaterThanOrEqual(0);
  });

  it("centers on the drop point, clamped inside the canvas", () => {
    const f = logoFieldFromAsset(asset, { width: 400, height: 400 }, { x: 0, y: 0 }, [], canvas);
    expect(f.x).toBe(0);
    expect(f.y).toBe(0);
  });

  it("labels from the asset filename, deduplicated against existing fields", () => {
    const f = logoFieldFromAsset(asset, null, center, [], canvas);
    expect(f.label).toBe("SocialPaint-Primary");
    const existing = [{ ...f }] as TemplateField[];
    const f2 = logoFieldFromAsset(asset, null, center, existing, canvas);
    expect(f2.label).toBe("SocialPaint-Primary copy");
  });
});

describe("style clipboard", () => {
  const headline: TemplateField = {
    id: "src",
    label: "Headline",
    fieldKey: "headline",
    type: "text",
    x: 10,
    y: 20,
    width: 500,
    height: 100,
    fontFamily: "Neuething Sans",
    fontWeight: 800,
    fontStretch: "expanded",
    fontSizePx: 96,
    uppercase: false,
    letterSpacingPx: -1.9,
    lineHeight: 1.2,
    align: "left",
    textSizing: "shrink",
    colorHex: "#F1F1F1",
    textGradient: {
      angle: 135,
      stops: [
        { position: 0, color: "#FF4D12" },
        { position: 1, color: "#FF8235" },
      ],
    },
  };
  const plain: TemplateField = {
    id: "dst",
    label: "Body",
    fieldKey: "body",
    type: "multiline",
    x: 700,
    y: 800,
    width: 400,
    height: 200,
    fontFamily: "Inter Tight",
    fontWeight: 400,
    fontSizePx: 36,
    colorHex: "#121212",
  };

  it("pastes the look, never content or geometry", () => {
    copyStyle(headline);
    const styled = applyClipboardStyle(plain);
    expect(styled.fontFamily).toBe("Neuething Sans");
    expect(styled.fontWeight).toBe(800);
    expect(styled.fontSizePx).toBe(96);
    expect(styled.textGradient?.stops[1].color).toBe("#FF8235");
    // untouched identity + geometry
    expect(styled.id).toBe("dst");
    expect(styled.label).toBe("Body");
    expect(styled.fieldKey).toBe("body");
    expect(styled.type).toBe("multiline");
    expect([styled.x, styled.y, styled.width, styled.height]).toEqual([700, 800, 400, 200]);
  });

  it("clears what the source lacks — adopt the look, don't merge", () => {
    const gradFree: TemplateField = { ...plain, id: "s2", textGradient: { angle: 0, stops: [] } };
    copyStyle(plain);
    const styled = applyClipboardStyle(gradFree);
    expect(styled.textGradient).toBeUndefined();
  });

  it("carries effects with the look, and clears them when the source has none", () => {
    const shadow = { type: "dropShadow", x: 0, y: 8, blur: 24, color: "#00000026" } as const;
    copyStyle({ ...headline, effects: [shadow] });
    expect(applyClipboardStyle(plain).effects).toEqual([shadow]);
    copyStyle(plain);
    expect(applyClipboardStyle({ ...plain, effects: [shadow] }).effects).toBeUndefined();
  });

  it("applies only the type-appropriate subset across kinds", () => {
    copyStyle(headline);
    const image: TemplateField = {
      id: "img",
      label: "Photo",
      fieldKey: "photo",
      type: "image",
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      objectFit: "cover",
      cornerRadius: { tl: 8, tr: 8, br: 8, bl: 8 },
    };
    const styled = applyClipboardStyle(image);
    expect(styled.fontFamily).toBeUndefined();
    // source had no image-facing props — the look transfers as "no radius, default fit"
    expect(styled.cornerRadius).toBeUndefined();
    expect(styled.objectFit).toBeUndefined();
    expect(styled.width).toBe(100);
  });

  it("shape fill adopts a text style's color and gradient", () => {
    copyStyle(headline);
    const shape: TemplateField = {
      id: "sh",
      label: "Rect",
      fieldKey: "rect",
      type: "shape",
      shape: "rect",
      x: 0,
      y: 0,
      width: 50,
      height: 50,
      colorHex: "#d9d9d9",
      static: true,
    };
    const styled = applyClipboardStyle(shape);
    expect(styled.colorHex).toBe("#F1F1F1");
    expect(styled.textGradient?.angle).toBe(135);
    expect(styled.static).toBe(true);
    expect(styled.shape).toBe("rect");
  });

  it("empty clipboard is a no-op", () => {
    clearStyleClipboard();
    expect(clipboardHasStyle()).toBe(false);
    expect(applyClipboardStyle(plain)).toEqual(plain);
  });
});

describe("pasteFromClipboard", () => {
  it("lands on whole pixels at a point, and keeps a line on the edge of its card", () => {
    const rect = (x: number, y: number, width: number, height: number) =>
      ({ label: "Box", type: "shape", shape: "rect", x, y, width, height }) as TemplateField;
    const pasted = (...boxes: TemplateField[]) => {
      copyToClipboard(boxes);
      return pasteFromClipboard([], { x: 40.3, y: 60.2 }).map((f) => [f.x, f.y]);
    };
    expect(pasted(rect(100, 298.5, 300, 1.5), rect(120, 300, 260, 200))).toEqual([
      [40, 60.5],
      [60, 62],
    ]);
    // A card between two pixels is rounded, and the line on its edge goes along.
    // The one inside keeps its fraction.
    const inside = rect(140.5, 350.5, 100, 1.5);
    expect(pasted(rect(100, 298.75, 300, 1.5), rect(120, 300.25, 260, 200), inside)).toEqual([
      [40, 60.5],
      [60, 62],
      [80.5, 111.5],
    ]);
  });
});

describe("svgIntrinsicSize", () => {
  it("prefers absolute width/height attributes", () => {
    expect(
      svgIntrinsicSize('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="80"></svg>'),
    ).toEqual({ width: 240, height: 80 });
    expect(svgIntrinsicSize('<svg width="240px" height="80px"></svg>')).toEqual({
      width: 240,
      height: 80,
    });
  });

  it("falls back to the viewBox when width/height are missing or relative", () => {
    expect(svgIntrinsicSize('<svg viewBox="0 0 400 100"><rect/></svg>')).toEqual({
      width: 400,
      height: 100,
    });
    // Percentages size against the container, not the artwork.
    expect(svgIntrinsicSize('<svg width="100%" height="100%" viewBox="0,0,50,200"/>')).toEqual({
      width: 50,
      height: 200,
    });
  });

  it("returns null when the document declares nothing trustworthy", () => {
    expect(svgIntrinsicSize('<svg xmlns="http://www.w3.org/2000/svg"><circle r="48"/></svg>')).toBe(
      null,
    );
    expect(svgIntrinsicSize("not svg at all")).toBe(null);
    expect(svgIntrinsicSize('<svg viewBox="0 0 0 100"/>')).toBe(null);
  });
});

describe("isSvgSource", () => {
  it("matches svg files, urls with query strings, and data urls", () => {
    expect(isSvgSource("logo.svg")).toBe(true);
    expect(isSvgSource("https://cdn.example.com/a/logo.SVG?token=x")).toBe(true);
    expect(isSvgSource("data:image/svg+xml;utf8,<svg/>")).toBe(true);
    expect(isSvgSource("logo.png")).toBe(false);
    expect(isSvgSource("https://cdn.example.com/svg-icons/logo.png")).toBe(false);
  });
});

describe("cascadePoint", () => {
  const canvas = { width: 1440, height: 1440 };
  const center = { x: 720, y: 720 };
  const at = (x: number, y: number, over: Partial<TemplateField> = {}): TemplateField => ({
    id: `c${x}-${y}`,
    label: "F",
    fieldKey: `c${x}_${y}`,
    type: "text",
    x,
    y,
    width: 100,
    height: 100,
    ...over,
  });

  it("leaves an empty spot alone", () => {
    expect(cascadePoint(center, [], canvas)).toEqual(center);
  });

  it("steps off an occupied spot, and again for each repeat", () => {
    // A top-left field at (670,670) with a 100×100 box is centered on 720,720.
    const first = at(670, 670);
    const second = { ...at(710, 710), id: "second" };
    expect(cascadePoint(center, [first], canvas)).toEqual({ x: 760, y: 760 });
    expect(cascadePoint(center, [first, second], canvas)).toEqual({ x: 800, y: 800 });
  });

  it("matches center-anchored fields on their own coordinates", () => {
    const centered = at(720, 720, { anchor: "center" });
    expect(cascadePoint(center, [centered], canvas)).toEqual({ x: 760, y: 760 });
  });

  it("gives up rather than walking off the canvas", () => {
    const corner = { x: 1430, y: 1430 };
    const occupied = at(1380, 1380); // centered on 1430,1430
    expect(cascadePoint(corner, [occupied], canvas)).toEqual(corner);
  });

  it("ignores elements that are merely nearby", () => {
    expect(cascadePoint(center, [at(600, 600)], canvas)).toEqual(center);
  });
});

describe("cascadePoint with a box size (clamping)", () => {
  const canvas = { width: 1440, height: 1440 };
  const size = { width: 480, height: 90 };
  const boxAt = (cx: number, cy: number): TemplateField => ({
    id: `b${cx}-${cy}`,
    label: "B",
    fieldKey: `b${cx}_${cy}`,
    type: "text",
    x: cx - size.width / 2,
    y: cy - size.height / 2,
    width: size.width,
    height: size.height,
  });

  it("gives up once the BOX would clamp, instead of proposing points that all land together", () => {
    // Fill the diagonal from the centre until the next step would clamp.
    const placed: TemplateField[] = [];
    const centre = { x: 720, y: 720 };
    let gaveUp = false;
    for (let i = 0; i < 40 && !gaveUp; i++) {
      const p = cascadePoint(centre, placed, canvas, size);
      if (i > 0 && p.x === centre.x && p.y === centre.y) {
        // Returning the original point IS the give-up signal.
        gaveUp = true;
        break;
      }
      // Until then, every point it hands back must be genuinely free.
      expect(placed.some((f) => f.x + f.width / 2 === p.x && f.y + f.height / 2 === p.y)).toBe(
        false,
      );
      placed.push(boxAt(p.x, p.y));
    }
    // It must stop while the box still fits, not walk off the canvas.
    expect(gaveUp).toBe(true);
    for (const f of placed) {
      expect(f.x).toBeGreaterThanOrEqual(0);
      expect(f.x + f.width).toBeLessThanOrEqual(canvas.width);
    }
  });

  it("still steps off an occupied centre when there is room", () => {
    expect(cascadePoint({ x: 720, y: 720 }, [boxAt(720, 720)], canvas, size)).toEqual({
      x: 760,
      y: 760,
    });
  });
});

describe("canvas tools", () => {
  it("every draw tool is backed by a real palette element", () => {
    for (const [tool, paletteId] of Object.entries(TOOL_PALETTE_ID)) {
      const item = PALETTE_ITEMS.find((p) => p.id === paletteId);
      expect(item, `${tool} -> ${paletteId}`).toBeDefined();
    }
  });

  it("every tool key reaches a tool that has a letter and a draw target", () => {
    for (const tool of Object.values(TOOL_KEYS)) {
      expect(TOOL_LETTER[tool]).toBeTruthy();
      if (tool !== "move") expect(TOOL_PALETTE_ID[tool]).toBeTruthy();
    }
  });

  it("the tool letters match the keys that select them", () => {
    for (const [code, tool] of Object.entries(TOOL_KEYS)) {
      expect(code).toBe(`Key${TOOL_LETTER[tool]}`);
    }
  });

  it("move draws nothing", () => {
    expect(Object.values(TOOL_KEYS)).toContain("move");
    expect((TOOL_PALETTE_ID as Record<string, string>).move).toBeUndefined();
  });
});

describe("paint order", () => {
  const mk = (id: string, zIndex: number): TemplateField => ({
    id,
    label: id,
    fieldKey: id,
    type: "text",
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    zIndex,
  });
  const ids = (fs: TemplateField[]) => paintOrder(fs).map((f) => f.id);

  it("renumbers to 0..n-1 from an explicit back-to-front list", () => {
    const fs = [mk("a", 5), mk("b", 9), mk("c", 2)];
    const out = applyPaintOrder(fs, ["c", "a", "b"]);
    expect(out.map((f) => [f.id, f.zIndex])).toEqual([
      ["a", 1],
      ["b", 2],
      ["c", 0],
    ]);
    expect(ids(out)).toEqual(["c", "a", "b"]);
  });

  it("never writes a negative z", () => {
    const out = applyPaintOrder([mk("a", 0), mk("b", 1)], ["b", "a"]);
    expect(out.every((f) => (f.zIndex ?? 0) >= 0)).toBe(true);
  });

  it("keeps unnamed fields behind the ones the list names, in their old order", () => {
    const fs = [mk("a", 0), mk("b", 1), mk("c", 2)];
    const out = applyPaintOrder(fs, ["c"]);
    expect(ids(out)).toEqual(["a", "b", "c"]);
  });

  it("ignores ids that are not fields", () => {
    const fs = [mk("a", 0), mk("b", 1)];
    expect(ids(applyPaintOrder(fs, ["ghost", "b", "a"]))).toEqual(["b", "a"]);
  });

  it("leaves the array (form) order alone", () => {
    const fs = [mk("a", 0), mk("b", 1), mk("c", 2)];
    expect(applyPaintOrder(fs, ["c", "b", "a"]).map((f) => f.id)).toEqual(["a", "b", "c"]);
  });

  it("returns the same object for a field whose z did not change", () => {
    const fs = [mk("a", 0), mk("b", 1)];
    const out = applyPaintOrder(fs, ["a", "b"]);
    expect(out[0]).toBe(fs[0]);
    expect(out[1]).toBe(fs[1]);
  });

  it("front and back still behave, now that they route through it", () => {
    const fs = [mk("a", 0), mk("b", 1), mk("c", 2)];
    expect(ids(setLayerOrder(fs, ["a"], "front"))).toEqual(["b", "c", "a"]);
    expect(ids(setLayerOrder(fs, ["c"], "back"))).toEqual(["c", "a", "b"]);
    expect(ids(setLayerOrder(fs, ["a", "b"], "front"))).toEqual(["c", "a", "b"]);
  });
});

describe("pill palette tile", () => {
  const kit = {
    id: "k1",
    companyId: "c1",
    colors: [
      { key: "primary", name: "Forest", hex: "#082E17" },
      { key: "text", name: "Ink", hex: "#111111" },
    ],
    typeStyles: [],
    guidelines: [],
    allowStyleOverride: false,
    allowOffPalette: true,
  };

  it("creates one fixed plated text element, born a true pill", () => {
    const item = PALETTE_ITEMS.find((p) => p.id === "pill")!;
    const f = fieldFromPalette(item, { x: 540, y: 540 }, [], kit, { width: 1080, height: 1080 });
    expect(f).toMatchObject({
      type: "text",
      static: true,
      staticValue: "Label",
      plateColor: "#082E17", // the first brand color
      platePaddingX: 24,
      platePaddingY: 12,
      colorHex: "#FFFFFF",
      align: "center",
    });
    // Unset radius IS the pill: the plate renders fully rounded by default
    // and stays a pill as the text grows.
    expect(f.cornerRadius).toBeUndefined();
    // One element — no shape, no group involved.
    expect(f.shape).toBeUndefined();
  });

  it("the pill has no shrink floor: a plate hugs its text", () => {
    const item = PALETTE_ITEMS.find((p) => p.id === "pill")!;
    const f = fieldFromPalette(item, { x: 540, y: 540 }, [], kit, { width: 1080, height: 1080 });
    expect(f.minFontScale).toBeUndefined();
  });

  it("falls back to ink when the company has no brand colors yet", () => {
    const item = PALETTE_ITEMS.find((p) => p.id === "pill")!;
    const f = fieldFromPalette(item, { x: 540, y: 540 }, [], null, { width: 1080, height: 1080 });
    expect(f.plateColor).toBe("#111111");
  });
});

describe("fieldFromPalette: new text fields", () => {
  it("copies the face of the style used for Heading, without binding (PHASE-6 §9 D3)", () => {
    const item = PALETTE_ITEMS.find((p) => p.id === "text")!;
    const kit = {
      id: "k1",
      companyId: "c1",
      colors: [],
      guidelines: [],
      typeStyles: [
        { key: "a", name: "A", useFor: null, font: { source: "google" as const, family: "Lora" } },
        {
          key: "b",
          name: "B",
          useFor: "heading" as const,
          font: { source: "google" as const, family: "Oswald" },
        },
      ],
      headingFont: { source: "google" as const, family: "Montserrat" },
    };
    const f = fieldFromPalette(item, { x: 540, y: 540 }, [], kit, { width: 1080, height: 1080 });
    expect(f.fontFamily).toBe("Oswald");
    expect(f.typeStyleKey).toBeUndefined();
  });

  it("lands as Shrink with no floor of its own (the 18px default)", () => {
    const item = PALETTE_ITEMS.find((p) => p.type === "text" && p.id !== "pill")!;
    const f = fieldFromPalette(item, { x: 540, y: 540 }, [], null, { width: 1080, height: 1080 });
    expect(f).toMatchObject({ textSizing: "shrink" });
    expect(f.minFontScale).toBeUndefined();
    expect(f.minFontSizePx).toBeUndefined();
  });
});

describe("fixedPatch", () => {
  const base: TemplateField = {
    id: "f1",
    label: "Photo",
    fieldKey: "photo",
    type: "image",
    x: 0,
    y: 0,
    width: 100,
    height: 100,
  };

  it("turning Fixed on clears every member-input key and keeps the copy as the content", () => {
    expect(
      fixedPatch({ ...base, type: "text", optional: true, placeholder: "Hi", maxLength: 9 }, true),
    ).toEqual({
      static: true,
      required: undefined,
      optional: undefined,
      placeholder: undefined,
      maxLength: undefined,
      staticValue: "Hi",
    });
  });

  it("turning Fixed on leaves the content alone when there is no placeholder to keep", () => {
    expect(fixedPatch({ ...base, type: "multiline" }, true)).not.toHaveProperty("staticValue");
    // An image's content is its artwork, never words.
    const art = "template-backgrounds/c1/photo.png";
    expect(
      fixedPatch({ ...base, staticValue: art, placeholder: "Add a photo" }, true),
    ).not.toHaveProperty("staticValue");
  });

  it("making an image editable keeps its designed artwork", () => {
    const art = "template-backgrounds/c1/photo.png";
    expect(fixedPatch({ ...base, static: true, staticValue: art }, false)).toEqual({
      static: undefined,
      staticValue: art,
    });
  });

  it("making text editable keeps its copy as the placeholder", () => {
    const text: TemplateField = { ...base, type: "text", static: true, staticValue: "Now hiring" };
    // No sizing of its own, so it shrinks as member input.
    expect(fixedPatch(text, false)).toEqual({
      static: undefined,
      staticValue: undefined,
      textSizing: "shrink",
      placeholder: "Now hiring",
    });
    // The copy on the canvas wins over an older placeholder, such as the one
    // an import kept before the content was edited.
    expect(fixedPatch({ ...text, placeholder: "Role", textSizing: "free" }, false)).toEqual({
      static: undefined,
      staticValue: undefined,
      placeholder: "Now hiring",
    });
  });
});

describe("the Team fills in switch keeps the copy on the canvas", () => {
  const copy =
    "Schedule a month of posts without leaving the calendar, then publish them to every channel your team runs.";
  // A field the import opened to members: the designer's copy is its
  // placeholder and it has no fixed content.
  const member: TemplateField = {
    id: "body",
    label: "Body",
    fieldKey: "body",
    type: "multiline",
    x: 0,
    y: 0,
    width: 600,
    height: 200,
    placeholder: copy,
    textSizing: "shrink",
  };
  const flip = (f: TemplateField, fixed: boolean): TemplateField => ({
    ...f,
    ...fixedPatch(f, fixed),
  });

  it("paints the copy, never the field's name, once Team fills in is off", () => {
    const fixed = flip(member, true);
    expect(renderedText(fixed, undefined)).toBe(copy);
    expect(renderedText(fixed, undefined)).not.toBe(member.label);
  });

  it("carries all of the copy there and back, however long it is", () => {
    const back = flip(flip(member, true), false);
    expect(back.placeholder).toBe(copy);
    expect(renderedText(back, undefined)).toBe(copy);
  });

  it("carries the content as edited while Team fills in was off", () => {
    const edited = { ...flip(member, true), staticValue: "Plan the month in one view." };
    const back = flip(edited, false);
    expect(back.placeholder).toBe("Plan the month in one view.");
    expect(renderedText(back, undefined)).toBe("Plan the month in one view.");
  });

  it("keeps single-line copy the same way", () => {
    const line: TemplateField = { ...member, type: "text", placeholder: "Now hiring" };
    expect(renderedText(flip(line, true), undefined)).toBe("Now hiring");
    expect(renderedText(flip(flip(line, true), false), undefined)).toBe("Now hiring");
  });

  it("keeps a joined line's copy, joined as the canvas painted it", () => {
    const line: TemplateField = {
      ...member,
      type: "text",
      placeholder: undefined,
      joiner: " | ",
      entries: [
        { key: "title", label: "Title", placeholder: "Founder" },
        { key: "organization", label: "Organization" },
      ],
    };
    const painted = renderedText(line, undefined);
    expect(painted).toBe("Founder | Organization");
    const fixed = flip(line, true);
    expect(fixed.entries).toBeUndefined();
    expect(renderedText(fixed, undefined)).toBe(painted);
    expect(renderedText(flip(fixed, false), undefined)).toBe(painted);
  });
});

describe("image position", () => {
  it("reads an absent rect as the plain fit", () => {
    expect(imagePosition(undefined)).toEqual({ zoom: 100, x: 0, y: 0 });
  });

  it("zooms about the centre and keeps an imported crop's proportions", () => {
    const rect = { x: -0.1, y: 0, width: 1.2, height: 0.8 };
    const next = withImagePosition(rect, { zoom: 240 });
    expect(next.width).toBeCloseTo(2.4);
    expect(next.height).toBeCloseTo(1.6);
    expect(next.x + next.width / 2).toBeCloseTo(rect.x + rect.width / 2);
    expect(next.y + next.height / 2).toBeCloseTo(rect.y + rect.height / 2);
  });

  it("never zooms or moves past the span the renderer draws", () => {
    const tall = { x: 0, y: 0, width: 1, height: 2 };
    const zoomed = withImagePosition(tall, { zoom: 1000 });
    expect(Math.max(zoomed.width, zoomed.height)).toBeCloseTo(10);
    expect(withImagePosition(undefined, { x: -5000 }).x).toBe(-10);
  });

  it("moves the top-left corner in percent of the box", () => {
    expect(withImagePosition(undefined, { x: -25, y: 10 })).toEqual({
      x: -0.25,
      y: 0.1,
      width: 1,
      height: 1,
    });
  });
});

describe("fixedPatch on imported text", () => {
  const imported = {
    id: "t",
    fieldKey: "headline",
    label: "Headline",
    type: "text",
    x: 0,
    y: 0,
    width: 100,
    height: 40,
    static: true,
    staticValue: "Launch day",
    sourceNodeId: "1:2",
  } as const;

  it("makes imported text shrink once members fill it", () => {
    expect(fixedPatch(imported, false).textSizing).toBe("shrink");
  });

  it("still shrinks after a save, which drops the import's node id", () => {
    expect(fixedPatch({ ...imported, sourceNodeId: undefined }, false).textSizing).toBe("shrink");
  });

  it("leaves a chosen sizing, and images, as they are", () => {
    expect(fixedPatch({ ...imported, textSizing: "free" }, false).textSizing).toBeUndefined();
    expect(fixedPatch({ ...imported, type: "image" }, false).textSizing).toBeUndefined();
  });
});
