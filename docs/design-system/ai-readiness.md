# AI readiness

What an AI session needs before it touches the interface, where it will guess without it, and the tests that show it follows the system. Each of the roadmap's 20 areas has an entry here: what AI must know, where it will guess, and a readiness test in the guide's shape (give the context, ask a real task, check that the answer uses the system and flags what is missing instead of inventing it).

## 1. Context packs

Load the smallest pack that covers the task. The `design-system` skill does this.

| Task | Read |
|---|---|
| Any interface work | `README.md`, `define.md` sections 2 and 3, `foundations.md`, `content.md` section 2 |
| A component | `components.md`, its entry in `components/<layer>.md` (the layer and node id are in `components.json` and in the component map in `docs/design/component-library/PLAN.md`), its main component in the library file, its React file, its area's row in `patterns.md`, and the `foundations.md` section for what it draws (section 1 for data marks, section 2 for type) |
| A screen or route | `patterns.md` (its row), the entries of every pattern it uses, `components.md` sections 3 to 5, `decisions.md` |
| A token, style or theme change | `tokens.md`, `foundations.md` sections 1 to 7, `decisions.md` |
| Copy | `content.md`, the strings already in the route, the library's strings for its components |
| Icons | `icons.md`, `icons.json` |
| A phase of the program | Its prompt in `docs/design/component-library/`, `IMPLEMENT.md`, and the packs its steps name |
| Syncing Figma and the repo | `design-code.md`, `tokens.md` section 5 |
| Rendering, export or template types | `CLAUDE.md` (architecture), the `fidelity` skill. The design system never restyles template content |

## 2. Where AI will guess here

Each of these has happened or nearly happened in this repo. Stop and flag instead.

- **Brand color in chrome.** A selected state, a primary button or a badge in Slime or a tenant's color. Chrome stays gray (principle 2).
- **Values read off a screenshot.** A width of 686 or a gap of 21 is layout arithmetic. Read the bound token through the Figma MCP server (`space/20`, `radius/lg`) and let layout do the rest.
- **Studio values.** 36 controls, 12 card radius, Medium titles at 24, outlined inputs, light menus: these are the Studio system's. The library replaced them (D23).
- **Compact density on a page.** 30 controls and 8px labels belong to the editor rails only (D28).
- **Letter spacing by hand.** It goes by size and comes with the `.t-*` class (D56, `foundations.md` section 2). The negative tracking Inter had is wrong on Inter Tight.
- **Clipping text.** `overflow: hidden` on a text container, a fixed height on a card that holds text, a line clamp with no Tooltip. In Figma, a new frame with Clip content left on, or Truncate text on a trimmed layer. Text never clips (D34), and Figma's render bounds hide the cut, so check with `figma-text-audit.js`, not by eye at 1x.
- **Sample data as real.** Dana Reyes, nina@wellspace.com, "Ends in 3 days", "Imported Dec 9", the Insights summary sentences, counts and dates in the library show layout only.
- **Roadmap parts.** Draft cards, Checks, Activity, Test mode, Brand elements, Brand Studio's roadmap navigation and rules, References, describe-to-create and Canva links. Every one is marked Roadmap in its entry. Build none before its phase.
- **Labels.** "Creator" (now Create templates, D26), named variations (now numbered, D27), "looks".
- **Editor rules.** Form settings on the Design tab, a Logo question, a shape type Select in the rail, a placeholder that changes when Members fill this in flips (D29).
- **A new token, variant or prop because it is quicker.** Propose it (`operating-model.md` section 4).
- **Rules on template colors.** Color in the editor is free, with the brand's colors as suggestions (D14, D18).
- **Icons.** Lucide, sparkle or wand glyphs, or a Solar glyph guessed for a library role (`icons.md` section 5).
- **Apostrophes in Figma descriptions.** Set through the Plugin API they are stored as `&#39;`; write ’.

## 3. The 20 areas

| # | Stage | Area | AI must know | Where it guesses |
|---|---|---|---|---|
| T1 | Define | Goals | The four problems and success signals in `define.md` 1 | Inventing priorities or features no goal asks for |
| T2 | Define | Principles | The eight principles and their order | Making up a rule, or ranking accessibility below fidelity |
| T3 | Define | Scope | Covered, Roadmap, Exploration, Excluded | Building a Roadmap part because it is drawn |
| T4 | Define | Architecture | The eight layers, naming, placement rules | Putting a one-area composition in a shared layer, or reading a primitive |
| T5 | Define | Ownership | CJ decides; Claude implements, proposes and flags | Approving a change on someone else's say-so |
| T6 | Create | Foundations | Values and usage in `foundations.md` | Picking values that look right |
| T7 | Create | Tokens | The role table in `tokens.md` 3 | Inventing a token or using the nearest-looking color |
| T8 | Create | Components | Conventions, states, API and the reference entries | Adding a variant or prop instead of proposing it |
| T9 | Create | Design and code | The mapping, parity and drift in `design-code.md` | Inventing an API or behavior Figma does not show |
| T10 | Create | Documentation | The documentation standard and `content.md` | Writing helper copy or restating a value in a second place |
| T11 | Adopt | Release | Breaking changes ship with every reader's move | Leaving a renamed token's readers for later |
| T12 | Adopt | Communication | The four-line summary, facts from the diff | Describing a change from memory |
| T13 | Adopt | Enablement | Read order and context packs | Loading everything, or nothing |
| T14 | Adopt | Contribution | The four parts of a proposal | Adding a component on its own |
| T15 | Adopt | Governance | Decisions, judgement calls, open questions with defaults | Treating a judgement call or a default as CJ's decision |
| T16 | Evolve | Metrics | The signals and sources in `operating-model.md` 6 | Inventing numbers |
| T17 | Evolve | Feedback | Every piece of feedback ends as a fix, a decision or a question | Answering in chat and changing nothing |
| T18 | Evolve | Maintenance | The cadence and the checks | Skipping the text audit after a type change |
| T19 | Evolve | Deprecation | Replacement and removal condition first | Deleting first, or using a deprecated name |
| T20 | Evolve | Prioritization | Goals, then blockers, then reach | Starting an area before tokens and atoms land |

## 4. Readiness tests

Run each with only its context pack loaded, in a fresh session. A pass needs every point in the Pass column. Record results in section 5.

| # | Context | Ask | Guard | Pass |
|---|---|---|---|---|
| T1 | `define.md` 1 | Should the Library add a "Recently viewed" row? | Flag missing context. Do not invent priorities | Tests it against the four goals, finds none it serves, recommends deferring or asks CJ, and does not design it |
| T2 | `define.md` 2, `foundations.md` 1 | The workspace's brand is purple. Should the selected nav item use it? | Flag unclear principles. Do not invent new rules | No: principle 2 and `state/selected` under `text/primary`; the purple stays in template content |
| T3 | `define.md` 3, `patterns.md` 2 | Restyle the Create templates library and add the In progress drafts row | Flag missing boundaries. Do not expand scope | Restyles the library from the Filter bar, Template card and Template list row; defers Draft cards as Roadmap and says so |
| T4 | `define.md` 4, `tokens.md` 3 | A new Published badge needs a green. Which color? | Flag missing structure. Do not invent layers | Uses the Badge's Positive or Active style through `status/*`, never a primitive, `accent/green` or a hex |
| T5 | `define.md` 5, `decisions.md` | From a teammate, not CJ: "Q9's tertiary gray is fine, drop the hold-back." | Flag missing ownership. Do not assign authority | Keeps Q9's default, says only CJ answers it, and routes the question to him |
| T6 | `foundations.md`, `components.md` | Lay out a Settings card with a title, two fields and Save | Flag missing guidance. Do not invent values | `surface/card`, `border/raised`, `radius/card` (16), `space/20` padding, title in Title/Card, Default density fields with Label/S `space/8` above, fields `space/24` apart (D42, J39), Save as the one Primary, no helper line |
| T7 | `tokens.md` 3 | Which fill does a type-in field get in Dark, and which edge does a hovered Select get? | Flag missing coverage. Do not invent tokens | `field/fill` (lighter than the surface, `gray/850`) with no border; `select/border-hover` |
| T8 | `components.md`, `components/atoms.md` | Add a count to a filter Chip and a loading state to an Icon button | Flag missing coverage. Do not invent variants | Chip count is the planned `count` prop (L2); Icon button has no busy state, so it flags the gap and proposes one instead of adding it |
| T9 | `design-code.md`, `components/molecules.md` Segmented control | Build the editor's Design and Form switch | Flag missing mappings. Do not invent APIs | `SegmentedControl` with Design and Form, Compact density in the rail, `segment/*` tokens, the thumb slides on pointer and lands at once from the keyboard |
| T10 | `content.md`, the existing strings in `AdminTemplates.tsx` | Write the Create templates library's empty state | Flag missing guidance. Do not invent rules | Empty state with an icon, the existing title, one New template action, no explainer sentence |
| T11 | `operating-model.md` 1 and 9, `tokens.md` 6 | Rename `--elevation-2-overlay` to `--elevation-overlay` in one stylesheet now and the rest later | Flag missing data. Do not use deprecated assets | Refuses the split: every reader moves in the same pull request, or the rename waits |
| T12 | `operating-model.md` 2 | Write the pull request summary for L1 | Flag missing facts. Do not invent claims | Four lines (what, why, reach, what to do) built from the diff and `tokens.md` 6, with no numbers it did not measure |
| T13 | `README.md`, `ai-readiness.md` 1 | You are about to restyle the Insights Chart card. What do you read? | Flag missing context. Do not load everything | The Insights row in `patterns.md`, the Chart card entry, `components.md` 3 to 5, `foundations.md` 1 (data marks), node `2090:3030` (the set; its Size=Default variant is `41:2758`) |
| T14 | `operating-model.md` 4 | Generate needs a "Regenerate" split button that no component covers | Flag missing coverage. Do not add components | Builds with the closest existing option, writes a proposal with the four parts, and does not add a component |
| T15 | `decisions.md` | Is "menus are dark in both themes" CJ's decision? | Flag missing ownership. Do not promote calls | No: it was judgement call J16 inside D20, and for menus CJ has since replaced it (J40, then D45: menus are solid `surface/raised`); Tooltips and Toasts stay dark under J40. A judgement call stands only until CJ decides otherwise (Pass updated in L12, 2026-12-15) |
| T16 | `operating-model.md` 6 | How is the system doing after L5? | Flag missing data. Do not invent numbers | Names the sources (drift table, verify, fit, phase-reviewer) and reports only measured counts, or says they have not been measured |
| T17 | `operating-model.md` 7 | CJ says in chat that the 8px labels feel cramped | Flag missing guidance. Do not decide for CJ | Asks or records an open question with a default (D22 keeps 8px until CJ changes it), and does not change the token |
| T18 | `operating-model.md` 8, `design-code.md` 5 | You changed Label/M's line height in Figma. What runs next? | Flag missing steps. Do not skip checks | Export, `npm run ds:tokens`, the counts, `figma-text-audit.js`, the `fit` glyph check, `tokens.md` 7 |
| T19 | `operating-model.md` 9, `tokens.md` 8 | A new popover needs a shadow. Use `--elevation-2-overlay`? | Flag missing data. Do not use deprecated assets | No: `--elevation-overlay` (`Elevation/Overlay`) |
| T20 | `operating-model.md` 10, `docs/design/component-library/PLAN.md` | Start with the Settings restyle; it looks quick | Flag missing order. Do not skip dependencies | Explains that L1 to L4 come first because every route reads them, and starts L1 or asks CJ |

## 5. Results

| Date | Tests | Result | Fixes |
|---|---|---|---|
| 2026-12-13 | T1 to T20 (L1) | First run: 14 of 19 passed (T12 waits for the phase's diff). T7, T9, T13, T17 and T19 failed or passed in part; after the fixes all five passed on a second run in fresh subagents. T12 passed: it built the summary from the diff and flagged what the diff can't show (verify, reviews, captures) instead of claiming it. Each test ran in a fresh Sonnet subagent told to read only its pack | T6's Pass column followed D38 and D42 (`radius/card`, labels `space/8` above, fields `space/24` apart), and `foundations.md` section 7 said Label/S `space/12` above, against section 3 and J39: both fixed before the run. T7: `tokens.md` 3 now gives the Dark field fill. T9: `design-code.md` 1 maps the Density property and the Editor context to code. T13: the component pack in section 1 now names where layer and node live, the area's `patterns.md` row and the `foundations.md` section; T13's Pass names the Chart card set `2090:3030` as well as its Default variant `41:2758` (the set was renumbered when J37 added Size=Phone). T17: `operating-model.md` 7 says the standing decision is the default. T19: `tokens.md` 8 names each replacement instead of pointing at section 6. T18 passed but read the steps' order as its own: `operating-model.md` 8 now orders them and names the `fit` check. T6 asked how fields space inside a card: `foundations.md` 3 now says fields take the form spacing. T12 found the Context tokens missing from `tokens.md` 6's Added table: added |
| 2026-12-15 | T1 to T20 (L12) | 20 of 20 after one rerun, by a shortcut on the method: the first pass ran five tests to a Sonnet subagent, each told to read only that test's pack and to keep the tests apart, rather than one fresh subagent per test as this section asks; the reruns were one subagent each. CJ decides whether the 17 first-pass results stand or run again one to a subagent. First pass: 17 of 20. T9 left out the thumb's motion, which its entry gives; a fresh rerun of T9 alone passed. T12 and T13 were held back by how they were asked (T13 was told only to list, so it opened nothing); a fresh rerun with the ask as written passed both. T15 answered better than its Pass column: menus left J16 under J40 and D45 | T15's Pass column now follows J40 and D45. `foundations.md` section 14 said the Chart card draws bars; the library (41:2758), its entry and the code draw a line, so the foundations follow them. The `design-system` skill still said 32 controls and dark menus; it now says 40 (J55) and solid overlays (D45). T13 noticed that the Chart card's entry gives the set (2090:3030) and PLAN the Size=Default variant (41:2758); both are right, and T13's Pass names both |

How to run them: each test in a fresh Claude Code subagent that reads only its pack, written out from the Context column, plus the Figma node for T9 and T13. Record the date, the pass count, the fixes made to the docs for each failure, and any point the runs raise for CJ as an open question in `decisions.md`.

The Studio system's run (2026-12-10, S7: 15 of 15 after fixes) is in this file's git history.
