import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MAX_POST_CHARS,
  linkedInComposerUrl,
  openLinkedInComposer,
  postedMessage,
} from "./linkedin";

describe("linkedInComposerUrl", () => {
  it("targets the composer, not the link-share endpoint", () => {
    // /sharing/share-offsite/ accepts a URL and cannot carry a caption at
    // all, which is the whole reason this feature exists.
    const url = new URL(linkedInComposerUrl("Hello"));
    expect(url.origin + url.pathname).toBe("https://www.linkedin.com/feed/");
    expect(url.searchParams.get("shareActive")).toBe("true");
  });

  it("carries the caption", () => {
    const url = new URL(linkedInComposerUrl("Thrilled to be speaking at the conference!"));
    expect(url.searchParams.get("text")).toBe("Thrilled to be speaking at the conference!");
  });

  it("encodes characters a caption really contains", () => {
    const caption = "Ada & Grace — 100% ready! #conf2026 @everyone\nSee you there ✨";
    const url = new URL(linkedInComposerUrl(caption));
    // Round-tripping is what matters, not the exact escaping.
    expect(url.searchParams.get("text")).toBe(caption);
    expect(url.href).not.toContain("\n");
  });

  it("trims surrounding whitespace", () => {
    const url = new URL(linkedInComposerUrl("  padded  "));
    expect(url.searchParams.get("text")).toBe("padded");
  });

  it("omits the parameter entirely for an empty caption", () => {
    // A blank `text=` is worse than none: it can leave the composer in a
    // state that looks filled but isn't.
    for (const empty of ["", "   ", "\n"]) {
      const url = new URL(linkedInComposerUrl(empty));
      expect(url.searchParams.has("text")).toBe(false);
      expect(url.searchParams.get("shareActive")).toBe("true");
    }
  });

  it("truncates to LinkedIn's post limit", () => {
    const url = new URL(linkedInComposerUrl("x".repeat(5000)));
    expect(url.searchParams.get("text")).toHaveLength(MAX_POST_CHARS);
    expect(MAX_POST_CHARS).toBeLessThan(3000);
  });

  it("produces a URL every browser will accept", () => {
    // Even at the cap, with worst-case escaping, the URL stays well inside
    // the ~32k a browser handles and the ~8k a server typically accepts.
    expect(linkedInComposerUrl("✨".repeat(MAX_POST_CHARS)).length).toBeLessThan(30_000);
  });
});

/** A browser, as Chromium, Firefox and both WebKits answered on 2026-12-29:
 * a click allows one new tab, and opening it uses the click up, after which
 * Firefox and Safari's current engine refuse a copy. Asked for noopener or
 * noreferrer, window.open answers null though the tab opened. */
function browser({
  blocksTabs = false,
  clipboard = "allows",
}: { blocksTabs?: boolean; clipboard?: "allows" | "refuses" | "missing" } = {}) {
  let click = true;
  const tab: { opener: unknown } = { opener: "the page that opened it" };
  const copied: string[] = [];
  const open = vi.fn((_url: string, _target?: string, features = "") => {
    if (blocksTabs || !click) return null;
    click = false;
    return /noopener|noreferrer/.test(features) ? null : tab;
  });
  const writeText = async (text: string) => {
    if (!click || clipboard === "refuses") throw new Error("NotAllowedError");
    copied.push(text);
  };
  vi.stubGlobal("window", { open });
  vi.stubGlobal("navigator", { clipboard: clipboard === "missing" ? undefined : { writeText } });
  return { open, tab, copied };
}

describe("openLinkedInComposer", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("knows the tab opened, and the caption was copied with the same click", async () => {
    const { open, copied } = browser();
    expect(await openLinkedInComposer("Meet Acme Pro")).toEqual({ opened: true, copied: true });
    expect(open).toHaveBeenCalledTimes(1);
    expect(open.mock.calls[0].slice(0, 2)).toEqual([
      linkedInComposerUrl("Meet Acme Pro"),
      "_blank",
    ]);
    expect(copied).toEqual(["Meet Acme Pro"]);
  });

  it("opens the tab before it waits for anything, while the click still counts", () => {
    const { open } = browser();
    void openLinkedInComposer("Meet Acme Pro");
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("gives LinkedIn's page no way back to this one", async () => {
    const { tab } = browser();
    await openLinkedInComposer("Meet Acme Pro");
    expect(tab.opener).toBeNull();
  });

  it("says when the browser blocked the tab", async () => {
    const { copied } = browser({ blocksTabs: true });
    expect(await openLinkedInComposer("Meet Acme Pro")).toEqual({ opened: false, copied: true });
    expect(copied).toEqual(["Meet Acme Pro"]);
  });

  it("claims no copy it did not make", async () => {
    browser({ clipboard: "refuses" });
    expect(await openLinkedInComposer("Meet Acme Pro")).toEqual({ opened: true, copied: false });
    browser({ clipboard: "missing" });
    expect(await openLinkedInComposer("Meet Acme Pro")).toEqual({ opened: true, copied: false });
    // A template with no caption leaves what is on the clipboard alone.
    const { copied } = browser();
    expect(await openLinkedInComposer("  ")).toEqual({ opened: true, copied: false });
    expect(copied).toEqual([]);
  });
});

describe("postedMessage", () => {
  const says = (over: Partial<Parameters<typeof postedMessage>[0]> = {}) =>
    postedMessage({
      opened: true,
      copied: true,
      caption: "Meet Acme Pro",
      downloaded: true,
      ...over,
    });
  const blocked = { opened: false };
  const noCaption = { copied: false, caption: "" };

  it("says what happened to the tab and the caption", () => {
    expect(says()).toBe(
      "LinkedIn is open in a new tab. Your caption is copied too, in case it didn't carry across. Attach the graphic from your downloads.",
    );
    expect(says(blocked)).toBe(
      "Your browser blocked the new tab. Your caption is copied. Open LinkedIn and paste it into a new post. Attach the graphic from your downloads.",
    );
  });

  it("mentions a copied caption only when there is one", () => {
    const refused = { copied: false };
    for (const over of [noCaption, refused]) {
      expect(says(over)).toBe(
        "LinkedIn is open in a new tab. Attach the graphic from your downloads.",
      );
    }
    expect(says({ ...blocked, ...refused })).toBe(
      "Your browser blocked the new tab. Copy your caption, then open LinkedIn and paste it into a new post. Attach the graphic from your downloads.",
    );
    expect(says({ ...blocked, ...noCaption })).toBe(
      "Your browser blocked the new tab. Open LinkedIn and start a new post. Attach the graphic from your downloads.",
    );
  });

  it("asks for the download first when there is no file yet, however the tab went", () => {
    for (const over of [{}, blocked, noCaption, { ...blocked, ...noCaption }]) {
      const before = says({ ...over, downloaded: false });
      expect(before).toMatch(/ Download your graphic, then attach it to your post\.$/);
      expect(before).not.toContain("your downloads");
    }
  });
});
