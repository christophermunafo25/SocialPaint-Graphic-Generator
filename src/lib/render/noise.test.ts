import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  NOISE_TILE_CELLS,
  mulberry32,
  noiseLayerCss,
  noiseTile,
  noiseTileDataUrl,
  noiseTileKey,
} from "./noise";

const alphas = (data: Uint8ClampedArray) => data.filter((_, i) => i % 4 === 3);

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
    expect(css.backgroundSize).toBe(`${NOISE_TILE_CELLS * 2}px, ${NOISE_TILE_CELLS * 0.5}px`);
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

  /** The tile's px a side, how large it is drawn, and each px's RGBA. */
  function tileOf(size: number, options?: { onText: boolean }) {
    const css = noiseLayerCss([{ ...spec, size }], options)!;
    const url = String(css.backgroundImage);
    const png = Buffer.from(url.slice(url.indexOf(",") + 1, -2), "base64");
    const side = png.readUInt32BE(16);
    const parts: Record<string, Buffer> = {};
    for (let o = 8; o < png.length; o += 12 + png.readUInt32BE(o)) {
      const name = png.toString("latin1", o + 4, o + 8);
      parts[name] = png.subarray(o + 8, o + 8 + png.readUInt32BE(o));
    }
    const raw = inflateSync(parts.IDAT);
    const at = (x: number, y: number) => {
      const i = raw[y * (1 + side) + 1 + x];
      return [...parts.PLTE.subarray(i * 3, i * 3 + 3), parts.tRNS[i]].join();
    };
    return { side, drawn: parseFloat(String(css.backgroundSize)), at };
  }

  const ANYWHERE = [0.5, 0.7, 1, 1.5, 2, 2.22, 2.5, 3].map((size) => ({ size, onText: false }));
  const ON_TEXT = [2.5, 5, 8, 12.5, 16].map((size) => ({ size, onText: true }));

  it.each([...ANYWHERE, ...ON_TEXT])(
    "leaves nothing to scale at $size px a grain, in an image WebKit decodes at once (on text: $onText)",
    ({ size, onText }) => {
      const { side, drawn } = tileOf(size, { onText });
      expect(side).toBe(drawn);
      expect(side * side * 4).toBeLessThanOrEqual(500 * 1024);
      // Whole cells, each `size` px, or the tile would not repeat evenly.
      const cells = side / size;
      expect(Math.abs(cells - Math.round(cells)) * size).toBeLessThanOrEqual(0.5);
    },
  );

  it.each(ANYWHERE)(
    "repeats about as late as all its cells do, at $size px a grain",
    ({ size }) => {
      expect(tileOf(size).drawn).toBeGreaterThan(NOISE_TILE_CELLS * size * 0.9);
    },
  );

  it.each([1, 2, 3, 5, 16])("holds the tile's own grains from its corner, %d px each", (size) => {
    const { side, at } = tileOf(size, { onText: true });
    let wrong = 0;
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        const cell = Math.floor(y / size) * NOISE_TILE_CELLS + Math.floor(x / size);
        if (at(x, y) !== grain(cell)) wrong++;
      }
    }
    expect(wrong).toBe(0);
  });

  it("gives a px on the line between two grains to the first", () => {
    const { at } = tileOf(1.5);
    const row = Array.from({ length: 6 }, (_, x) => at(x, 0));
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

  // A template of 1080 x 1920 resized to 728 x 90 stores its 1 px as 0.05.
  it.each([0.49, 0.05, 0.001])(
    "doesn't shrink to a few px that repeat, at %d px a grain",
    (size) => {
      expect(tileOf(size).side).toBe(64);
    },
  );

  it.each([
    { size: 3.1, onText: false },
    { size: 17, onText: true },
  ])(
    "is the plain one over the limit, at $size px a grain (on text: $onText)",
    ({ size, onText }) => {
      const css = noiseLayerCss([{ ...spec, size }], { onText })!;
      expect(css.backgroundImage).toBe(`url("${noiseTileDataUrl(spec)}")`);
      expect(css.backgroundSize).toBe(`${NOISE_TILE_CELLS * size}px`);
    },
  );
});
