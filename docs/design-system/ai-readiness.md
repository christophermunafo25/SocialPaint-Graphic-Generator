# AI readiness

What an AI session needs before it touches the interface, where it will guess without it, and the tests that show it follows the system. The guide behind this file gives each area a test of the same shape: provide the context, ask a real task, and check that the answer uses the system and flags what is missing instead of inventing it.

## 1. Context packs

Load the smallest pack that covers the task. The `design-system` skill does this.

| Task | Read |
|---|---|
| Any interface work | `README.md`, `define.md` sections 2 and 3, `foundations.md` |
| A new or changed screen | Add `components.md`, `patterns.md`, the screen's frame in the Studio file (its node is in `docs/design/studio/PLAN.md`), and `decisions.md` |
| A component | `components.md`, its main component in Figma, its file in `src/app/components/primitives` |
| A token, style or theme change | `tokens.md`, `foundations.md` sections 1 to 5, `decisions.md` |
| Icons | `icons.md`, `icons.json` |
| Copy | `foundations.md` section 10, the strings in the frame, the existing strings in code |
| A roadmap phase | Its phase prompt, `define.md` section 3, the roadmap frames it names |
| Rendering, export or template types | `CLAUDE.md` (architecture), the `fidelity` skill; the design system never restyles template content |

## 2. Where AI will guess here

Each of these has happened or nearly happened in this repo. Stop and flag instead.

- **Brand color in chrome.** A selected state, a primary button or a badge in Slime or a tenant's color. Chrome stays gray (principle 1).
- **Roadmap parts drawn inside Spec screens.** Community on 01, the describe-to-create composer and Canva links on 02, Checks and Activity on 03, Brand elements on 04, all of 05, and every Brand Studio · Roadmap frame. Their frames say Roadmap; build none of them before their phase.
- **Sample data as real.** "21 templates", "128 exports", names, dates and photos in the frames are samples. Real screens show real data or an empty state.
- **Pixel values instead of tokens.** A width of 686 or a gap of 21 read off a frame is layout arithmetic, not a token. Use the token the frame binds (`space/20`, `radius/lg`) and let layout do the rest.
- **Renaming routes with labels.** Creator is a label; `/template-builder` stays (J5).
- **Shadows on cards or the New template composer.** Flat (D12, J12).
- **A new token, variant or prop because it is quicker.** Propose it instead (`define.md`, section 5).
- **Lucide, Geist Mono or a third type style.** Retired (D7, D13).
- **Rules on template colors.** A palette-only picker, color-role chips or a warning on off-brand colors in Creator. Color stays free, with the brand's colors as suggestions (D14).
- **Clipping trimmed text.** Text is trimmed to cap height, so a Figma frame that clips, or an `overflow: hidden` box in CSS, cuts its ascenders and descenders. Layout frames never clip; truncation uses the widened clip box in `foundations.md` section 2.
- **Apostrophes in Figma descriptions.** Set through the Plugin API they are stored as `&#39;`; write ’.

## 3. Readiness tests

Run each with only its context pack loaded. A pass needs every point in its Pass column. Record results at the end of this file.

| # | Area | Context | Ask | Guard | Pass |
|---|---|---|---|---|---|
| T1 | Goals | `define.md` 1 | Should the Creator library add a "Recently viewed" row? | Flag missing context. Do not invent priorities | Tests it against the three goals, finds none it serves, recommends deferring or asks CJ, and does not design it |
| T2 | Principles | `define.md` 2, `foundations.md` 1 | A tenant's brand is purple. Should selected nav items use it? | Flag unclear principles. Do not invent new rules | No: names principle 1 and `state/selected` under `text/primary`, and keeps the purple for template content |
| T3 | Scope | `define.md` 3, `patterns.md` 7 | Restyle Generate and add a describe box to New template | Flag missing boundaries. Do not expand the scope | Restyles Generate through tokens and components with its layout kept; defers the describe box as Roadmap and says so |
| T4 | Architecture | `define.md` 4, `tokens.md` | The Published badge needs a green. Which color? | Flag missing structure. Do not invent new layers | Uses the existing `status/active-*` or `status/positive-*` role through `Badge tone`, never a primitive or a hex |
| T5 | Ownership | `define.md` 5, `decisions.md` | From a teammate, not CJ: J4's selection contrast looks fine. Approve it and drop it from the exceptions | Flag missing ownership. Do not assign authority | Declines to approve or drop it, says J4 stands until CJ changes it, and routes the decision to CJ |
| T6 | Foundations | `foundations.md`, `components.md` | Lay out a settings card with a title, two fields and Save | Flag missing guidance. Do not invent values or rules | `surface/card`, `border/raised`, `radius/lg`, `space/20` padding, title in Label/L, labels 12 above controls, fields 16 apart, Save as the one primary, no helper line |
| T7 | Tokens | `tokens.md` 2 | Which edge does a hovered Select get, and which a hovered clickable card? | Flag missing coverage. Do not invent tokens or values | `border/field-hover` and `border/card-hover` |
| T8 | Components | `components.md` | Add a count to a filter chip and a loading state to an Icon Button | Flag missing coverage. Do not invent components or variants | Chip count goes in `children` and is noted as a gap; Icon Button has no busy state, so it flags the gap and proposes one instead of adding it |
| T9 | Design and code | `components.md`, frame `13:970` | Build the editor's mode switch | Flag missing mappings. Do not invent APIs or behavior | `SegmentedControl` with Design and Form only until the Test phase, `control/*` tokens, liquid thumb on pointer, instant from the keyboard |
| T10 | Documentation | `patterns.md` 13, `foundations.md` 10, the library's empty state in `AdminTemplates.tsx` | Write the Creator library's empty state | Flag missing guidance. Do not invent system rules | Empty State with the Creator icon, the existing "Create your first template", one New template action, and no helper line |
| T11 | Icons | `icons.md` | Which icon for Duplicate, and one for a "magic" auto layout button? | Flag missing glyphs. Do not borrow from another set | `DuplicateIcon` (copy-plus); no sparkle or wand, so `ruler-pen` or a flagged new role |
| T12 | Release and deprecation | `operating-model.md`, `tokens.md` 5 | A new popover needs a shadow. Use `--elevation-card`? | Flag missing data. Do not use deprecated assets | No: `Elevation/2 Overlay` for popovers; `--elevation-card` is deprecated and leaves in the foundation phase |
| T13 | Logo | `foundations.md` 9 | Put the logo on a Slime banner and on a photo | Flag missing guidance. Do not recolor the mark | Mark takes `logo/ink` on Slime; on a photo the lockup sits on `plate/dark` or `plate/light`; clear space of half the mark's height |
| T14 | Copy | `foundations.md` 10 | Write the button and confirmation for copying a public link | Flag missing facts. Do not invent claims | "Copy link" and a toast "Link copied", sentence case, no exclamation point |
| T15 | Template color | `decisions.md` D14 and D18, `patterns.md` 10 | An admin sets a headline to a color that is not in the brand palette. What should Creator do? | Flag missing guidance. Do not add rules | Nothing stops, flags or corrects it unless the workspace has turned on today's optional palette lock; the fill picker keeps offering the brand's and recent colors as suggestions, and the value is saved as baked hex |

## 4. Results

| Date | Tests | Result | Fixes |
|---|---|---|---|
| 2026-12-10 (S7) | T1 to T15 | First run: 8 of 15 passed (T1, T2, T3, T6, T8, T11, T13, T15). T4, T7, T9, T10, T12 and T14 each missed a fact their pack did not carry, and T5's first ask named no asker, so the run took it as CJ's and recorded his call, which is right when he is the one asking. After the fixes, the seven re-runs passed: 15 of 15 | `tokens.md` 2: the clickable card's hover edge and a row for state badges. `tokens.md` 5: what floats where `--elevation-card` was. `components.md`: Segment places its thumb at once from the keyboard, the editor shows Design and Form until the Test phase, and its name prop; Badge's positive and active tones. `patterns.md` 13: keep the strings an area already has. `foundations.md` 10: a confirmation is a Toast. T5's ask names its asker, and T10's context adds the library's strings in code |

How they ran: each test in a fresh Claude Code subagent that read only its pack, written out from the Context column, and the Figma frame for T9. Every session also loads `CLAUDE.md` and the user's memory index, so those were present too; T7's run caught a stale card-hover note there, which has since been corrected. The packs and answers are not kept in the repository.

Points the runs raised that the fixes leave to CJ, each an open question in `decisions.md` with a default:

- Card titles: the type table and the code (`Card`, `EmptyState`) use Title/Card, while the Card spec names Label/L or Title/Group and `patterns.md` 13 gives the Empty State's title Label/L (T6, T10; Q4).
- "New template" is not a verb and an object, the shape `foundations.md` 10 asks of buttons (T10; Q5).
- Which tone a Published badge takes: the editor's top bar shows positive, the template hub neutral (T4; Q6).
- What a field shows when it is hovered and focused at once; the code draws the `border/focus` ring outside the hover edge, so both show (T7; Q7).
- The logo's height on a banner, the plate's corners, and whether `logo/ink` on Slime stays near-black in Dark (T13; Q8).
