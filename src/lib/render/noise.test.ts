import { inflateSync } from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import {
  NOISE_TILE_CELLS,
  isCoarseGrain,
  mulberry32,
  noiseImage,
  noiseLayerCss,
  noisePatternTile,
  noiseTile,
  noiseTileDataUrl,
  noiseTileKey,
  type NoiseLayer,
} from "./noise";
import { alphaPngDataUrl } from "./png";

vi.mock("./png", async (importOriginal) => {
  const real = await importOriginal<typeof import("./png")>();
  return { ...real, alphaPngDataUrl: vi.fn(real.alphaPngDataUrl) };
});

const alphas = (data: Uint8ClampedArray) => data.filter((_, i) => i % 4 === 3);

/** A grain PNG: its size, and each px's RGBA. */
function decoded(url: string) {
  const png = Buffer.from(url.slice(url.indexOf(",") + 1), "base64");
  const width = png.readUInt32BE(16);
  const parts: Record<string, Buffer> = {};
  for (let o = 8; o < png.length; o += 12 + png.readUInt32BE(o)) {
    const name = png.toString("latin1", o + 4, o + 8);
    parts[name] = png.subarray(o + 8, o + 8 + png.readUInt32BE(o));
  }
  const raw = inflateSync(parts.IDAT);
  const px = (x: number, y: number) => {
    const i = raw[y * (1 + width) + 1 + x];
    return [...parts.PLTE.subarray(i * 3, i * 3 + 3), parts.tRNS[i]];
  };
  return { width, height: png.readUInt32BE(20), px };
}

/** The tile one layer is painted with: its px a side, how large it is drawn,
 * and each px's RGBA. */
function tileOf(layer: NoiseLayer) {
  const css = noiseLayerCss([layer])!;
  const { width, px } = decoded(String(css.backgroundImage).slice(0, -2));
  return { side: width, drawn: parseFloat(String(css.backgroundSize)), px };
}

describe("mulberry32", () => {
  it("repeats exactly for a seed and differs between seeds", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    const c = mulberry32(43);
    const first = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(first);
    expect([c(), c(), c()]).not.toEqual(first);
    for (const v of first) expect(v >= 0 && v < 1).toBe(true);
  });
});

describe("noiseTile", () => {
  const spec = { color: "#FFFFFF1A", density: 1, seed: 7 };

  it("is identical run to run, so an export never changes", () => {
    expect(noiseTile(spec).data).toEqual(noiseTile(spec).data);
    expect(noiseTile({ ...spec, seed: 8 }).data).not.toEqual(noiseTile(spec).data);
  });

  it("paints grains of the color, up to the color's alpha", () => {
    const { width, height, data } = noiseTile(spec);
    expect([width, height]).toEqual([NOISE_TILE_CELLS, NOISE_TILE_CELLS]);
    for (let i = 0; i < data.length; i += 4) {
      expect([data[i], data[i + 1], data[i + 2]]).toEqual([255, 255, 255]);
      expect(data[i + 3]).toBeLessThanOrEqual(0x1a);
    }
  });

  it("averages to alpha x density / 2, the lift Phase 0 measured", () => {
    for (const density of [1, 0.5]) {
      const a = alphas(noiseTile({ color: "#000000C8", density, seed: 3 }).data);
      const mean = a.reduce((s, v) => s + v, 0) / a.length;
      expect(mean).toBeCloseTo((200 * density) / 2, -0.5); // within about 1.5
    }
  });

  it("lights fewer of the same cells at a lower density", () => {
    const full = alphas(noiseTile({ ...spec, density: 1 }).data);
    const half = alphas(noiseTile({ ...spec, density: 0.5 }).data);
    const lit = half.filter((v) => v > 0).length / half.length;
    expect(lit).toBeGreaterThan(0.45);
    expect(lit).toBeLessThan(0.55);
    half.forEach((v, i) => {
      if (v > 0) expect(v).toBe(full[i]);
    });
  });

  it("treats an opaque six-digit color as full strength", () => {
    const a = alphas(noiseTile({ color: "#000000", density: 1, seed: 1 }).data);
    expect(Math.max(...a)).toBeGreaterThan(240);
  });
});

describe("noiseTileKey", () => {
  it("names a tile by everything that changes its pixels", () => {
    expect(noiseTileKey({ color: "#FFFFFF1A", density: 1, seed: 7 })).toBe(
      noiseTileKey({ color: "#ffffff1a", density: 1, seed: 7 }),
    );
    expect(noiseTileKey({ color: "#FFFFFF1A", density: 1 })).not.toBe(
      noiseTileKey({ color: "#FFFFFF1A", density: 0.5 }),
    );
  });
});

describe("noiseLayerCss", () => {
  it("paints each layer's tile at size px per grain, top layer first", () => {
    const fine = { color: "#FFFFFF1A", density: 1, size: 0.5, seed: 1 };
    const coarse = { color: "#00000033", density: 0.5, size: 2, seed: 2 };
    const css = noiseLayerCss([fine, coarse])!;
    const alone = (layer: typeof fine) => noiseLayerCss([layer])!.backgroundImage;
    expect(alone(fine)).not.toBe(alone(coarse));
    expect(css.backgroundImage).toBe(`${alone(coarse)}, ${alone(fine)}`);
    // The fine one gets a whole px a grain, the finest an export has.
    expect(css.backgroundSize).toBe(`${NOISE_TILE_CELLS * 2}px, ${NOISE_TILE_CELLS}px`);
    expect(css.imageRendering).toBe("pixelated");
  });

  it("is undefined with no layers, so the element takes today's path", () => {
    expect(noiseLayerCss([])).toBeUndefined();
  });

  it("encodes a tile once and reuses it", () => {
    const spec = { color: "#FFFFFF1A", density: 1, seed: 9 };
    expect(noiseTileDataUrl(spec)).toBe(noiseTileDataUrl({ ...spec }));
  });
});

// Safari's export smooths a tile it has to both scale and repeat.
describe("the tile noiseLayerCss paints", () => {
  const spec = { color: "#17FF7E99", density: 0.9, seed: 3 };
  const { data } = noiseTile(spec);
  const grain = (cell: number) => [...data.subarray(cell * 4, cell * 4 + 4)].join();

  const at = (tile: ReturnType<typeof tileOf>, x: number, y: number) => tile.px(x, y).join();

  const ANYWHERE = [1, 1.5, 2, 2.22, 2.5, 3];
  const ON_TEXT = [5, 8, 12.5, 16];

  it.each([...ANYWHERE, ...ON_TEXT])(
    "leaves nothing to scale at %d px a grain, in an image WebKit decodes at once",
    (size) => {
      const { side, drawn } = tileOf({ ...spec, size });
      expect(side).toBe(drawn);
      expect(side * side * 4).toBeLessThanOrEqual(500 * 1024);
      // Whole cells, each `size` px, or the tile would not repeat evenly.
      const cells = side / size;
      expect(Math.abs(cells - Math.round(cells)) * size).toBeLessThanOrEqual(0.5);
    },
  );

  it.each(ANYWHERE)("repeats about as late as all its cells do, at %d px a grain", (size) => {
    expect(tileOf({ ...spec, size }).drawn).toBeGreaterThan(NOISE_TILE_CELLS * size * 0.9);
  });

  it.each([1, 2, 3, 5, 16])("holds the tile's own grains from its corner, %d px each", (size) => {
    const tile = tileOf({ ...spec, size });
    let wrong = 0;
    for (let y = 0; y < tile.side; y++) {
      for (let x = 0; x < tile.side; x++) {
        const cell = Math.floor(y / size) * NOISE_TILE_CELLS + Math.floor(x / size);
        if (at(tile, x, y) !== grain(cell)) wrong++;
      }
    }
    expect(wrong).toBe(0);
  });

  it("gives a px on the line between two grains to the first", () => {
    const tile = tileOf({ ...spec, size: 1.5 });
    const row = Array.from({ length: 6 }, (_, x) => at(tile, x, 0));
    expect(row).toEqual([0, 0, 1, 2, 2, 3].map(grain));
  });

  it.each([{ color: "#FF2E6399" }, { density: 0.5 }, { seed: 4 }])(
    "is its own for grain that differs in %o",
    (over) => {
      const tile = (o = {}) => noiseLayerCss([{ ...spec, ...o, size: 2 }])!.backgroundImage;
      expect(tile(over)).not.toBe(tile());
    },
  );

  it("is its own for each size, even two that come to as many px", () => {
    const [fine, coarse] = [2.72, 3].map((size) => noiseLayerCss([{ ...spec, size }])!);
    expect(fine.backgroundSize).toBe(coarse.backgroundSize);
    expect(fine.backgroundImage).not.toBe(coarse.backgroundImage);
  });

  it("is the plain one over 16 px a grain", () => {
    const css = noiseLayerCss([{ ...spec, size: 17 }])!;
    expect(css.backgroundImage).toBe(`url("${noiseTileDataUrl(spec)}")`);
    expect(css.backgroundSize).toBe(`${NOISE_TILE_CELLS * 17}px`);
  });
});

// A browser draws a pattern's tile once, in whole px, and blends it back to
// the size it was given when that was a fraction. Safari before 26 smooths
// any tile it has to scale.
describe("noisePatternTile", () => {
  const spec = { color: "#17FF7E99", density: 0.9, seed: 3 };
  const STORY = { width: 1080, height: 1920 };

  it.each([0.05, 0.5, 0.9, 1, 1.1, 1.8, 2, 2.2, 2.7])(
    "is a box's own tile with nothing to scale, at %d px a grain",
    (size) => {
      const { url, side } = noisePatternTile({ ...spec, size }, STORY)!;
      const css = noiseLayerCss([{ ...spec, size }])!;
      expect(css.backgroundImage).toBe(`url("${url}")`);
      expect(css.backgroundSize).toBe(`${side}px`);
      expect(decoded(url)).toMatchObject({ width: side, height: side });
      // All of its cells, so it repeats where it always has.
      expect(side).toBe(Math.round(NOISE_TILE_CELLS * Math.max(1, size)));
    },
  );

  it.each([2.74, 3, 3.3, 16])("leaves grain of %d px to one image", (size) => {
    expect(noisePatternTile({ ...spec, size }, STORY)).toBeUndefined();
  });
});

describe("noiseImage", () => {
  const spec = { color: "#17FF7E99", density: 0.9, seed: 3 };
  const { data } = noiseTile(spec);

  // An icon's art starts somewhere in its box, so its grain does too.
  const FROM_THE_CORNER = { x: 0, y: 0, width: 1080, height: 700 };
  const FROM_ELSEWHERE = { x: -90.5, y: 610, width: 333, height: 1200 };

  it.each(
    [2.8, 3.1, 4, 5.5, 8, 16, 40].flatMap((size) =>
      [FROM_THE_CORNER, FROM_ELSEWHERE].map((area) => ({ size, area })),
    ),
  )("covers $area with whole tiles, and no more than it takes, at $size px", ({ size, area }) => {
    const image = noiseImage({ ...spec, size }, area);
    const png = decoded(image.url);
    const tile = NOISE_TILE_CELLS * size;
    for (const [start, side, from, length, cells] of [
      [image.x, image.width, area.x, area.width, png.width],
      [image.y, image.height, area.y, area.height, png.height],
    ]) {
      expect(start).toBeLessThanOrEqual(from);
      expect(start + side).toBeGreaterThanOrEqual(from + length);
      expect(from - start).toBeLessThan(tile + 1);
      expect(start + side - from - length).toBeLessThan(tile + 1);
      // A px a cell, drawn `size` px each, from a corner of the tile's grid.
      expect(cells % NOISE_TILE_CELLS).toBe(0);
      expect(Math.abs(side - cells * size)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(start - Math.round(start / tile) * tile)).toBeLessThanOrEqual(0.5);
    }
  });

  // 128 grains of 3.3 px are 422.4 px, drawn as 422. A box that wide shows
  // 423 px where it starts between two, and the last would have no grain.
  it.each([
    [422, 1],
    [422.4, 2],
    [512, 2],
  ])("covers a box %d px wide to its last px, with %d across", (width, across) => {
    const image = noiseImage({ ...spec, size: 3.3 }, { width, height: 9 });
    expect(image.width).toBeGreaterThanOrEqual(width);
    expect(decoded(image.url).width).toBe(across * NOISE_TILE_CELLS);
  });

  it("starts at the corner when it is told of no other", () => {
    const image = noiseImage({ ...spec, size: 4 }, { width: 1080, height: 700 });
    expect(image).toEqual(noiseImage({ ...spec, size: 4 }, FROM_THE_CORNER));
    expect(image).toMatchObject({ x: 0, y: 0, width: 1536, height: 1024 });
  });

  it("repeats the tile's own grains, so none of them move", () => {
    const { width, height, px } = decoded(noiseImage({ ...spec, size: 4 }, FROM_THE_CORNER).url);
    expect([width, height]).toEqual([3 * NOISE_TILE_CELLS, 2 * NOISE_TILE_CELLS]);
    let wrong = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const cell = (y % NOISE_TILE_CELLS) * NOISE_TILE_CELLS + (x % NOISE_TILE_CELLS);
        if (px(x, y).join() !== [...data.subarray(cell * 4, cell * 4 + 4)].join()) wrong++;
      }
    }
    expect(wrong).toBe(0);
  });

  it("is another one only as the box outgrows it", () => {
    const at = (width: number) => noiseImage({ ...spec, size: 4 }, { width, height: 300 }).url;
    expect(at(500)).toBe(at(12));
    expect(at(512)).toBe(at(12));
    expect(at(513)).not.toBe(at(12));
  });

  it.each([{ color: "#FF2E6399" }, { density: 0.5 }, { seed: 4 }])(
    "is its own for grain that differs in %o",
    (over) => {
      const url = (o = {}) => noiseImage({ ...spec, ...o, size: 4 }, { width: 9, height: 9 }).url;
      expect(url(over)).not.toBe(url());
    },
  );
});

// A field can be any size. One image for a width typed with two digits too
// many takes seconds to make, and comes out too long to be a string.
describe("grain over an area too large for one image", () => {
  const spec = { color: "#17FF7E99", density: 0.9, seed: 3 };

  it.each([4, 8, 20])("is a repeated tile again, at %d px a grain", (size) => {
    const area = { width: 108_000, height: 108_000 };
    expect(isCoarseGrain({ ...spec, size }, area)).toBe(false);
    expect(noisePatternTile({ ...spec, size }, area)).toBeDefined();
  });

  it("is larger than twice the largest canvas", () => {
    const area = { width: 8192, height: 8192 };
    expect(isCoarseGrain({ ...spec, size: 3.1 }, area)).toBe(true);
    expect(noisePatternTile({ ...spec, size: 3.1 }, area)).toBeUndefined();
  });
});

describe("the images it keeps", () => {
  const encode = vi.mocked(alphaPngDataUrl);
  /** Grain over a story's canvas, about 260 KB of image. */
  const draw = (percent: number) =>
    noiseImage(
      { color: "#FFFFFF80", density: percent / 100, size: 4 },
      { width: 1080, height: 1920 },
    );

  it("are encoded once, however often they are drawn", () => {
    encode.mockClear();
    expect(draw(1.5)).toEqual(draw(1.5));
    expect(encode).toHaveBeenCalledTimes(1);
  });

  it("go once a slider has made too many, the least recently drawn first", () => {
    encode.mockClear();
    for (let percent = 2; percent <= 100; percent++) {
      draw(percent);
      draw(2);
    }
    // The one that was drawn all along stayed, and so did the last.
    draw(100);
    expect(encode).toHaveBeenCalledTimes(99);
    draw(3);
    expect(encode).toHaveBeenCalledTimes(100);
  });
});

// How strong Figma's own fine grain is, and how it was measured, is in
// test/fidelity/README.md.
describe("grain finer than 1 px", () => {
  const spec = { color: "#FFFFFFCC", density: 1, seed: 3 };
  const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
  const spread = (values: number[]) => {
    const middle = mean(values);
    return Math.sqrt(mean(values.map((v) => (v - middle) ** 2)));
  };
  /** The opacity of every px in part of a layer's tile. */
  const opacities = (
    layer: Parameters<typeof tileOf>[0],
    inside: (x: number, y: number) => boolean = () => true,
  ) => {
    const { side, px } = tileOf(layer);
    const all: number[] = [];
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) if (inside(x, y)) all.push(px(x, y)[3]);
    }
    return all;
  };

  it.each([
    [0.5, 0.5],
    [0.6, 0.52],
    [0.75, 0.625],
    [0.9, 0.82],
  ])("at %d px is %d times as strong as at 1 px, on the same tone", (size, share) => {
    for (const density of [1, 0.3]) {
      const fine = opacities({ ...spec, density, size });
      const whole = opacities({ ...spec, density, size: 1 });
      expect(Math.abs(spread(fine) / spread(whole) - share)).toBeLessThan(0.015);
      expect(Math.abs(mean(fine) / mean(whole) - 1)).toBeLessThan(0.015);
    }
  });

  // An average of the grains under each px is crisp where the grid of grains
  // meets the grid of px, and soft halfway between.
  it.each([0.5, 0.9, 0.95, 0.98])("is as strong all over, with no bands, at %d px", (size) => {
    const everywhere = spread(opacities({ ...spec, size }));
    for (let from = 0; from < NOISE_TILE_CELLS; from += 8) {
      const inBand = (v: number) => v >= from && v < from + 8;
      for (const band of [(x: number) => inBand(x), (_: number, y: number) => inBand(y)]) {
        const ratio = spread(opacities({ ...spec, size }, band)) / everywhere;
        expect(Math.abs(ratio - 1)).toBeLessThan(0.1);
      }
    }
  });

  it("becomes the 1 px tile's own grains, color and all, as it nears 1 px", () => {
    const color = "#FF2E63CC";
    const [near, whole] = [0.999, 1].map((size) => tileOf({ ...spec, color, size }));
    let off = 0;
    for (let y = 0; y < NOISE_TILE_CELLS; y++) {
      for (let x = 0; x < NOISE_TILE_CELLS; x++) {
        const grain = whole.px(x, y);
        near.px(x, y).forEach((v, i) => (off = Math.max(off, Math.abs(v - grain[i]))));
      }
    }
    expect(off).toBeLessThanOrEqual(1);
  });

  // Mixed from grains the px beside it also shows, a px would look like it, and
  // the grain would come out in soft clumps.
  it.each([0.5, 0.75])("mixes each px from grains of its own, at %d px", (size) => {
    const all = opacities({ ...spec, size });
    const middle = mean(all);
    const at = (x: number, y: number) =>
      all[(y % NOISE_TILE_CELLS) * NOISE_TILE_CELLS + (x % NOISE_TILE_CELLS)] - middle;
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
    ]) {
      const likeness = mean(
        all.map((v, i) => {
          const x = i % NOISE_TILE_CELLS;
          const y = Math.floor(i / NOISE_TILE_CELLS);
          return (v - middle) * at(x + dx, y + dy);
        }),
      );
      expect(Math.abs(likeness / spread(all) ** 2)).toBeLessThan(0.05);
    }
  });

  // A template of 1080 x 1920 resized to 728 x 90 stores its 1 px as 0.05.
  it.each([0.49, 0.05, 0.001])("gets no fainter under 0.5 px, and no weave, at %d px", (size) => {
    expect(noiseLayerCss([{ ...spec, size }])).toEqual(noiseLayerCss([{ ...spec, size: 0.5 }]));
  });
});
