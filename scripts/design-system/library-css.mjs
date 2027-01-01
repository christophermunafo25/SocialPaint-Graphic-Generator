/* The one CSS generator for the design system's tokens.
 *
 * Both `npm run tokens` (scripts/build-tokens.mjs, which writes
 * src/styles/tokens.css, the file the app loads) and `npm run ds:tokens`
 * (scripts/design-system/library-tokens.mjs, which writes
 * design/tokens/library/tokens.css) build their CSS here from
 * design/tokens/library/library.tokens.json, so the two files cannot drift:
 * only their header comments differ.
 *
 * The JSON is read from the Figma file "SocialPaint · Component Library (Copy)"
 * (8K6iN4Sdy9B7CeXeyPFm73), the design system's source of truth since
 * 2026-12-11 (docs/design-system/README.md). Never edit it or the outputs by
 * hand: change Figma, re-export with design/tokens/library/export.js, then
 * run `npm run ds:tokens` and `npm run tokens`.
 *
 * The CSS:
 *   :root                     primitives, the Scale collection, the Context
 *                             collection's App values, text styles
 *   @media reduced motion     the motion durations at zero
 *   [data-context="editor"]   the Context collection's Editor values (D38)
 *   [data-theme="light"]      Color tokens, Light values
 *   [data-theme="dark"]       Color tokens, Dark values
 *   [data-theme]              composites built from themed tokens (the
 *                             effect styles), declared on every theme scope
 *                             so a nested [data-theme] recomputes them
 *   .t-*                      one class per text style, trimmed to cap height
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import prettier from "prettier";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const LIBRARY_JSON = path.join(root, "design/tokens/library/library.tokens.json");

export async function loadLibraryTokens() {
  return JSON.parse(await readFile(LIBRARY_JSON, "utf8"));
}

// The app registers its chrome faces under private names so a tenant's font
// can never collide with them (docs/design-system/foundations.md, Typography;
// D56). Figma holds the public family names. Buvera falls back to Inter Tight,
// so a label still reads as one where its file is missing. A family that is
// not here fails the build.
export const FAMILY_STACK = {
  "Inter Tight": '"Inter Tight Platform", system-ui, -apple-system, sans-serif',
  Buvera: '"Buvera Platform", "Inter Tight Platform", system-ui, -apple-system, sans-serif',
};
// Inter spells the style "Semi Bold" and Inter Tight "SemiBold".
export const WEIGHT = { Regular: 400, Medium: 500, "Semi Bold": 600, SemiBold: 600 };

const color = (hex) => {
  const h = hex.replace("#", "").toLowerCase();
  if (h.length === 6) return `#${h}`;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  const a = Math.round((parseInt(h.slice(6, 8), 16) / 255) * 100) / 100;
  return `rgb(${r} ${g} ${b} / ${a})`;
};
const px = (n) => (n === 0 ? "0" : `${n}px`);
export const slug = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9/]+/g, "-")
    .replace(/\//g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
// Rounded to a ten-thousandth of an em, so -0.25% stays -0.0025em.
const tracking = (v) => {
  const n = parseFloat(v);
  if (!n) return "0";
  return v.endsWith("%") ? `${Math.round(n * 100) / 10000}em` : v;
};

/** The CSS body (everything after the header comment), unformatted. */
export function libraryCss(tokens) {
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

  // ------------------------------------------------------------ :root
  const rootLines = ["/* Primitives: raw values. Components never read these directly. */"];
  for (const p of Object.values(tokens.primitives)) rootLines.push(`${p.css}: ${color(p.value)};`);

  // Scale: the unit comes from the token's type and its name. A name that
  // matches no rule fails the build, so a new group in Figma is a decision
  // here and never a silent guess.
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

  // Context tokens take their App value everywhere; the template editor's
  // root carries data-context="editor" and gets the Editor value, an alias
  // to Scale.
  const contextValue = (v, name) =>
    typeof v === "number" ? px(v) : scaleVar(v, `Context "${name}"`);
  const editorLines = [];
  rootLines.push("/* Context: App values. The editor overrides them below. */");
  for (const [name, c] of Object.entries(tokens.context ?? {})) {
    rootLines.push(`${c.css}: ${contextValue(c.app, name)};`);
    editorLines.push(`${c.css}: ${contextValue(c.editor, name)}; /* ${name} */`);
  }

  // Text styles: one font shorthand and one tracking value per style, and
  // one class each. Every style trims to cap height, as the file has them.
  const classes = [];
  rootLines.push(
    "/* Text styles (font shorthand + tracking). Apply them with the .t-* classes. */",
  );
  for (const [name, s] of Object.entries(tokens.textStyles)) {
    const key = slug(name);
    const weight = WEIGHT[s.style];
    if (!weight) throw new Error(`No weight for "${s.style}" (${name})`);
    if (!FAMILY_STACK[s.family]) throw new Error(`No font stack for "${s.family}" (${name})`);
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

  // ------------------------------------------------------------ themes
  const light = [];
  const dark = [];
  for (const [name, c] of Object.entries(tokens.color)) {
    light.push(`${c.css}: ${refVar(c.light, name)}; /* ${name} */`);
    dark.push(`${c.css}: ${refVar(c.dark, name)}; /* ${name} */`);
  }

  // Composites from effect styles, named after the style.
  const composite = [];
  for (const [name, style] of Object.entries(tokens.effectStyles)) {
    const parts = style.layers.map((e) => {
      const c = e.colorVar ? refVar(e.colorVar, name) : color(e.color);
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

  const css = `:root {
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
  const counts = {
    primitives: Object.keys(tokens.primitives).length,
    color: Object.keys(tokens.color).length,
    scale: Object.keys(tokens.scale).length,
    context: Object.keys(tokens.context ?? {}).length,
    textStyles: classes.length,
    effects: Object.keys(tokens.effectStyles).length,
  };
  return { css, counts };
}

/** The header every generated tokens.css starts with. */
export function cssHeader(tokens, rebuild) {
  return `/* GENERATED FILE. Do not edit.
   Source: design/tokens/library/library.tokens.json, exported ${tokens.source.exported} from the
   Figma file "${tokens.source.name}" (${tokens.source.figmaFile}).
   Rebuild: ${rebuild}. */`;
}

export async function format(text, file, parser) {
  const options = (await prettier.resolveConfig(file)) ?? {};
  return prettier.format(text, { ...options, parser, filepath: file });
}
