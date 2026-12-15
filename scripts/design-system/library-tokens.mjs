#!/usr/bin/env node
/* Builds the library token outputs from design/tokens/library/library.tokens.json.
 *
 * The JSON is read from the Figma file "SocialPaint · Component Library (Copy)"
 * (8K6iN4Sdy9B7CeXeyPFm73), the design system's source of truth since
 * 2026-12-11 (docs/design-system/README.md). Never edit the outputs by hand:
 * change Figma, re-export with design/tokens/library/export.js, then run
 * `npm run ds:tokens`. `npm run ds:tokens:check` fails when an output is out of
 * date with the JSON.
 *
 * Outputs (both in design/tokens/library/):
 *   tokens.css        the same CSS as src/styles/tokens.css, the file the
 *                     app loads (`npm run tokens`); both are built by
 *                     library-css.mjs and only their header comments differ.
 *   tokens.dtcg.json  the same tokens in the W3C Design Tokens Community
 *                     Group format, for tools other than this repo.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { WEIGHT, cssHeader, format, libraryCss, loadLibraryTokens, root } from "./library-css.mjs";

const DIR = path.join(root, "design/tokens/library");
const OUT_CSS = path.join(DIR, "tokens.css");
const OUT_DTCG = path.join(DIR, "tokens.dtcg.json");
const check = process.argv.includes("--check");

const tokens = await loadLibraryTokens();

// ---------------------------------------------------------------- CSS
// The same CSS src/styles/tokens.css carries (scripts/build-tokens.mjs);
// only the header differs.
const { css: body, counts } = libraryCss(tokens);
const css = `${cssHeader(tokens, "npm run ds:tokens. ds:tokens:check fails if this file and the JSON disagree")}

${body}`;

// ---------------------------------------------------------------- DTCG
const dtcgRef = (ref) =>
  `{${tokens.primitives[ref] ? "primitive" : "color"}.${ref.replace(/\//g, ".")}}`;
const setPath = (obj, segments, value) => {
  let node = obj;
  for (const s of segments.slice(0, -1)) node = node[s] ??= {};
  node[segments.at(-1)] = value;
};
const dtcg = {
  $description: tokens.$description,
  primitive: {},
  color: {},
  scale: {},
  context: {},
  typography: {},
  shadow: {},
};
for (const [name, p] of Object.entries(tokens.primitives))
  setPath(dtcg.primitive, name.split("/"), { $type: "color", $value: p.value });
for (const [name, c] of Object.entries(tokens.color)) {
  const entry = {
    $type: "color",
    $value: dtcgRef(c.light),
    $extensions: {
      "ai.socialpaint.modes": { light: dtcgRef(c.light), dark: dtcgRef(c.dark) },
      "ai.socialpaint.css": c.css,
    },
  };
  if (c.description) entry.$description = c.description;
  setPath(dtcg.color, name.split("/"), entry);
}
for (const [name, s] of Object.entries(tokens.scale)) {
  const type = /^--(space|radius|size|type-size|layout|stroke|focus)/.test(s.css)
    ? "dimension"
    : /^--type-weight-/.test(s.css)
      ? "fontWeight"
      : /^--font-/.test(s.css)
        ? "fontFamily"
        : /^--motion-duration-/.test(s.css)
          ? "duration"
          : /^--motion-easing-/.test(s.css)
            ? "cubicBezier"
            : "number";
  const value =
    type === "dimension"
      ? `${s.value}px`
      : type === "duration"
        ? `${s.value}ms`
        : type === "cubicBezier"
          ? s.value
              .replace(/^cubic-bezier\(|\)$/g, "")
              .split(",")
              .map(Number)
          : s.value;
  const entry = { $type: type, $value: value, $extensions: { "ai.socialpaint.css": s.css } };
  if (s.description) entry.$description = s.description;
  setPath(dtcg.scale, name.split("/"), entry);
}
for (const [name, c] of Object.entries(tokens.context ?? {})) {
  const dim = (v) => (typeof v === "number" ? `${v}px` : `{scale.${v.replace(/\//g, ".")}}`);
  const entry = {
    $type: "dimension",
    $value: dim(c.app),
    $extensions: {
      "ai.socialpaint.modes": { app: dim(c.app), editor: dim(c.editor) },
      "ai.socialpaint.css": c.css,
    },
  };
  if (c.description) entry.$description = c.description;
  setPath(dtcg.context, name.split("/"), entry);
}
for (const [name, s] of Object.entries(tokens.textStyles))
  setPath(dtcg.typography, name.split("/"), {
    $type: "typography",
    $value: {
      fontFamily: s.family,
      fontWeight: WEIGHT[s.style],
      fontSize: `${s.size}px`,
      lineHeight: s.lineHeight,
      letterSpacing: s.letterSpacing,
    },
    $description: s.description,
    $extensions: { "ai.socialpaint.class": s.class },
  });
for (const [name, e] of Object.entries(tokens.effectStyles))
  setPath(dtcg.shadow, name.split("/"), {
    ...(e.backdrop ? { $extensions: { "ai.socialpaint.backdrop": e.backdrop } } : {}),
    $type: "shadow",
    $value: e.layers.map((l) => ({
      offsetX: `${l.x}px`,
      offsetY: `${l.y}px`,
      blur: `${l.blur}px`,
      spread: `${l.spread}px`,
      color: `{color.${l.colorVar.replace(/\//g, ".")}}`,
    })),
    $description: e.description,
  });

// ---------------------------------------------------------------- write
const outputs = [
  [OUT_CSS, await format(css, OUT_CSS, "css")],
  [OUT_DTCG, await format(JSON.stringify(dtcg), OUT_DTCG, "json")],
];

if (check) {
  const stale = [];
  for (const [file, text] of outputs) {
    let current = "";
    try {
      current = await readFile(file, "utf8");
    } catch {
      /* a missing file counts as stale */
    }
    if (current !== text) stale.push(path.relative(root, file));
  }
  if (stale.length) {
    console.error(`Out of date: ${stale.join(", ")}. Run \`npm run ds:tokens\`.`);
    process.exit(1);
  }
  console.log("The library token outputs are up to date.");
} else {
  for (const [file, text] of outputs) await writeFile(file, text);
  console.log(
    `Wrote design/tokens/library/tokens.css and tokens.dtcg.json ${JSON.stringify(counts)}`,
  );
}
