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

/** The opacity of `count` grains, 0..255, one after another from the seed. */
function grainAlphas(spec: NoiseTileSpec, count: number): Uint8Array {
  const a = rgba(spec.color)[3];
  const density = Math.min(1, Math.max(0, spec.density));
  const random = mulberry32(spec.seed ?? 1);
  const alphas = new Uint8Array(count);
  for (let i = 0; i < count; i++) {
    // Two draws per cell, always, so the pattern at one density is the
    // same cells as at another, only fewer of them lit.
    const lit = random() < density;
    const strength = random();
    if (lit) alphas[i] = Math.round(a * strength);
  }
  return alphas;
}

/** The tile's pixels: one per grain. Painted at `size` px per cell. */
export function noiseTile(spec: NoiseTileSpec): NoiseTile {
  const cells = NOISE_TILE_CELLS;
  const data = new Uint8ClampedArray(cells * cells * 4);
  const [r, g, b] = rgba(spec.color);
  const alphas = grainAlphas(spec, cells * cells);
  for (let i = 0; i < alphas.length; i++) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = alphas[i];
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
 * flat area the repeat starts to show at 4 px and is plain at 8. */
const MAX_EXACT_GRAIN = 3;

/** The coarsest on text, whose letters show too little of a tile for its
 * repeat to be seen. Coarser grain needs none. Its 128 cells measure over
 * 2,048 px, where WebKit draws a tile's repeats one at a time, each of them
 * sharp. */
const MAX_EXACT_GRAIN_ON_TEXT = 16;

/** Finer grain is drawn like this size's. Figma's stays about as strong too,
 * measured down to 0.05 px. Resizing a template down leaves some that fine
 * (scaleEffects). */
const MIN_GRAIN = 0.5;

export type NoiseLayer = NoiseTileSpec & { size: number };

/** A tile's image, and the px a side it is drawn at. */
interface DrawnTile {
  url: string;
  side: number;
}

/** Grain finer than 1 px. An export has no smaller px to draw it with, so
 * each px shows a mix of grains and comes out fainter than one alone, as in
 * Figma's export. A px has four grains of its own, two by two, weighted
 * `size` and `1 - size` across and down. At 0.5 px that is their average,
 * half as strong as one grain. At 1 px it is one grain. At every size
 * measured it is within about 30% of the strength of Figma's
 * (test/fidelity/README.md).
 *
 * The weights are the same at every px. Averaging the grains that lie under
 * each px instead leaves crisp bands and soft ones, which show near 1 px. */
function fineTile(spec: NoiseLayer): DrawnTile {
  const near = Math.max(MIN_GRAIN, spec.size);
  const url = cachedUrl(`${noiseTileKey(spec)}|fine|${near}`, () => {
    const far = 1 - near;
    const px = NOISE_TILE_CELLS * NOISE_TILE_CELLS;
    // Four tiles' worth. The first is the 1 px tile's own.
    const grains = grainAlphas(spec, 4 * px);
    const alpha = new Uint8Array(px);
    for (let i = 0; i < px; i++) {
      alpha[i] = Math.round(
        near * near * grains[i] +
          near * far * (grains[i + px] + grains[i + 2 * px]) +
          far * far * grains[i + 3 * px],
      );
    }
    const [r, g, b] = rgba(spec.color);
    return alphaPngDataUrl(NOISE_TILE_CELLS, NOISE_TILE_CELLS, [r, g, b], alpha);
  });
  return { url, side: NOISE_TILE_CELLS };
}

/** Grain of 1 px and up, in a tile stored at the size it is drawn, `side` px
 * square. It holds as many of the tile's cells as fit, from the same corner,
 * so coarse grain repeats sooner. */
function exactTile(spec: NoiseLayer): DrawnTile {
  const cells = Math.min(NOISE_TILE_CELLS, Math.floor(MAX_EXACT_PX / spec.size));
  const side = Math.round(cells * spec.size);
  const url = cachedUrl(`${noiseTileKey(spec)}|${cells}|${side}`, () => {
    // The cell a px shows. One centred on the line between two cells shows
    // the first, as it mostly does when a browser scales the tile.
    const cellAt = (px: number) => Math.ceil(((px + 0.5) * cells) / side) - 1;
    const grains = grainAlphas(spec, NOISE_TILE_CELLS * NOISE_TILE_CELLS);
    const alpha = new Uint8Array(side * side);
    for (let i = 0; i < alpha.length; i++) {
      alpha[i] = grains[cellAt(Math.floor(i / side)) * NOISE_TILE_CELLS + cellAt(i % side)];
    }
    const [r, g, b] = rgba(spec.color);
    return alphaPngDataUrl(side, side, [r, g, b], alpha);
  });
  return { url, side };
}

/** The tile that paints one noise layer, the same on every kind of element,
 * so a box and an ellipse match. Past the sizes that need an exact one it is
 * the plain tile, for the browser to scale. */
function drawnTile(layer: NoiseLayer): DrawnTile {
  if (layer.size < 1) return fineTile(layer);
  if (layer.size <= MAX_EXACT_GRAIN_ON_TEXT) return exactTile(layer);
  return { url: noiseTileDataUrl(layer), side: NOISE_TILE_CELLS * layer.size };
}

/** CSS that paints noise layers over an element, top layer first (Figma
 * lists effects bottom to top). Each tile cell is `size` px and never under
 * 1, drawn with hard edges so a grain stays a grain. Undefined with no
 * layers.
 *
 * An exact tile leaves the browser nothing to scale. Safari's export smooths
 * a tile it has to both scale and repeat, hard edges asked for or not.
 * Coarse grain over a box, a photo or the canvas does not belong here: its
 * tile would repeat in plain sight (noiseImage). */
export function noiseLayerCss(layers: readonly NoiseLayer[]): React.CSSProperties | undefined {
  if (!layers.length) return undefined;
  const tiles = [...layers].reverse().map(drawnTile);
  return {
    backgroundImage: tiles.map((t) => `url("${t.url}")`).join(", "),
    backgroundSize: tiles.map((t) => `${Math.round(t.side * 100) / 100}px`).join(", "),
    backgroundRepeat: "repeat",
    imageRendering: "pixelated",
  };
}

/** The tile an SVG `<pattern>` repeats grain from: the same as a box's, while
 * that holds every cell. Undefined for coarser grain, which noiseImage
 * paints.
 *
 * It is always drawn at the size it is stored. A browser draws a pattern's
 * tile once, in whole px rounded up, then scales that back to the size it was
 * given and blends the px it falls between, so a plain tile drawn at 140.8 px
 * came out soft all over. Safari before 26 smooths any it has to scale. */
export function noisePatternTile(layer: NoiseLayer): DrawnTile | undefined {
  return NOISE_TILE_CELLS * layer.size <= MAX_EXACT_PX ? drawnTile(layer) : undefined;
}

/** Whether grain over a box, a photo or the canvas is noiseImage's to paint,
 * not noiseLayerCss's. */
export const isCoarseGrain = (layer: NoiseLayer): boolean => layer.size > MAX_EXACT_GRAIN;

/** Grain as one image, a px a cell, and where to draw it so that it covers
 * `area`. That is in px from the corner the tile repeats from, and can start
 * before it.
 *
 * It is for grain too coarse for an exact tile. Safari's export keeps an
 * image sharp when it only has to scale it. One image has no seams either,
 * where tiles laid side by side leave a line between them at most zooms. It
 * holds whole tiles, so a box that is being resized needs another one only
 * as it outgrows this.
 *
 * Draw it with an `<img>`. It can be larger than WebKit decodes in the draw,
 * and an `<img>` is the one element the export can ask to wait for it
 * (snapshotDecoding.ts). Safari before 26 also smooths an SVG `<image>` at
 * any size but its own. */
export function noiseImage(
  layer: NoiseLayer,
  area: { x?: number; y?: number; width: number; height: number },
): { url: string; x: number; y: number; width: number; height: number } {
  const tile = NOISE_TILE_CELLS * layer.size;
  /** The first tile along a side, and how many from there. */
  const span = (from: number, length: number): [number, number] => {
    const first = Math.floor(from / tile);
    return [first, Math.max(1, Math.ceil((from + length) / tile) - first)];
  };
  const [left, across] = span(area.x ?? 0, area.width);
  const [top, down] = span(area.y ?? 0, area.height);
  const url = cachedUrl(`${noiseTileKey(layer)}|${across}x${down}`, () => {
    const grains = grainAlphas(layer, NOISE_TILE_CELLS * NOISE_TILE_CELLS);
    const width = NOISE_TILE_CELLS * across;
    const height = NOISE_TILE_CELLS * down;
    const alpha = new Uint8Array(width * height);
    for (let i = 0; i < alpha.length; i++) {
      const row = Math.floor(i / width) % NOISE_TILE_CELLS;
      alpha[i] = grains[row * NOISE_TILE_CELLS + (i % NOISE_TILE_CELLS)];
    }
    const [r, g, b] = rgba(layer.color);
    return alphaPngDataUrl(width, height, [r, g, b], alpha);
  });
  return {
    url,
    x: Math.round(left * tile),
    y: Math.round(top * tile),
    width: Math.round(across * tile),
    height: Math.round(down * tile),
  };
}
