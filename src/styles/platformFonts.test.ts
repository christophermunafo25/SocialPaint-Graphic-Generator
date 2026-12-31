import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Chrome faces live under private " Platform" names so a tenant font can never
// shadow them, and a template's catalogue font is never shadowed by the chrome
// (the Neuething incident, 2026-08-05). See the policy note in socialpaint.css.
const dir = path.dirname(fileURLToPath(import.meta.url));
const sheets = readdirSync(dir)
  .filter((f) => f.endsWith(".css"))
  .map((f) => ({ file: f, css: readFileSync(path.join(dir, f), "utf8") }));
const faces = sheets.flatMap(({ file, css }) =>
  [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map((m) => ({ file, body: m[1] })),
);
const family = (body: string) => /font-family:\s*["']([^"']+)["']/.exec(body)?.[1];

describe("platform fonts", () => {
  it("registers every @font-face under a private Platform name", () => {
    expect(faces.length).toBeGreaterThan(0);
    for (const { file, body } of faces) expect(family(body), file).toMatch(/ Platform$/);
  });

  it("points every @font-face url() at a file that exists", () => {
    for (const { file, body } of faces) {
      for (const [, url] of body.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
        expect(existsSync(path.resolve(dir, url)), `${file}: ${url}`).toBe(true);
      }
    }
  });

  // The generated tokens. Figma holds the public family names and the generator
  // writes the private stacks (scripts/design-system/library-css.mjs).
  const tokens = sheets.find((s) => s.file === "tokens.css")!.css;
  const stackOf = (name: string) =>
    new RegExp(`${name}:\\s*([^;]+);`).exec(tokens)?.[1].trim() ?? "";

  // What a stack may end in. Every name before these is a face of the app's own.
  const FALLBACKS = ["system-ui", "-apple-system", "sans-serif"];

  it.each(["--font-sans", "--font-label"])("names only Platform families in %s", (name) => {
    const stack = stackOf(name)
      .split(",")
      .map((face) => face.trim());
    const named = stack.filter((face) => !FALLBACKS.includes(face));
    expect(named[0]).toBe(stack[0]);
    for (const face of named) expect(face).toMatch(/^"[^"]+ Platform"$/);
    // Buvera's file is not in the repo while it is public, so the labels need
    // a face behind it that is.
    const registered = new Set(faces.map(({ body }) => family(body)));
    expect(named.some((face) => registered.has(face.slice(1, -1)))).toBe(true);
  });
});
