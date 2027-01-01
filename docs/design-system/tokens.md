# Tokens

The token model, how to pick a token, how tokens move from Figma to code, and exactly what the library changes in code. `foundations.md` says what each role means; this file says how the data works.

## 1. Model

| Collection | Modes | Count | Holds |
|---|---|---|---|
| Primitives | Value | 74 | Raw colors: `gray/0` to `gray/950` (with the 750, 870, 880 and 890 steps the dark surfaces need), `neutral/*` (the wordmark's warm neutrals), the five brand families (green, blue, pink, warm, purple), `red/*`, `amber/*`, `blue/selection`, `alpha/black-*`, `alpha/white-*`, `alpha/ink-*`, `alpha/transparent`. Scopes are empty, so they never appear in a picker, and no component reads one |
| Color | Light, Dark | 118 | Semantic colors. Every value is an alias to a primitive in both modes, directly or through another Color token (`segment/track` aliases `field/fill`) |
| Scale | Value | 70 | Space, radius, size, stroke, focus, layout, type sizes and weights, the two type families, motion durations and easings |
| Context | App, Editor | 7 | Values that change with where they are used: `radius/control`, `radius/pill`, `radius/area`, `radius/menu`, `radius/card`, `size/control` and `space/control-y`. Each mode holds a number or aliases a Scale token. The template editor sets Editor (D38) |

Plus 23 text styles bound to `type/size/*`, `type/weight/*` and `font/sans` or `font/label`, and 7 effect styles whose colors are bound to `shadow/*` and `glass/*` tokens. `Elevation/Glass` also carries Figma's Glass effect, exported as its `backdrop` and written to CSS as `--elevation-glass-backdrop`.

- **Names carry purpose.** Semantic names say what a token is for (`field/fill`), never what it looks like. Primitive names follow their ramp (`gray/600`).
- **References are controlled.** Semantic tokens alias primitives and never repeat a raw value. Components read semantic tokens only.
- **Modes change values, not names.** Light and Dark are modes of one Color collection, so a frame or a theme switches every token at once. App and Editor are modes of the Context collection, so the editor switches its corners the same way (`[data-context="editor"]` in CSS). Scale has one mode.
- **Every token is described.** Each variable and style carries a description that says where it is used and why, dated where a decision set it. The descriptions travel into `library.tokens.json`.
- **Every variable has Web code syntax**, its CSS name wrapped in `var()`, and the exporter refuses a variable without one.

## 2. Naming

- Color: `role/variant` (`surface/raised`, `text/field-label`, `action/primary-hover`, `menu/text-secondary`). Hover, pressed and on-color siblings use `-hover`, `-pressed` and `on-` (`action/on-primary`).
- Scale: `kind/step` (`space/16`, `radius/lg`, `size/control-md`, `stroke/focus`, `type/size/13`, `type/weight/semibold`, `motion/duration/base`).
- Brand families: `accent/`, `deep/`, `tint/`, `wash/` plus the family (`accent/green`, `tint/purple`).
- CSS: the Figma name with slashes turned into dashes, lowercase (`--surface-raised`, `--type-size-13`). Text styles become `--type-<style>` (the font shorthand) and `--type-<style>-tracking`, plus a `.t-<style>` class. Effect styles become `--elevation-<job>` (`--elevation-overlay`).

## 3. Picking a token

Start from the role, never from the color you see.

| You need | Use |
|---|---|
| The canvas: under the Sidebar and round the page's panel | `surface/page` |
| The page in its panel, its top bar and rails | `surface/shell` |
| A card | `surface/card` with `Elevation/Card` and a `border/raised` edge, 0.5 at the top and bottom and 1 at the sides; `Elevation/Card hover` on hover when the whole card is a link (J49, J54) |
| A card that shows a graphic | A framed card: `surface/card` with `Elevation/Card`, 8 padding, the graphic inside at `radius/xl` with no shadow and the copy under it (J50) |
| A panel | `surface/raised` with `border/raised` |
| A menu, open Select, pop-up, dialog or Sheet | Glass: the surface beneath at 65% with `Elevation/Glass` and no border; a dialog or Sheet sits on `surface/backdrop` with `Elevation/Backdrop` (J48) |
| A Tooltip or Toast | `menu/surface` with `menu/border`, text on `menu/text` and `menu/text-secondary`, hover `menu/hover` |
| An input, text area or search field | `field/fill` with no border (in Dark `gray/850`, lighter than the surface it sits on, D24), `field/fill-hover` on hover, a 1px `focus/ring` when focused, a 1px `feedback/error` when invalid |
| A Select | `select/fill` with `select/border` (`select/border-hover` on hover) |
| A segmented control | `segment/track`; the selected segment `segment/thumb` with `segment/thumb-border` and `Elevation/Thumb`; hover `segment/hover` |
| A toggle, checkbox or radio | Off `control/track` (toggle) or `surface/field` (box, radio) with `border/control`; on `control/on` with `control/on-mark`; knob `control/thumb` |
| A well inside a card, or the canvas | `surface/sunken`, or `surface/stage` behind a template preview |
| A track, icon tile or element tile | `surface/soft` |
| The main action | `action/primary` under `action/on-primary` |
| Any other button | `action/neutral` with `border/strong` (Secondary), or Ghost: no fill, `state/hover` on hover |
| The Send button | `action/accent` under `action/on-accent` |
| A destructive action | `action/danger` under `action/on-danger`; inside a menu, `menu/danger-text` |
| A selected row, nav item, chip or option | `state/selected` under `text/primary` |
| Supporting text, meta | `text/secondary` |
| A nav row at rest | `text/secondary`, and `text/primary` once it is hovered or selected |
| A menu or layer row at rest | `text/item` |
| The 8px label above a rail control | `text/field-label` |
| An icon | `icon/default`, `icon/active` when its control is hovered, pressed, focused or selected, `icon/disabled` |
| A divider | `border/subtle` (`menu/border` inside menus) |
| A corner | By what the part is: search, a filter, a chip, a segment or an icon alone `radius/pill`; a text button, a field with a name above it, a nav row or a Toast `radius/control`; a menu `radius/menu`; a card or dialog `radius/card` (`foundations.md` section 4) |
| An error or warning | `feedback/error*` or `feedback/warning*` with an icon and words |
| A badge that names a state | The Badge tone: `status/positive-*` or `status/active-*` for a good state, `status/neutral-surface` for any other |
| A chart bar or trend line | `accent/green` for the hovered or only series and `tint/green` for the rest, then `accent/blue`, `accent/purple`, `accent/pink`, `accent/warm` for further series |
| The logo | `logo/mark` for the mark, `logo/ink` for the wordmark, `plate/*` behind it on photos |
| A shadow | An effect style, never a shadow token on its own |

If no row fits, do not pick the nearest-looking color. Flag the gap in the pull request with the closest token you used and why.

## 4. Format

| File | What it is | Edited by |
|---|---|---|
| `design/tokens/library/library.tokens.json` | Every primitive, color (with both modes, the resolved hex and the primitive it lands on), scale value, text style and effect style, with descriptions and scopes | The exporter, then `prettier` |
| `design/tokens/library/tokens.css` | The CSS the app loads after Phase L1: `:root` (primitives, scale, text styles), a reduced-motion block, `[data-theme="light"]`, `[data-theme="dark"]`, `[data-theme]` composites (elevation), and one `.t-*` class per text style, trimmed to cap height | `npm run ds:tokens` |
| `design/tokens/library/tokens.dtcg.json` | The same tokens in the W3C Design Tokens Community Group format, for any tool other than this repo | `npm run ds:tokens` |
| `design/tokens/library/export.js` | Plain Plugin API code that reads the library file and returns one section of `library.tokens.json` | By hand, rarely |
| `src/styles/tokens.css` | What the app loads today, from the Studio export. Phase L1 regenerates it from the library JSON | `npm run tokens` |

`font/sans` and `font/label` hold the public family names, Inter Tight and Buvera. The generators write private stacks in their place: `"Inter Tight Platform"`, the name the chrome registers its self-hosted Inter Tight under, and `"Buvera Platform"` in front of it for labels (D56). Template content that names Inter Tight still loads its own copy. Buvera's file is not in the repo while the repo is public, so its labels draw in Inter Tight.

## 5. How a token changes

1. CJ changes the variable or style in the library file, with its description saying what changed and why, dated. Write ’ for an apostrophe in a description set through the Plugin API; a typed `'` is stored as `&#39;` (the exporter unescapes either way).
2. A Claude session with the Figma connector runs `design/tokens/library/export.js` through `use_figma`: paste the file and end it with `return await exportSection("primitives")`, then the same for `"color"`, `"scale"`, `"context"`, `"textStyles"` and `"effectStyles"`, one call each, because long results are truncated. Merge the five results into `library.tokens.json`, keep `$description` and `source`, and set `source.exported` to the day.
3. `npx prettier --write design/tokens/library/library.tokens.json`, then `npm run ds:tokens`. After Phase L1, `npm run tokens` also regenerates `src/styles/tokens.css`.
4. `npm run ds:tokens:check` (and `tokens:check` after L1, both in `npm run verify`) keeps the outputs in step with the JSON.
5. The pull request lists every token added, changed or removed, its old and new values in both modes, and what reads it (`grep` the CSS name in `src`).

Never edit `library.tokens.json`, either `tokens.css` or `tokens.dtcg.json` by hand. The export is checked by its counts: 74 primitives, 118 colors, 70 scale values, 7 context values, 23 text styles and 7 effect styles on 2026-12-31. A different count is a change to list, not a failure to hide.

## 6. What the library changes in code (Phase L1)

Measured on 2026-12-11 by comparing `src/styles/tokens.css` (the Studio export) with `design/tokens/library/tokens.css`. Light color values are unchanged; the differences are new tokens, the Figma-inspired scale, the text styles and the effects.

**Added** (no reader yet except Context, which Phase L1 points every field, button and card rule at; the phases that build each component start reading the rest)

| Group | Names |
|---|---|
| Fields and selects | `--field-fill`, `--field-fill-hover`, `--select-fill`, `--select-border`, `--select-border-hover` |
| Segmented controls | `--segment-track`, `--segment-thumb`, `--segment-thumb-border`, `--segment-hover`, `--size-segment-default` (28), `--size-segment-compact` (26) |
| Menus | `--menu-surface`, `--menu-text`, `--menu-text-secondary`, `--menu-text-disabled`, `--menu-hover`, `--menu-border`, `--menu-danger-text` |
| Text and icons | `--text-tertiary`, `--text-field-label`, `--icon-default`, `--icon-active`, `--icon-disabled`, `--focus-ring` |
| Scale | `--size-control-compact` (30), `--stroke-icon` (1.1), `--type-size-8`, `--type-weight-semibold` (600) |
| Primitives | `--gray-500`, `--alpha-white-10`, `--alpha-white-60` |
| Context | `--radius-control` (10, 7 in the editor) and `--radius-card` (20, 9 in the editor), set by `[data-context="editor"]` (D38, J74) |
| Text styles | `--type-compact-section`, `--type-compact-row-label`, `--type-compact-field-label`, `--type-compact-value`, `--type-compact-value-strong` (each with `-tracking`), and the five `.t-compact-*` classes |
| Effects | `--elevation-overlay`, `--elevation-floating` |

**Removed**, with every reader in `src` on 2026-12-11 and what it moves to

| Removed | Readers | Moves to |
|---|---|---|
| `--elevation-2-overlay` | 10, in `primitives.css`, `socialpaint.css`, `template-builder.css`, `brand-studio.css`, `builder/IconPicker.tsx` | `--elevation-overlay` |
| `--elevation-3-floating` | 2, in `primitives.css`, `auth.css` | `--elevation-floating` |
| `--elevation-1-raised` | 2, in `template-builder.css` | Nothing: it resolved to transparent. Delete the declaration |
| `--shadow-raised` | 2, in `brand-templates.css`, `socialpaint.css` | `--elevation-card` where it sits on a card (J49); delete the declaration |
| `--glow-accent`, `--glow-accent-shadow`, `--bevel-top`, `--bevel-bottom` | none | Nothing |
| `--type-size-24`, `--type-size-30`, `--type-size-40`, `--type-size-44` | none | Nothing; the text styles carry their sizes |

**Changed** (same name, new value; every reader takes the new value)

| Name | Studio | Library |
|---|---|---|
| `--radius-xs` / `-sm` / `-md` / `-lg` / `-xl` | 6 / 8 / 8 / 12 / 16 | 4 / 5 / 6 / 8 / 12 |
| `--radius-chip` / `-tile` / `-tag` | 8 / 8 / 8 | 5 / 6 / 4 |
| `--radius-composer` | 27 | 12 |
| `--size-control-md` / `-lg` | 36 / 44 | 32 / 40 (34 readers of `-md`) |
| Titles (Display, Metric, Page, Section, Group, Card) | Medium 500 at 40, 40, 24, 24, 18, 18 | Semi Bold 600 at 32, 32, 20, 18, 16, 14 |
| Labels (L, M, S, XS) | Medium 16, 14, 14, 12 | Semi Bold 14; Medium 13, 12, 11 |
| Body (L, M, S) | 16, 14, 14 | 14, 13, 12 |
| Captions (M, S) | 12, 12 | 11, 11 |
| Every `-tracking` | 0 or ±1.5% | -2% at 11 tightening to -3.5% at 32 (`foundations.md` section 2, D35) |
| `--surface-field` (Dark) | `gray/950` | `gray/850`, lighter than the shell (D24) |
| `--shadow-composer-near` (Dark) | transparent | `alpha/black-30` |
| `--elevation-composer` | 0 1 6 -1, 0 6 88 2 | 0 1 2 0, 0 4 16 0 |
| `--elevation-thumb` | 0 1 3 0 | 0 1 2 0 |

Phase L1 changes these names in one pull request so `npm run verify` stays green, and leaves component restyling (fields filled instead of outlined, dark menus) to the phases that own each component.

## 7. Changes

### 2026-12-11 · the library becomes the source (D23)

| Token | Change | Reason |
|---|---|---|
| Radius, size, segment and type scales | The Figma-inspired values in section 6 | D20 |
| `type/weight/semibold` | Added, 600 | Titles and Label/L lead by weight |
| `type/size/8`, the five Compact styles | Added | The editor rails (D22, D28) |
| Every text style's tracking | -2% at 8 and 11, then -2.1, -2.2, -2.3, -2.5, -2.7, -2.9 and -3.5% at 12, 13, 14, 16, 18, 20 and 32 | CJ's Inter scale (D33, tightened by half a point in D35) |
| `field/*`, `select/*`, `segment/*`, `icon/*`, `focus/ring`, `text/field-label` | Added | Filled fields, outlined selects, raised segments, icon states, the rail labels (D31) |
| `menu/*`, `alpha/white-10`, `alpha/white-60` | Added | Dark menus, Tooltips and Toasts (J16) |
| `gray/500`, `text/tertiary` | Added; `text/tertiary` aliases `gray/500` in both modes | The quietest meta (Q9) |
| `field/fill`, `field/fill-hover`, `surface/field`, `segment/track` (Dark) | `gray/850`, `gray/800`, `gray/850`, alias of `field/fill` | Dark fields lighter than the background (D24) |
| `shadow/composer-near` (Dark) | `alpha/black-30` | Every shadow token resolves in both modes |
| `tracking/*` (6), `shadow/raised`, `bevel/top`, `bevel/bottom`, `glow/accent`, `type/size/24`, `30`, `40`, `44` | Removed | Unused or resolved to nothing (J20) |
| `Elevation/1 Raised`, `Elevation/2 Overlay`, `Elevation/3 Floating`, `Glow/Accent`, `Grain/Coarse` | Replaced by `Elevation/Overlay`, `Elevation/Floating`, `Elevation/Thumb`, `Elevation/Composer`, each bound to `shadow/*` | Only what floats casts a shadow |
| 171 variables, 20 text styles, 4 effect styles | Descriptions written | Every token says where it is used |
| `size/touch` (44), Touch/Value (Regular 16/22, -2.5%) | Added | Touch density for phones and tablets (D37, J29) |
| The Context collection: `radius/control` (9, editor 5) and `radius/card` (16, editor 8) | Added | Rounder fields, buttons and cards outside the template editor (D38, J35) |
| `alpha/frost-70`, `alpha/graphite-70`, `glass/fill`, `glass/highlight`, `glass/edge`, `glass/shadow`, `Elevation/Glass` | Added | The floating glass (D39) |
| `glass/fill`, `alpha/frost-70`, `alpha/graphite-70` | Removed | Glass is the surface it floats over at 70%, so it has no color token (J40) |
| `alpha/black-35`, `radius/glass` (20); `glass/edge` to black 35% in Light; `Elevation/Glass` to CJ's layers with no dispersion | Added and changed | The glass from the Fill panel footer (J40) |
| `Elevation/Composer` | Removed (L6) | The Generate composer moved to glass (D39); `shadow/composer-near` and `shadow/composer-far` are now unread |
| `Elevation/Card`, `Elevation/Card hover` | Changed | The two 0.25 side edge layers became a `border/raised` stroke, 0.5 at the top and bottom and 1 at the sides, so the edge runs evenly round the corners (CJ, 2026-12-14) |
| `alpha/black-20`, `surface/backdrop`, `Elevation/Backdrop` | Added | The light, blurred dim behind a glass dialog or Sheet; `surface/scrim` keeps dimming photos (J48) |
| Every glass fill | 70% to 65% | All glass is the surface beneath at 65%, and pop-ups, dialogs and Sheets are glass (J48) |
| `Elevation/Card`, `shadow/card` | Added again | Cards carry the glass edge and highlights with a slight 1 2 6 shadow on a solid fill and drop their border (J49), which ends D12 |
| `Elevation/Card hover`, `shadow/card-hover` | Added; `border/card-hover` no longer drawn | A linked card lifts on hover instead of gaining a hairline (J54) |
| The six Title styles, `type/size/28` | Titles to -4% (D41); Title/Page to 28/34 on the new `type/size/28` (D42) | CJ, 2026-12-13, resolving the library against main |

### 2026-12-31 · the portfolio's type (D56)

Sizes and colors did not change. Every value is the same in Light and Dark.

| Token | Change | Reason |
|---|---|---|
| `font/sans` | Inter to Inter Tight | CJ's portfolio is set in it |
| `font/label` | Added, Buvera | Label/Eyebrow's family |
| Title/Display, Title/Metric | 32/38 Semi Bold -3.5% to 32/37 SemiBold -1.5% | SemiBold is for 28 and up |
| Title/Page | 28/34 Semi Bold -3.3% to 28/32 SemiBold -1% | The same |
| Title/Section | 18/24 Semi Bold -2.7% to 18/22 Medium -0.25% | Smaller titles are Medium |
| Title/Group | 16/22 Semi Bold -2.5% to 16/20 Medium -0.25% | The same |
| Title/Card, Label/L | 14/20 Semi Bold -2.3% to 14/18 Medium 0 | The same |
| Body/L | 14/22 -2.3% to 14/21 0 | Letter spacing goes by size |
| Body/M, Body/S, Label/M, Label/S | -2.2, -2.1, -2.3 and -2.1% to 0 | The same |
| Caption/M, Caption/S, Compact/Row label, Compact/Field label, Compact/Value, Compact/Value strong | -2% to +1% | The same |
| Compact/Section | Semi Bold -2% to Medium +1% | The same |
| Touch/Value | 16/22 -2.5% to 16/24 -0.25% | The same |
| Label/XS | Uppercase at 0% to sentence case at +1% | The library file had already split it in two; the export follows |
| Label/XS caps | Added to the export: 11/14 Medium +1%, uppercase | Labels that state something (J85) |
| Label/Eyebrow | Added: Buvera Regular 11/13 +9%, uppercase | Labels that name a group or give a count (J85) |

### 2026-12-31 · the portfolio's shapes (J74, J75, J84, D65, J86)

No existing color changed. The two new ones are made from the white, black and ink the library already had.

| Token | Change | Reason |
|---|---|---|
| `radius/control` | App 9 to 10. Editor stays `radius/sm` (7) | Text buttons, nav rows, the account dropdown, menu rows and Toasts (J74), and fields with a name above them (D65, J86) |
| `radius/pill` | Added: App `radius/full`, Editor `radius/sm` | Search, the Selects in a filter row, chips, segments, the outlined Stepper and Icon buttons (J74) |
| `radius/area` | Added: App 20, Editor `radius/sm` | Text areas and upload boxes were to take it (J74). Nothing does since D65 and J86 |
| `radius/menu` | Added: App 16, Editor `radius/xl` (12) | Menus, open Selects and small popovers (J74) |
| `size/control-bar` | Added, 36 | Every control in a filter row, and in the top bar once it lands (J75) |
| `focus/offset` | 1 to 2 | A focus ring sits 2 away from its control (J84) |
| `alpha/white-72` | Added: white at 72% | `text/inverse-secondary` in Light |
| `control/soft` | Added: Light `alpha/black-5`, Dark `alpha/white-5` | The soft fill of a round control. The library reads it first (D61, D62) |
| `text/inverse-secondary` | Added: Light `alpha/white-72`, Dark `alpha/ink-72` | Quiet text on `surface/inverse`, such as a count in the chosen filter name (D61) |

### 2027-01-01 · the portfolio's shell (D54)

No color changed: the canvas, the panel and its edge are `surface/page`, `surface/shell` and `border/strong`. Every value is the same in Light and Dark.

| Token | Change | Reason |
|---|---|---|
| `layout/sidebar-width` | 240 to 252 | The open Sidebar |
| `layout/sidebar-width-collapsed` | Added, 72 | The closed Sidebar, 40 rows with 16 at each side |
| `layout/shell-inset` | 0 to 8 | The canvas over the page's panel, at its right and under it |
| `layout/top-bar` | Added, 56 | The bar along the top of the panel |
| `radius/shell` | 0 to 28 | The panel's corner |
| `stroke/shell-edge` | 0 to 1 | The panel's edge, on `border/strong` |

The Studio file's history (2026-12-10, the Inter switch and the tracking and heading changes made on main on 2026-12-11) is in git history of this file and in `decisions.md` D5 to D19 and D40 to D42.

## 8. Deprecated

Do not use these in new work. Each has a replacement and leaves when its last use is gone (`operating-model.md` section 9).

| Deprecated | Use instead |
|---|---|
| `design/tokens/master.tokens.json`, `design/tokens/figma-export/code.js`, the Studio file as a token source | `design/tokens/library/` and the library file (Phase L1 retires them) |
| `--elevation-2-overlay` | `--elevation-overlay` (`Elevation/Overlay`): menus, pop-ups, popovers, open Selects |
| `--elevation-3-floating` | `--elevation-floating` (`Elevation/Floating`): dialogs, Toasts, the selection toolbar |
| `--elevation-1-raised`, `--shadow-raised`, `--glow-accent`, `--bevel-*` | Nothing: surfaces are flat (`foundations.md` section 5). Removed in Phase L1 |
| `stroke/thin` | `stroke/hairline` |
| `size/control-lg` outside sign in, onboarding and the phone composer | `size/control-md` |
| The Compact styles and `size/control-compact` outside the editor rails | Default density (`foundations.md` section 7) |
