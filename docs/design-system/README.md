# SocialPaint design system

The rules, tokens, components and patterns every SocialPaint screen is built from, written for the people and the AI sessions that build them. The Figma file "SocialPaint · Studio Reimagined" (`YrOEt4BJQa1T45FBZ56TWr`) holds the same system visually; this folder holds it as text that Claude Code reads before any interface work.

## Read order

1. `define.md`: goals, the seven principles and their order, scope, architecture, ownership.
2. `foundations.md`: color, type, spacing, radius, elevation, layout, motion, icons, the logo, voice, accessibility.
3. `tokens.md`: the token model, how to pick a token, how a token changes.
4. `components.md`: every component, its status, its Figma node, its React component and how one maps to the other.
5. `patterns.md`: the layouts the screens repeat.
6. `icons.md` and `icons.json`: the Solar set, the role names and the Lucide map.
7. `decisions.md`: what CJ decided, the judgement calls, the open questions and their defaults.
8. `operating-model.md`: how changes are released, how things retire, what comes next.
9. `ai-readiness.md`: what to load for a task, where AI guesses here, and the readiness tests.

A task rarely needs all of it. `ai-readiness.md` section 1 lists the smallest set per task, and the `design-system` skill (`.claude/skills/design-system/`) loads it.

## Where each thing lives

| Kind | Source of truth | Reaches code through |
|---|---|---|
| Tokens and styles | The Studio file's variables and styles | `design/tokens/figma-export/code.js`, `design/tokens/master.tokens.json`, `npm run tokens`, `src/styles/tokens.css` |
| Component visuals | The Studio file's Components page | `src/app/components/primitives/`, mapped in `components.md` |
| Component behavior and API | `src/app/components/primitives/` | Itself |
| Screens | The Studio file's Creator and Brand Studio · Roadmap pages | The program in `docs/design/studio/` |
| Icons | `icons.json` | `npm run icons`, `src/app/components/icons/` |
| Rules and decisions | This folder | `CLAUDE.md` points here |

Template artwork is never part of the system. Graphics render through `SchemaRenderer` with the tenant's fonts and colors, and no chrome token or style ever reaches inside them.

## Status

Every component, pattern and screen carries one status: **Spec** (build as drawn), **Carried** (not redrawn yet; today's behavior restyled through tokens), **Roadmap** (later, in its own phase, with CJ's go-ahead), **Exploration** (a direction, never built) or **Deprecated** (replaced; no new uses). In Figma the status sits on a label above each screen and in each component's description.

## How Claude Code uses it

- Before interface work, load the pack for the task and follow it. Where this folder and `docs/design/elevenlabs/RULES.md` disagree, this folder wins; where this folder is silent, `RULES.md` still applies.
- Build from tokens, text styles and primitives only. A value, token, component, variant or string the system does not have is a proposal: list it in the pull request with the closest existing choice and why it falls short.
- Read exact values from the Studio file through the Figma MCP server, node by node, instead of estimating them from screenshots.
- Never build a Roadmap or Exploration frame, or a roadmap part flagged inside a Spec frame, before its phase.
- Stop for CJ before anything that cannot be undone.

## Changing the system

Propose in a pull request (`operating-model.md`, Contribution). Tokens change in Figma first and reach code through the exporter (`tokens.md` section 3). Every decision gets a row in `decisions.md`, and every release a line in `operating-model.md`.
