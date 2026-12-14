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
 *   tokens.css        the CSS the app will load once Phase L1 of
 *                     docs/design/component-library/ swaps it in for
 *                     src/styles/tokens.css. Same shape as that file:
 *                     :root (primitives, scale, text styles), reduced motion,
 *                     [data-context="editor"], [data-theme="light"],
 *                     [data-theme="dark"], composites,
 *                     and one .t-* class per text style.
 *   tokens.dtcg.json  the same tokens in the W3C Design Tokens Community
 *                     Group format, for tools other than this repo.
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import prettier from "prettier";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const DIR = path.join(root, "design/tokens/library");
const SRC = path.join(DIR, "library.tokens.json");
const OUT_CSS = path.join(DIR, "tokens.css");
const OUT_DTCG = path.join(DIR, "tokens.dtcg.json");
const check = process.argv.includes("--check");

const tokens = JSON.parse(await readFile(SRC, "utf8"));

// ---------------------------------------------------------------- helpers
const color = (hex) => {
  const h = hex.replace("#", "").toLowerCase();
  if (h.length === 6) return `#${h}`;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  const a = Math.round((parseInt(h.slice(6, 8), 16) / 255) * 100) / 100;
  return `rgb(${r} ${g} ${b} / ${a})`;
};
const px = (n) => (n === 0 ? "0" : `${n}px`);
const slug = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9/]+/g, "-")
    .replace(/\//g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

// A Color value points at a primitive or at another Color token. Anything
// else is an error in the export.
const refVar = (ref, owner) => {
  if (tokens.primitives[ref]) return `var(${tokens.primitives[ref].css})`;
  if (tokens.color[ref]) return `var(${tokens.color[ref].css})`;
  throw new Error(`${owner} points at "${ref}", which is neither a primitive nor a Color token`);
};
const scaleVar = (name, owner) => {
  const s = tokens.scale[name];
  if (!s) throw new Error(`${owner} is bound to unknown Scale token "${name}"`);
  return `var(${s.css})`;
};

// The app registers its chrome face under a private name so a tenant's font
// can never collide with it (docs/design-system/foundations.md, Typography).
const FAMILY_STACK = {
  Inter: '"Inter Platform", system-ui, -apple-system, sans-serif',
};
const WEIGHT = { Regular: 400, Medium: 500, "Semi Bold": 600 };
const tracking = (v) => {
  const n = parseFloat(v);
  if (!n) return "0";
  return v.endsWith("%") ? `${Math.round(n * 10) / 1000}em` : v;
};

// ---------------------------------------------------------------- :root
const rootLines = ["/* Primitives: raw values. Components never read these directly. */"];
for (const p of Object.values(tokens.primitives)) rootLines.push(`${p.css}: ${color(p.value)};`);

const LENGTH = /^--(space|radius|size|type-size|layout)-|^--stroke-|^--focus-offset$/;
const scaleValue = (name, s) => {
  if (s.type === "STRING") {
    if (/^--font-/.test(s.css)) {
      const stack = FAMILY_STACK[s.value];
      if (!stack) throw new Error(`No font stack for "${s.value}" (${name})`);
      return stack;
    }
    if (/^--motion-easing-/.test(s.css)) return s.value;
  } else if (s.type === "FLOAT") {
    if (LENGTH.test(s.css)) return px(s.value);
    if (/^--type-weight-/.test(s.css)) return String(s.value);
    if (/^--motion-duration-/.test(s.css)) return `${s.value}ms`;
  }
  throw new Error(`No unit rule for Scale token "${name}" (${s.css}, ${s.type})`);
};
rootLines.push("/* Scale: spacing, radius, sizes, strokes, type, fonts and motion. */");
const durations = [];
for (const [name, s] of Object.entries(tokens.scale)) {
  rootLines.push(`${s.css}: ${scaleValue(name, s)};`);
  if (/^--motion-duration-/.test(s.css) && s.value !== 0) durations.push(s.css);
}

// Context tokens take their App value everywhere; the template editor's root
// carries data-context="editor" and gets the Editor value, an alias to Scale.
const contextValue = (v, name) =>
  typeof v === "number" ? px(v) : scaleVar(v, `Context "${name}"`);
const editorLines = [];
rootLines.push("/* Context: App values. The editor overrides them below. */");
for (const [name, c] of Object.entries(tokens.context ?? {})) {
  rootLines.push(`${c.css}: ${contextValue(c.app, name)};`);
  editorLines.push(`${c.css}: ${contextValue(c.editor, name)}; /* ${name} */`);
}

const classes = [];
rootLines.push("/* Text styles (font shorthand + tracking). Apply them with the .t-* classes. */");
for (const [name, s] of Object.entries(tokens.textStyles)) {
  const key = slug(name);
  const weight = WEIGHT[s.style];
  if (!weight) throw new Error(`No weight for "${s.style}" (${name})`);
  if (s.leadingTrim !== "CAP_HEIGHT")
    throw new Error(`Text style "${name}" does not trim to cap height`);
  const fam = s.bound?.family ? scaleVar(s.bound.family, name) : FAMILY_STACK[s.family];
  const size = s.bound?.size ? scaleVar(s.bound.size, name) : px(s.size);
  const wt = s.bound?.weight ? scaleVar(s.bound.weight, name) : String(weight);
  rootLines.push(`--type-${key}: ${wt} ${size}/${s.lineHeight} ${fam};`);
  rootLines.push(`--type-${key}-tracking: ${tracking(s.letterSpacing)};`);
  const decl = [`font: var(--type-${key});`, `letter-spacing: var(--type-${key}-tracking);`];
  if (s.textCase === "UPPER") decl.push("text-transform: uppercase;");
  decl.push("text-box: trim-both cap alphabetic;");
  if (name === "Title/Metric") decl.push("font-variant-numeric: tabular-nums;");
  classes.push(`.t-${key} {\n${decl.join("\n")}\n}`);
}

// ---------------------------------------------------------------- themes
const light = [];
const dark = [];
for (const [name, c] of Object.entries(tokens.color)) {
  light.push(`${c.css}: ${refVar(c.light, name)}; /* ${name} */`);
  dark.push(`${c.css}: ${refVar(c.dark, name)}; /* ${name} */`);
}

const composite = [];
for (const [name, style] of Object.entries(tokens.effectStyles)) {
  const parts = style.layers.map((e) => {
    const c = e.colorVar ? `var(${tokens.color[e.colorVar].css})` : color(e.color);
    return `${e.type === "INNER_SHADOW" ? "inset " : ""}${px(e.x)} ${px(e.y)} ${px(e.blur)} ${px(e.spread || 0)} ${c}`;
  });
  // Figma's Glass and background blur radius is twice the CSS blur radius.
  // Glass also saturates what it refracts; a plain background blur only blurs.
  const backdrop = style.backdrop
    ? `blur(${px(style.backdrop.radius / 2)})${style.backdrop.type === "GLASS" ? " saturate(180%)" : ""}`
    : null;
  // A style with no shadows is a backdrop alone (Elevation/Backdrop), so its own name carries the filter.
  if (parts.length) composite.push(`--${slug(name)}: ${parts.join(", ")};`);
  else if (backdrop) composite.push(`--${slug(name)}: ${backdrop};`);
  if (parts.length && backdrop) composite.push(`--${slug(name)}-backdrop: ${backdrop};`);
}

// ---------------------------------------------------------------- CSS
const header = `/* GENERATED FILE. Do not edit.
   Source: design/tokens/library/library.tokens.json, exported ${tokens.source.exported} from the
   Figma file "${tokens.source.name}" (${tokens.source.figmaFile}).
   Rebuild: npm run ds:tokens. ds:tokens:check fails if this file and the JSON disagree. */`;
const css = `${header}

:root {
${rootLines.join("\n")}
}

/* With reduced motion on, durations are zero. */
@media (prefers-reduced-motion: reduce) {
:root {
${durations.map((d) => `${d}: 0ms;`).join("\n")}
}
}

/* The template editor keeps its tighter corners (D38). */
[data-context="editor"] {
${editorLines.join("\n")}
}

[data-theme="light"] {
${light.join("\n")}
}

[data-theme="dark"] {
${dark.join("\n")}
}

[data-theme] {
${composite.join("\n")}
}

/* Text style classes, one per Figma text style. Each trims to cap height. */
${classes.join("\n\n")}
`;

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
const fmt = async (text, file, parser) => {
  const options = (await prettier.resolveConfig(file)) ?? {};
  return prettier.format(text, { ...options, parser, filepath: file });
};
const outputs = [
  [OUT_CSS, await fmt(css, OUT_CSS, "css")],
  [OUT_DTCG, await fmt(JSON.stringify(dtcg), OUT_DTCG, "json")],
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
  const counts = {
    primitives: Object.keys(tokens.primitives).length,
    color: Object.keys(tokens.color).length,
    scale: Object.keys(tokens.scale).length,
    context: Object.keys(tokens.context ?? {}).length,
    textStyles: classes.length,
    effects: Object.keys(tokens.effectStyles).length,
  };
  console.log(
    `Wrote design/tokens/library/tokens.css and tokens.dtcg.json ${JSON.stringify(counts)}`,
  );
}
