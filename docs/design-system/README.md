# SocialPaint design system

The rules, tokens, components and patterns every SocialPaint screen is built from, written for CJ and for the Claude Code sessions that build the platform. The Figma file "SocialPaint · Component Library (Copy)" (`8K6iN4Sdy9B7CeXeyPFm73`) holds the system visually; this folder holds the same system as text and data, and the two are kept in step by the scripts named below.

The system follows the designsystems.surf "AI-ready design system roadmap": 20 areas in four stages (Define, Create, Adopt, Evolve), each written so an AI session can act on it without guessing. The coverage map in section 4 says where each area lives.

## 1. Read order

1. `define.md`: goals, principles and their order, scope, architecture, ownership.
2. `foundations.md`: color, typography, spacing, radius, borders, elevation and layering, layout, motion, icons, logo, accessibility, phones and tablets (section 12), imagery (13), and data and charts (14).
3. `content.md`: voice, the product glossary and the copy rules.
4. `tokens.md`: the token model, how to pick a token, how a token changes, and what the library changes in code.
5. `components.md`: the conventions every component follows, then the index into the generated reference in `components/`.
6. `patterns.md`: the product areas, their routes and the patterns each one uses, on desktop and on phones (section 5).
7. `design-code.md`: how Figma maps to React, how they stay in step, and the known drift.
8. `icons.md` and `icons.json`: the Solar set, the roles and the library icons not yet in code.
9. `decisions.md`: what CJ decided, the judgement calls, and the open questions with their defaults.
10. `operating-model.md`: release, communication, enablement, contribution, governance, metrics, feedback, maintenance, deprecation and priorities.
11. `ai-readiness.md`: the context pack for each task, where AI guesses here, and the 20 readiness tests.

A task rarely needs all of it. `ai-readiness.md` section 1 lists the smallest set per task, and the `design-system` skill loads it.

## 2. Where each thing lives

| Kind | Source of truth | Generated from it | Reaches code through |
|---|---|---|---|
| Tokens, text styles, effect styles | The library file's variables and styles | `design/tokens/library/library.tokens.json` (exported by `design/tokens/library/export.js`), then `tokens.css` and `tokens.dtcg.json` beside it | `npm run ds:tokens`, and `npm run tokens` builds `src/styles/tokens.css` from the same JSON (Phase L1) |
| Component visuals | The library file's Atoms, Molecules, Organisms and Patterns pages | Nothing; read them through the Figma MCP server | The phase that builds each component |
| Component specs (purpose, use, avoid, states, accessibility, tokens, React mapping) | `components.json` in this folder | `components/*.md` and every Figma component description, by `npm run ds:docs` | The phase prompts in `docs/design/component-library/` |
| Component behavior and API | `src/app/components/primitives/` and the area folders | Itself | Itself |
| Icons | `icons.json` | `src/app/components/icons/solar.generated.tsx` by `npm run icons` | Imports from `@/app/components/icons` |
| Rules, copy and decisions | The hand-written files in this folder | Nothing | `CLAUDE.md` and the `design-system` skill point here |

Template artwork is never part of the system. Graphics render through `SchemaRenderer` with the tenant's fonts and colors, and no chrome token, text style or component ever reaches inside them.

The earlier sources are retired as sources: "SocialPaint · Studio Reimagined" (`YrOEt4BJQa1T45FBZ56TWr`), "SocialPaint · Component Library" (`G8Lsdh9g7QHDL6sVEAzwjh`, the file the copy was duplicated from) and the ElevenLabs master (`dQ8bQq3V7Bue5pvFrI2g9X`). Their programs in `docs/design/` stay as history, and their screens stay a reference for layouts the library does not draw. Where they disagree with this folder, this folder wins.

## 3. Status

Every component, pattern and screen carries one status, in `components.json`, in its Figma description and in the generated reference.

| Status | Means | What Claude Code does |
|---|---|---|
| Spec | Drawn and decided | Build it as drawn |
| Roadmap | Decided to build later, in its own phase with CJ's go-ahead | Never build it early, even when it sits inside a Spec frame |
| Exploration | A direction, not a decision | Never build it |
| Deprecated | Replaced; still in code until its last use is gone | No new uses (`operating-model.md` section 9) |

## 4. Roadmap coverage

| Stage | Area | Where it lives |
|---|---|---|
| Define | Goals | `define.md` 1 |
| | Principles | `define.md` 2 |
| | Scope | `define.md` 3 |
| | Architecture | `define.md` 4 |
| | Ownership | `define.md` 5 |
| Create | Foundations | `foundations.md` |
| | Tokens | `tokens.md` |
| | Components | `components.md`, `components.json`, `components/` |
| | Design and code alignment | `design-code.md` |
| | Documentation | Section 5 of this file, `content.md` |
| Adopt | Release | `operating-model.md` 1 |
| | Communication | `operating-model.md` 2 |
| | Enablement | `operating-model.md` 3 |
| | Contribution | `operating-model.md` 4 |
| | Governance | `operating-model.md` 5 |
| Evolve | Metrics | `operating-model.md` 6 |
| | Feedback | `operating-model.md` 7 |
| | Maintenance | `operating-model.md` 8 |
| | Deprecation | `operating-model.md` 9 |
| | Prioritization | `operating-model.md` 10 |

Every area has an AI readiness entry (what AI must know, where it will guess, and a test) in `ai-readiness.md`, numbered T1 to T20 in the order of this table.

## 5. Documentation standard

- **One home per fact.** A value lives in a token, a component rule in `components.json`, a decision in `decisions.md`, a copy rule in `content.md`. Other files link to it instead of restating it, so nothing drifts.
- **Generated files are never edited by hand.** `components/*.md`, the Figma component descriptions, `design/tokens/library/tokens.css`, `tokens.dtcg.json` and `src/styles/tokens.css` carry a header that says so, and `npm run ds:docs:check`, `npm run ds:tokens:check` and `npm run tokens:check` fail when they fall out of step.
- **Every component entry has the same parts**, in the same order: status, Figma node, React component, purpose, use, avoid, properties, states and look, accessibility, tokens, what it is built from, code notes. `components.md` section 6 explains each part.
- **Names match everywhere.** A component is named the same in Figma, in `components.json` and in the docs; its React name sits beside it. A token is named the same in Figma and CSS, slashes turned into dashes.
- **Dates and owners.** A rule that came from a decision names it (D20, J15). A decision row carries its date and who made it.
- **Plain words.** Sentence case, no em dashes, no exclamation points. Docs may use colons; interface copy follows `content.md`.
- **Unknowns are written as unknowns.** A gap is an open question in `decisions.md` with a default, never a guess in a spec.

## 6. How Claude Code uses it

- Before interface work, load the pack for the task (`ai-readiness.md` section 1) and follow it. Where this folder and an older program's rules disagree, this folder wins; where this folder is silent, `docs/design/elevenlabs/RULES.md` still applies.
- Build from tokens, text styles and the primitives only. A value, token, component, variant, prop or string the system does not have is a proposal: list it in the pull request with the closest existing choice and why it falls short.
- Read exact values from the library file through the Figma MCP server, node by node, instead of estimating them from screenshots. Every component's node id is in `components.json`.
- Sample content in the Figma file (names such as Dana Reyes, emails such as nina@wellspace.com, counts, dates such as "Ends in 3 days" and "Imported Dec 9", the Insights summary sentences) shows layout only. Screens show real data or an empty state.
- Never build a Roadmap or Exploration component before its phase.
- Stop for CJ before anything that cannot be undone.

## 7. Changing the system

Propose in a pull request (`operating-model.md` section 4). Tokens and component visuals change in the library file first and reach the repo through the exporter (`tokens.md` section 5). Component specs change in `components.json`, and `npm run ds:docs` regenerates the reference and prints the Figma descriptions to push. Every decision gets a row in `decisions.md`, and every release a line in `operating-model.md`.

The Figma file is edited directly too, so before changing tokens or specs, export it and compare: run `export.js`, diff the result against `library.tokens.json`, and compare every component description with the `--figma` output. Pull Figma-only changes into the repo first, then make yours, so nothing drawn in Figma is overwritten by an older spec (J57).
