# Define

Goals, principles, scope, architecture and ownership for the SocialPaint design system. Every other file in this folder applies what this one sets. When two rules seem to collide, the principles' order at the end of section 2 decides, and when nothing here decides, flag the gap instead of choosing.

## 1. Goals

The system exists to change outcomes for the people who build with SocialPaint, not to produce a library.

| Problem | Who it affects | Outcome we want | Evidence today |
|---|---|---|---|
| Templates break when members type real copy, and admins find out from members | Admins who build templates, members who fill them | A template is checked against long, short and missing copy at every size and variation before it is published | The Creator redesign's Test mode (roadmap) and the line-break and size-family work in `docs/design/line-breaks-and-size-families/` |
| Three restyles in four weeks (new-brand, new-look, ElevenLabs) each kept rules in their own folder, so screens drifted apart | Everyone who uses the app, and every Claude Code session that edits it | Every screen reads as one product in Light and Dark, built from one set of tokens and components | `docs/design/new-brand/`, `docs/design/new-look/`, `docs/design/elevenlabs/` |
| AI sessions guess values, copy and components when context is scattered | CJ, who reviews every pull request | Claude Code builds from the system and flags what is missing instead of inventing it | Pull requests that had to list invented strings for review, and the repo rules on hex literals and off-scale spacing in `CLAUDE.md` |

**Success signals.** A new screen needs no new token and no one-off value. Pull requests list zero invented tokens, components or strings. The `phase-reviewer` finds no rule breaks. Every route matches its frame in both themes.

**Non-goals.** A member-side redesign (Brand Templates, the fill page, Generate) beyond inheriting the new shell and components. Any change to Brand Studio's layout or function. The marketing site. New features before the restyle lands.

## 2. Principles

Each principle names the decision it changes, the trade-off it settles and an example. AI applies these and never adds new ones.

1. **The template is the hero.** Chrome stays on the neutral grays so a tenant's brand reads true. Brand color appears only as data marks, the logo mark and template content. *Trade-off:* when the interface wants personality, the brand's own work wins. *Example:* Slime fills the Activity bars on the template hub and the logo mark, and never a button.
2. **Accessible by default.** WCAG 2.2 AA contrast, a visible focus ring, a keyboard path to every action, targets of at least 24 and color never the only signal. *Trade-off:* accessibility beats every other principle. *Example:* the Test results say "1 issue" in words beside the warning icon.
3. **Show the real thing.** Previews render through `SchemaRenderer`, the same path members export with. No mock imagery, no sample data presented as real, skeletons while content loads. *Trade-off:* honesty over polish. *Example:* the template hub's size and variation grid shows real renders.
4. **One clear action per view.** Each view leads with one ink primary action. Everything else is neutral or ghost. *Trade-off:* clarity over speed for experts, who get keyboard shortcuts instead. *Example:* Publish changes in the editor, Create link on the public link page.
5. **Built right, so nothing needs explaining.** No hints, helper lines or explainer sublines. If a control needs a sentence to be understood, the control changes. *Trade-off:* a slower design pass over a faster explanation. *Example:* the New template page has no subtitle under its heading.
6. **Tokens before values.** Every color, space, radius, stroke and type size comes from a token or a text style. A value that does not exist yet is a proposal, never a local fix. *Trade-off:* consistency over pixel tweaks.
7. **The same in Light and Dark.** Every surface works in both themes through semantic tokens. Only logo plates and template content keep one color in both.

**When principles conflict**, they rank in the order above: accessibility, then the template is the hero, then show the real thing, then one clear action, then built right, then tokens, then theme parity. If a conflict is not settled by this order, stop and flag it.

## 3. Scope

| Status | What |
|---|---|
| **Covered now** | The app shell (sidebar, page header, mobile bar), the Creator area (library, new template, template hub, editor in Design and Form modes, the public link page), the component kit, tokens and text styles, the logo, the icon set, and Brand Studio's look |
| **Inherits, not redesigned** | Brand Templates (library and fill page), Generate, Insights, Settings, sign in and onboarding. They take the new shell, tokens, components, icons and logo and keep their layouts |
| **Roadmap** (built in later phases, each with CJ's go-ahead) | Test mode, Checks and Activity on the template hub, Canva links and describe-to-create on New template, Community starters, Brand Studio's color roles and pairings, type rules, element rules, and References (proposed rules, coverage, what was learned) |
| **Excluded** | Template artwork and tenant brand content, which are content and never chrome. The marketing site. Native mobile apps |

**Brand Studio keeps its current layout and function** (CJ, 2026-12-10). It takes the new look only. Its roadmap additions fit inside today's layout, and the Brand Studio · Roadmap page in Figma shows what they contain, not where they go.

**Depth.** Covered areas get tokens, components, patterns and screens. Inherited areas get tokens and components only. Roadmap areas get frames and a phase brief, and nothing is built before their phase starts.

## 4. Architecture

**Layers**, each with one job and one direction of dependency:

| Layer | Holds | Depends on | Source |
|---|---|---|---|
| 1 Primitives | Raw colors (gray ramp, brand families, functional reds and ambers, alphas). Hidden from pickers and never read by a component | nothing | Figma Primitives collection |
| 2 Tokens | Color tokens by role in Light and Dark, and the Scale (space, radius, size, stroke, type sizes and weights, motion, layout) | Primitives | Figma Color and Scale collections |
| 3 Styles | 15 text styles, 7 effect styles | Scale and Color tokens | Figma local styles |
| 4 Components | Button, Icon Button, Nav Item, Tab, Segmented Control, Chip, Badge, Switch, Input and Select, Sidebar, Logo, and the carried primitives | Styles and tokens | Figma Components page for visuals, `src/app/components/primitives` for behavior |
| 5 Patterns | App shell, page header, filter bar, card grid, family card, editor frame, focused flow, live preview | Components | `patterns.md` and the Creator screens |
| 6 Screens | Creator screens (spec), Brand Studio · Roadmap (roadmap and explorations) | Patterns | Figma Creator and Brand Studio · Roadmap pages |

**Naming.** Tokens are named by role, never by appearance: `surface/`, `text/`, `border/`, `action/`, `state/`, `control/`, `status/`, `feedback/`, `editor/`, `logo/`, `plate/`, and `accent/`, `deep/`, `tint/` and `wash/` for the brand families. A token's CSS name is its Figma name with each slash turned into a dash (`surface/page` is `var(--surface-page)`), and every Figma variable carries that name as its Web code syntax. Components are nouns, and their variants read Property=Value. Screens read `NN Area · Screen · Status · Theme`.

**Sources of truth.** Each kind of decision has one home. Tokens live in the Figma file "SocialPaint · Studio Reimagined" (`YrOEt4BJQa1T45FBZ56TWr`) and reach code through the exporter, `design/tokens/master.tokens.json` and the generated `src/styles/tokens.css`. Component visuals live on its Components page, and their behavior and API in `src/app/components/primitives`. Rules live in this folder, and decisions in `decisions.md`. Screens live on its Creator page. The ElevenLabs master (`dQ8bQq3V7Bue5pvFrI2g9X`) is no longer a source, except for the carried components' boards until they are redrawn.

**Change impact.** A primitive change reaches every token that aliases it. A token change reaches `tokens.css` and every component and screen that reads it. A component change reaches every instance. Before changing a shared decision, list what it reaches.

**Placement rules.** A new value goes into the Scale or Color collection only if it is reused or carries meaning, otherwise it is a mistake in the design. A new component needs a recurring need on at least two screens. A pattern is documented once it appears on two screens.

## 5. Ownership

| Area | Accountable | Can propose | Reviews |
|---|---|---|---|
| Tokens, styles and the logo | CJ | Claude Code, in a pull request with the reason | CJ |
| Components and patterns | CJ | Claude Code | `phase-reviewer`, then CJ |
| Screens and copy | CJ | Claude Code, listing any string a frame does not show as proposed copy | CJ |
| Rendering, export and template types | CJ | Claude Code | `fidelity-checker`, then CJ |
| Exceptions to any rule | CJ | Claude Code, with reason, scope and a review point | CJ |

Claude Code implements, proposes and flags. It never approves a decision, never assigns authority and never treats its own suggestion as settled. Anything that cannot be undone, such as a migration that drops data or a change to a template's export output, stops for CJ.
