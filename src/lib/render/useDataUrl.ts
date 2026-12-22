import { useEffect, useState } from "react";
import { resolveImageUrl } from "@/lib/stores/supabase/signedUrls";

/** Keyed by the ORIGINAL source (storage reference or URL), never the signed
 * URL — signatures rotate, the underlying object doesn't, so one fetch
 * serves the whole session and expiry can't reach the cached bytes. */
const cache = new Map<string, string>();

export interface DataUrlState {
  /** The embeddable data URL, once resolved. Under a preview cap, a blob
   * URL instead: previews are never exported. */
  dataUrl: string | null;
  /** A fetch is in flight — the canvas is NOT ready to rasterize yet. */
  loading: boolean;
  /** The image could not be fetched. It will not appear in an export, so
   * the export must refuse rather than hand over a picture with a hole. */
  failed: boolean;
}

/** Already embeddable without a fetch: data URLs, and anything cached. */
const resolvedNow = (url: string | undefined): string | null =>
  !url ? null : url.startsWith("data:") ? url : (cache.get(url) ?? null);

/** The hook's fetch, callable from an event handler: sign, fetch, and embed
 * one image as a data URL, through the same cache. Rejects on any failure
 * (deliberately uncached, so a network blip does not poison the URL). A
 * member picking a brand logo for a photo slot goes through here, so the
 * cropper gets the same bytes the canvas would paint. */
export async function loadDataUrl(url: string): Promise<string> {
  const hit = resolvedNow(url);
  if (hit) return hit;
  const fetchable = await resolveImageUrl(url);
  if (fetchable === null) throw new Error("could not sign the storage reference");
  const response = await fetch(fetchable);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const blob = await response.blob();
  const result = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
  cache.set(url, result);
  return result;
}

/** Reduced copies for previews, keyed by long edge and ORIGINAL source.
 * Blob URLs, not data URLs: a preview is never exported, and a blob keeps
 * only the compressed bytes, outside the script heap. Kept for the session,
 * like the full-size cache. */
const previewCache = new Map<string, string>();
const previewInFlight = new Map<string, Promise<string>>();
/** Preview decodes run one at a time: each one briefly holds the full-size
 * bitmap, and a gallery mounting a dozen cards at once would hold them all. */
let previewQueue: Promise<unknown> = Promise.resolve();

const previewKey = (url: string, maxEdge: number): string => `${maxEdge}|${url}`;

async function fetchImageBlob(url: string): Promise<Blob> {
  const fetchable = await resolveImageUrl(url);
  if (fetchable === null) throw new Error("could not sign the storage reference");
  const response = await fetch(fetchable);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.blob();
}

interface Decoded {
  source: CanvasImageSource;
  width: number;
  height: number;
  release(): void;
}

async function decodeBlob(blob: Blob): Promise<Decoded> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(blob);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      release: () => bitmap.close(),
    };
  }
  const objectUrl = URL.createObjectURL(blob);
  const img = new Image();
  try {
    img.src = objectUrl;
    await img.decode();
  } catch (e) {
    URL.revokeObjectURL(objectUrl);
    throw e;
  }
  return {
    source: img,
    width: img.naturalWidth,
    height: img.naturalHeight,
    release: () => {
      img.src = "";
      URL.revokeObjectURL(objectUrl);
    },
  };
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), type, 0.9),
  );
}

async function makePreview(url: string, maxEdge: number): Promise<string> {
  const blob = await fetchImageBlob(url);
  // Vectors cost little to paint at any size; keep them sharp.
  if (blob.type === "image/svg+xml") return URL.createObjectURL(blob);
  const decoded = await decodeBlob(blob);
  try {
    const longEdge = Math.max(decoded.width, decoded.height);
    if (longEdge <= maxEdge) return URL.createObjectURL(blob);
    const scale = maxEdge / longEdge;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(decoded.width * scale));
    canvas.height = Math.max(1, Math.round(decoded.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no 2d context");
    ctx.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);
    const out = await canvasToBlob(canvas, blob.type === "image/jpeg" ? "image/jpeg" : "image/png");
    // Hand the backing store back now rather than at the next collection.
    canvas.width = 0;
    canvas.height = 0;
    return URL.createObjectURL(out);
  } finally {
    decoded.release();
  }
}

/** A copy of one image no longer than `maxEdge` on its long side, for
 * previews that paint a graphic far smaller than its canvas (gallery cards).
 * Full-size photos and 2x Figma layers decode to tens of MB each; a phone
 * gallery holding every one at full size runs iOS out of memory and the page
 * is killed. Never for anything exported: the export keeps the original. */
export function loadPreviewUrl(url: string, maxEdge: number): Promise<string> {
  const key = previewKey(url, maxEdge);
  const hit = previewCache.get(key);
  if (hit) return Promise.resolve(hit);
  const pending = previewInFlight.get(key);
  if (pending) return pending;
  const task = () => makePreview(url, maxEdge);
  const run = previewQueue.then(task, task);
  previewQueue = run.catch(() => undefined);
  const result = run
    .then((dataUrl) => {
      previewCache.set(key, dataUrl);
      return dataUrl;
    })
    .finally(() => previewInFlight.delete(key));
  previewInFlight.set(key, result);
  return result;
}

/** What the hook can paint without a fetch. A preview cap reads its own
 * cache; data URLs (member uploads, already capped at upload) pass through
 * either way. */
const resolvedFor = (url: string | undefined, previewEdge?: number): string | null =>
  !url
    ? null
    : url.startsWith("data:")
      ? url
      : previewEdge
        ? (previewCache.get(previewKey(url, previewEdge)) ?? null)
        : resolvedNow(url);

/** Fetch a (possibly remote) image and return it as a data URL.
 *
 * Load-bearing for export: html-to-image silently drops cross-origin images,
 * so everything rendered on the canvas — Storage backgrounds, logos, member
 * uploads — must be a data URL before toPng runs. URLs that are already
 * data: pass through. Storage references are signed first (signedUrls.ts) —
 * the buckets are private. The loading/failed flags exist so the export gate
 * can wait for images and refuse when one is missing.
 */
export function useDataUrl(url: string | undefined, previewEdge?: number): DataUrlState {
  const [state, setState] = useState<DataUrlState>(() => {
    const hit = resolvedFor(url, previewEdge);
    return { dataUrl: hit, loading: Boolean(url) && !hit, failed: false };
  });

  useEffect(() => {
    if (!url) {
      setState({ dataUrl: null, loading: false, failed: false });
      return;
    }
    const hit = resolvedFor(url, previewEdge);
    if (hit) {
      setState({ dataUrl: hit, loading: false, failed: false });
      return;
    }
    setState({ dataUrl: null, loading: true, failed: false });
    let cancelled = false;
    void (async () => {
      try {
        // A preview that can't be reduced (a decode the browser refuses)
        // falls back to the original rather than leaving a hole.
        const result = previewEdge
          ? await loadPreviewUrl(url, previewEdge).catch(() => loadDataUrl(url))
          : await loadDataUrl(url);
        if (!cancelled) setState({ dataUrl: result, loading: false, failed: false });
      } catch (e) {
        // Deliberately NOT cached: a network blip must not permanently
        // poison this URL for the rest of the session.
        console.error("Image load failed", url, e);
        if (!cancelled) setState({ dataUrl: null, loading: false, failed: true });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [url, previewEdge]);

  return state;
}
