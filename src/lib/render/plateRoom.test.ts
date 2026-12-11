import { describe, expect, it } from "vitest";
import type { TemplateField } from "../types";
import type { Rect } from "./layout";
import { plateRoom, type PlacedElement } from "./plateRoom";

const CANVAS = { width: 1000, height: 1000 };

/** A pill drawn 100 to 300 across, in the row from 400 to 460, with 20px of
 * side padding. Held at its left edge unless `align` says otherwise. */
const pill = (over: Partial<TemplateField> = {}): TemplateField => ({
  id: "p",
  label: "Pill",
  fieldKey: "p",
  type: "text",
  x: 100,
  y: 400,
  width: 200,
  height: 60,
  plateColor: "#FFFFFF",
  platePaddingX: 20,
  platePaddingY: 10,
  ...over,
});

/** A plated paragraph 100 to 900 across and 400 to 600 down, with 30px of
 * padding above and below. Held at its middle unless `verticalAlign` says
 * otherwise. */
const paragraph = (over: Partial<TemplateField> = {}): TemplateField =>
  pill({ type: "multiline", width: 800, height: 200, platePaddingY: 30, ...over });

const at = (
  id: string,
  x: number,
  y: number,
  width: number,
  height: number,
  type: TemplateField["type"] = "image",
): PlacedElement => ({ id, type, rect: { x, y, width, height } });

const rectOf = (f: TemplateField): Rect => ({ x: f.x, y: f.y, width: f.width, height: f.height });

/** The room with the plate shown exactly as its box, at 20px. */
const room = (field: TemplateField, others: PlacedElement[] = [], shown: Rect = rectOf(field)) =>
  plateRoom(field, 20, shown, others, CANVAS);

/** A plate shown well inside its box gets no slack past the box, so these
 * read the span alone. */
const span = (field: TemplateField, others: PlacedElement[] = [], canvas = CANVAS) => {
  const box = rectOf(field);
  const horizontal = field.type !== "multiline";
  const inside = horizontal
    ? { ...box, x: box.x + 40, width: box.width - 80 }
    : { ...box, y: box.y + 40, height: box.height - 80 };
  return plateRoom(field, 20, inside, others, canvas);
};

describe("a pill held at its left edge", () => {
  it("runs to the next element in its row, less a gap as wide as its padding", () => {
    // The logo starts at 600: 600 - 20 of gap - 100.
    expect(span(pill(), [at("logo", 600, 400, 100, 60)])).toBe(480);
    // The nearer of two decides.
    expect(span(pill(), [at("logo", 600, 400, 100, 60), at("tag", 500, 410, 60, 40)])).toBe(380);
  });

  it("keeps the margin it already keeps when nothing is in its way", () => {
    // 100 from the left, so 100 from the right: 100 to 900.
    expect(span(pill())).toBe(800);
  });

  it("is not stopped by what is outside its row", () => {
    // Below the row, and above it.
    expect(span(pill(), [at("below", 600, 460, 100, 60), at("above", 600, 340, 100, 60)])).toBe(
      800,
    );
    // One pixel into the row is in its way.
    expect(span(pill(), [at("below", 600, 459, 100, 60)])).toBe(480);
    expect(span(pill(), [at("above", 600, 341, 100, 60)])).toBe(480);
  });

  it("is not stopped by what it sits on, or by what is behind the edge it holds", () => {
    // A panel that spans the whole pill is under it, and so is artwork that
    // overlaps its box from either side.
    expect(span(pill(), [at("panel", 50, 380, 900, 100, "shape")])).toBe(800);
    expect(span(pill(), [at("art", 250, 400, 150, 60)])).toBe(800);
    expect(span(pill(), [at("art", 40, 400, 150, 60)])).toBe(800);
    const held = pill({ x: 700, align: "right" });
    expect(span(held, [at("art", 600, 400, 150, 60)])).toBe(800);
    // Something to its left is not on the side it grows toward.
    expect(span(pill(), [at("mark", 20, 400, 60, 60)])).toBe(800);
  });

  it("leaves itself out of what is in its way", () => {
    const self = at("p", 100, 400, 200, 60, "text");
    expect(span(pill(), [self, at("logo", 600, 400, 100, 60)])).toBe(480);
  });
});

describe("a pill held at its right edge", () => {
  const held = pill({ x: 700, align: "right" });

  it("mirrors the left: the margin it keeps, or the element before it", () => {
    // 100 from the right, so 100 from the left: 100 to 900.
    expect(span(held)).toBe(800);
    // A mark ends at 400: 900 - (400 + 20 of gap).
    expect(span(held, [at("mark", 300, 400, 100, 60)])).toBe(480);
    // What comes after it is not on the side it grows toward.
    expect(span(held, [at("after", 920, 400, 60, 60)])).toBe(800);
  });
});

describe("a centred pill", () => {
  const centred = pill({ x: 450, width: 100, align: "center" });

  it("has nothing to go by alone, and keeps its own width", () => {
    expect(span(centred)).toBe(100);
  });

  it("grows both ways to the margin the other content keeps", () => {
    // A headline keeps 100 from each edge: 100 to 900.
    expect(span(centred, [at("headline", 100, 100, 800, 200, "multiline")])).toBe(800);
    // The narrowest margin any content keeps is the one.
    expect(
      span(centred, [
        at("headline", 100, 100, 800, 200, "multiline"),
        at("photo", 60, 600, 300, 300),
      ]),
    ).toBe(880);
  });

  it("stops both ways at whichever side is nearer", () => {
    // A tag starts 70 right of it: 620 - 20 of gap is 100 from the centre.
    const others = [at("headline", 100, 100, 800, 200, "multiline"), at("tag", 620, 400, 80, 60)];
    expect(span(centred, others)).toBe(200);
    // And one that ends 70 left of it.
    expect(
      span(centred, [at("headline", 100, 100, 800, 200, "multiline"), at("tag", 300, 400, 80, 60)]),
    ).toBe(200);
  });

  it("reads no margin from a shape, or from content that runs to the edge", () => {
    expect(span(centred, [at("panel", 40, 100, 920, 200, "shape")])).toBe(100);
    expect(span(centred, [at("photo", 0, 100, 1000, 200)])).toBe(100);
    expect(span(centred, [at("photo", 0, 100, 600, 200)])).toBe(100);
  });
});

describe("what always counts as room", () => {
  it("counts the box it was drawn in", () => {
    // A tag 10px past the box leaves a span of 190; the box is 200.
    expect(span(pill(), [at("tag", 310, 400, 60, 60)])).toBe(200);
  });

  it("counts the plate as the template shows it, past its box", () => {
    // The plate shows 230 wide in a 200px box. The tag at 340 leaves a span
    // of 220 and 10px of air, so half of that is slack.
    const shown = { x: 100, y: 400, width: 230, height: 60 };
    expect(room(pill(), [at("tag", 340, 400, 60, 60)], shown)).toBe(235);
    // The air is counted from where the plate shows, not from its box: a
    // tag 4px past the plate leaves 2 of slack.
    expect(room(pill(), [at("tag", 334, 400, 60, 60)], shown)).toBe(232);
    // The same for a plate held at its right edge, reaching left of its box.
    const held = pill({ x: 700, align: "right" });
    const reaching = { x: 670, y: 400, width: 230, height: 60 };
    expect(room(held, [at("tag", 606, 400, 60, 60)], reaching)).toBe(232);
  });

  it("adds a quarter of the font size as slack", () => {
    const centred = pill({ x: 450, width: 100, align: "center" });
    expect(plateRoom(centred, 20, rectOf(centred), [], CANVAS)).toBe(105);
    expect(plateRoom(centred, 40, rectOf(centred), [], CANVAS)).toBe(110);
  });

  it("never takes more slack than half the space to the nearest element", () => {
    const centred = pill({ x: 450, width: 100, align: "center" });
    // 6px to the tag after it: 3 of slack. 4px to the one before it: 2.
    expect(room(centred, [at("tag", 556, 400, 60, 60)])).toBe(103);
    expect(room(centred, [at("tag", 386, 400, 60, 60)])).toBe(102);
    // Touching, there is none, on either side.
    expect(room(centred, [at("tag", 550, 400, 60, 60)])).toBe(100);
    expect(room(centred, [at("tag", 390, 400, 60, 60)])).toBe(100);
  });

  it("takes no slack at the canvas edge", () => {
    const edge = pill({ x: 0, width: 100, align: "center" });
    expect(room(edge)).toBe(100);
    const far = pill({ x: 900, width: 100, align: "center" });
    expect(room(far)).toBe(100);
    // Three pixels in, half of that.
    const near = pill({ x: 3, width: 100, align: "center" });
    expect(room(near)).toBe(101.5);
  });

  it("goes by the plate as it shows, not its box, for what is in its row", () => {
    // The box is 60 tall and the plate paints 80, ten above and below it.
    // A mark just under the box is in the plate's way.
    const shown = { x: 100, y: 390, width: 200, height: 80 };
    const under = at("mark", 600, 465, 100, 40);
    expect(room(pill(), [under], shown)).toBe(480);
    expect(room(pill(), [under])).toBe(800);
  });
});

describe("a plated paragraph", () => {
  it("held at its top, grows down to the next element less its padding, or its margin", () => {
    const top = paragraph({ verticalAlign: "top", y: 100 });
    // A name starts at 520: 520 - 30 of gap - 100.
    expect(span(top, [at("name", 100, 520, 800, 40, "text")])).toBe(390);
    // 100 from the top, so 100 from the bottom: 100 to 900.
    expect(span(top)).toBe(800);
    // The margin it keeps is the nearer stop here: 400 down, so no further
    // than 600, where it already ends.
    const mid = paragraph({ verticalAlign: "top" });
    expect(span(mid, [at("name", 100, 720, 800, 40, "text")])).toBe(200);
  });

  it("held at its bottom, grows up", () => {
    const bottom = paragraph({ verticalAlign: "bottom", y: 700 });
    // A headline ends at 280: 900 - (280 + 30 of gap).
    expect(span(bottom, [at("headline", 100, 80, 800, 200, "multiline")])).toBe(590);
    expect(span(bottom)).toBe(800);
  });

  it("held at its middle, grows both ways to the nearer side", () => {
    // A headline ends at 300 and a name starts at 720, around a middle at
    // 500: 170 up to 330, 190 down to 690.
    const others = [
      at("headline", 100, 100, 800, 200, "multiline"),
      at("name", 100, 720, 800, 40, "text"),
    ];
    expect(span(paragraph(), others)).toBe(340);
  });

  it("is measured down the canvas, as a pill is across it", () => {
    const tall = { width: 1000, height: 2000 };
    // 100 from the top of 2000, so 100 from the bottom.
    expect(span(paragraph({ verticalAlign: "top", y: 100 }), [], tall)).toBe(1800);
    expect(span(pill(), [], tall)).toBe(800);
    const wide = { width: 2000, height: 1000 };
    expect(span(paragraph({ verticalAlign: "top", y: 100 }), [], wide)).toBe(800);
    expect(span(pill(), [], wide)).toBe(1800);
  });

  it("is only stopped by what overlaps its width", () => {
    const top = paragraph({ verticalAlign: "top", y: 100 });
    expect(span(top, [at("side", 920, 400, 60, 60)])).toBe(800);
    expect(span(top, [at("under", 880, 400, 60, 60)])).toBe(270);
  });
});

describe("the field as it is stored", () => {
  it("uses the plate's default paddings when none are set", () => {
    // 24 across and 12 down.
    const bare = pill({ platePaddingX: undefined, platePaddingY: undefined });
    expect(span(bare, [at("logo", 600, 400, 100, 60)])).toBe(476);
    const para = paragraph({
      verticalAlign: "top",
      y: 100,
      platePaddingX: undefined,
      platePaddingY: undefined,
    });
    expect(span(para, [at("name", 100, 520, 800, 40, "text")])).toBe(408);
  });

  it("reads a centre-anchored field from its top left", () => {
    const anchored = pill({ anchor: "center", x: 200, y: 430 });
    const shown = { x: 140, y: 400, width: 120, height: 60 };
    expect(plateRoom(anchored, 20, shown, [at("logo", 600, 400, 100, 60)], CANVAS)).toBe(480);
  });

  it("takes its box as the plate when no layout shows it", () => {
    const centred = pill({ x: 450, width: 100, align: "center" });
    expect(plateRoom(centred, 20, undefined, [], CANVAS)).toBe(105);
  });
});
