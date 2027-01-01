# Operating model

How the system is released, communicated, learned, changed, governed, measured, maintained, retired and prioritized: the Adopt and Evolve stages of the roadmap. It is sized for one owner, CJ, and the Claude Code sessions that build with him, and it grows when more people do.

## Adopt

### 1. Release

- **A merged phase is a release.** Its pull request lists every token, style, component, pattern and icon it adds, changes or removes, what reads each one, the decisions and judgement calls it relied on, and any proposed copy. Nothing reaches `main` with `npm run verify` red.
- **Versions.** The system is versioned by date and name, `DS <yyyy-mm-dd> · <name>`. The library file gets a named version in Figma on the same day (File, Save to version history), and the release table at the end of this file gets one line.
- **Breaking changes.** A change that renames or removes a token, a text style, an effect style, a component, a variant value or a prop is breaking. It ships in the same pull request as every reader's move to the replacement, or it waits; a deprecated name never lingers without a replacement (section 9).
- **Generated files** are regenerated and checked in the same commit as their source (`ds:tokens`, `ds:docs`, `tokens`, `icons`).

### 2. Communication

- **Every pull request** that reaches existing screens says so in four lines at the top: what changed, why, what it reaches, what a reader has to do.
- **Facts come from the diff**, `decisions.md` and the generated reference, never from memory.
- **Status is visible where people look**: on each component's Figma description, in its reference entry, and in `components.json`.
- **The library's Read me page** carries a short note of the latest release (what changed, dated) so someone opening Figma sees it first.

### 3. Enablement

- **Start here.** A session starts at `README.md`, which gives the read order; the `design-system` skill loads the files a task needs (`ai-readiness.md` section 1).
- **Phase prompts** in `docs/design/component-library/` name the components, node ids, files and checks for each step, so a session needs no other briefing.
- **Examples are real.** Every reference entry names real product uses, and every pattern its route.
- **The readiness tests** in `ai-readiness.md` section 3 are the onboarding check for a new model or a new kind of task: if a test fails, the docs change.

### 4. Contribution

- **Anyone can propose**, Claude Code included. A proposal is a section of a pull request, or the whole pull request, that names:
  1. the need and the screens that share it (two or more for a component or pattern);
  2. the closest existing token, component, variant or prop, and why it falls short;
  3. the exact shape proposed (name, values in both themes, properties and states);
  4. what it reaches.
- **Claude Code never adds** a token, style, component, variant, prop or icon on its own. It builds with the closest existing option, marks the place, and proposes.
- **Accepted proposals** land in the library first (CJ draws or approves), then in `components.json` and the code.

### 5. Governance

- **CJ decides** tokens, styles, the logo, icons, components, patterns, screens and copy (`define.md` section 5). Each decision is a row in `decisions.md`.
- **Judgement calls** are Claude's, made where nothing decided the question. Each is a row that stands until CJ changes it; a pull request that relies on one names it.
- **Open questions** get a row with a default that holds until CJ answers, so no phase waits.
- **Exceptions** record their reason, scope and review point (`design-code.md` section 6).
- **Reviews**: the `phase-reviewer` subagent before every pull request, the `fidelity-checker` when rendering, export, import or template types change, then CJ. Anything that cannot be undone stops for CJ.

## Evolve

### 6. Metrics

Measure what the goals in `define.md` ask for, from sources that exist:

| Signal | Source | Target |
|---|---|---|
| Routes built only from library components | The route table in `patterns.md` against merged phases | Every route by L11 |
| Known drift items open | `design-code.md` section 4 | Falling every phase; none after L12 except planned ones |
| Rule breaks | `phase-reviewer` findings, `npm run verify` | None at merge |
| Unplanned tokens, components or strings | Pull request proposal lists | None unplanned |
| Clipped text | `shots.mjs fit` glyph check, `figma-text-audit.js` | Zero, always |
| Accessibility | `shots.mjs a11y`, the contrast table in `foundations.md` | No failures outside recorded exceptions |
| Readiness | `ai-readiness.md` tests | 20 of 20 |
| Templates published that later broke for members | Test mode results, once it lands | Falling |

### 7. Feedback

- **Channels**: CJ's comments in Figma and on pull requests, findings from the reviewers and checks, and what members and admins report.
- **Every piece of feedback ends** as a fix, a row in `decisions.md`, or an open question with a default. Nothing stays only in a conversation.
- **The default is the decision that stands.** Until CJ answers, the current row in `decisions.md` holds (a remark that the 8px rail labels feel cramped leaves them at 8 under D22, as an open question for CJ). Never change a token on a remark.
- **Repeated feedback** (the same correction twice) becomes a rule in the file it belongs to, and a readiness test if an AI made the mistake.

### 8. Maintenance

| Cadence | Task |
|---|---|
| Every phase | Compare the phase's routes with their components in both themes (`shots.mjs capture`, `compare`, `fit`); update `design-code.md` section 4 |
| Every token change | In order: export (`tokens.md` section 5), `npm run ds:tokens` and `npm run tokens`, check the counts, `npm run verify`, list the change in `tokens.md` section 7 |
| Every component spec change | `npm run ds:docs`, push the Figma descriptions |
| Every text style or text-holding component change | Run `figma-text-audit.js` in Figma, then `shots.mjs fit --fail --themes light,dark` on the routes it reaches |
| Monthly | Check that every Spec component still matches its route, that no Deprecated item gained a use, and that every open question still has a sensible default |

### 9. Deprecation

Deprecate with a replacement and a removal condition, never by deleting first. Status moves Spec to Deprecated to removed.

| Deprecated | Use instead | Removed when | State |
|---|---|---|---|
| The Studio file as the source of truth, `design/tokens/master.tokens.json`, `design/tokens/figma-export/code.js` | The library file and `design/tokens/library/` | Phase L1 points `npm run tokens` at the library JSON | Removed in L1 (#273); checked in L12 |
| `--elevation-1-raised`, `--elevation-2-overlay`, `--elevation-3-floating`, `--shadow-raised`, `--glow-accent`, `--bevel-*`, `--type-size-24`, `30`, `40`, `44` | `tokens.md` section 6 | L1 | Removed in L1; no reader in `src` (checked in L12) |
| The 36 default control height (`size/control-md` 36) and 44 large | 32 and 40 | L1 changes the value; L2 checks every control | Removed in L1 and L2 |
| Outlined inputs on `surface/field` | Filled fields on `field/fill` | L2 | Removed in L2 |
| Light menus, Tooltips and Toasts | `menu/*` | L3 | Removed in L3 |
| Main on `surface/page` | `surface/shell` | L4 | Removed in L4: Main reads `surface/shell`. `surface/page` itself stays, for what sits outside the shell: the app frame, the crash and missing-config screens and the dev sheet (checked in L12) |
| The 56 top bars | 48 | L7, L8 | Removed in L7 and L8 |
| "Creator" as a label | "Create templates" (D26) | L4 (Sidebar) and L7 (titles, breadcrumbs) | Removed in L4 and L7 |
| Named variations | Variation 1, Variation 2 (D27) | L8 | Removed in L8 |
| `stroke/thin` | `stroke/hairline` | Its last reader is gone and the variable is deleted | Kept: the card edge reads it again since #279 (0.5 at the top and bottom, CJ, 2026-12-14), so it is no longer removable (L12) |
| Lucide in the interface, Geist Mono's import, the mono styles | Solar, nothing | Done | Removed in DS 1 (S1 to S7) |
| Inter as the interface's face | Inter Tight, and Buvera for group labels and counts (D56) | Done | Removed in Phase 1 of the portfolio shell. Templates still offer it |
| `border/card-hover` | `Elevation/Card hover` (J54): a card that is a link lifts, its edge does not change | Deleted in Figma, then by the export | Unread since L12, when the draft cards and size tiles took the card recipe (Figma, CJ) |
| `shadow/composer-near`, `shadow/composer-far` | Nothing: they went with `Elevation/Composer` in L6 | Deleted in Figma, then by the export | Unread since L6 (Figma, CJ) |
| `lucide-react` in the builder's icon picker | Nothing yet: the picker puts Lucide glyphs into templates as icon fields | CJ's call | Kept |

### 10. Prioritization

Rank work by the goals first (one product, no guessing, quiet precision, templates that don't break), then by what blocks other work, then by how many routes it reaches. That gives the phase order in `docs/design/component-library/PLAN.md`: tokens and the clip check first because every phase reads them; atoms, molecules and the shell next because every route is built from them; then the areas by traffic (Home, Generate, Create templates, Brand Studio, Insights, Settings); then the sweep. Roadmap features wait for CJ's go-ahead after the restyle lands (D2).

## Releases

| Date | Release | Notes |
|---|---|---|
| 2026-12-10 | DS 0 · Studio system | The Studio file becomes the source; the kit in `docs/design-system/`; no code changes |
| 2026-12-11 | DS 1 · Studio restyle | S1 (#243) to S7: tokens from the Studio file, Solar icons, flat cards and the new logo; the 240 shell and the page header; every area on the kit; the readiness tests pass 15 of 15 |
| 2026-12-11 | DS 2 · Component library | The library copy becomes the source (D23): the Figma-inspired restyle (D20), 181 components with specs in `components.json` (12 for phones, D37), library token outputs, the size-based tracking scale (D33, D35), the 20-area docs and the L1 to L13 program. No app code changes yet |
| 2026-12-15 | DS 3 · Component library restyle | L1 to L13 (#273 to #300) and the L12 sweep: the whole app on the library, phones and tablets included; every drift row closed or owned; zero clipped text on every route in both themes at 1440, 1024 and 390; the readiness tests 20 of 20. Lands when CJ merges L12; CJ saves the library file's named version for it |
