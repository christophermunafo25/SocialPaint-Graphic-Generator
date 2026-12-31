# SocialPaint

A multi-tenant brand template platform. Admins build locked graphic templates, members fill them, and every export stays on brand. Vite and React on the front end, Supabase (Postgres, Storage and Deno Edge Functions) behind it, deployed on Vercel. `docs/ARCHITECTURE.md` and `docs/TEMPLATE_SCHEMA.md` describe the system.

## Commands

- `npm run dev` starts Vite. With no `VITE_SUPABASE_URL` the app runs on the local backend (`src/lib/stores/local/`, localStorage).
- `npm run icons` regenerates `src/app/components/icons/solar.generated.tsx` from `docs/design-system/icons.json`; `npm run icons:check` (part of verify) fails when it is out of step.
- `npm run ds:tokens` builds `design/tokens/library/tokens.css` and `tokens.dtcg.json` from `library.tokens.json`, and `npm run ds:docs` builds `docs/design-system/components/*.md` from `docs/design-system/components.json` (`--figma` prints the same specs as Plugin API code for the Figma descriptions). Their `:check` forms are part of verify.
- `npm run verify` runs the token and icon checks, both typechecks, lint, the format check and the tests. It passes before every commit. CI runs the same steps plus a build.
- `node scripts/new-look/shots.mjs` is the screenshot loop for platform screens.
- `node scripts/fidelity/fidelity.mjs run` is the render fidelity harness for graphics (built in brand-system Phase 0).

## Architecture to build on, never around

- `SchemaRenderer` (`src/app/components/SchemaRenderer.tsx`) is the only path that draws a graphic: in the builder, the fill page, the public link page, Generate and export. Export goes through `renderSchemaBlob` and `exportSchemaPng` in `src/lib/render/exportPng.ts`.
- `canvasGesture.ts` is the builder's only pointer-gesture core.
- `TemplateSchema`, `TemplateField`, `LayoutGroup` and `BrandKit` in `src/lib/types.ts` are frozen, along with every table column. Changing one is CJ's decision: propose the exact shape at the phase's recon gate and wait.
- Field colors are baked hex with no live palette binding (migration 0023). Type styles are the one live brand channel. Colourways are `TemplateVariant` overrides with baked values.
- Edge Functions can't import from `src`, so shared logic is mirrored into `supabase/functions/_shared/` and stays byte-identical to its twin.

## Rules

- No hex literals in TSX, no off-scale spacing, and no emoji anywhere, including comments and copy.
- Platform UI follows the design system in `docs/design-system/` (start at its README, or load the `design-system` skill). Its source of truth, tokens included, is the Figma file "SocialPaint · Component Library (Copy)" (`8K6iN4Sdy9B7CeXeyPFm73`) since 2026-12-11. `docs/design/elevenlabs/RULES.md` still applies where the design system is silent.
- Text never clips: no `overflow: hidden` on an element that holds text unless its clip box is widened past the descenders (`docs/design-system/foundations.md` section 2).
- Copy is sentence case and second person, with no exclamation points, no em dashes, and no helper lines explaining how the UI works.
- Migrations are additive. Add the next number and never edit a committed migration (a hook blocks it).
- Every model call is a forced tool call whose result is validated before use.

## How work runs here

Programs live in `docs/`, each with a plan, rules, and one prompt per phase:

- `docs/design/elevenlabs/`: the platform UI from the Figma file "Master UX-UI New Brand Eleven Labs Inspired". It builds on `docs/design/new-brand/` and `docs/design/new-look/`, the programs before it.
- `docs/design/studio/`: Creator, the Studio shell and the new logo, from the Figma file "SocialPaint · Studio Reimagined" (`YrOEt4BJQa1T45FBZ56TWr`), the design system's source from 2026-12-10 to 2026-12-11. Done (S1 to S7).
- `docs/design/component-library/`: the whole app on the library file (`8K6iN4Sdy9B7CeXeyPFm73`), Phases L1 to L12: tokens and the clip check, atoms, molecules, the shell, then every area. It follows `docs/design-system/` and runs without plan mode or gates except those its `PLAN.md` names, as its `IMPLEMENT.md` says.
- `docs/design/portfolio-shell/`: the shell, type and shapes of CJ's portfolio, from the Figma file "SocialPaint · Portfolio-style Shell" (`igW4LL45AHCRBvx1zkYHzV`), Phases 1 to 7. `PROMPT.md` is the whole program, with a Status table at its end. It runs without plan mode or recon gates, one pull request per phase.
- `docs/brand-system/`: Brand Studio as a complete graphic design system, and generation that works like a senior designer on the brand team.

For each phase, plan in plan mode first, then build in steps, committing after each step with `npm run verify` green, and stop at every gate the prompt names. Report anything outside the phase's scope instead of changing it. Before opening the pull request, run the `phase-reviewer` subagent, and the `fidelity-checker` subagent when the phase touches rendering, export, import or template types.

When the Figma MCP server is connected, read exact values from the files and nodes the prompts name instead of estimating them.
