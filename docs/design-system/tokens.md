# Tokens

The token model, how to pick a token, and how a token changes. `foundations.md` says what each role means; this file says how the data works.

## 1. Model

| Collection | Modes | Count | Holds |
|---|---|---|---|
| Primitives | Value | 65 | Raw colors. Scopes are empty so they never appear in a picker, and no component reads one |
| Color | Light, Dark | 91 | Semantic colors. Every value is an alias to a primitive in both modes |
| Scale | Value | 60 | Space, radius, size, stroke, focus, type sizes and weights, the sans family, motion and layout |

Plus 15 text styles bound to `type/size/*`, `type/weight/*` and `font/sans`, and 7 effect styles whose colors are bound to Color tokens.

- **Names carry purpose.** Semantic names say what a token is for (`border/field`), never what it looks like. Primitive names follow their ramp (`gray/600`).
- **References are controlled.** Semantic tokens alias primitives and never repeat a raw value. Components read semantic tokens only.
- **Modes change values, not names.** Light and Dark are modes of one Color collection, so a frame or a theme switches every token at once. Scale has one mode.
- **Data is portable.** Every variable carries its CSS name as Web code syntax, and the exporter writes plain JSON (`design/tokens/master.tokens.json`) that `scripts/build-tokens.mjs` turns into `src/styles/tokens.css`.

## 2. Picking a token

Start from the role, never from the color you see.

| You need | Use |
|---|---|
| The background of a page | `surface/page` |
| A card on the page | `surface/card` with `border/raised` (`border/card-hover` on hover when the whole card is a link) |
| A panel, top bar, menu or dialog | `surface/raised` with `border/raised` |
| An input, select or text area | `surface/field` with `border/field` (`border/field-hover` on hover, `border/focus` when focused) |
| A well inside a card, or the canvas | `surface/sunken`, or `surface/stage` behind a template preview |
| A track, icon tile or progress track | `surface/soft` |
| The main action | `action/primary` under `action/on-primary` |
| Any other button | `action/neutral` with `border/strong`, or ghost |
| A selected row, nav item, chip or option | `state/selected` under `text/primary` |
| Supporting text or a quiet icon | `text/secondary` |
| A nav, menu or layer row at rest | `text/item` |
| A divider | `border/subtle` |
| An error or warning | `feedback/error*` or `feedback/warning*` with an icon and words |
| A badge that names a state (Connected, a live link) | `Badge tone`: `status/positive-*` or `status/active-*` for a good state, `status/neutral-surface` for any other, never a primitive |
| A chart bar or trend line | `accent/green` first, then `accent/blue`, `accent/purple`, `accent/pink`, `accent/warm` |
| The logo | `logo/mark` for the mark, `logo/ink` for the wordmark |

If no row fits, do not pick the nearest-looking color. Flag the gap in the pull request with the closest token you used and why.

## 3. How a token changes

1. CJ changes the variable in the Studio file, with its description saying what changed and why, dated. A description set through the Plugin API stores a typed apostrophe as `&#39;`, so write ’ there (the exporter unescapes either way).
2. The exporter runs against the Studio file: `design/tokens/figma-export/code.js` is plain Plugin API code, so a Claude session with the Figma connector runs `exportTokens()` through `use_figma`, one section at a time, and merges the result into `design/tokens/master.tokens.json`. CJ can also run it as a development plugin in Figma.
3. `npm run tokens` regenerates `src/styles/tokens.css`, and `npm run tokens:check` keeps them in step (CI runs it through `npm run verify`).
4. The pull request lists every token added, changed or removed and what reads it.

Never edit `tokens.css` or `master.tokens.json` by hand.

**The first export from the Studio file** (checked 2026-12-10: 65 primitives, 91 colors, 60 scale values, 15 text styles, 7 effect styles, no errors) changes `master.tokens.json` by exactly the 2026-12-10 rows in section 4 and nothing else. In `tokens.css` that adds `--logo-mark` and `--layout-sidebar-width`, sets `--radius-shell` to 0, and removes `--shadow-card`, `--elevation-card`, `--font-mono` and the five `.t-mono-*` classes. Every reader of a removed name moves to its replacement in the same pull request (section 5), or `npm run verify` fails.

## 4. Changes

### 2026-12-11

| Token | Change | Reason |
|---|---|---|
| `font/sans` | Inter Tight to Inter, its description dated | CJ moved the interface to Inter (D19) |
| The 15 text styles | Inter Regular and Medium through `font/sans`; sizes, line heights and tracking unchanged (J14) | Each binds its family to `font/sans` |

In `tokens.css` only `--font-sans` changes, to `"Inter Platform"`, the private name the chrome registers its self-hosted Inter under (`scripts/build-tokens.mjs` maps the family).

| Token | Change | Reason |
|---|---|---|
| The 15 text styles | Tracking on the D20 ramp (J15): Caption, Label/XS -1.5%; Body/M, Body/S, Label/M, Label/S -1.7%; Body/L, Label/L -1.9%; Title/Group, Title/Card -2.1%; Title/Page, Title/Section -2.5%; Title/Display, Title/Metric -3% | CJ asked for -1.5% at the smallest text, tighter as size grows (D20) |

In `tokens.css` the fifteen `--type-*-tracking` values change, and every `.t-*` class follows.

| Token | Change | Reason |
|---|---|---|
| The six Title styles | Tracking to -4% (Display and Metric from -3%, Page and Section from -2.5%, Group and Card from -2.1%) | CJ set headings at -4% (D21) |

In `tokens.css` the six `--type-title-*-tracking` values change to `-0.04em`.

### 2026-12-10

| Token | Change | Reason |
|---|---|---|
| `logo/mark` | Added, `green/slime` in both themes | CJ made the mark Slime; the wordmark stays on `logo/ink` |
| `layout/sidebar-width` | Added, 240 | The Studio sidebar (it was 280 in CSS) |
| `radius/shell` | 16 to 0 | The sidebar runs flush |
| `radius/lg`, `radius/xl` | Descriptions: cards and panels on `radius/lg`, dialogs on `radius/xl` | The Studio screens |
| `surface/card`, `border/raised`, `border/card` | Descriptions: cards are flat on a `border/raised` hairline | CJ chose flat cards |
| `shadow/card`, `Elevation/Card` | Removed | Flat cards, no drop shadows |
| `font/mono`, Mono/Display, Mono/M, Mono/S, Mono/Eyebrow, Mono/Code | Removed | Inter Tight only |
| `stroke/thin` | Deprecated, kept until its last use in code is gone | Cards no longer draw a 0.5 edge |

## 5. Deprecated

Do not use these in new work. Each has a replacement and leaves when its last use is gone.

| Deprecated | Use instead |
|---|---|
| `stroke/thin` | `stroke/hairline` |
| `--font-mono`, `.t-mono-*` | Label/XS, Caption/M, Body/M or Title/Metric with tabular figures |
| `--elevation-card`, `--shadow-card` | Nothing: cards are flat. Menus, popovers and toasts take `Elevation/2 Overlay` and dialogs `Elevation/3 Floating` (`foundations.md` section 5) |
| The draft Studio variables (`bg/*`, `border/default`, `accent/brand`) | Their tokens in `foundations.md` section 1; they no longer exist in the file |
| The older names (`--bg-*`, `--fill-*`, `--state-primary`, `--ink`, `--background`, `--muted-foreground`, `--editor-accent` and the rest), most of them aliases of a token and some holding a value of their own | The token for the same role in section 2. They were removed in Studio S7, so they draw nothing |
