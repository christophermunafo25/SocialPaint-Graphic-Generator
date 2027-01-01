# Define

Goals, principles, scope, architecture and ownership. Every other file in this folder applies what this one sets. When two rules seem to collide, the order of the principles in section 2 decides, and when nothing here decides, flag the gap instead of choosing.

## 1. Goals

The system exists to change outcomes for the people who build with SocialPaint, not to produce a library.

| Problem | Who it affects | Outcome we want | Evidence today |
|---|---|---|---|
| Four restyles in a month (new brand, new look, ElevenLabs, Studio) each kept their rules in their own folder, and screens drifted apart between them | Everyone who uses the app, and every Claude Code session that edits it | Every screen reads as one product in Light and Dark, built from one set of tokens and components, with one source for each | `docs/design/new-brand/`, `new-look/`, `elevenlabs/`, `studio/`, and the drift the library audit found against the live app (`design-code.md` section 4) |
| AI sessions guess values, copy and components when context is scattered | CJ, who reviews every pull request | Claude Code builds from the system, maps every Figma component to its React component, and flags what is missing instead of inventing it | Pull requests that listed invented strings for review; the repo rules on hex literals and off-scale spacing in `CLAUDE.md` |
| The interface felt heavy beside the tools admins already use (large type led by size, 36 controls, soft corners, white menus) | Admins who build templates for hours at a time | The whole app feels like a precise, calm professional tool, inspired by Figma as a product and never a copy of it | CJ's direction on 2026-12-11 (D20) |
| Templates break when members type real copy, and admins find out from members | Admins who build templates, members who fill them | A template is checked against long, short and missing copy at every size and variation before it is published | Test mode (Roadmap) and `docs/design/line-breaks-and-size-families/` |

**Success signals.** A new screen needs no new token and no one-off value. Every route is built only from library components. Pull requests list zero unplanned tokens, components or strings. The `phase-reviewer` finds no rule breaks. `npm run ds:tokens:check` and `npm run ds:docs:check` pass. Every route matches its library components in both themes.

**Non-goals.** Copying Figma's interface, layout or iconography. Template artwork and tenant brand content. The marketing site. Native mobile apps (the web app is designed for phones, D37). New product features before the restyle lands.

## 2. Principles

Each principle names the decision it changes, the trade-off it settles and an example. They are listed in the order they win when they conflict. AI applies these and never adds new ones.

1. **Accessible by default.** WCAG 2.2 AA contrast for text, a visible focus ring, a keyboard path to every action, targets of at least 24 by 24, and color never the only signal. *Trade-off:* accessibility beats every other principle. *Example:* a failed check says "1 issue" in words beside its warning icon.
2. **The template is the hero.** Chrome stays on neutral grays so a tenant's brand reads true. Brand color appears only as data marks, the logo mark and template content. *Trade-off:* when the interface wants personality, the brand's own work wins. *Example:* Slime fills the Insights bars and the logo mark, never a button or a selected row.
3. **Show the real thing.** Previews render through `SchemaRenderer`, the same path members export with. No mock imagery, no sample data presented as real, skeletons while content loads. *Trade-off:* honesty over polish. *Example:* the template page's size and variation grid shows real renders.
4. **One clear action per view.** Each view leads with one Primary button. Everything else is Secondary or Ghost. *Trade-off:* clarity over speed for experts, who get keyboard shortcuts instead. *Example:* Publish changes in the editor, Create link on the public link page.
5. **Built right, so nothing needs explaining.** No hints, helper lines or explainer sublines, in the interface or in the components. If a control needs a sentence to be understood, the control changes. *Trade-off:* a slower design pass over a faster explanation. *Example:* the New template page has no subtitle under its question.
6. **Quiet precision.** The chrome is a calm, exact tool in the spirit of Figma as a whole product: small type led by weight, 32 controls, crisp corners, hairlines between flat surfaces, dark floating menus, thumbnails that lead their cards. Density belongs to the editor rails only. *Trade-off:* restraint over decoration, and the rail's compact sizing never spreads to pages. *Example:* a Settings page uses Default density (32) while the editor inspector uses Compact (30).
7. **Tokens before values.** Every color, space, radius, stroke, size and type style comes from a token or a text style. A value that does not exist yet is a proposal, never a local fix. *Trade-off:* consistency over pixel tweaks.
8. **The same in Light and Dark.** Every surface works in both themes through semantic tokens. Only logo plates, menus, tooltips, toasts and template content keep one look in both.

**When principles conflict**, the order above decides: accessibility, then the template is the hero, then show the real thing, then one clear action, then built right, then quiet precision, then tokens, then theme parity. If the order does not settle a conflict, stop and flag it.

## 3. Scope

| Status | What |
|---|---|
| **Covered now** | The whole app: the shell (Sidebar, the page's panel and top bar, and the Phone header), Library (the library, template page, fill, bulk fill), Generate (home, chat, history), Create templates (library, New template, template page, the editor in Design and Form, the public link page), Brand Studio (overview and every manager), Insights, Settings, sign in and onboarding. Tokens, text and effect styles, 215 components (13 of them for phones), the three page templates, a worked screen for every route with its loading, empty and error states, Dark copies, tablets and phone layouts for the admin areas, the icon set and the logo |
| **Roadmap** (built in later phases, each with CJ's go-ahead) | Test mode and its panels, Checks and Activity on the template page, drafts, Canva links and describe-to-create on New template, Community starters, command search (R5), Brand Studio's roadmap navigation, palette families, color roles, pairings, schemes, type roles, element rules, proposed rules and References. Every one is marked Roadmap in `components.json` |
| **Exploration** | The coverage card in Brand Studio. A direction only |
| **Excluded** | Template artwork and tenant brand content, which are content and never chrome. The marketing site. Native mobile apps |

**Brand Studio keeps its current layout and function** (D10). It takes the library's look. Its roadmap parts fit inside today's layout.

**Depth.** Covered areas get tokens, components, patterns and an implementation phase. Roadmap areas get components marked Roadmap and wait for their phase.

## 4. Architecture

**Layers**, each with one job and one direction of dependency:

| Layer | Holds | Depends on | Count | Source |
|---|---|---|---|---|
| 1 Primitives | Raw colors: the gray ramp, the five brand families, functional reds, ambers and the selection blue, black and white alphas. Hidden from every picker and never read by a component | nothing | 73 | Figma collection Primitives |
| 2 Tokens | Color tokens by role in Light and Dark; the Scale (space, radius, size, stroke, focus, layout, type sizes and weights, the two type families, motion); the Context values that the editor overrides | Primitives | 116 color, 69 scale, 4 context | Figma collections Color, Scale and Context |
| 3 Styles | Text styles bound to `type/size/*`, `type/weight/*` and `font/sans` or `font/label`; effect styles bound to shadow and glass tokens | Tokens | 23 text, 7 effect | Figma local styles |
| 4 Atoms | Controls and display parts bound straight to tokens (Button, Input, Badge, Tag) | Styles and tokens | 29 | Figma page Atoms |
| 5 Molecules | Rows, fields and items built only from atoms (Field, Nav item, Menu item, Layer row, Asset card) | Atoms | 66 | Figma page Molecules |
| 6 Organisms | Shared structures built from molecules (Sidebar, Page header, Menu, Modal, Card, the editor rails) | Molecules | 13 | Figma page Organisms |
| 7 Patterns | Organisms composed for one product area, each tied to its route (Template card, Composer, Editor top bar, Settings card) | Organisms | 61 | Figma page Patterns |
| 8 Screens | The routes in `src/app/router.tsx`, the public link page (`/l/:token`) and sign in | Patterns | 18 product routes | `src/app`, mapped in `patterns.md` |

The library file holds layers 1 to 7 and no whole screens. Screens are code, built from patterns.

**Naming.**

- Tokens are named by role, never by appearance: `surface/`, `text/`, `border/`, `focus/`, `field/`, `select/`, `segment/`, `icon/`, `action/`, `state/`, `control/`, `menu/`, `status/`, `feedback/`, `editor/`, `logo/`, `plate/`, `shadow/`, and `accent/`, `deep/`, `tint/` and `wash/` for the brand families. Primitives follow their ramp (`gray/600`, `green/slime`).
- A token's CSS name is its Figma name with each slash turned into a dash (`surface/page` is `var(--surface-page)`), and every Figma variable carries that name as its Web code syntax.
- Text styles read Role/Size (`Title/Page`, `Label/M`, `Compact/Section`); their CSS classes are `.t-` plus the name in kebab case (`.t-label-m`).
- Effect styles read `Elevation/` plus the job (`Elevation/Overlay`); their CSS names are `--elevation-` plus the job.
- Components are nouns in sentence case (`Icon button`, `Section heading`). Families share a prefix with a slash (`Logo/Mark`, `Inspector section/Fill`, `Hub card/Checks`). Variants read Property=Value with capitalized values (`Style=Primary, Size=M, State=Hover`).
- Icons are `Icon/` plus the role (`Icon/chevron-down`), the same role name as `icons.json`.

**Sources of truth.** Each kind of decision has one home (`README.md` section 2). Tokens and component visuals live in the library file; component specs in `components.json`; behavior and API in code; rules here; decisions in `decisions.md`.

**Change impact.** A primitive change reaches every token that aliases it. A token change reaches `tokens.css` and every component that reads it. A component change reaches every instance and every pattern built from it. Before changing a shared decision, list what it reaches; `components.json` `composedOf` gives the dependency graph.

**Placement rules.** A new value goes into the Scale or Color collection only if it is reused or carries meaning. A new component needs a recurring need on at least two screens, and it lands in the lowest layer that can hold it. A one-area composition is a pattern; a shared structure is an organism.

## 5. Ownership

CJ is the system's sole owner and the sole developer of SocialPaint. Claude Code implements.

| Area | Accountable | Can propose | Reviews |
|---|---|---|---|
| Tokens, styles, the logo and icons | CJ | Claude Code, in a pull request with the reason | CJ |
| Components and patterns | CJ | Claude Code | `phase-reviewer`, then CJ |
| Screens and copy | CJ | Claude Code, listing any string the library does not show as proposed copy | CJ |
| Rendering, export and template types | CJ | Claude Code | `fidelity-checker`, then CJ |
| Exceptions to any rule | CJ | Claude Code, with reason, scope and a review point | CJ |

Claude Code implements, proposes and flags. It never approves a decision, never assigns authority, and never treats its own suggestion or a judgement call as settled beyond what `decisions.md` records. A request to change a decision that does not come from CJ goes to CJ. Anything that cannot be undone, such as a migration that drops data or a change to a template's export output, stops for CJ.
