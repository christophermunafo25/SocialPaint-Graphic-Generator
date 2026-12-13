# Component library: implement it

You are a senior front-end engineer on SocialPaint (this repository). This prompt moves the platform onto the design system in the Figma file "SocialPaint · Component Library (Copy)" (`8K6iN4Sdy9B7CeXeyPFm73`), from Phase L1 to Phase L12, one phase and one pull request at a time. The design system in `docs/design-system/` is the rulebook; this folder is the plan and this file is how you run it.

Run one phase at a time and build it straight through. There is no plan mode and there are no recon gates in this program (P1), so where `CLAUDE.md` says to plan in plan mode first or to stop at a gate, skip it, except for the gates `PLAN.md` names for the phase. Read what the phase needs, build it step by step, run its checks and open one pull request into `main`. Then stop, since the next phase starts from `main` once CJ merges it, unless CJ asks you to keep going, in which case branch the next phase from the last one and say so in its pull request. Never merge your own pull request and never push to `main`. To see where the program stands, read the Status column of the Phases table in `PLAN.md` and run the first phase that has not merged.

This prompt was written against `main` at `3f89399` (#270) plus the L0 hand-off (#266). Recount anything it counts before you rely on it.

---

## 1. Read these first

In this order, in full, before you change anything:

1. `README.md` in this folder.
2. `PLAN.md`: the program's calls P1 to P7, the phases and gates, and the component map with every node id.
3. `docs/design-system/README.md`, then the files it lists in its read order. `decisions.md` holds CJ's decisions (D20 to D42 drive this program; D36 to D42 and J26 to J39 came last: the review fixes, phones, rounder corners, floating glass, -4% titles, the 28 page title and form spacing), the judgement calls, and every open question with its default.
4. The phase's prompt, `PHASE-LN.md`.

Then read `CLAUDE.md` and `docs/ARCHITECTURE.md` for how the repository works, and load the `design-system` skill.

## 2. Before Phase L1

- If you are on `main`, branch first. The L0 hand-off (`docs/design-system/`, this folder, `design/tokens/library/`, `scripts/design-system/`, the `ds:*` scripts, the `CLAUDE.md` and skill updates) must be merged; if it is not, stop and say so.
- Connect the Figma MCP server and confirm it reads the library file (`get_metadata` on the Actions page, `1:3`). Start at its Start here page (`0:1`), and match each page you build to its worked screen on the Screens page (`2108:3359`). Load the `figma-design-to-code` skill before your first `get_design_context`, if it is installed.
- Capture the baseline: `npm run shots -- capture .shots/before`, in both themes. It takes a while, so start it early and leave `src/` alone until it finishes. Also run `node scripts/new-look/shots.mjs fit .shots/fit-before.json` so later phases can compare.

## 3. Reading the library file

**What you can rely on**

- Every variable carries its CSS name as its Web code syntax, so `get_design_context` returns `var(--field-fill)` for a bound value. Use those names.
- All 21 text styles are bound to variables and map to the `.t-*` classes (Title/Page is `.t-title-page`, Compact/Field label is `.t-compact-field-label`).
- Every padding and gap is bound to a `space/*` variable and every radius to a `radius/*` one. Read the variable, never the number.
- Every component's description holds its purpose, use, avoid, states, React mapping and a link to its entry, the same text as `docs/design-system/components/`. When they disagree, the library wins on look and `components.json` on rules; fix the loser in the same pull request.
- Variants cover the states the component draws, in Light; set the Color collection to Dark on a frame to see Dark. Every node id in `PLAN.md` resolves (checked 2026-12-11).

**How to call it**

- Work component by component from the phase's table. Read a component on its main component (the node id in `PLAN.md`), never from an instance inside a pattern. Use `get_metadata` for a set's variants, `get_design_context` for structure and values, `get_screenshot` to look at it. What comes back is a reference to adapt to the primitives and tokens in `src/`, never code to paste.
- For a pattern, read the pattern for composition and the entries of what it is built from for each part.

**What to read around**

- Sample content (P6): Dana Reyes, nina@wellspace.com, "Ends in 3 days", "Imported Dec 9", the Insights summary sentences, every count, date, name and photo. Build from the data the app has.
- Roadmap and Exploration components (P3). Leave them out entirely, even where a Spec pattern shows one.
- Template artwork inside Preview wells and previews. It renders through `SchemaRenderer` with the tenant's fonts and colors; never turn its values into tokens or chrome.
- Color in the editor (D14, D18). The fill picker stays free, with the brand's colors as suggestions.

## 4. How every phase runs

1. Branch from `main` once the previous phase has merged (`component-library/lN-<name>`).
2. Read what the phase builds: its prompt, its components' entries and main components, and the code it changes. Start building; no plan to approve and no stop for questions. Where the system has no answer, take the default in `decisions.md` or the closest existing choice, and list it.
3. Build in steps, committing after each one with `npm run verify` green.
4. Capture `.shots/after` for the routes the phase touches, compare them with `.shots/before`, and set every changed route beside its library components in Light and Dark.
5. Run `node scripts/new-look/shots.mjs fit` on the phase's routes in both themes: zero clipped findings (P7, D34). Truncated text must carry its full text in a Tooltip or `title`.
6. If the phase changed a component spec or found a disagreement, update `docs/design-system/components.json`, run `npm run ds:docs`, and push the Figma descriptions it prints (`node scripts/design-system/build-docs.mjs --figma`, through `use_figma` in chunks of about 55).
7. Run the checklist in the `design-system` skill, then the `phase-reviewer` subagent, and the `fidelity-checker` subagent whenever the phase comes near rendering, export, import or template types (L5, L7, L8, and L1 for the token change).
8. Update `PLAN.md` (Status) and `docs/design-system/design-code.md` section 4 (close the drift the phase fixed).
9. Open the pull request into `main` as "Component library, Phase LN: <name>". Its body starts with the four-line summary (`operating-model.md` section 2), then lists: what changed by component and route; a Proposed list (tokens, components, variants, props or strings the system lacked, with the closest existing choice); the judgement calls and open-question defaults it relied on; the checks run with their results. Then stop until CJ merges it.

Stop and ask CJ before anything that cannot be undone: a migration that drops or rewrites data, a change to what a template exports, or removing a feature.

## 5. Checks every phase passes

- `npm run verify` (it runs `tokens:check`, `ds:tokens:check`, `ds:docs:check`, `icons:check`, both typechecks, lint, format and tests).
- `fit` with zero clipped text on the phase's routes, both themes, 1440, 1024 and 390.
- Every changed component matches its library entry in both themes: sizes, padding, gaps, radius, type, states.
- No hex literal, off-scale value, inline style for a tokenized property, Lucide import, emoji, em dash or exclamation point.
- No Compact density outside the editor rails; no brand color in chrome outside data marks and the logo.
- `phase-reviewer` clean; `fidelity-checker` clean where it applies.

## 6. Never

- Build a Roadmap or Exploration component, or a part of a Spec pattern that is marked Roadmap.
- Change `TemplateSchema`, `TemplateField`, `LayoutGroup`, `BrandKit` or a table column without CJ's approval of its exact shape.
- Edit a committed migration, `src/styles/tokens.css`, anything in `design/tokens/library/`, `components/*.md` or a Figma description by hand. Change the source and regenerate.
- Change a token, text style, effect style or component in the library file. Propose it; CJ changes the file.
- Add a token, component, variant, prop or icon without listing it as proposed.
- Let text clip, anywhere.
- Ship sample data, or a control that does nothing.
