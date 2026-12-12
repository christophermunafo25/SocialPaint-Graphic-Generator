# Decisions

Every decision that shapes the system, in the order it was made, with who made it, why and what it reaches. CJ's decisions are settled. Judgement calls are Claude's, made where nothing decided the question; each stands until CJ changes it, and a pull request that relies on one names it. Add a row for every new decision, and never rewrite an old row: a reversal is a new row that names the one it replaces.

## CJ's decisions

| # | Date | Decision | Reaches |
|---|---|---|---|
| D1 | 2026-12-10 | Reimagine the admin side (Creator and Brand Studio) with a new structure and roadmap features, in the current brand, as one direction in Light with key screens again in Dark | The Studio file's screens |
| D2 | 2026-12-10 | Restyle first, roadmap after. Roadmap features wait for their own phases | `docs/design/studio/PLAN.md` phase order |
| D3 | 2026-12-10 | Build an AI-ready design system before restyling, following the designsystems.surf "AI-ready design system roadmap" | This folder, the Studio file's doc pages |
| D4 | 2026-12-10 | The system lives in Figma and in the repo | The Studio file, `docs/design-system/`, the design-system skill |
| D5 | 2026-12-10 | The Studio file (`YrOEt4BJQa1T45FBZ56TWr`) is the source of truth. The ElevenLabs master stops being a token source, and the exporter moves to the Studio file | `design/tokens/figma-export/code.js`, `master.tokens.json`, `tokens.css` |
| D6 | 2026-12-10 | Define and Create in depth; Adopt and Evolve as a one-page operating model | `operating-model.md` |
| D7 | 2026-12-10 | Icons move from Lucide to Solar | `icons.md`, every icon import |
| D8 | 2026-12-10 | The new logo everywhere: the mark on Slime (`logo/mark`) beside the wordmark on `logo/ink`, including Generate's byline and the public link page's footer, which drew the older mark | `BrandMark.tsx`, `brandArt.ts`, `chat/Messages.tsx`, `public/PublicFrame.tsx`, `admin/LinkPageEditor.tsx` |
| D9 | 2026-12-10 | The Studio sidebar: 240 wide, flush, with the workspace switcher, Search and the Studio group | `layout/sidebar-width`, `radius/shell`, `Sidebar.tsx`, `shell.css` |
| D10 | 2026-12-10 | Brand Studio keeps its current layout and function. It gains color roles and pairings, rules for its other brand elements, and References (kept and expanded) as roadmap work | Brand Studio phases |
| D11 | 2026-12-10 | "Creator" everywhere: the area that was Template Builder and Templates is Creator in the nav, page titles, breadcrumbs and docs | Labels and docs; routes keep their paths (J5) |
| D12 | 2026-12-10 | Cards are flat. `Elevation/Card` and `shadow/card` are retired | Every card, `--elevation-card` readers |
| D13 | 2026-12-10 | Inter Tight only. The five Mono styles and `font/mono` are retired | The 29 `.t-mono-*` uses, `--font-mono` readers |
| D14 | 2026-12-10 | Color stays free in Creator. Admins pick any color in the fill picker the way they do today, with the brand's colors and recent colors offered as suggestions. No rule limits, warns on or corrects a color choice, and brand color roles never become rules for it. The workspace's existing off-palette setting is unchanged | The editor's Color row (04 now draws today's fill row instead of role chips), `FillPicker`, Test mode's checks, Brand Studio's roadmap |
| D15 | 2026-12-10 | Wells keep 8 corners inside 12 cards padded 8 (template and starter cards), as drawn, though exact nesting would give 4. Answers Q1 | Template and starter cards |
| D16 | 2026-12-10 | Page spacing is normalized: `space/32` at the top of every page, `space/32` between page sections, `space/16` from a section's header to its content. 01 and 02 were changed to match. Answers Q2 | Every page's main inset and sections |
| D17 | 2026-12-10 | The favicon is the Slime mark on a black tile (`plate/dark`, 8 corners at 32), with no grain | `src/assets/socialpaint/favicon.svg`, `index.html` |
| D18 | 2026-12-10 | The optional palette lock in Settings › Workspace stays as it is today: color in Creator is free unless a workspace turns the lock on | Settings › Workspace, `resolveStyle.ts` |
| D19 | 2026-12-11 | Inter replaces Inter Tight as the one family, in the same roles: Regular for reading text, Medium for controls and titles. It replaces the family half of D13; the mono styles stay retired | `font/sans` and the 15 text styles in the Studio file, `--font-sans`, the chrome's font files in `src/assets/fonts/inter/` |
| D20 | 2026-12-11 | Interface tracking follows type size: -1.5% at the smallest text (12), tightening as the size grows. It replaces the tracking half of J14 | The 15 text styles in the Studio file, every chrome type rule, the public link page |
| D21 | 2026-12-11 | Headings track at -4%: all six Title styles (Display, Metric, Page, Section, Group, Card), whatever their size. It replaces the Title rows of the J15 ramp; body, label and caption text stay on it | The six Title styles in the Studio file, the base h1 to h4 in `theme.css` |
| D22 | 2026-12-12 | The spacing and hierarchy audit, all nine findings: a field's label sits 8 over its control and fields 24 apart in every form, with labels flush to the control's edge; Title/Page grows to 28 and library shelves and groups sit 48 apart; the Insights cards share one structure (a titled chart card, ruled Top templates rows, grey link bars with the leader in the exports green); a Settings card's title starts at its padding whether or not it has an action, and Appearance is a row; Creator's Restore starters moves into a More actions menu and its filters scroll in one row on a phone; library shelves title themselves with the shape and set the platforms under it, with a Ghost View all; Insights' filters fill the width on a phone; the editor's palette and fill row step 8; Bulk fill's drop zone leads and its help is one caption line | Labels read as halfway between two fields, the page title barely outranked group titles, and cards side by side were built three ways. Values the Studio file drew off the scale (10, 9) move onto it | `primitives.css` (Field, settings card header), `tokens.css` and `master.tokens.json` (`type/size/28`, Title/Page), `brand-templates.css`, `template-builder.css`, `insights.css`, `AdminTemplates.tsx`, `PlatformShelf.tsx`, `groups.ts`, `TrendCard.tsx`, `BarTrack.tsx`, `AccountSection.tsx`, `BulkFillPage.tsx`; the Studio file's Field, Title/Page and these screens still show the old values |

## Judgement calls

| # | Date | Call | Why | Reaches |
|---|---|---|---|---|
| J1 | 2026-12-10 | Cards and panels take `radius/lg` (12), as the Studio screens draw them; dialogs keep `radius/xl` (16) | The screens CJ chose draw every card at 12, and a dialog that floats reads larger | The cards that read `--radius-xl` today move to `--radius-lg`; wells inside stay 8 (D15) |
| J2 | 2026-12-10 | Supporting text the draft screens set in a quieter third gray uses `text/secondary` | A third gray fails 4.5:1 on the page; `text/secondary` passes at 4.9 | The Studio screens; no token added |
| J3 | 2026-12-10 | The sidebar keeps "Brand Studio" as the label (an early draft said "Brand") | CJ's screens show Brand Studio | The Studio group |
| J4 | 2026-12-10 | `editor/selection` stays below 3:1 (3.0 on white, 2.6 on the stage) as a recorded exception | It matches the selection blue of design tools people know, and handles and a label chip mark the selection along with the outline | The editor stage |
| J5 | 2026-12-10 | Routes keep their paths: Creator at `/template-builder`, Brand Studio at `/brand-studio` | `/templates` is the member library, and saved links keep working | Router, links, tests |
| J6 | 2026-12-10 | Solar's CC BY 4.0 credit goes in `THIRD-PARTY-NOTICES.md` at the repo root. Whether it also shows in the product (on the Terms page, say) is CJ's call | The license asks for credit | One new file |
| J7 | 2026-12-10 | Mono replacements: Mono/Eyebrow becomes Label/XS in sentence case, Mono/S and Mono/Code become Caption/M, Mono/M becomes Body/M, Mono/Display becomes Title/Metric, all with tabular figures | Each keeps its size and role in Inter Tight | The 29 `.t-mono-*` uses |
| J8 | 2026-12-10 | The page title moves into the content under a breadcrumb, and the area icon leaves the header | The Studio screens; the sidebar already names the area | `PageHeader`, every page |
| J9 | 2026-12-10 | Geist Mono stays loaded for template content until the fidelity harness shows nothing renders with it | Tenants can name Geist Mono in templates, and the `@import` in `socialpaint.css` registers it | `socialpaint.css`, the fidelity fixtures |
| J10 | 2026-12-10 | Where one Lucide glyph did several jobs it splits by use (Paintbrush, PencilRuler, Frame), and five glyphs Solar lacks are drawn locally | One glyph per job reads clearer, and no second set is mixed in | `icons.json`, `local.tsx` |
| J11 | 2026-12-10 | Screens in the Studio file carry a status label: Spec, Roadmap or Exploration, and roadmap parts inside a Spec screen are flagged on the frame | An AI session must not build a roadmap part by accident | The Creator and Brand Studio · Roadmap pages |
| J12 | 2026-12-10 | The New template composer has no shadow; `Elevation/Composer` stays with Generate's chat composer | Flat surfaces, shadows only on what floats | Composer styles |
| J13 | 2026-12-11 | Geist Mono's `@import` leaves `socialpaint.css`, which closes J9 | No fidelity fixture names it, and the harness ran all 112 rows (28 fixtures in four engines) without it with no number moving. A template that names it loads it from css2 like any Google family, and the export embeds it the same way | `socialpaint.css`, `scripts/build-tokens.mjs` |
| J14 | 2026-12-11 | With Inter (D19) the text styles keep their sizes, line heights and tracking, every size uses Inter's text optical size (14) the way Figma's Inter does, and the faces declare 400 to 600 over files that span 100 to 900 | CJ asked for the family only. Inter Tight is Inter set tighter, so the interface reads roomier at the same tracking, and tracking stays the text styles' call in the Studio file | The 15 text styles, `src/assets/fonts/inter/`, `socialpaint.css` |
| J15 | 2026-12-11 | The D20 ramp: 12 at -1.5%, 14 at -1.7%, 16 at -1.9%, 18 at -2.1%, 24 at -2.5%, 40 at -3%; sizes off the styles track on the same line (13 at -1.6%, 20 at -2.3%), and 9 px editor chips take the 12 floor. Graphics never take it: the SchemaRenderer root resets letter-spacing to 0, and Brand Studio's tenant-font specimens stay at 0 | 0.1% tighter per px up to 18, then slower, lands at the -3% the headings once used; a template field with no tracking of its own must keep 0 wherever it sits | The 15 text styles, `theme.css`, `socialpaint.css`, `brand-templates.css`, `brand-studio.css`, `SchemaRenderer.tsx` |

## Open questions

Each gets a row here with a default that holds until CJ answers, so no phase waits on it.

| # | Date | Question | Default until CJ answers |
|---|---|---|---|
| Q3 | 2026-12-11 | The Insights page is titled "Insights & Analytics" while its nav label has been "Insights" since S2. Should the title match the label? | The title stays "Insights & Analytics" |
| Q4 | 2026-12-11 | Which style do card and Empty State titles take? The type table and the code (`Card`, `EmptyState`) use Title/Card, the Card spec names Label/L or Title/Group, and `patterns.md` 13 gives the Empty State's title Label/L (`ai-readiness.md`, T6 and T10) | Title/Card, as the code draws them |
| Q5 | 2026-12-11 | "New template" is not a verb and an object, the shape `foundations.md` 10 asks of buttons. Should the label change? (T10) | The label stays "New template" |
| Q6 | 2026-12-11 | Which tone does a Published badge take? The editor's top bar shows positive, the template hub neutral (T4) | Each keeps the tone it shows today |
| Q7 | 2026-12-11 | What does a field show when it is hovered and focused at once? The code draws the `border/focus` ring outside the hover edge, so both show (T7) | Both show, as the code draws them |
| Q8 | 2026-12-11 | The logo on a banner: its height, the plate's corners, and whether `logo/ink` on Slime stays near-black in Dark (T13) | The logo stays as it is drawn today, and a banner placement waits for the answer |

## Earlier decisions that still stand

These came from the programs before this one and live in their own folders. The Studio decisions above win where they disagree.

- Radii follow nesting: wells and controls at 8 inside cards (premium polish D18, CJ, 2026-11-25). `docs/design/premium-polish/`.
- The page is `gray/100` in Light, the sidebar and cards white on it, and hover, selected and pressed states are translucent so they read on both (CJ, 2026-11-30). The token descriptions carry it.
- Platform UI rules, interaction specs and the carried components' boards: `docs/design/elevenlabs/RULES.md`, `PROMPT.md` and `reference/`. Where `RULES.md` and this folder disagree, this folder wins.
