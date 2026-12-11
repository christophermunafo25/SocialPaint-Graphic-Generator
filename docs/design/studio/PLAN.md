# Studio: the plan

## Decisions

CJ's decisions and the system's judgement calls are in `docs/design-system/decisions.md` (D1 to D18 and J1 to J12). The ones that shape this program:

- Restyle first, roadmap after (D2). Roadmap parts wait for their own phases, each with CJ's go-ahead.
- The Studio file is the source of truth, and the exporter reads it (D5).
- Solar icons (D7), the new logo everywhere (D8), the 240 flush sidebar (D9), flat cards (D12), Inter Tight only (D13).
- Brand Studio keeps its layout and function (D10). "Creator" everywhere, with routes unchanged (D11, J5).
- Color stays free in Creator, with the brand's colors as suggestions and no rules (D14); the optional workspace palette lock stays (D18).
- Wells keep 8 inside 12 cards (D15), page spacing is normalized (D16), and the favicon becomes the Slime mark on a black tile (D17).

## Judgement calls for this program

Each holds until CJ changes it. A pull request that relies on one names it.

| # | Call | Why |
|---|---|---|
| P1 | The template hub is a new route, `/template-builder/<id>/overview` (route `templateHub`). Library cards open it; the editor keeps `/template-builder/<id>` | New structure without changing what saved editor links open |
| P2 | New template becomes a page at `/template-builder/start` (route `newTemplate`) in place of `NewTemplateDialog`. `/template-builder/new` keeps opening a blank editor | The frame is a page, and the blank route keeps working |
| P3 | Creating or editing a public link opens the focused page at `/template-builder/<id>/links/new` or `/template-builder/<id>/links/<linkId>` in place of the create and edit steps of `TemplateLinksDialog`. The dialog keeps its list of links where it opens today | The frame is a focused flow with a live preview |
| P4 | The sidebar's Search row (⌘K) is Roadmap: no command search exists, so S2 builds the sidebar without it | No row that does nothing |
| P5 | Roadmap parts inside Spec screens are left out: not stubbed, not disabled, not hidden behind a flag | Nothing reaches members that pretends to work |
| P6 | Brand Studio's roadmap frames (08 to 11) are the look for brand-system phases 6, 7, 10 and 11, which own their function and data. This program builds none of it | `docs/brand-system/PLAN.md` already plans that work |
| P7 | A number a frame shows (21 templates, 128 exports) appears only if an existing store already returns it. Otherwise the line leaves it out, and the pull request lists it | Sample data never reaches the product as real |
| P8 | Color in Creator works exactly as it does today (D14): the fill row and fill picker are restyled, never restricted. Screen 04 draws today's fill row; role chips are gone from it | CJ, 2026-12-10 |

## Phases

Run them in order, one pull request each. `IMPLEMENT.md` says how.

| Phase | Name | What lands | Done when | Status |
|---|---|---|---|---|
| S0 | Kit | `docs/design-system/`, this folder, the `design-system` skill, the exporter on the Studio file, the `CLAUDE.md` pointer | CJ merges it | Done (#242) |
| S1 | Foundation | Tokens re-exported from the Studio file, mono and card elevation retired, cards on `radius/lg`, Solar icons in place of Lucide, the new logo everywhere (`PHASE-S1.md`) | No Lucide import, no `.t-mono-*`, no `--elevation-card`; every route renders in both themes | Done (#243) |
| S2 | Shell | The 240 sidebar with the workspace switcher and the Studio group, the page header pattern, Creator as the area's label (`PHASE-S2.md`) | Every page sits in the new shell and header | Done (#244) |
| S3 | Creator | The library (01), the New template page (02) and the template hub (03) | 01 to 03 match their frames, Light and Dark | Done (#246) |
| S4 | Editor | The editor's top bar, layers panel, stage and inspector in Design and Form modes (04) | 04 matches its frames in both themes; fidelity checker passes | Done (#247) |
| S5 | Public link | The focused New public link and Edit link pages with the live preview (06) | 06 matches its frame; links work end to end | Done (#249) |
| S6 | Brand Studio | The new look on Brand Studio's current layout and function | Every Brand Studio route restyled, nothing moved | Done (#250) |
| S7 | Inherited areas and cleanup | Brand Templates, Generate, Insights, Settings, sign in and onboarding on the new kit; deprecated names removed; the readiness tests run and recorded | Nothing deprecated left in use | Done (#252) |

**Roadmap phases.** Each starts only with CJ's go-ahead and gets its own prompt then.

| Phase | What | Frames |
|---|---|---|
| R1 | Test mode and the hub's Checks card. Checks report what they find; they never block or change a color (D14) | 05 `14:1131`, 03 Checks |
| R2 | The hub's Activity card (exports per day from `usage_events`) | 03 Activity |
| R3 | Describe to create, and Canva links in the New template composer | 02 composer |
| R4 | Starters in your brand and Community | 01 Community, 02 Starters |
| R5 | Command search (the sidebar's Search row, ⌘K) | Sidebar `8:30` |
| R6 | Custom link addresses and per-link sizes (a migration) | 06 Address and Sizes |
| R7 | Brand elements in the editor's layers panel | 04 Brand elements (with brand-system phase 11) |
| R8 | Brand Studio's color roles and pairings, type rules, element rules and References. Roles and pairings guide Generate and the suggestions; they never limit Creator's color picker (D14) | 08 to 11 (brand-system phases 6, 7, 10, 11) |

**Before S1.** The ElevenLabs program's Phase E9 (cleanup) has a pull request open as of `e557e88`. Start S1 after it merges, or branch from it and say so in S1's pull request.

## Screen map

Every frame has a status label 64 above it in the file. Dark frames set the Color collection's Dark mode on themselves; a screen without a Dark frame must still work in Dark through tokens alone.

| Screen | Light | Dark | Status | Route | Phase | Roadmap parts (leave out) |
|---|---|---|---|---|---|---|
| 01 Creator · Library | `10:2` | `25:2488` | Spec | `/template-builder` | S3 | Community button; draft status lines that need Test mode ("Title runs past its box on Square"); export counts (P7) |
| 02 Creator · New template | `11:254` | | Spec | `/template-builder/start` (P2) | S3 | Describing a template in the composer; Canva links in the composer; Starters in your brand and Browse Community |
| 03 Creator · Template hub | `12:378` | | Spec | `/template-builder/<id>/overview` (P1) | S3 | Checks card and Run test; Activity card |
| 04 Editor · Design | `13:970` | `25:2645` | Spec | `/template-builder/<id>` | S4 | The Test segment; Brand elements tiles |
| 05 Editor · Test | `14:1131` | | Roadmap | | R1 | All of it |
| 06 Share · New public link | `18:1316` | | Spec | `/template-builder/<id>/links/new` (P3) | S5 | The Address field's custom slug; Sizes |
| 07 Brand Studio · Overview | `21:1403` | `25:3185` | Exploration | | | All of it; S6 restyles today's overview instead |
| 08 Brand Studio · Color roles and pairings | `22:1531` | | Roadmap | | R8 | All of it |
| 09 Brand Studio · Type rules | `23:1687` | | Roadmap | | R8 | All of it |
| 10 Brand Studio · Element rules | `24:1885` | | Roadmap | | R8 | All of it |
| 11 Brand Studio · References | `25:1988` | | Roadmap | | R8 | All of it |

Components and their nodes are in `docs/design-system/components.md`; the Sidebar is `8:30`, the logo `6:2` and `6:3`, the Icons frame `3:2`.

## What the frames show that the code already has

So a phase builds from data that exists, not from the picture:

- Templates carry `captionTemplate`, variants (`TemplateVariant`) and sizes, which the hub's matrix and caption read.
- Public links (`template_links`) carry a name, `allow_uploads` (the photo row), `expires_at` (Stops working), `use_cap` (Export limit) and `pinned_variant_id` (Visitor picks or Pinned); migration 0053 adds the page's heading, message, logo and colors.
- Exports and opens are `usage_events` rows by template, which R2 will chart.
- Workspaces come from the same data as Settings › Workspaces, which the switcher lists.
