---
name: design-system
description: Loads the SocialPaint design system for any interface work (a screen, component, style, token, icon, logo or interface copy) and checks the result against it. Use before touching src/app, src/styles or the library Figma file, and before reviewing a UI pull request.
---

# Working in the SocialPaint design system

The system lives in `docs/design-system/` and in the Figma file "SocialPaint · Component Library (Copy)" (`8K6iN4Sdy9B7CeXeyPFm73`), its source of truth since 2026-12-11. This skill says what to load and what to check. The files themselves are the authority.

## 1. Load the pack for the task

Always: `docs/design-system/README.md`, `define.md` sections 2 and 3, `foundations.md`, `content.md` section 2. Then add:

| Task                    | Also read                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| A component             | `components.md`, its entry in `components/<layer>.md`, its main component in Figma (node id in the entry), its React file |
| A screen or route       | Its row in `patterns.md`, the entries of every pattern it uses, `components.md` sections 3 to 5, `decisions.md`           |
| Tokens, styles or theme | `tokens.md`, `decisions.md`                                                                                               |
| Icons                   | `icons.md`, `icons.json`                                                                                                  |
| Copy                    | `content.md`, the strings already in code                                                                                 |
| A program phase         | Its prompt in `docs/design/component-library/` and `IMPLEMENT.md`                                                         |
| Figma and repo in sync  | `design-code.md`, `tokens.md` section 5                                                                                   |

Read values from Figma through the MCP server (`get_design_context`, `get_variable_defs`, `get_screenshot`) on the main component, node by node. What comes back is a reference to adapt to the tokens and primitives in `src/`, never code to paste.

## 2. Rules that get broken most

- Chrome is gray. Brand and tenant colors appear only as data marks, the logo mark and template content.
- One Primary per view. Selected is `state/selected` under `text/primary`.
- Buttons, dropdowns and fields hug a 16 content line with 16 sides and 12 above and below, so they land on 40 and match each other (30 in the editor, 44 Touch on phones). Small buttons are 28. Compact (30, 8px labels) is for the editor rails only (J55).
- Type-in fields are filled (`field/fill`) with no border, lighter than the surface in Dark. Selects are outlined and keep only the border in Dark.
- Tooltips and Toasts are dark in both themes (`menu/*`). Everything else that pops up (menus, pop-ups, dialogs, Sheets) and the floating bars are glass: the surface beneath at 65% with `--elevation-glass`; dialogs and Sheets sit on `--surface-backdrop` with `--elevation-backdrop` (J48). Every dialog starts with the Dialog header (J59).
- Cards are solid `surface/card` with `--elevation-card` and no border; a linked card lifts to `--elevation-card-hover` on hover with no animation. A card that shows a graphic holds it inside 8 of padding at `radius/xl`, with the copy under it in the card (J49, J50, J54). Tiles inside cards stay flat.
- Inter only, through the `.t-*` classes: titles Semi Bold, body 13, Label/M 14. Tracking by size for every style, titles included: -2% at the smallest, -3.5% at 32, never 0% (J57).
- Nothing rounds under 7 (J56). Inner corners are the outer minus the padding, floored at 7.
- Text never clips: no `overflow: hidden`, fixed height or line clamp that cuts a glyph; truncation keeps its full text in a Tooltip.
- Solar icons from `@/app/components/icons`. No Lucide, sparkles or emoji.
- Spacing from `foundations.md` section 3, every value a `space/*` token. No hex in TSX.
- "Create templates", not "Creator". Variations are numbered, never named.
- Sentence case, second person, no exclamation points, no em dashes, no helper lines.
- Roadmap and Exploration components are not built before their phase. The library's sample content never reaches the product.
- Routes keep their paths when labels change.

## 3. When the system has no answer

Do not pick the nearest-looking value or invent a component. Use the closest existing token or component, and list the gap in the pull request under "Proposed": what is missing, where it is needed, what you used instead and why it falls short. Decisions belong to CJ (`define.md` section 5). An open question in `decisions.md` has a default; use it and say so.

## 4. Check before you finish

- [ ] Every color, space, radius, stroke, size and type style comes from a token or a text style.
- [ ] Every state the component's entry lists exists: hover, focus ring, pressed, selected, disabled, error, loading as a skeleton, empty.
- [ ] Both themes match the library (`npm run shots`), and every screen works in Dark through tokens alone.
- [ ] `node scripts/new-look/shots.mjs fit` finds no clipped text, in both themes, at 1440, 1024 and 390.
- [ ] Keyboard path, visible focus, accessible names, AA contrast, color never the only signal.
- [ ] No Lucide import, no removed token name (`tokens.md` section 6), no hex literal, no Compact density outside the rails.
- [ ] If a spec changed: `components.json` updated, `npm run ds:docs` run, Figma descriptions pushed.
- [ ] The pull request lists tokens, components and strings it added or relied on, and the judgement calls it used.
