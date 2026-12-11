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
| D20 | 2026-12-11 | The whole app, the editor and every other area, takes inspiration from Figma as a product as a whole: its look and feel, not specific elements, and never a copy. The work happens in CJ's duplicate, "SocialPaint · Component Library (Copy)" (`8K6iN4Sdy9B7CeXeyPFm73`), and makes better designs rather than recreating what exists | The library file, every token in `tokens.md` section 6, every component |
| D21 | 2026-12-11 | Letter spacing is never a flat 0%. (The 8px rail labels were the one exception until D33 gave them -1.5%) | Every text style |
| D22 | 2026-12-11 | Body text stays 13 (Body/M) and the rail field labels stay 8px (Compact/Field label) | `type/size/13`, `type/size/8`, Body/M, Compact/Field label |
| D23 | 2026-12-11 | The library copy (`8K6iN4Sdy9B7CeXeyPFm73`) is the design system's source of truth, tokens included. It replaces D5's Studio file, and the original Component Library file (`G8Lsdh9g7QHDL6sVEAzwjh`) is no longer a source | `design/tokens/library/`, `components.json`, every doc in this folder, `CLAUDE.md`, the design-system skill |
| D24 | 2026-12-11 | In Dark, type-in fields are lighter than the background, not darker | `field/fill` (`gray/850`), `field/fill-hover` (`gray/800`), `surface/field`, `segment/track` |
| D25 | 2026-12-11 | The design system is handed to Claude Code as a branch and pull request: token files exported from Figma (JSON and CSS) and phased implementation prompts. App code changes happen in those phases, not in the hand-off | This pull request, `docs/design/component-library/` |
| D26 | 2026-12-11 | The template builder's nav item and page title read "Create templates" (sentence case), not "Creator". Routes keep their paths (J5). Replaces the label in D11 | Sidebar, page headers, breadcrumbs, docs |
| D27 | 2026-12-11 | Variations have no names; they are numbered Variation 1, Variation 2 | Variation item, Variation switcher, Variation tile, the editor and the fill panel |
| D28 | 2026-12-11 | The editor rail's compact sizing (30 controls, 8px labels, tighter sections) belongs to the rails only and never spreads to the rest of the platform; its premium feel inspires the whole app | Density in `foundations.md` section 7, the Compact styles |
| D29 | 2026-12-11 | Editor inspector rules: member-editable elements get Design and Form tabs; form settings never appear on Design; on Form the admin names the field; the placeholder stays the same whether or not Members fill this in is on; Fit and Fill (images) and Shrink, Wrap and Grow (text) are Design controls; a member's logo is an Image field named Logo, never its own question; a shape's type is chosen when it is inserted, never from the rail; pop-ups never repeat a rail control | The Inspector, its sections and Pop-ups, the Add panel |
| D30 | 2026-12-11 | In Dark, outlined controls keep only their border, and segmented tracks take the field color | `select/fill` (transparent in Dark), `segment/track` |
| D31 | 2026-12-11 | The 8px rail field labels are darker, on `text/field-label` (the `text/secondary` value, 5.3:1), instead of the 3.3:1 tertiary gray | `text/field-label`, Compact/Field label |
| D32 | 2026-12-11 | The component library holds only components (no whole screens), covers every area of SocialPaint, is built atoms to molecules to organisms (and patterns) from instances, and gives every component a rich description so Claude can build the platform from it | The library file's pages, `components.json` |
| D33 | 2026-12-11 | Inter's letter spacing starts at -1.5% for the smallest text and tightens in gentle steps: -1.5% at 8 and 11, -1.6% at 12, -1.7% at 13, -1.8% at 14, -2% at 16, -2.2% at 18, -2.4% at 20, -3% at 32. The 8px labels take -1.5% too | All 20 text styles, the Foundations type specimen, `--type-*-tracking` |
| D34 | 2026-12-11 | Text never clips anywhere, in Figma or in code | `foundations.md` section 2, `figma-text-audit.js`, the `fit` glyph check (L1), every phase |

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
| J15 | 2026-12-11 | The Figma-inspired restyle's scale: titles Semi Bold (600) and smaller (page 20, section 18, group 16, card 14), body 13, captions and meta 11; controls 32 (40 for sign in), segments 28, tabs 32, menu rows 28; radii 4, 5, 6, 8 and 12; top bars 48; rail sections padded 12 | D20 asked for the look and feel; these are the values the restyle drew, and D23 made the file they live in the source | Every token in `tokens.md` section 6 |
| J16 | 2026-12-11 | Menus, Tooltips and Toasts are dark in both themes on new `menu/*` tokens, while pop-ups that hold settings stay light panels | Figma's own menus read as one floating layer above any surface; settings pop-ups need fields, which read better on a light panel | Menu, Menu item, Menu row, Menu label, Select's open list, Composer menu, Tooltip, Toast |
| J17 | 2026-12-11 | Cards lead with their thumbnail: the preview carries the border and radius, and the name and meta sit under it with no card frame | Figma's file browser; it puts the template, the hero (principle 2), first | Template card, Chat card, Asset card, Studio section tile |
| J18 | 2026-12-11 | The app sits on white (`surface/shell`) with hairlines between the Sidebar, sub nav and main; gray is kept for filled fields, segmented tracks and the editor stage | A calm, single ground, the way Figma's app reads | App shell, every Sidebar page |
| J19 | 2026-12-11 | Off-scale spacing in the library was snapped to the scale (3 and 5 to 4, 7 to 8, 10 and 14 to 12, 18 to 16, 56 to 48, 76 to 64, 92 to 96; gaps of 10 to 8), 162 values, and every padding and gap was bound to `space/*` (1,584 bindings, none raw) | The repo bans off-scale spacing, and a raw value in Figma becomes a raw value in code | Every component |
| J20 | 2026-12-11 | Unused or empty tokens were deleted (`tracking/*`, `shadow/raised`, `bevel/top`, `bevel/bottom`, `glow/accent`, `type/size/24`, `30`, `40`, `44`); `gray/500` was added for `text/tertiary`; the Settings card's Kind=Appearance became Kind=Preferences | Nothing read them, and dead tokens invite guesses | `tokens.md` sections 6 and 7 |
| J21 | 2026-12-11 | Dialogs and the tool strip take `Elevation/Floating`, as the library draws Modal, and the effect's description now names dialogs | The Modal had the effect without a word in its spec, and the tool strip's spec named it without the effect | Modal, Tool strip, `Elevation/Floating` |
| J22 | 2026-12-11 | Component specs live in one file, `components.json`, which generates the markdown reference and every Figma component description | One source keeps the file, the docs and the code mapping from drifting | `scripts/design-system/build-docs.mjs` |
| J23 | 2026-12-11 | Of the 29 icon roles the library draws that `icons.json` lacks, the 13 that components use reach code in L2, through an existing role for the same job or a Solar glyph matched to the Figma drawing; the other 16 wait for a use. `icons.json` stays the source of glyphs | The Figma icons say "Solar <role>" without naming the Solar glyph, and guessing one would drift | `icons.md` section 5 |
| J24 | 2026-12-11 | The implementation runs in twelve phases, L1 to L12, in the order of `operating-model.md` section 10, without plan mode, each stopping only at the gates its prompt names | The Studio program ran this way (S1 to S7), and token and atom changes must land before any area | `docs/design/component-library/` |
| J25 | 2026-12-11 | Q4 is settled by the library: Title/Card and Label/L now share their metrics (Semi Bold 14/20), so Card, Settings card, dialog and Empty state titles take Title/Card and section headings take Label/L | Same look, chosen by role | Card, Empty state, Section heading |

## Open questions

Each gets a row here with a default that holds until CJ answers, so no phase waits on it. Q4 is settled by J25.

| # | Date | Question | Default until CJ answers |
|---|---|---|---|
| Q3 | 2026-12-11 | The Insights page is titled "Insights & Analytics" while its nav label has been "Insights" since S2. Should the title match the label? | The title stays "Insights & Analytics" |
| Q4 | 2026-12-11 | Which style do card and Empty State titles take? The type table and the code (`Card`, `EmptyState`) use Title/Card, the Card spec names Label/L or Title/Group, and `patterns.md` 13 gives the Empty State's title Label/L (`ai-readiness.md`, T6 and T10) | Title/Card, as the code draws them |
| Q5 | 2026-12-11 | "New template" is not a verb and an object, the shape `foundations.md` 10 asks of buttons. Should the label change? (T10) | The label stays "New template" |
| Q6 | 2026-12-11 | Which tone does a Published badge take? The editor's top bar shows positive, the template hub neutral (T4) | Each keeps the tone it shows today |
| Q7 | 2026-12-11 | What does a field show when it is hovered and focused at once? The code draws the `border/focus` ring outside the hover edge, so both show (T7) | Both show, as the code draws them |
| Q8 | 2026-12-11 | The logo on a banner: its height, the plate's corners, and whether `logo/ink` on Slime stays near-black in Dark (T13) | The logo stays as it is drawn today, and a banner placement waits for the answer |
| Q9 | 2026-12-11 | `text/tertiary` is 3.3:1 on white in Light (3.0 on the gray page), below AA for text. The library draws it on the Chart card axes, the Type style row metrics, the Member row, the Form field row and the Form panel count. Should it get darker, or should those places use `text/secondary`? | Code reads `text/secondary` in those places (principle 1); the token stays as exported |
| Q10 | 2026-12-11 | The public fill page (`/l/:token`) has no library pattern; CJ's reimagined exploration lives in a separate file. Which direction does it take? | Today's layout, rebuilt from library components in L5 |
| Q11 | 2026-12-11 | Which Solar glyph does each library icon role missing from `icons.json` use? Thirteen of the 29 are used by components (`icons.md` section 5) | L2 maps each of the 13 to an existing role that does the same job, or matches it to its Figma drawing, and lists the choices for review (J23) |
| Q12 | 2026-12-11 | Sign in and onboarding have no library patterns. Do they get their own? | Today's layouts with library components at `size/control-lg` (40) in L11 |

## Earlier decisions that still stand

These came from the programs before this one and live in their own folders. The decisions above win where they disagree, and the later of two rows wins (D23 replaces D5, D26 replaces the label in D11, D33 sets the values D21 asks for).

- Radii follow nesting: wells and controls at 8 inside cards (premium polish D18, CJ, 2026-11-25). `docs/design/premium-polish/`.
- The page is `gray/100` in Light, the sidebar and cards white on it, and hover, selected and pressed states are translucent so they read on both (CJ, 2026-11-30). The token descriptions carry it.
- Platform UI rules, interaction specs and the carried components' boards: `docs/design/elevenlabs/RULES.md`, `PROMPT.md` and `reference/`. Where `RULES.md` and this folder disagree, this folder wins.
