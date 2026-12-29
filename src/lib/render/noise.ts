// Grain (brand-system Phase 1): the pixels of a seeded noise tile. Pure and
// deterministic, so the same effect paints the same grain in every engine,
// on every run, and in every export. The renderer encodes the tile once as
// a data URL and repeats it over the field or the canvas.
//
// Figma's MONOTONE noise: grains of one color covering `density` of the
// layer, each grain a random strength up to the color's alpha. Averaged,
// it lifts the layer toward the color by alpha x density / 2, which is what
// the Phase 0 measurement found under the GTM panel.

import type React from "react";
import { alphaPngDataUrl, rgbaPngDataUrl } from "./png";

/** Cells per side. One cell is one grain; the tile repeats seamlessly. */
export const NOISE_TILE_CELLS = 128;

/** mulberry32: a small, fast PRNG with a 32-bit state. Enough for grain;
 * the point is that it is identical everywhere. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface NoiseTileSpec {
  /** #RRGGBB or #RRGGBBAA; the alpha is the strongest grain's opacity. */
  color: string;
  /** Share of cells that carry a grain, 0..1. */
  density: number;
  seed?: number;
}

export interface NoiseTile {
  width: number;
  height: number;
  /** RGBA, row-major, NOISE_TILE_CELLS x NOISE_TILE_CELLS. */
  data: Uint8ClampedArray;
}

function rgba(color: string): [number, number, number, number] {
  const hex = color.replace("#", "");
  const n = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  return [n(0), n(2), n(4), hex.length >= 8 ? n(6) : 255];
}

/** The tile's pixels: one per grain. Painted at `size` px per cell. */
export function noiseTile(spec: NoiseTileSpec): NoiseTile {
  const cells = NOISE_TILE_CELLS;
  const data = new Uint8ClampedArray(cells * cells * 4);
  const [r, g, b, a] = rgba(spec.color);
  const density = Math.min(1, Math.max(0, spec.density));
  const random = mulberry32(spec.seed ?? 1);
  for (let i = 0; i < cells * cells; i++) {
    // Two draws per cell, always, so the pattern at one density is the
    // same cells as at another, only fewer of them lit.
    const lit = random() < density;
    const strength = random();
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = lit ? Math.round(a * strength) : 0;
  }
  return { width: cells, height: cells, data };
}

/** A stable key for caching one tile's encoded data URL. */
export function noiseTileKey(spec: NoiseTileSpec): string {
  return `${spec.color.toLowerCase()}|${spec.density}|${spec.seed ?? 1}`;
}

const tileUrls = new Map<string, string>();

function cachedUrl(key: string, encode: () => string): string {
  let url = tileUrls.get(key);
  if (!url) {
    url = encode();
    tileUrls.set(key, url);
  }
  return url;
}

/** The tile as a PNG data URL, encoded once per spec. A data URL is what
 * html-to-image embeds as-is, so the grain reaches every export. */
export function noiseTileDataUrl(spec: NoiseTileSpec): string {
  return cachedUrl(noiseTileKey(spec), () => {
    const tile = noiseTile(spec);
    return rgbaPngDataUrl(tile.width, tile.height, tile.data);
  });
}

/** The most px a side an exact tile has. WebKit decodes an image of up to
 * 500 KB, 357 px square, in the draw that paints it. It paints a larger one
 * only once it is decoded, after an export's first draw
 * (snapshotDecoding.ts). */
const MAX_EXACT_PX = 350;

/** The coarsest grain that gets an exact tile on a box, a photo or the
 * canvas. The tile holds 116 of the 128 cells a side there, so it repeats
 * about where it always has. Coarser, it holds fewer, and across a large
 * flat area the repeat starts to show at 4 px and is plain at 8. That grain
 * keeps the plain tile, which Safari's export still smooths where the area
 * is wider or taller than the tile. */
const MAX_EXACT_GRAIN = 3;

/** The coarsest on text, whose letters show too little of a tile for its
 * repeat to be seen. Coarser grain needs none. Its 128 cells measure over
 * 2,048 px, where WebKit draws a tile's repeats one at a time, each of them
 * sharp. */
const MAX_EXACT_GRAIN_ON_TEXT = 16;

/** Finer grain gets this size's tile, 64 px a side. An export has no grain
 * finer than 1 px, and a tile of a few px repeats as a weave. Resizing a
 * template down leaves some that fine (scaleEffects). */
const MIN_EXACT_GRAIN = 0.5;

/** The tile stored at the size it is drawn, `side` px square. It holds as
 * many of the tile's cells as fit, from the same corner, so coarse grain
 * repeats sooner. */
function exactTile(spec: NoiseTileSpec & { size: number }): { url: string; side: number } {
  const size = Math.max(MIN_EXACT_GRAIN, spec.size);
  const cells = Math.min(NOISE_TILE_CELLS, Math.floor(MAX_EXACT_PX / size));
  const side = Math.round(cells * size);
  const url = cachedUrl(`${noiseTileKey(spec)}|${cells}|${side}`, () => {
    // The cell a px shows. One centred on the line between two cells shows
    // the first, as it mostly does when a browser scales the tile.
    const cellAt = (px: number) => Math.ceil(((px + 0.5) * cells) / side) - 1;
    const { data } = noiseTile(spec);
    const alpha = new Uint8Array(side * side);
    for (let i = 0; i < alpha.length; i++) {
      const cell = cellAt(Math.floor(i / side)) * NOISE_TILE_CELLS + cellAt(i % side);
      alpha[i] = data[cell * 4 + 3];
    }
    const [r, g, b] = rgba(spec.color);
    return alphaPngDataUrl(side, side, [r, g, b], alpha);
  });
  return { url, side };
}

/** CSS that paints noise layers over a box, top layer first (Figma lists
 * effects bottom to top). Each tile cell is `size` px, drawn with hard
 * edges so a grain stays a grain. Undefined with no layers.
 *
 * An exact tile leaves the browser nothing to scale. Safari's export smooths
 * a tile it has to both scale and repeat, hard edges asked for or not. Grain
 * finer than 1 px gets the whole px it has in the export, on a dense screen
 * too. `onText` is for grain clipped to letters, which gets exact tiles at
 * coarser sizes. */
export function noiseLayerCss(
  layers: ReadonlyArray<NoiseTileSpec & { size: number }>,
  { onText = false } = {},
): React.CSSProperties | undefined {
  if (!layers.length) return undefined;
  const maxExact = onText ? MAX_EXACT_GRAIN_ON_TEXT : MAX_EXACT_GRAIN;
  const tiles = [...layers]
    .reverse()
    .map((l) =>
      l.size <= maxExact
        ? exactTile(l)
        : { url: noiseTileDataUrl(l), side: Math.round(NOISE_TILE_CELLS * l.size * 100) / 100 },
    );
  return {
    backgroundImage: tiles.map((t) => `url("${t.url}")`).join(", "),
    backgroundSize: tiles.map((t) => `${t.side}px`).join(", "),
    backgroundRepeat: "repeat",
    imageRendering: "pixelated",
  };
}
