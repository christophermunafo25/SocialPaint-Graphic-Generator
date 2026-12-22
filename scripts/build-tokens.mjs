#!/usr/bin/env node
/* Builds src/styles/tokens.css, the tokens the app loads, from
 * design/tokens/library/library.tokens.json.
 *
 * The JSON is exported from the Figma file "SocialPaint · Component Library
 * (Copy)" (8K6iN4Sdy9B7CeXeyPFm73), the design system's source of truth
 * (docs/design-system/tokens.md). The CSS comes from
 * scripts/design-system/library-css.mjs, the same module `npm run ds:tokens`
 * uses for design/tokens/library/tokens.css, so the two files match except
 * for their header comments.
 *
 * Never edit tokens.css by hand: change Figma, re-export the JSON with
 * design/tokens/library/export.js, then run `npm run tokens`.
 * `npm run tokens:check` fails when tokens.css is out of date with the JSON,
 * or when another stylesheet in src/styles declares a name that tokens.css
 * owns at theme level (CI runs it through `npm run verify`).
 */
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  cssHeader,
  format,
  libraryCss,
  loadLibraryTokens,
  root,
} from "./design-system/library-css.mjs";

const OUT = path.join(root, "src/styles/tokens.css");
const check = process.argv.includes("--check");

const tokens = await loadLibraryTokens();
const { css: body, counts } = libraryCss(tokens);
const css = `${cssHeader(tokens, "npm run tokens. tokens:check fails if this file and the JSON disagree")}

${body}`;
const formatted = await format(css, OUT, "css");

// ---------------------------------------------------------------- shadows
// A token is defined once. Another stylesheet may override one inside a
// component selector, but a theme-level declaration (:root, html, .dark or
// [data-theme...], bare or inside @media) of a name that tokens.css owns
// would shadow it, so --check fails on it.
const THEME_SELECTOR = /^(:root|html|\.dark|\[data-theme(="(light|dark)")?\])$/;
const declaredNames = (text) => new Set(text.match(/--[\w-]+(?=\s*:)/g) ?? []);
const stripComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));

function themeLevelDeclarations(text) {
  const found = [];
  const stack = [];
  let buf = "";
  let line = 1;
  let declLine = 0;
  for (const ch of stripComments(text)) {
    if (ch === "{") {
      stack.push(buf.trim().replace(/\s+/g, " "));
      buf = "";
    } else if (ch === "}") {
      stack.pop();
      buf = "";
    } else if (ch === ";") {
      const m = buf.trim().match(/^(--[\w-]+)\s*:/);
      const selectors = stack.filter((s) => !s.startsWith("@media") && !s.startsWith("@supports"));
      const themeLevel =
        selectors.length > 0 &&
        selectors.every((s) => s.split(",").every((part) => THEME_SELECTOR.test(part.trim())));
      if (m && themeLevel) found.push({ name: m[1], line: declLine, scope: stack.join(" > ") });
      buf = "";
    } else {
      if (!buf.trim() && ch.trim()) declLine = line;
      buf += ch;
    }
    if (ch === "\n") line += 1;
  }
  return found;
}

async function findShadows() {
  const stylesDir = path.dirname(OUT);
  const owned = declaredNames(formatted);
  const files = (await readdir(stylesDir)).filter((f) => f.endsWith(".css") && f !== "tokens.css");
  for (const file of files) {
    const text = await readFile(path.join(stylesDir, file), "utf8");
    for (const d of themeLevelDeclarations(text)) {
      if (owned.has(d.name)) {
        problems.push(`${file}:${d.line} declares ${d.name} in ${d.scope}; tokens.css owns it`);
      }
    }
  }
}

const problems = [];
if (check) {
  let current = "";
  try {
    current = await readFile(OUT, "utf8");
  } catch {
    /* missing file counts as stale */
  }
  if (current !== formatted) {
    problems.push("src/styles/tokens.css is out of date. Run `npm run tokens`.");
  }
  await findShadows();
  if (problems.length) {
    for (const p of problems) console.error(p);
    process.exit(1);
  }
  console.log("tokens.css is up to date, and no stylesheet shadows a token.");
} else {
  await writeFile(OUT, formatted);
  console.log(`Wrote src/styles/tokens.css ${JSON.stringify(counts)}`);
}
