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

/** The room of a plate that shows exactly as its box, the way an imported
 * pill does, at 20px (so its slack is 5 at most). */
const room = (field: TemplateField, others: PlacedElement[] = [], canvas = CANVAS) =>
  plateRoom(field, 20, rectOf(field), others, canvas);

/** The room of a plate that shows as `shown`, in a box that differs. */
const roomAs = (field: TemplateField, shown: Rect, others: PlacedElement[] = []) =>
  plateRoom(field, 20, shown, others, CANVAS);

describe("a pill held at its left edge", () => {
  it("runs to the next element in its row, less a gap as wide as its padding", () => {
    // The logo starts at 600: 600 - 20 of gap - 100.
    expect(room(pill(), [at("logo", 600, 400, 100, 60)])).toBe(480);
    // The nearer of two decides.
    expect(room(pill(), [at("logo", 600, 400, 100, 60), at("tag", 500, 410, 60, 40)])).toBe(380);
  });

  it("keeps the margin it already keeps when nothing is in its way", () => {
    // 100 from the left, so 100 from the right: 100 to 900.
    expect(room(pill())).toBe(800);
  });

  it("is not stopped by what is outside its row", () => {
    // Below the row, and above it.
    expect(room(pill(), [at("below", 600, 460, 100, 60), at("above", 600, 340, 100, 60)])).toBe(
      800,
    );
    // One pixel into the row is in its way, and so is a sliver.
    expect(room(pill(), [at("below", 600, 459, 100, 60)])).toBe(480);
    expect(room(pill(), [at("above", 600, 341, 100, 60)])).toBe(480);
    expect(room(pill(), [at("below", 600, 459.6, 100, 60)])).toBe(480);
    expect(room(pill(), [at("above", 600, 340.4, 100, 60)])).toBe(480);
  });

  it("is not stopped by what it sits on, or by what is behind the edge it holds", () => {
    // A panel that spans the whole pill is under it, and so is artwork that
    // overlaps it from either side.
    expect(room(pill(), [at("panel", 50, 380, 900, 100, "shape")])).toBe(800);
    expect(room(pill(), [at("art", 250, 400, 150, 60)])).toBe(800);
    expect(room(pill(), [at("art", 40, 400, 150, 60)])).toBe(800);
    // Something to its left is not on the side it grows toward.
    expect(room(pill(), [at("mark", 20, 400, 60, 60)])).toBe(800);
  });

  it("leaves itself out of what is in its way", () => {
    const self = at("p", 100, 400, 200, 60, "text");
    expect(room(pill(), [self, at("logo", 600, 400, 100, 60)])).toBe(480);
  });

  it("stops at what is set flush against it, or a pixel or two into it", () => {
    // The builder snaps to the plate as it shows and commits whole pixels,
    // so a logo set flush lands up to half a pixel into the plate, and one
    // set by hand a pixel or two. It is beside the plate, which has its
    // own 200 and no slack.
    expect(room(pill(), [at("logo", 300, 400, 100, 60)])).toBe(200);
    expect(room(pill(), [at("logo", 299.6, 400, 100, 60)])).toBe(200);
    expect(room(pill(), [at("logo", 298.7, 400, 100, 60)])).toBe(200);
    expect(room(pill(), [at("logo", 298, 400, 100, 60)])).toBe(200);
    // Further in than two pixels, it is under the plate.
    expect(room(pill(), [at("art", 297.9, 400, 100, 60)])).toBe(800);
    // Held right, the same on the other side.
    const held = pill({ x: 700, align: "right" });
    expect(room(held, [at("mark", 600, 400, 100.4, 60)])).toBe(200);
    expect(room(held, [at("mark", 600, 400, 102, 60)])).toBe(200);
    expect(room(held, [at("art", 600, 400, 102.1, 60)])).toBe(800);
    // And a hair of rounding where two edges meet.
    expect(room(held, [at("mark", 600, 400, 100 + 1e-9, 60)])).toBe(200);
    expect(room(pill(), [at("logo", 300 - 1e-9, 400, 100, 60)])).toBe(200);
  });
});

describe("a pill held at its right edge", () => {
  const held = pill({ x: 700, align: "right" });

  it("mirrors the left: the margin it keeps, or the element before it", () => {
    // 100 from the right, so 100 from the left: 100 to 900.
    expect(room(held)).toBe(800);
    // A mark ends at 400: 900 - (400 + 20 of gap).
    expect(room(held, [at("mark", 300, 400, 100, 60)])).toBe(480);
    // What comes after it is not on the side it grows toward, and artwork
    // that overlaps it is under it.
    expect(room(held, [at("after", 920, 400, 60, 60)])).toBe(800);
    expect(room(held, [at("art", 600, 400, 150, 60)])).toBe(800);
  });
});

describe("a centred pill", () => {
  const centred = pill({ x: 450, width: 100, align: "center" });

  it("has nothing to go by alone: its own width, and its slack", () => {
    expect(room(centred)).toBe(105);
  });

  it("grows both ways to the margin the other content keeps", () => {
    // A headline keeps 100 from each edge: 100 to 900.
    expect(room(centred, [at("headline", 100, 100, 800, 200, "multiline")])).toBe(800);
    // The narrowest margin any content keeps is the one.
    expect(
      room(centred, [
        at("headline", 100, 100, 800, 200, "multiline"),
        at("photo", 60, 600, 300, 300),
      ]),
    ).toBe(880);
  });

  it("stops both ways at whichever side is nearer", () => {
    // A tag starts 70 right of it: 620 - 20 of gap is 100 from the centre.
    const others = [at("headline", 100, 100, 800, 200, "multiline"), at("tag", 620, 400, 80, 60)];
    expect(room(centred, others)).toBe(200);
    // And one that ends 70 left of it.
    expect(
      room(centred, [at("headline", 100, 100, 800, 200, "multiline"), at("tag", 300, 400, 80, 60)]),
    ).toBe(200);
  });

  it("reads no margin from a shape, or from content that runs to the edge", () => {
    expect(room(centred, [at("panel", 40, 100, 920, 200, "shape")])).toBe(105);
    expect(room(centred, [at("photo", 0, 100, 1000, 200)])).toBe(105);
    expect(room(centred, [at("photo", 0, 100, 600, 200)])).toBe(105);
    // Within half a pixel of an edge is at the edge: boxes land on
    // fractions.
    expect(room(centred, [at("photo", 0.3, 100, 600, 200)])).toBe(105);
    expect(room(centred, [at("photo", 400, 100, 599.7, 200)])).toBe(105);
  });
});

describe("the plate as the template shows it", () => {
  const centred = pill({ x: 450, width: 100, align: "center" });

  it("always fits, with a quarter of the font size as slack", () => {
    expect(plateRoom(centred, 20, rectOf(centred), [], CANVAS)).toBe(105);
    expect(plateRoom(centred, 40, rectOf(centred), [], CANVAS)).toBe(110);
  });

  it("never takes more slack than half the space to the nearest element", () => {
    // 6px to the tag after it: 3 of slack. 4px to the one before it: 2.
    expect(room(centred, [at("tag", 556, 400, 60, 60)])).toBe(103);
    expect(room(centred, [at("tag", 386, 400, 60, 60)])).toBe(102);
    // Touching, there is none, on either side.
    expect(room(centred, [at("tag", 550, 400, 60, 60)])).toBe(100);
    expect(room(centred, [at("tag", 390, 400, 60, 60)])).toBe(100);
  });

  it("takes no slack at the canvas edge", () => {
    expect(room(pill({ x: 0, width: 100, align: "center" }))).toBe(100);
    expect(room(pill({ x: 900, width: 100, align: "center" }))).toBe(100);
    // Three pixels in, half of that.
    expect(room(pill({ x: 3, width: 100, align: "center" }))).toBe(101.5);
  });

  it("decides what is in its row, not its box", () => {
    // The box is 60 tall and the plate paints 80, ten above and below it.
    // A mark just under the box is in the plate's way.
    const tall = { x: 100, y: 390, width: 200, height: 80 };
    const under = at("mark", 600, 465, 100, 40);
    expect(roomAs(pill(), tall, [under])).toBe(480);
    expect(room(pill(), [under])).toBe(800);
  });
});

describe("a plate that shows wider than its box, as a new design's does", () => {
  // The box was drawn 100 to 300 around the copy; the plate shows to 330.
  const shown = { x: 100, y: 400, width: 230, height: 60 };

  it("counts the plate as shown, and the air from where it shows", () => {
    // A tag at 340 leaves a lane of 220 and 10px of air: 5 of slack.
    expect(roomAs(pill(), shown, [at("tag", 340, 400, 60, 60)])).toBe(235);
    // 4px of air: 2 of slack.
    expect(roomAs(pill(), shown, [at("tag", 334, 400, 60, 60)])).toBe(232);
    // The same for a plate held at its right edge, reaching left of its box.
    const held = pill({ x: 700, align: "right" });
    const reaching = { x: 670, y: 400, width: 230, height: 60 };
    expect(roomAs(held, reaching, [at("tag", 606, 400, 60, 60)])).toBe(232);
  });

  it("grows no further over what it already reaches past its box", () => {
    // A tag at 310 starts past the box and under the plate as shown.
    expect(roomAs(pill(), shown, [at("tag", 310, 400, 60, 60)])).toBe(230);
    // The same held right: the plate shows from 670, its box starts at
    // 700, and a tag ends at 690.
    const held = pill({ x: 700, align: "right" });
    const reaching = { x: 670, y: 400, width: 230, height: 60 };
    expect(roomAs(held, reaching, [at("tag", 630, 400, 60, 60)])).toBe(230);
    // With nothing there it has the margin it keeps.
    expect(roomAs(pill(), shown)).toBe(800);
  });
});

describe("a pill whose box is wider than its plate, as one made in the builder is", () => {
  // A text element 480 wide given a plate: the box runs 100 to 580 and the
  // plate shows 100 to 270. Nobody sees the box.
  const wide = pill({ width: 480 });
  const plate = { x: 100, y: 400, width: 170, height: 60 };

  it("is stopped by a neighbour set beside the plate, inside its box", () => {
    // 12px past the plate: no room but the plate and its slack.
    expect(roomAs(wide, plate, [at("next", 282, 400, 170, 60, "text")])).toBe(175);
    // 130px past it: to the neighbour, less the gap.
    expect(roomAs(wide, plate, [at("next", 400, 400, 170, 60, "text")])).toBe(280);
  });

  it("has its lane when nothing is in its way, or when what is lies past its box", () => {
    expect(roomAs(wide, plate)).toBe(800);
    expect(roomAs(wide, plate, [at("logo", 700, 400, 100, 60)])).toBe(580);
  });

  it("stops its box the same gap short of what is set just past it", () => {
    // A logo 10px past the box, which runs to 580: the box is not a line
    // anyone sees, so the plate keeps its gap from the logo there too.
    expect(roomAs(wide, plate, [at("logo", 590, 400, 100, 60)])).toBe(470);
    // Held right, a mark ending 10px before the box, which runs 420 to 900.
    const held = pill({ x: 420, width: 480, align: "right" });
    const short = { x: 730, y: 400, width: 170, height: 60 };
    expect(roomAs(held, short, [at("mark", 350, 400, 60, 60)])).toBe(470);
  });

  // The builder's Pill tile: centred in a 220px box, 100 to 320.
  const tile = pill({ width: 220, align: "center" });
  const label = { x: 125, y: 400, width: 170, height: 60 };

  it("may fill its box where nothing is in its way", () => {
    // On its own margin the lane is the plate itself, 170. The box is 220.
    expect(roomAs(tile, label)).toBe(220);
    // A mark 5px past the box on either side stops it a gap short: 305
    // on the right, 115 on the left, around a centre at 210.
    expect(roomAs(tile, label, [at("mark", 325, 400, 60, 60)])).toBe(190);
    expect(roomAs(tile, label, [at("mark", 35, 400, 60, 60)])).toBe(190);
    // Held right, 380 from the right edge, so no further left than 380: a
    // lane of 240. The box, 300 to 620, is 320.
    const held = pill({ x: 300, width: 320, align: "right" });
    const short = { x: 450, y: 400, width: 170, height: 60 };
    expect(roomAs(held, short)).toBe(320);
  });

  it("never fills its box over what is set beside the plate", () => {
    // A second pill 12px on, inside the first one's box, and one 12px
    // before it.
    expect(roomAs(tile, label, [at("next", 307, 400, 170, 60, "text")])).toBe(175);
    expect(roomAs(tile, label, [at("prev", 13, 400, 100, 60, "text")])).toBe(175);
    // Held right with a mark ending at 400, inside the box: the box is cut
    // to the mark less the gap, 420 to 620.
    const held = pill({ x: 300, width: 320, align: "right" });
    const short = { x: 450, y: 400, width: 170, height: 60 };
    expect(roomAs(held, short, [at("mark", 340, 400, 60, 60)])).toBe(200);
  });
});

describe("a box that runs off the canvas", () => {
  it("never counts as room past the canvas edge", () => {
    // The Pill tile set near the left edge: the plate shows 5 to 115 and
    // its box runs 50 off the canvas. It may fill the box only from 0.
    const tile = pill({ x: -50, width: 220, align: "center" });
    expect(roomAs(tile, { x: 5, y: 400, width: 110, height: 60 })).toBe(120);
    // A text element with a plate, 700 in: its 480 would run 180 off the
    // right edge, so the box counts to the edge and no further.
    const text = pill({ x: 700, width: 480 });
    expect(roomAs(text, { x: 700, y: 400, width: 170, height: 60 })).toBe(300);
    // Held right, the same off the left edge.
    const held = pill({ x: -180, width: 480, align: "right" });
    expect(roomAs(held, { x: 130, y: 400, width: 170, height: 60 })).toBe(300);
    // And a paragraph off the bottom.
    const para = paragraph({ verticalAlign: "top", y: 800, height: 400 });
    expect(roomAs(para, { x: 100, y: 800, width: 800, height: 150 })).toBe(200);
  });

  it("leaves a plate that shows off the canvas the room it shows in", () => {
    // Bleeding 20 off the left edge as designed, centred: its own 200.
    expect(room(pill({ x: -20, align: "center" }))).toBe(200);
    expect(room(pill({ x: 820, align: "center" }))).toBe(200);
  });
});

describe("a plated paragraph", () => {
  it("held at its top, grows down to the next element less its padding, or its margin", () => {
    const top = paragraph({ verticalAlign: "top", y: 100 });
    // A name starts at 520: 520 - 30 of gap - 100.
    expect(room(top, [at("name", 100, 520, 800, 40, "text")])).toBe(390);
    // 100 from the top, so 100 from the bottom: 100 to 900.
    expect(room(top)).toBe(800);
    // The margin it keeps is the nearer stop here: 400 down, so no further
    // than 600, where it already ends. Its slack is all it has.
    const mid = paragraph({ verticalAlign: "top" });
    expect(room(mid, [at("name", 100, 720, 800, 40, "text")])).toBe(205);
  });

  it("held at its bottom, grows up", () => {
    const bottom = paragraph({ verticalAlign: "bottom", y: 700 });
    // A headline ends at 280: 900 - (280 + 30 of gap).
    expect(room(bottom, [at("headline", 100, 80, 800, 200, "multiline")])).toBe(590);
    expect(room(bottom)).toBe(800);
  });

  it("held at its middle, grows both ways to the nearer side", () => {
    // A headline ends at 300 and a name starts at 720, around a middle at
    // 500: 170 up to 330, 190 down to 690.
    const others = [
      at("headline", 100, 100, 800, 200, "multiline"),
      at("name", 100, 720, 800, 40, "text"),
    ];
    expect(room(paragraph(), others)).toBe(340);
  });

  it("is measured down the canvas, as a pill is across it", () => {
    const tall = { width: 1000, height: 2000 };
    // 100 from the top of 2000, so 100 from the bottom.
    expect(room(paragraph({ verticalAlign: "top", y: 100 }), [], tall)).toBe(1800);
    expect(room(pill(), [], tall)).toBe(800);
    const wide = { width: 2000, height: 1000 };
    expect(room(paragraph({ verticalAlign: "top", y: 100 }), [], wide)).toBe(800);
    expect(room(pill(), [], wide)).toBe(1800);
  });

  it("is only stopped by what overlaps its width", () => {
    const top = paragraph({ verticalAlign: "top", y: 100 });
    expect(room(top, [at("side", 920, 400, 60, 60)])).toBe(800);
    expect(room(top, [at("under", 880, 400, 60, 60)])).toBe(270);
  });

  it("drawn taller than it shows, is stopped by what sits under the plate", () => {
    // A text box 400 to 700 given a plate: two lines show, 475 to 625.
    const drawn = paragraph({ height: 300 });
    const lines = { x: 100, y: 475, width: 800, height: 150 };
    // Alone, the box is its room.
    expect(roomAs(drawn, lines)).toBe(300);
    // A name 20px under the plate, inside the box: the plate and its slack.
    expect(roomAs(drawn, lines, [at("name", 100, 645, 800, 40, "text")])).toBe(155);
  });
});

describe("the field as it is stored", () => {
  it("uses the plate's default paddings when none are set", () => {
    // 24 across and 12 down.
    const bare = pill({ platePaddingX: undefined, platePaddingY: undefined });
    expect(room(bare, [at("logo", 600, 400, 100, 60)])).toBe(476);
    const para = paragraph({
      verticalAlign: "top",
      y: 100,
      platePaddingX: undefined,
      platePaddingY: undefined,
    });
    expect(room(para, [at("name", 100, 520, 800, 40, "text")])).toBe(408);
  });

  it("takes its box as the plate when no layout shows it, read from its top left", () => {
    const centred = pill({ x: 450, width: 100, align: "center" });
    expect(plateRoom(centred, 20, undefined, [], CANVAS)).toBe(105);
    // A centre-anchored field stores its middle: 200, 430 is 100 to 300.
    const anchored = pill({ anchor: "center", x: 200, y: 430 });
    expect(plateRoom(anchored, 20, undefined, [at("logo", 600, 400, 100, 60)], CANVAS)).toBe(480);
    // And its box, 100 to 320, still counts where nothing is in its way.
    const tile = pill({ anchor: "center", x: 210, y: 430, width: 220, align: "center" });
    expect(roomAs(tile, { x: 125, y: 400, width: 170, height: 60 })).toBe(220);
  });

  it("keeps no negative margin for a plate that starts or ends off the canvas", () => {
    // Held left from 20 before the canvas: it may run to the far edge.
    expect(room(pill({ x: -20 }))).toBe(1020);
    // Held right and ending 40 past it: it may run to the near edge.
    expect(room(pill({ x: 840, align: "right" }))).toBe(1040);
  });
});
