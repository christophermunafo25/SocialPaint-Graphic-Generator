# Component library: the program

The Figma file "SocialPaint · Component Library (Copy)" (`8K6iN4Sdy9B7CeXeyPFm73`) is SocialPaint's design system since 2026-12-11 (D23): 215 components on pages by job and product area (D43), three page templates and a worked screen for every route with its states, Dark copies, tablets and phones, restyled with inspiration from Figma as a whole product (D20), with their tokens, text styles and effect styles. This folder carries it into the code in thirteen phases, one pull request each, the way `docs/design/studio/` did.

The rules are not in this folder. They live in `docs/design-system/`, which every phase follows and which wins over every older program's rules.

## Read in this order

1. `IMPLEMENT.md`: the prompt that runs the program. How a phase runs, how to read the library file, the checks, and what never to do.
2. `PLAN.md`: the phases with their status, the gates, the program's own calls, and the map of every component to its phase.
3. `docs/design-system/README.md` and the files it lists.
4. The phase's prompt: `PHASE-L1.md` to `PHASE-L13.md` (L13, phones, runs before the L12 sweep).

## Where things are in Figma

The file is organized like the product (D43): a docs sheet on the left of each page (what each component is for, its React file and its spec) and the page's Components section on the right with every main component and variant. Node ids did not change when components moved pages, so every id in the phase prompts still resolves.

| Page | Id | What it holds |
|---|---|---|
| Cover | `2108:3338` | The file thumbnail |
| Start here | `0:1` | How the file is organized, the status labels, contexts, densities and themes, how Claude Code uses the file, the release log |
| Color | `1:2` | The brand palette and every semantic color in Light and Dark, grouped by role |
| Type | `2108:3340` | The 21 text styles with their specs and tracking |
| Space & layout | `2108:3341` | The spacing scale, control heights, the three densities, layout measures, breakpoints |
| Shape & elevation | `2108:3342` | Radii, App and Editor corners (D38), the five effect styles, floating glass (D39, J40), layering |
| Icons & logo | `2108:3343` | The lockup and mark in Light and Dark, 127 `Icon/<role>` and 42 rail icons, imagery |
| Motion & access | `2108:3344` | Motion tokens, focus, the accessibility rules and the contrast table |
| Writing | `2188:18` | Voice, mechanics, the glossary and the patterns of copy, from `content.md` |
| Data & charts | `2188:689` | Series colors, marks, Stat card, Chart card, Delta pill and Bar specimens, number rules |
| Actions | `1:3` | Button, Icon button, Send button, Action bar |
| Inputs & forms | `1:4` | Fields, Selects, choices, Stepper, Upload |
| Navigation & shell | `1:5` | Sidebar, Nav item, Page header, Tabs, the phone Tab bar and Phone header |
| Status & feedback | `2108:3346` | Badges, tags, save status, skeletons, alerts, Toasts, empty and error states, the field crash fallback |
| Overlays & menus | `2108:3347` | Menus (floating glass, J40), Tooltip, Modal, Sheet, Confirm dialog, Image source dialog, Image cropper |
| Cards, rows & data | `2108:3348` | Card, table and link rows, Touch row, Metric, Avatar |
| Templates & brand | `2108:3349` | Preview well, Template card, Variation tile, Swatch, Color dot |
| Brand Templates | `16:4` | Template shelf, Fill layout, Fill panel, Bulk fill drop zone, Bulk export card |
| Generate | `2108:3351` | Generate home, Composer, Composer menu, Result card, Chat card, Message, Template interview, Attachment tile, Edit panel, Chat state |
| Create templates | `2108:3352` | The list, New template, the template hub, member fields, public links and the Public links dialog, and the in-progress card exploration |
| Editor | `2108:3353` | Top bar, rails, Inspector sections, the member form, Test mode, the editor's dialogs and pop-ups, canvas selection and snap guides |
| Brand Studio | `2108:3354` | The studio as it ships, Add slot and Inline edit, and the Roadmap brand system |
| Insights | `2108:3355` | Summary, filters, Stat cards, Chart card, Ranked list card |
| Settings & account | `2108:3356` | Settings nav, Settings card and rows, workspace, people and link rows, Figma connect form |
| Sign in & onboarding | `2124:2` | Auth art panel, Workspace preview, Progress segments, and the watercolor art |
| Phones | `2051:2` | The six phone patterns (D37) and their Dark samples |
| Page templates | `2108:3358` | App shell (four layouts), Pre-app shell, Phone shell |
| Screens | `2108:3359` | A worked page for every route: 46 desktop screens and 11 phone screens in Light; loading, empty and error states; crash and not-set-up screens; a Dark copy of each; the member routes at tablet width |

## What is already done (L0, the hand-off)

- The tokens exported from the library: `design/tokens/library/library.tokens.json`, `tokens.css`, `tokens.dtcg.json`, the exporter `export.js`, and `npm run ds:tokens` and `ds:tokens:check`. Checked 2026-12-13: 69 primitives, 112 colors, 65 scale values, 2 context values, 21 text styles, 5 effect styles.
- Every component's spec in `docs/design-system/components.json`, the generated reference in `docs/design-system/components/`, and the same text in every Figma component description (`npm run ds:docs`, `ds:docs:check`).
- The library audited for the hand-off: every padding and gap bound to `space/*` (1,584 bindings, none raw); 171 variables and every style described; every text style on CJ's tracking scale (D35); and no text clips: `scripts/design-system/figma-text-audit.js` found 270 placements of text cut by 141 layout frames and 15 truncating text layers, all fixed, and now finds no clipped, truncating, overflowing or stale text and no off-scale tracking across 2,031 text layers.
- The docs for all 20 areas of the roadmap in `docs/design-system/`.
- No app code changed. `src/styles/tokens.css` still comes from the Studio export until L1.
