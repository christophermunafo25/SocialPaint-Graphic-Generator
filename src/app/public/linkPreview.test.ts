// What a pasted link previews as (D51). Apps read a preview from index.html
// without running this one, so every address, a public link's included,
// gives the same.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const html = readFileSync("index.html", "utf8");
const meta = (key: string) =>
  new RegExp(`<meta\\s+(?:name|property)="${key}"\\s+content="([^"]*)"`).exec(html)?.[1];

describe("a pasted link's preview", () => {
  it("is SocialPaint, in the same words wherever it is read from", () => {
    expect(/<title>([^<]*)<\/title>/.exec(html)?.[1]).toBe("SocialPaint");
    expect(meta("og:title")).toBe("SocialPaint");
    expect(meta("description")).toBeTruthy();
    expect(meta("og:description")).toBe(meta("description"));
  });

  it("names no address, which would stand in for every public link", () => {
    expect(html).not.toMatch(/property="og:url"|rel="canonical"/);
  });
});
