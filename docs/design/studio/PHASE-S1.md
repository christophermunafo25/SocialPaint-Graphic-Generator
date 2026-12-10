# Studio, Phase S1: Foundation

Move the code onto the Studio file's tokens, retire what the Studio system dropped, swap Lucide for Solar and put CJ's new logo in every place the mark appears. No screen changes layout in this phase; every route should look like itself in the new foundations.

## 1. Read these first

- `IMPLEMENT.md` sections 1 to 4, and `PLAN.md`.
- `docs/design-system/tokens.md` (all of it), `foundations.md` sections 1 to 5, 8 and 9, `icons.md` and `icons.json`.
- `docs/design-system/decisions.md`: D5, D7, D8, D12 to D18, J1, J6, J7, J9, J10.
- `design/tokens/figma-export/code.js` (already pointed at the Studio file by S0) and `scripts/build-tokens.mjs`.

## 2. Invariants

- Template output does not change. `SchemaRenderer`, `src/lib/render/` and every export stay byte-for-byte; the `fidelity-checker` must pass.
- No type, table or migration changes. Routes keep their paths.
- Template artwork keeps the tenant's fonts, Geist Mono included (J9).
- Color in Creator stays free (D14): nothing in this phase touches `FillPicker`'s behavior.

## 3. Before you change anything

Record these counts in the pull request (they were true at `e557e88`; recount):

| What | Count | Where |
|---|---|---|
| `lucide-react` imports | 90 files, 107 icon names and the `LucideIcon` type | `src/` |
| `.t-mono-*` classes | 29 uses | 20 files |
| `--font-mono` readers outside `tokens.css` | 5 | `ShortcutsPanel.tsx`, `InspectorControls.tsx`, `FieldContextMenu.tsx`, `socialpaint.css` (2) |
| `--elevation-card` readers | 11 | `brand-studio.css` (7), `generate.css`, `template-builder.css`, `brand-templates.css`, `shell.css` |
| `--stroke-thin` readers | 10 | CSS |
| `--radius-xl` readers | 34 | CSS; only the ones that draw a card move (J1) |
| The older mark (`MARK`, `BrandMark`) | 3 placements | `chat/Messages.tsx`, `public/PublicFrame.tsx`, `admin/LinkPageEditor.tsx` |

Take the baseline shots (`npm run shots`) and a fidelity run before the first step.

## 4. Steps

Commit after each step with `npm run verify` green.

1. **Tokens.** Run `exportTokens()` from `code.js` against `YrOEt4BJQa1T45FBZ56TWr` through `use_figma`, one section per call (primitives, color, scale, text and effect styles), merge the sections into `design/tokens/master.tokens.json` in the exporter's shape, and run `npm run tokens`. The diff must be exactly the rows in `tokens.md` section 4: `logo/mark` and `layout/sidebar-width` added, `radius/shell` 0, `shadow/card`, `font/mono`, the five Mono styles and `Elevation/Card` gone, and the new descriptions. Anything else in the diff is a finding: stop and list it.
2. **Inter Tight only.** Replace every `.t-mono-*` with its J7 replacement and every `--font-mono` reader with `--font-sans`, adding `font-variant-numeric: tabular-nums` wherever the text is a number, a shortcut or a value. Mono/Eyebrow's uppercase goes too: sentence case. Keep the Geist Mono `@import` in `socialpaint.css` (J9).
3. **Flat cards.** Remove every `--elevation-card` and `--shadow-card` reader. A card's edge is `stroke/hairline` in `border/raised`, drawn the way each card draws its edge today, and its hover edge `border/card-hover` where the whole card is clickable. Move `--stroke-thin` card edges to `--stroke-hairline`. Cards that read `--radius-xl` move to `--radius-lg` (J1); dialogs, sheets and other floating surfaces keep `--radius-xl`. Wells inside cards keep 8 (D15).
4. **Icons.**
   - Add `@iconify-json/solar` as a devDependency.
   - Write `scripts/build-icons.mjs`: read `docs/design-system/icons.json`, take each role's Solar Linear body from the package, and write `src/app/components/icons/solar.generated.tsx`, one component per role named in PascalCase with an `Icon` suffix. Each draws a 24 viewBox on `currentColor` and takes `size` (default 18), `strokeWidth` (default 1.5), `className`, `style` and `aria-hidden` (default true). Add `npm run icons` and `npm run icons:check`, and run the check in `npm run verify` beside `tokens:check`.
   - Draw the five local glyphs in `src/app/components/icons/local.tsx` (`icons.md` section 4) and export everything, with the `IconComponent` type, from `src/app/components/icons/index.ts`.
   - Replace every `lucide-react` import using the `lucide` map in `icons.json`, splitting Paintbrush, PencilRuler and Frame by use. `AREA_ICON` in `areas.ts` takes the area roles. `IconComponent` replaces `LucideIcon` in every prop type. Update the tests that name icons (`Navigation.test.tsx` uses Sparkles: use `GenerateIcon`).
   - Add `npm run icons` to the Commands in `CLAUDE.md`.
   - Remove `lucide-react` from `package.json`, add an ESLint `no-restricted-imports` rule for it, and add `THIRD-PARTY-NOTICES.md` with the line "Icons: Solar by 480 Design, CC BY 4.0" and the license link (J6). Note it in `ATTRIBUTIONS.md` if that file lists third-party assets.
5. **The new logo (D8).**
   - `BrandLockup`: the mark path fills with `var(--logo-mark)` and the wordmark paths with `var(--logo-ink)`, through CSS classes on the paths (no hex, no inline color values). `scheme` keeps working.
   - `BrandLockupMark`: the mark in `var(--logo-mark)`.
   - `BrandMark` draws the new mark (`LOCKUP_MARK`) in `var(--logo-mark)` at the width each placement passes today, so Generate's byline, the public link page's footer and the link page editor's preview show the new mark. Remove `MARK` from `brandArt.ts` once nothing reads it.
   - Where a mark sits on a tenant's color (the public page's footer, whose page color the link chooses), keep it legible: draw it in `var(--logo-ink)` when the page color is Slime or Mint, and list the rule you used.
   - The favicon (D17): replace `src/assets/socialpaint/favicon.svg` with the kit's version (the Slime mark at 20 on a 32 black tile, no grain; Logo/Favicon on the Components page) and update the comment above its link in `index.html`.
6. **Primitives.** Compare each Spec component on the Components page (`components.md` section 1) with its React primitive and bring the primitive's tokens in line: Button, Icon Button, Chip (8 radius, 28 tall, `border/strong` at rest), Badge, Segmented Control, Switch, Input and Select, Card (flat). Behavior and props stay; a prop the Figma component shows that the code lacks is a Proposed item, not a new prop.
7. **`/dev/ui`.** Update the sheets so every primitive, icon role and logo placement shows in both themes.

## 5. Checks

- `npm run verify`, `npm run icons:check`, the `fidelity-checker` (no render changes), the `phase-reviewer`.
- `grep -rn "lucide-react\|t-mono-\|--font-mono\|--elevation-card\|--shadow-card" src` returns nothing.
- `.shots/after` beside `.shots/before`: same layouts; cards flat; icons swapped; the sidebar square-cornered; the new mark wherever a mark appears.

## 6. Out of scope

The sidebar's width and contents, the page header and the area labels (S2); every screen layout (S3 onward); anything Roadmap.

## 7. Open questions

| Question | Default |
|---|---|
| Solar's credit in the product as well as in `THIRD-PARTY-NOTICES.md` (J6) | Notices file only |
