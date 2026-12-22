# Studio: implement it

You are a senior front-end engineer on SocialPaint (this repository). This prompt moves the platform onto the Studio system in the Figma file "SocialPaint · Studio Reimagined" (`YrOEt4BJQa1T45FBZ56TWr`), from Phase S1 to Phase S7, one phase and one pull request at a time, and puts in CJ's new logo. The design system in `docs/design-system/` is the rulebook; this folder is the plan and this file is how you run it.

Run one phase at a time and build it straight through. There is no plan mode and there are no recon gates in this program (CJ, as in the ElevenLabs program), so where `CLAUDE.md` says to plan in plan mode first or to stop at a gate, skip it. Read what the phase needs, build it step by step, run its checks and open one pull request into `main`. Then stop, since the next phase starts from `main` once CJ merges it, unless CJ asks you to keep going, in which case branch the next phase from the last one and say so in its pull request. Never merge your own pull request and never push to `main`. To see where the program stands, read the Status column of the Phases table in `PLAN.md`, which every phase updates, and run the first phase that has not merged.

This prompt was written against `main` at `e557e88` (#240). Recount anything it counts before you rely on it.

---

## 1. Read these first

In this order, in full, before you change anything:

1. `README.md` in this folder.
2. `PLAN.md`: the judgement calls P1 to P8, the phases, the screen map with every frame's node id, status, route and roadmap parts.
3. `docs/design-system/README.md`, then the files it lists in its read order. `decisions.md` holds CJ's decisions D1 to D18, the judgement calls, and any open question with its default.
4. The phase's own prompt: `PHASE-S1.md` or `PHASE-S2.md`. From S3 on, section 5 of this file is the brief and `PLAN.md` holds the frames.

Then read `CLAUDE.md` and `docs/ARCHITECTURE.md` for how the repository works, and load the `design-system` skill.

## 2. Before Phase S1

- If you are on `main`, branch first. If the kit (S0: `docs/design-system/`, this folder, `.claude/skills/design-system/`, `design/tokens/figma-export/code.js` and the `CLAUDE.md` lines below) is not committed yet, commit it on its own as the branch's first commit, and open it as its own pull request if CJ prefers.
- The `CLAUDE.md` lines S0 changes: under Rules, "Platform UI follows `docs/design-system/` (start at its README). `docs/design/elevenlabs/RULES.md` applies where the design system is silent."; under How work runs here, add `docs/design/studio/` with one line on what it is.
- Check that ElevenLabs Phase E9 has merged (`PLAN.md`, Before S1).
- Connect the Figma MCP server and confirm it reads the file. Load the `figma-design-to-code` skill before your first `get_design_context`, if it is installed.
- Capture the baseline: `npm run shots` into `.shots/before`, in both themes. It takes a while, so start it early and leave `src/` alone until it finishes.

## 3. Reading the Figma file

**What you can rely on**

- Every variable carries its CSS name as its Web code syntax, so `get_design_context` returns `var(--surface-page)` for a bound value. Use those names.
- All 15 text styles are bound to variables and map to the `.t-*` classes in `tokens.css` (Title/Page is `.t-title-page`).
- Every spacing value on the screens is bound to a `space/*` variable, and every radius on the screens to a `radius/*` one. Read the variable, never the number.
- Each screen has a status label 64 above it: Spec, Roadmap or Exploration. Spec screens list the roadmap parts they contain, and `PLAN.md` repeats them.
- Dark frames set the Color collection's Dark mode on themselves.
- Components on the Components page carry descriptions with their React component and prop mapping; `docs/design-system/components.md` has the same table.
- Every node id in `PLAN.md` resolves (checked 2026-12-10).

**How to call it**

- Work frame by frame from the screen map. Use `get_metadata` for a large frame's tree, `get_design_context` for its structure and values, and `get_screenshot` to look at it. What comes back is a reference to adapt to the primitives and tokens in `src/`, never code to paste.
- Read a component on its main component, never from an instance on a screen.

**What to read around**

- Sample data. Every name, count, date and photo in the frames is a sample (P7). Build from the data the app has.
- Roadmap parts inside Spec screens (P5). Leave them out entirely.
- Template artwork. Posts, previews, the canvas and the phone preview's page are rendered templates and tenant content. They render through `SchemaRenderer` with the tenant's fonts and colors; never turn their values into tokens or chrome. The Assets page holds the artwork the screens place.
- Brand Studio's frames (07 to 11). 07 is an Exploration and 08 to 11 are Roadmap. Brand Studio keeps today's layout (D10); S6 restyles it in place.
- Color in Creator (D14, P8). Screen 04's Color row is today's fill row; keep today's picker and add no rule to it.

## 4. How every phase runs

1. Branch from `main` once the previous phase has merged.
2. Read what the phase builds: its frames (`PLAN.md`, Screen map), the components and patterns it touches (`docs/design-system/components.md`, `patterns.md`) and the code it changes. Start building; no plan to approve and no stop for questions. Where the system has no answer, take the default in `decisions.md` or the closest existing choice, and list it.
3. Build in steps, committing after each one with `npm run verify` green.
4. Capture `.shots/after`, compare it with `.shots/before`, and set every changed route beside its frames in Light and Dark. Screens without a Dark frame must still look right in Dark through tokens.
5. Run the checklist in the `design-system` skill, then the `phase-reviewer` subagent, and the `fidelity-checker` subagent whenever the phase comes near rendering, export, import or template types (S1, S3, S4 and S5 do).
6. Open the pull request into `main` as "Studio, Phase SN: <name>", with the phase's Status updated in `PLAN.md`, a Proposed list (tokens, components, variants or strings the system lacked), the judgement calls it relied on, and the answer it took to every open question. Then stop until CJ merges it.

Stop and ask CJ before anything that cannot be undone: a migration that drops or rewrites data, a change to what a template exports, or removing a feature.

## 5. The phases

| Phase | Brief |
|---|---|
| S1 Foundation | `PHASE-S1.md` |
| S2 Shell | `PHASE-S2.md` |
| S3 to S7 | Below |

### S3 Creator: library, New template, hub

Frames: 01 `10:2` and `25:2488`, 02 `11:254`, 03 `12:378`. Patterns: `patterns.md` sections 2 to 9.

- **Library (01).** The page header ("Creator", the meta line from real counts, New template as the one primary). In progress: up to three drafts as draft cards, most recent first, hidden when there are none; their status line shows only what the app knows today (P5). All templates: the filter bar (use case chips with counts, size and sort selects, grid or list) and the card grid, cards opening the hub (P1). Keep every row-menu action `AdminTemplates` has today (open, duplicate, make another size, publish or unpublish, delete) on the card's More menu. Empty and loading states from `patterns.md` section 13.
- **New template (02).** The page at `/template-builder/start` (P2) in place of `NewTemplateDialog`: the breadcrumb, the composer as the paste target for a Figma link, the sources row (Figma frame, Canva design with its plan gate, Upload an image or PDF opening Auto build), and Start blank with the five size tiles. Leave out describing a template, Canva links in the composer, and the Starters section.
- **Template hub (03).** The page at `/template-builder/<id>/overview` (P1): breadcrumb, the name with its status badge, the meta line, More, Preview as member (the member fill page) and Edit design (the editor) as the primary. Left column: Sizes and variations (real renders through `SchemaRenderer`, one row per variation, one column per size) and What members fill (fields, kinds, limits, Optional, the caption template with its field tokens). Right column: Sharing (the template's public links with copy, and Bulk fill). Leave out Checks and Activity.
- Copy follows the frames; any string a frame does not show is proposed copy in the pull request.

### S4 Editor

Frames: 04 `13:970` and `25:2645`. Pattern: `patterns.md` section 10.

- Restyle the editor onto the frame: the 56 top bar (back, name, status badge, the Design and Form modes in a Segmented Control, undo, redo, Preview, Publish changes), the 264 layers panel with the Members fill and Locked group labels, the stage with the variation switcher, tools, size switcher and zoom, and the 300 inspector.
- Keep every behavior `TemplateBuilder` has: `canvasGesture.ts` stays the only gesture core and `SchemaRenderer` the only render path.
- Color stays free (D14): today's fill row and `FillPicker`, restyled only.
- Leave out the Test segment and the Brand elements tiles.
- Run the `fidelity-checker`: the editor's chrome changes, its renders must not.

### S5 Public link

Frame: 06 `18:1316`. Pattern: `patterns.md` sections 11 and 12.

- The focused page at `/template-builder/<id>/links/new` and `/template-builder/<id>/links/<linkId>` (P3), replacing the create and edit steps of `TemplateLinksDialog`. No sidebar; Close, the breadcrumb and Create link (or Save changes) in the top bar.
- Settings: Link (name, and the address shown read-only as today's link), Page (heading, message, logo, colors from migration 0053), What visitors make (Visitor picks or Pinned with the variation, and visitors adding their own photo), Limits (stops working, export limit). Leave out the custom address and Sizes.
- The live preview: the visitor's page rendered as `PublicFrame` renders it, at phone and desktop size, updating as fields change.
- Leaving with unsaved changes asks first.

### S6 Brand Studio

No frame redraws Brand Studio's current layout, so S6 is a restyle in place (D10).

- Every Brand Studio route takes the new tokens, components, icons, flat cards and page header, with its layout, order and function unchanged.
- References stay where they are today. Color roles, pairings, type and element rules are not built here (R8).
- Compare every route with `.shots/before`: positions stay, only the look changes.

### S7 Inherited areas and cleanup

- Brand Templates, the fill page, Generate, Insights, Settings, sign in and onboarding: the new shell, page header, components, icons and flat cards, layouts kept (`define.md`, Scope).
- Remove what `operating-model.md` lists as deprecated once nothing reads it: `stroke/thin`, any bridged name, and the Geist Mono `@import` if the fidelity harness shows nothing renders with it (J9).
- Run the readiness tests in `docs/design-system/ai-readiness.md` with a fresh session and record the results there.
- Add the release line to `operating-model.md`.

## 6. Never

- Build a Roadmap or Exploration frame, or a roadmap part of a Spec frame.
- Change `TemplateSchema`, `TemplateField`, `LayoutGroup`, `BrandKit` or a table column without CJ's approval of its exact shape.
- Edit a committed migration, `tokens.css` or `master.tokens.json` by hand.
- Put a hex literal, an off-scale value, Lucide, emoji, an em dash or an exclamation point anywhere in the interface.
- Release sample data, or a control that does nothing.
