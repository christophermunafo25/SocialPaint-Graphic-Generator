# Operating model

How the system is released, used, changed and retired. This is the light version of the guide's Adopt and Evolve stages (`decisions.md`, D6): enough for one owner and the Claude Code sessions that build with him. It grows when more people do.

## Adopt

**Release.** A merged phase is a release. Its pull request lists every token, style, component, pattern and icon it adds, changes or removes, what reads each one, and the judgement calls it relied on. The Studio file gets a named version on the same day ("DS 2026-12-10 · Studio foundations"). The Releases table at the end of this file gets one line per release. Nothing reaches `main` with `npm run verify` red.

**Status.** Every asset carries one status, in Figma on its frame or component description and in the docs beside it:

| Status | Means |
|---|---|
| Spec | Drawn and decided. Build it as drawn |
| Carried | Not redrawn yet. Today's behavior and its ElevenLabs board stand, restyled through tokens |
| Roadmap | Decided to build later, in its own phase with CJ's go-ahead. Never build it early |
| Exploration | A direction, not a decision. Never build it |
| Deprecated | Still in the code, with a replacement. No new uses |

**Communication.** A change that reaches existing screens says so in the pull request in four lines: what changed, why, what it reaches, what a reader has to do. Facts come from the diff and `decisions.md`, never from memory.

**Enablement.** A session starts at `README.md`, which gives the read order, and the `design-system` skill loads the files a task needs. Each phase prompt names the frames to build from.

**Contribution.** Anyone, Claude Code included, can propose. A proposal names the need, the screens that share it (two or more for a component or pattern), the closest existing token or component, and what it would reach. Claude Code proposes in the pull request and never adds a token, component or variant on its own (`define.md`, section 5).

**Governance.** CJ decides tokens, styles, the logo, components, patterns, screens and copy. An exception records its reason, its scope and when it is reviewed, as a row in `decisions.md`. Anything that cannot be undone stops for CJ.

## Evolve

**Measure** what the goals in `define.md` ask for, from sources that exist:

| Signal | Source | Target |
|---|---|---|
| Screens on the new shell and kit | Route list against the screen map in `docs/design/studio/PLAN.md` | Every route |
| Rule breaks | `phase-reviewer` findings, `npm run verify` | None |
| Invented tokens, components or strings | Pull request "proposed" lists | None unplanned |
| Drift between Figma and code | `npm run shots` beside the frames, both themes | Matches |
| Templates published that later broke for members | Test mode results, once it lands | Falling |

**Feedback.** CJ's comments in Figma and on pull requests are the feedback channel. Each one ends as a fix, a row in `decisions.md`, or an open question with a default.

**Maintain** on a cadence: after every phase, compare its screens with their frames in both themes; at every token change, export and run `npm run tokens:check`; once a month, check that every Spec frame still matches its route and that no Deprecated item gained a use.

**Deprecate** with a replacement and a removal condition, never by deleting first:

| Deprecated | Use instead | Removed when | State |
|---|---|---|---|
| Lucide icons | Solar roles in `icons.md` | The icon swap lands; then `lucide-react` leaves `package.json` | Gone from the interface in S1 (#243). `lucide-react` stays for the builder's icon picker (`src/lib/icons/catalog.ts`), which puts its glyphs into templates as icon fields, so it leaves only on CJ's call |
| Mono styles, `font/mono`, `.t-mono-*` | J7 replacements | Their last use is gone (the foundation phase) | Removed in S1 (#243) |
| `Elevation/Card`, `shadow/card`, `--elevation-card` | Flat cards on `border/raised` | The foundation phase | Removed in S1 (#243) |
| `stroke/thin` | `stroke/hairline` | Its last use is gone | Nothing reads it since S1 (#243). `--stroke-thin` leaves `tokens.css` when the variable is deleted in the Studio file and the tokens are exported again |
| The floating 280 sidebar, `radius/shell` 16 | The 240 flush sidebar | The shell phase | Square corners (`radius/shell` 0) and a hairline in place of the shadow in S1 (#243), 240 wide in S2 (#244) |
| The 64 header row with the area icon | The page header pattern | The shell phase | Removed in S2 (#244) |
| The older mark (`MARK` in `brandArt.ts`, ElevenLabs node `61:467`) | The new mark on `logo/mark` | The foundation phase | Removed in S1 (#243) |
| The Slime "Brand" button style | Primary, Secondary or Ghost | It has no use left | Gone: Button has no Brand kind |
| The ElevenLabs master as a token source | The Studio file | Done on 2026-12-10; its boards stay a reference for Carried components | Done |
| The older names: the theme layer in `socialpaint.css` (`--bg-*`, `--fill-*`, `--state-primary` and the rest), the shadcn names in `theme.css` and the editor's names. Most pointed at a token; some held a value of their own (`--ink`, `--editor-accent`, `--purple-legacy`, `--fill-warning` and others) | The token for the same role, so a reader of a name with its own value takes the token's value (S7's pull request lists each one) | Nothing reads them | Removed in S7 |
| Geist Mono's `@import` in `socialpaint.css` | Nothing: a template that names Geist Mono loads it from css2 like any Google family | The fidelity harness shows nothing renders with it (J9) | Removed in S7 |

**Prioritize** by the goals first, then by what blocks other work. The restyle phases landed with S7, which also ran the readiness tests (`ai-readiness.md` section 4). The next gaps, in order:

1. Redraw the Carried components in the Studio file, so Figma holds every component.
2. A Patterns board in Figma beside the components, drawn from `patterns.md`.
3. Roadmap phases, each with CJ's go-ahead.

## Releases

| Date | Release | Notes |
|---|---|---|
| 2026-12-10 | DS 0 · Studio system | The Studio file becomes the source; the kit in `docs/design-system/`; no code changes yet |
| 2026-12-11 | DS 1 · Studio restyle | S1 (#243) to S7: tokens from the Studio file, Solar icons, flat cards and the new logo; the 240 shell and the page header; Creator, the editor, the public link page, Brand Studio and the inherited areas on the kit; every deprecated name gone from use; the readiness tests pass 15 of 15 |
