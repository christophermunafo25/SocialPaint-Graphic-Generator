# Phase L1: Tokens and the clip check

Part of the component library program. Run it the way `IMPLEMENT.md` says: read section 1 there first, then this prompt, then build straight through.

## Goal

The app reads the library's tokens. `src/styles/tokens.css` is generated from `design/tokens/library/library.tokens.json`, every reader of a removed name moves to its replacement, and a browser check fails whenever text is clipped. Components are not restyled here beyond what the token values change on their own (smaller type led by weight, 32 and 40 controls, crisper radii, Dark fields lighter, the tracking scale).

## Read first

- `docs/design-system/tokens.md` (all of it, section 6 is this phase's diff), `foundations.md` sections 1 to 8, `design-code.md` section 5.
- `scripts/build-tokens.mjs` (today's generator, including its theme-level shadow check), `scripts/design-system/library-tokens.mjs` (the library generator), `src/styles/platformFonts.test.ts`, `src/assets/fonts/inter/` and the `@font-face` rules in `socialpaint.css`.
- `scripts/new-look/shots.mjs`, the `fit` command (line 1023 on).

## Build

1. **One generator.** Make `npm run tokens` write `src/styles/tokens.css` from the library JSON with the same output `design/tokens/library/tokens.css` has (only the header comment may differ). Keep today's shadow check (a stylesheet in `src/styles` that declares a name `tokens.css` owns at theme level fails `--check`) and the `"Inter Platform"` family mapping. Prefer one module that both `tokens` and `ds:tokens` call, so the two CSS files cannot drift. Confirm the Inter faces declare weight 600 (J14 says 400 to 600) so Semi Bold renders without synthesis.
2. **Move every reader** of the names `tokens.md` section 6 removes: `--elevation-2-overlay` to `--elevation-overlay` (10 readers), `--elevation-3-floating` to `--elevation-floating` (2), delete the reads of `--elevation-1-raised` (2) and `--shadow-raised` (2). Recount with `grep -rn` first. Dialogs take `--elevation-floating`.
3. **Retire the Studio pipeline.** Delete `design/tokens/master.tokens.json` and `design/tokens/figma-export/`, and update every mention (`docs/ARCHITECTURE.md` around line 346, the comment in `platformFonts.test.ts`, `CLAUDE.md` if it names them). The library exporter is `design/tokens/library/export.js`.
4. **Corners.** The generated file carries `--radius-control` and `--radius-card` with their `[data-context="editor"]` overrides (D38). Point every field and button rule at `--radius-control` and every card, preview, Modal and pop-up rule at `--radius-card`, following `foundations.md` section 4.
5. **Look for layout that assumed the old sizes.** Search `src/styles` and TSX for literal 36, 44, 24px type, 27px and similar values that were standing in for `--size-control-md`, `--size-control-lg`, `--type-size-24` or `--radius-composer`, and move them to the token. List anything that is not a token stand-in and leave it.
6. **The glyph check.** Extend `scanFit` in `scripts/new-look/shots.mjs`: for every element holding text (same skip list), measure its text through a `Range` (`getClientRects`, so the content area with descenders counts, not the trimmed box) and walk its ancestors; report `cut` when any ancestor that clips (`overflow-x` or `overflow-y` hidden, clip, auto or scroll; `contain: paint`; a `clip-path`; `-webkit-line-clamp`) cuts a rect by more than 0.5px. Report `truncated-no-tooltip` when an ellipsis truncates and the element has neither `title` nor a Tooltip trigger. Add `--themes light,dark` to `fit` (today it runs Light only) and a `--fail` flag that exits non-zero on `cut`, `clipped`, `clipped-tall` or `truncated-no-tooltip`. Document it in the command's header.
7. **Fix what the check finds.** Every `cut` finding on every route, in both themes, at 1440, 1024 and 390. The usual fix is the widened clip box in `foundations.md` section 2 or removing `overflow: hidden` from a container that holds text. A finding that needs a component change stays for the phase that owns the component; list it.
8. **Readiness tests.** Run T1 to T20 from `docs/design-system/ai-readiness.md` section 4, each in a fresh subagent with only its pack, and record the results in section 5. Fix the docs for every failure in this pull request.

## Leave out

Restyling any component (fields stay outlined, menus stay light until L2 and L3). Any change to template rendering.

## Done when

- `npm run tokens:check` and `npm run ds:tokens:check` pass and the two CSS files match.
- `grep` finds no reader of a removed name.
- `fit --fail --themes light,dark` passes on every route, or every remaining finding is listed with the phase that fixes it.
- The `fidelity-checker` passes: graphics render exactly as before (chrome tokens never reach `SchemaRenderer`).
- T1 to T20 recorded.

## Gate

Stop for CJ if a route's layout changes beyond what the token values explain (something wraps to a new line, a panel changes width, a control overflows). Show it beside `.shots/before` and wait.
