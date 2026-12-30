// A minimal PNG encoder for the renderer's own small images (the grain).
// Pure and engine-independent: the same pixels always make the same bytes,
// where a browser canvas stores premultiplied alpha and can round a faint
// grain's color differently per engine. Deflate uses stored (not compressed)
// blocks, which is plenty here: a tile is at most 350 px a side, and coarse
// grain over a 4,096 px canvas, a px a grain, is an image of about 2 MB.

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (const byte of bytes) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

const u32 = (v: number) => [(v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff];

function chunk(type: string, data: Uint8Array): Uint8Array {
  const typed = new Uint8Array(4 + data.length);
  for (let i = 0; i < 4; i++) typed[i] = type.charCodeAt(i);
  typed.set(data, 4);
  const out = new Uint8Array(12 + data.length);
  out.set(u32(data.length), 0);
  out.set(typed, 4);
  out.set(u32(crc32(typed)), 8 + data.length);
  return out;
}

/** zlib stream of stored deflate blocks (at most 65535 bytes each). */
function zlibStored(raw: Uint8Array): Uint8Array {
  const blocks = Math.max(1, Math.ceil(raw.length / 65535));
  const out = new Uint8Array(2 + raw.length + blocks * 5 + 4);
  out[0] = 0x78;
  out[1] = 0x01;
  let o = 2;
  for (let i = 0; i < blocks; i++) {
    const start = i * 65535;
    const len = Math.min(65535, raw.length - start);
    out[o++] = i === blocks - 1 ? 1 : 0;
    out[o++] = len & 0xff;
    out[o++] = (len >>> 8) & 0xff;
    out[o++] = ~len & 0xff;
    out[o++] = (~len >>> 8) & 0xff;
    out.set(raw.subarray(start, start + len), o);
    o += len;
  }
  out.set(u32(adler32(raw)), o);
  return out;
}

/** A PNG file: 8-bit rows of `bytes` bytes a pixel, not filtered. */
function encodePng(
  width: number,
  height: number,
  colorType: number,
  bytes: number,
  pixels: Uint8Array | Uint8ClampedArray,
  palette: Uint8Array[] = [],
): Uint8Array {
  const row = width * bytes;
  // Each row starts with its filter, and 0 is none.
  const raw = new Uint8Array(height * (1 + row));
  for (let y = 0; y < height; y++) {
    raw.set(pixels.subarray(y * row, (y + 1) * row), y * (1 + row) + 1);
  }
  const header = new Uint8Array([...u32(width), ...u32(height), 8, colorType, 0, 0, 0]);
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    ...palette,
    chunk("IDAT", zlibStored(raw)),
    chunk("IEND", new Uint8Array(0)),
  ];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** An RGBA image as PNG bytes (8-bit, non-premultiplied, no filtering). */
export function encodeRgbaPng(width: number, height: number, rgba: Uint8ClampedArray): Uint8Array {
  return encodePng(width, height, 6, 4, rgba);
}

/** One color at each pixel's own alpha, as PNG bytes. The palette is that
 * color at all 256 alphas, so a pixel takes one byte where RGBA takes four. */
export function encodeAlphaPng(
  width: number,
  height: number,
  color: readonly [number, number, number],
  alpha: Uint8Array,
): Uint8Array {
  const levels = Array.from({ length: 256 }, (_, i) => i);
  return encodePng(width, height, 3, 1, alpha, [
    chunk("PLTE", Uint8Array.from(levels.flatMap(() => color))),
    chunk("tRNS", Uint8Array.from(levels)),
  ]);
}

const B64 = new TextEncoder().encode(
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=",
);
const PADDING = 64;

/** Bytes as base64, without relying on btoa or Buffer. The characters are
 * collected as bytes, because a string grown one at a time keeps many times
 * its own size in memory. */
export function base64(bytes: Uint8Array): string {
  const out = new Uint8Array(Math.ceil(bytes.length / 3) * 4);
  for (let i = 0, o = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    out[o++] = B64[a >> 2];
    out[o++] = B64[((a & 3) << 4) | ((b ?? 0) >> 4)];
    out[o++] = B64[b === undefined ? PADDING : ((b & 15) << 2) | ((c ?? 0) >> 6)];
    out[o++] = B64[c === undefined ? PADDING : c & 63];
  }
  return new TextDecoder().decode(out);
}

const pngDataUrl = (png: Uint8Array) => `data:image/png;base64,${base64(png)}`;

/** An RGBA image as a PNG data URL. */
export function rgbaPngDataUrl(width: number, height: number, rgba: Uint8ClampedArray): string {
  return pngDataUrl(encodeRgbaPng(width, height, rgba));
}

/** encodeAlphaPng's image as a PNG data URL. */
export function alphaPngDataUrl(...image: Parameters<typeof encodeAlphaPng>): string {
  return pngDataUrl(encodeAlphaPng(...image));
}
