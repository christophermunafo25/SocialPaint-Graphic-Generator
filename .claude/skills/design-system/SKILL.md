---
name: design-system
description: Loads the SocialPaint design system for any interface work (a screen, component, style, token, icon, logo or interface copy) and checks the result against it. Use before touching src/app, src/styles or the Studio Figma file, and before reviewing a UI pull request.
---

# Working in the SocialPaint design system

The system lives in `docs/design-system/` and in the Figma file "SocialPaint · Studio Reimagined" (`YrOEt4BJQa1T45FBZ56TWr`). This skill says what to load and what to check. The files themselves are the authority.

## 1. Load the pack for the task

Always: `docs/design-system/README.md`, `define.md` sections 2 and 3, `foundations.md`. Then add:

| Task                    | Also read                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------- |
| A screen                | `components.md`, `patterns.md`, `decisions.md`, the screen's frame (node ids in `docs/design/studio/PLAN.md`) |
| A component             | `components.md`, its main component in Figma, its file in `src/app/components/primitives/`                    |
| Tokens, styles or theme | `tokens.md`, `decisions.md`                                                                                   |
| Icons                   | `icons.md`, `icons.json`                                                                                      |
| Copy                    | `foundations.md` section 10, the frame's strings, the strings already in code                                 |
| A roadmap phase         | Its phase prompt and the roadmap frames it names                                                              |

Read values from Figma through the MCP server (`get_design_context`, `get_variable_defs`, `get_screenshot`) node by node. What comes back is a reference to adapt to the tokens and primitives in `src/`, never code to paste.

## 2. Rules that get broken most

- Chrome is gray. Brand and tenant colors appear only as data marks, the logo mark and template content.
- One primary action per view. Selected is `state/selected` under `text/primary`.
- Cards are flat: `surface/card`, a `border/raised` hairline, `radius/lg`. Shadows only on what floats.
- Inter Tight only, through the `.t-*` classes. No mono. Nothing under 12.
- Solar icons from `@/app/components/icons`. No Lucide, sparkles or emoji.
- The logo mark reads `--logo-mark`, the wordmark `--logo-ink`.
- Spacing from `foundations.md` section 3, every value a `space/*` token. No hex in TSX.
- Trimmed text never clips: no `overflow: hidden` on it unless the clip box is widened (`foundations.md` section 2). In Figma, layout frames never clip.
- Sentence case, second person, no exclamation points, no em dashes, no helper lines.
- Roadmap and Exploration frames, and roadmap parts inside Spec frames, are not built before their phase. Sample data in frames never reaches the product as real.
- Routes keep their paths when labels change.

## 3. When the system has no answer

Do not pick the nearest-looking value or invent a component. Use the closest existing token or component, and list the gap in the pull request under "Proposed": what is missing, where it is needed, what you used instead and why it falls short. Decisions belong to CJ (`define.md` section 5).

## 4. Check before you finish

- [ ] Every color, space, radius, stroke and type size comes from a token or a text style.
- [ ] Every state the frame or `components.md` shows exists: hover, focus ring, pressed, disabled, loading as a skeleton, empty, error.
- [ ] Both themes match their frames (`npm run shots`), and every Light screen works in Dark through tokens alone.
- [ ] No text clips or overflows at the widths the frames show, with long and short copy.
- [ ] Keyboard path, visible focus, accessible names, AA contrast, color never the only signal.
- [ ] No Lucide import, no `.t-mono-*`, no `--elevation-card`, no hex literal.
- [ ] The pull request lists tokens, components and strings it added or relied on, and the judgement calls it used.
