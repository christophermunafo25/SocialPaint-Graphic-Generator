import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/stores/supabase/signedUrls", () => ({
  resolveImageUrl: async (url: string) => url,
}));

import { loadPreviewUrl } from "./useDataUrl";

/** A decoded bitmap of the given size that records being closed. */
function bitmap(width: number, height: number) {
  return { width, height, close: vi.fn() };
}

let seq = 0;
/** A URL no other test has loaded: the preview cache lasts the session. */
const fresh = (ext: string) => `https://cdn.test/${++seq}.${ext}`;

describe("loadPreviewUrl", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let decoded: ReturnType<typeof bitmap>;
  let canvas: { width: number; height: number; drawn?: number[]; type?: string };

  beforeEach(() => {
    fetchMock = vi.fn(async (url: string) => {
      const type = url.endsWith(".svg")
        ? "image/svg+xml"
        : url.endsWith(".jpg")
          ? "image/jpeg"
          : "image/png";
      return new Response(new Blob(["x"], { type }));
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => decoded),
    );
    canvas = { width: 0, height: 0 };
    vi.stubGlobal("document", {
      createElement: () => ({
        get width() {
          return canvas.width;
        },
        set width(v: number) {
          canvas.width = v;
        },
        get height() {
          return canvas.height;
        },
        set height(v: number) {
          canvas.height = v;
        },
        getContext: () => ({
          drawImage: (_s: unknown, _x: number, _y: number, w: number, h: number) => {
            canvas.drawn = [w, h];
          },
        }),
        toBlob: (done: (b: Blob) => void, type: string) => {
          canvas.type = type;
          done(new Blob(["small"], { type }));
        },
      }),
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("keeps a vector as it is, without decoding it", async () => {
    const url = await loadPreviewUrl(fresh("svg"), 1024);
    expect(url.startsWith("blob:")).toBe(true);
    expect(createImageBitmap).not.toHaveBeenCalled();
  });

  it("does not re-encode an image already within the edge", async () => {
    decoded = bitmap(800, 600);
    const url = await loadPreviewUrl(fresh("png"), 1024);
    expect(url.startsWith("blob:")).toBe(true);
    expect(canvas.drawn).toBeUndefined();
    expect(decoded.close).toHaveBeenCalled();
  });

  it("scales a large image to the edge and releases the full-size bitmap", async () => {
    decoded = bitmap(2160, 2700);
    const url = await loadPreviewUrl(fresh("png"), 1024);
    expect(url.startsWith("blob:")).toBe(true);
    expect(canvas.drawn).toEqual([819, 1024]);
    expect(canvas.type).toBe("image/png");
    expect(decoded.close).toHaveBeenCalled();
  });

  it("keeps a photo a JPEG", async () => {
    decoded = bitmap(4000, 3000);
    await loadPreviewUrl(fresh("jpg"), 1024);
    expect(canvas.drawn).toEqual([1024, 768]);
    expect(canvas.type).toBe("image/jpeg");
  });

  it("fetches once for cards that ask at the same time, then serves the cache", async () => {
    decoded = bitmap(3000, 3000);
    const src = fresh("png");
    const [a, b] = await Promise.all([loadPreviewUrl(src, 1024), loadPreviewUrl(src, 1024)]);
    expect(a).toBe(b);
    expect(await loadPreviewUrl(src, 1024)).toBe(a);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("rejects when the image can't be fetched, so the hook can fall back", async () => {
    fetchMock.mockImplementationOnce(async () => new Response("", { status: 404 }));
    await expect(loadPreviewUrl(fresh("png"), 1024)).rejects.toThrow("HTTP 404");
  });
});
