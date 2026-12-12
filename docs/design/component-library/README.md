# Component library: the program

The Figma file "SocialPaint · Component Library (Copy)" (`8K6iN4Sdy9B7CeXeyPFm73`) is SocialPaint's design system since 2026-12-11 (D23): 181 components, atoms to patterns and the phone pieces, restyled with inspiration from Figma as a whole product (D20), with their tokens, text styles and effect styles. This folder carries it into the code in thirteen phases, one pull request each, the way `docs/design/studio/` did.

The rules are not in this folder. They live in `docs/design-system/`, which every phase follows and which wins over every older program's rules.

## Read in this order

1. `IMPLEMENT.md`: the prompt that runs the program. How a phase runs, how to read the library file, the checks, and what never to do.
2. `PLAN.md`: the phases with their status, the gates, the program's own calls, and the map of every component to its phase.
3. `docs/design-system/README.md` and the files it lists.
4. The phase's prompt: `PHASE-L1.md` to `PHASE-L13.md` (L13, phones, runs before the L12 sweep).

## Where things are in Figma

| Page | Id | What it holds |
|---|---|---|
| Read me | `0:1` | How the file works, the restyle notes, the density rules, the status legend |
| Foundations | `1:2` | Every color token in Light and Dark, the 21 text styles with their specs, spacing, radius, sizes, effects |
| Atoms | `1:3` | 29 atoms, the logo, and 88 `Icon/<role>` components |
| Molecules | `1:4` | 66 molecules |
| Organisms | `1:5` | 13 organisms: the shell, menus, dialogs, cards and the editor rails |
| Patterns | `16:4` | 61 patterns, each for one product area |
| Mobile | `2051:2` | 12 phone components (Touch row, Tab bar item, Tab bar, Phone header, Action bar, Sheet, six Phone patterns) and their Dark samples (D37) |

## What is already done (L0, the hand-off)

- The tokens exported from the library: `design/tokens/library/library.tokens.json`, `tokens.css`, `tokens.dtcg.json`, the exporter `export.js`, and `npm run ds:tokens` and `ds:tokens:check`. Checked 2026-12-11: 68 primitives, 109 colors, 63 scale values, 2 context values, 21 text styles, 4 effect styles.
- Every component's spec in `docs/design-system/components.json`, the generated reference in `docs/design-system/components/`, and the same text in every Figma component description (`npm run ds:docs`, `ds:docs:check`).
- The library audited for the hand-off: every padding and gap bound to `space/*` (1,584 bindings, none raw); 171 variables and every style described; every text style on CJ's tracking scale (D35); and no text clips: `scripts/design-system/figma-text-audit.js` found 270 placements of text cut by 141 layout frames and 15 truncating text layers, all fixed, and now finds no clipped, truncating, overflowing or stale text and no off-scale tracking across 2,031 text layers.
- The docs for all 20 areas of the roadmap in `docs/design-system/`.
- No app code changed. `src/styles/tokens.css` still comes from the Studio export until L1.
