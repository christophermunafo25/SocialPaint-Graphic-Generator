# The portfolio shell: SocialPaint takes CJ's portfolio frame, type and shapes

You are working in the SocialPaint repo (`christophermunafo25/SocialPaint-Graphic-Generator`), starting from `main` at or after `1117fa8`. The app takes the shell CJ drew from his own portfolio: a gray canvas that holds the sidebar, and one white panel with a top bar. The design system moves to his portfolio's type (Inter Tight and Buvera) and its shapes. Every color and every font size stays as it is, and nothing changes about how a template is drawn, filled or exported.

**How to run it.** There are seven phases after a read-only Phase 0, one pull request each into `main`, and each one leaves the app whole on its own. Start with Phase 0 and Phase 1 together. Build each phase straight through with no plan mode; where `CLAUDE.md` asks for plan mode or a recon gate, skip it. Commit after each step with `npm run verify` green, run the phase's gate, open the pull request, then stop so CJ can merge it. If he asks you to keep going, branch the next phase from the last one and say so. Never merge your own pull request.

**When to stop and report.** A gate fails twice, Figma can't be reached, or a call comes up that the tables below don't cover. The repo wins on line numbers: if a line moved, re-map it and list the difference. The decisions below win over older rows in `docs/design-system/decisions.md`.

**Read first.** `CLAUDE.md`, `docs/design-system/README.md` and `docs/design/component-library/IMPLEMENT.md` sections 3 to 6, and load the `design-system` skill. Then the code in section 8, a phase at a time.

In the first commit of Phase 1, save this prompt as `docs/design/portfolio-shell/PROMPT.md`, add the program to the list in `CLAUDE.md`, and keep the Status table at the end of it current.

---

## 1. Decisions

Add these as rows to `docs/design-system/decisions.md` in Phase 1. If an id is taken by then, shift them all and keep the order.

### CJ's (2026-12-31)

| Id | Decision | Ends |
|---|---|---|
| D54 | The shell is the one in the Figma file "SocialPaint · Portfolio-style Shell": one gray canvas, the sidebar straight on it, and the page in one white panel with a top bar. In Dark the sidebar is the darkest surface and the panel is lighter | D9, the inset in D16, J18 |
| D55 | Home is called Library. A page's name is the small title in the top bar, and no page inside the shell has a big title | The name in J45, the title in J8 and D42 |
| D56 | Type follows the portfolio: Inter Tight for everything, Buvera for group labels and counts, with the portfolio's weights, letter spacing and line heights | D19, D21, D33, D35, D41, J14, J57, the 0% in J58 |
| D57 | Colors and font sizes stay SocialPaint's | Nothing |
| D58 | A page's buttons sit in the top bar, left of the theme switch | The header row in D16 |
| D59 | The light and dark switch sits in the top bar. Settings keeps System, Light and Dark | "The theme lives in Settings alone" (2026-12-15) |
| D60 | The account dropdown stays under the logo (D36). The sidebar has no search. The person and Settings are one plain row at its foot, with no box | The account row's two parts |
| D61 | The library is one grid under a filter row: a round search, then names with counts. Only the chosen name is filled, and none has an icon or an outline. There are no shelves and no shelf titles | The platform chips, and the shelves in premium polish D11 |
| D62 | A library card shows its name, its size and a round arrow, gray at rest, black with a white arrow on hover. It never says how many variations it has | Premium polish D9 (no go arrow, and the count in the size line) |
| D63 | Create templates filters by status with the same names and counts | The status Select in D36 |
| D64 | The template editor keeps the whole window, its dense panels and its own corners. It takes the new type and nothing else | Nothing |

### Judgement calls

CJ left the shapes to judgement, and running this prompt approves the rest. Each of these stands until he changes it.

| Id | Call | Ends |
|---|---|---|
| J74 | Corners take the portfolio's shapes, as section 4 lists them: pills for one-line fields, Selects, search, chips and segments; circles for icon buttons; 20 for text areas and upload boxes; 16 for menus and small popovers; 10 for text buttons, nav rows and Toasts. Cards, dialogs and the composer stay at 20 | D38 and J56 for those parts, outside the editor |
| J75 | Every control in the top bar and in a filter row is 36 tall, 44 on touch, so a row has one height | The 40 filter rows, J55 in those rows |
| J76 | Hover changes color and nothing else. A card that is a link takes `state/hover` over its fill. The library card changes only its arrow | J54 |
| J77 | The Insights page is called Insights, like its nav row | Q3 |
| J78 | Create templates' counts live in its filter names, and a template page's category, last edit and exports are the first line of its content | The header's meta line |
| J79 | A page's sides are 40 from 1024, 48 from 1280 and 64 from 1440. Content starts 40 under the bar | The 32 and 40 in D16 |
| J80 | The library uses as few columns as keep a card at 440 or under, so closing the sidebar at 1440 makes the cards bigger and moves none of them. Templates of different shapes pack with no holes | Four across at 1440 |
| J81 | Every page has the top bar, its loading, empty and error states included | Pages with no header |
| J82 | The switch in the top bar sets Light or Dark. System is chosen in Settings | Nothing |
| J83 | Below 1024 the menu slides in from the left, the way the portfolio's does on a phone | The drop-down in D46 |
| J84 | A focus ring sits 2 away from its control | `focus/offset` at 1 |
| J85 | A label that names a group or gives a count takes Label/Eyebrow. A label that states something (a badge, a tag, initials) takes Label/XS caps | One style for both in J58 |

**Kept on purpose:** D7 (Solar icons), D22 (body text at 13, rail labels at 8), D26 ("Create templates", sentence case), D45 (menus and dialogs are solid), D53 (the public link page's two steps and its outlined fields), J5 (routes keep their paths, so the library stays at `/templates`), and the one-level-up breadcrumb.

## 2. Sources

| What | Where | Use it for |
|---|---|---|
| The shell | Figma `igW4LL45AHCRBvx1zkYHzV`. Library page: Light `4:2`, Dark `6:216`, sidebar closed `6:240`. Components page: Sidebar `3:108`, Top bar `3:109`, Theme toggle `24:445`, Nav item `2:30`, Account switcher `2:38`, Profile button `2:48`, filter name `2:61`, Filter search `24:455`, Template card `33:570` | How the shell and the library look |
| The component library | Figma `8K6iN4Sdy9B7CeXeyPFm73`, and `design/tokens/library/` | Tokens and text styles. Section 3 lists the only writes to it |
| This prompt | Sections 3 to 7 | The portfolio's type and shapes, already read from its Figma file and its live code. You don't need either one |

The shell file draws one page, the library. For every other page, sections 5 and 7 are the design. The file has its own variables: its `surface/canvas` is the app's `surface/page` and its `surface/panel` is `surface/shell`, while `theme/name` and `icon/current` only help the drawing. Add none of those four.

This prompt wins where the shell file differs, which is in these places:

- Rows, the account dropdown and the profile row round at 9 there. Use 10. Collapse and Expand round at 9. Use a circle.
- Label/M tracks at +1% there. Use 0. Body/L has a 22 line. Use 21.
- The nav says "Create Templates". Keep "Create templates" (D26).
- The profile row's hover fill stops at the picture's edge, and closed it shrinks the picture. Section 5 has both right.

Read any other value from the file with the Figma MCP server instead of estimating it.

## 3. Tokens and type

The component library's own rules (`docs/design/component-library/IMPLEMENT.md` section 6) say never to change the library file. **CJ approves the writes in this section, and only these, by giving you this prompt.** Before the first one, save a named version of the file ("Before the portfolio shell"). Give every new variable a description, its narrow scope and its WEB code syntax, or the export fails. Rewrite the description of every one you change, since most of them state the old value.

### Tokens

| Token | Collection | Today | New | Phase |
|---|---|---|---|---|
| `font/sans` | Scale | Inter | Inter Tight | 1 |
| `font/label`, new, `var(--font-label)`, scope FONT_FAMILY | Scale | | Buvera | 1 |
| `radius/control` | Context | App 9, Editor `radius/sm` | App 10, Editor unchanged | 2 |
| `radius/pill`, new | Context | | App `radius/full`, Editor `radius/sm` | 2 |
| `radius/area`, new | Context | | App 20, Editor `radius/sm` | 2 |
| `radius/menu`, new | Context | | App 16, Editor `radius/xl` | 2 |
| `size/control-bar`, new | Scale | | 36 | 2 |
| `focus/offset` | Scale | 1 | 2 | 2 |
| `alpha/white-72`, new | Primitives | | white at 72% | 2 |
| `control/soft`, new | Color | | Light `alpha/black-5`, Dark `alpha/white-5` | 2 |
| `text/inverse-secondary`, new | Color | | Light `alpha/white-72`, Dark `alpha/ink-72` | 2 |
| `radius/shell` | Scale | 0 | 28 | 3 |
| `layout/shell-inset` | Scale | 0 | 8 | 3 |
| `stroke/shell-edge` | Scale | 0 | 1 | 3 |
| `layout/sidebar-width` | Scale | 240 | 252 | 3 |
| `layout/sidebar-width-collapsed`, new | Scale | | 72 | 3 |
| `layout/top-bar`, new | Scale | | 56 | 3 |

Each phase writes and exports only its own rows, the way step 2 of Phase 1 does, so nothing reaches a screen before its phase. When the last one is in, the export holds 74 primitives, 118 colors, 72 scale values, 7 context values, 23 text styles and 7 effect styles.

### Text styles (Phase 1)

Sizes don't change. Weight, line height and letter spacing do. The rule behind the numbers: letter spacing goes by size (-1.5% at 32, -1% at 28, -0.25% at 16 and 18, 0 at 12 to 14, +1% at 11 and under), SemiBold is for 28 and up, and Medium is for smaller titles.

| Style | Today (Inter) | New (Inter Tight unless it says otherwise) |
|---|---|---|
| Title/Display, Title/Metric | 32/38 Semi Bold -3.5% | 32/37 SemiBold -1.5% |
| Title/Page | 28/34 Semi Bold -3.3% | 28/32 SemiBold -1% |
| Title/Section | 18/24 Semi Bold -2.7% | 18/22 Medium -0.25% |
| Title/Group | 16/22 Semi Bold -2.5% | 16/20 Medium -0.25% |
| Title/Card, Label/L | 14/20 Semi Bold -2.3% | 14/18 Medium 0% |
| Body/L | 14/22 Regular -2.3% | 14/21 Regular 0% |
| Body/M | 13/20 Regular -2.2% | 13/20 Regular 0% |
| Body/S | 12/18 Regular -2.1% | 12/18 Regular 0% |
| Label/M | 14/18 Medium -2.3% | 14/18 Medium 0% |
| Label/S | 12/16 Medium -2.1% | 12/16 Medium 0% |
| Label/XS (sentence case) and Label/XS caps | 11/14 Medium, -2% and 0% | 11/14 Medium +1% |
| Label/Eyebrow, new, capitals | | Buvera Regular 11/13 +9% |
| Caption/M | 11/16 Regular -2% | 11/16 Regular +1% |
| Caption/S | 11/14 Regular -2% | 11/14 Regular +1% |
| Compact/Section | 11/16 Semi Bold -2% | 11/16 Medium +1% |
| Compact/Row label, Compact/Value | 11/16 Regular -2% | 11/16 Regular +1% |
| Compact/Value strong | 11/16 Medium -2% | 11/16 Medium +1% |
| Compact/Field label | 8/12 Medium -2% | 8/12 Medium +1% |
| Touch/Value | 16/22 Regular -2.5% | 16/24 Regular -0.25% |

The library file already splits Label/XS in two, and the repo's JSON still has the capitals one under that name. The repo follows the file: `.t-label-xs` becomes sentence case, and `.t-label-xs-caps` and `.t-label-eyebrow` are new classes. On 2026-12-31 that was the only difference between the file and the JSON, apart from Title/Page having lost its weight binding (bind it to `type/weight/semibold` again).

## 4. Shapes (Phase 2)

Every corner here comes from a token, and the Editor value of each keeps the editor exactly as it is.

| Part | App today | App after | How |
|---|---|---|---|
| Button | 9 | 10 | `--radius-control` changes value. 28 tall buttons too |
| Icon button, every variant and size | 9 and 7 | A circle | `--radius-pill` |
| Input, Select, Search field, outlined Stepper with its two buttons, the clear button in a field | 9 and 7 | A pill | `--radius-pill` |
| Text area | 9 | 20 | `--radius-area` |
| Upload field | 9, tile and photo 7 | 20, tile and photo 12 | `--radius-area`; inside, `max(var(--radius-xs), calc(var(--radius-area) - var(--space-8)))` |
| Segmented control | Track 9, thumb 7 | Pills | Thumb `--radius-pill`, track `calc(var(--radius-pill) + var(--space-2))`, which gives the editor its 7 and 9 |
| Chip, Platform chip | 7 and 9 | A pill | `--radius-pill` |
| Nav item (sidebar, Settings rail, size dialog), account dropdown | 9 | 10 | `--radius-control` |
| Menu, open Select, and the Add a detail popover | 12, with 4 around rows 28 tall at 9 | 16, with 6 around rows 32 tall at 10, and text 16 in from the edge | `--radius-menu` and the note below |
| Toast | 7 | 10 | `--radius-control` |
| Skeleton standing in for a one-line field (`TemplateUsePage.tsx` 95, `TemplateLinksDialog.tsx` 255, `TemplateLinkPage.tsx` 86 and 87, `PublicFillPage.tsx` 61) | 9 | A pill | A `pill` value on `Skeleton`'s `radius`. The ones standing in for a button or a nav row keep `control` |

**CJ changed this table on 2026-12-31 (D65).** A typed field with a name above it isn't round: Input and Text area take `--radius-control`, and so do the Skeletons that stand in for them. Select and Upload field follow them, with 7 for the tile or photo, which is Claude's call and not CJ's (J86). A Select in a filter row is still a pill, and so is search.

These keep their corners: Card, Settings card, Modal, Sheet, Composer and the Attach panel (20), Badge and Tag (pills), Tooltip, Kbd, Checkbox, Alert, Option tile, swatches, and the icon tiles in rows. The preview inside a card stays at 12, which is the card's 20 less its 8 of padding.

- **Menus need the editor's context.** Menus and Select lists are portaled to the page body, so they lose `data-context="editor"`, and only `ColorControl.tsx` (line 85) carries it today. Spread `useUiContextAttr()` onto the portaled element in `Menu.tsx` (lines 62, 399 and 440), `Select.tsx` (306) and `InspectorSelect.tsx` (55). Drive the padding, row height, row corner and row inset from private custom properties on `.ui-menu`, with today's 4, 28, 9 and 8 under `[data-context="editor"]`, and give the row the app's values as fallbacks for `/dev/ui`, which draws rows with no panel. The Attach panel keeps its 20 and its padding, and its rows take the new height and corner.
- **Hover (J76).** Seven rules read `--elevation-card-hover`: `brand-templates.css` 242, `generate.css` 114, `brand-studio.css` 148 and 363, `template-builder.css` 59, 182 and 2098. The first goes in Phase 4 with the library card. The other six change in Phase 5: they keep `--elevation-card` and lay `state/hover` over `surface/card`, at once and with no transition. The press shrink to 0.97 (`primitives.css` 230 to 244) stays, since the portfolio has the same one.
- **One height per row (J75).** Add `.sp-bar` to `primitives.css`. Put it on every filter row now, and on the top bar in Phase 3:

```css
.sp-bar {
  --size-control: var(--size-control-bar);
  --space-control-y: calc((var(--size-control) - var(--size-control-line)) / 2);
}
@media (max-width: 1023.98px), (pointer: coarse) {
  .sp-bar {
    --size-control: var(--size-touch);
  }
}
```

  `tokens:check` allows this, because the tokens are reset inside a component and not at theme level. Buttons, Selects, segments and filter names follow it, and so does an Icon button among a header's actions. The Medium Search field takes `var(--size-control)` in place of 32, and the overrides that raised it and the chips to 40 go (`brand-templates.css` 20 to 39, `template-builder.css` 102 to 109).
- **A paragraph field with one line of text is 33 tall today, beside 40 fields.** It shows more once both are round. In `brand-templates.css` 979 give it `min-height: var(--size-control)` and `padding-block: calc((var(--size-control) - 1lh) / 2)`, so its first line sits where an Input's does. On touch both use `--size-touch`, as the fields do. The caption keeps its 96.

## 5. The shell (Phase 3)

### How it's built

- `.sp-appshell` sits on `surface/page`, with `layout/shell-inset` of padding at the top, right and foot, none on the left, and no gap between the sidebar and the panel. The sidebar is as tall as the panel, transparent, with no edge.
- `.sp-frame` becomes the panel: `surface/shell`, `radius/shell`, `overflow: clip`. Its `stroke/shell-edge` on `border/strong` is drawn over the content (an `::after` ring that takes no pointer), so it uses no room and the content is 1052 wide at 1440.
- The scroller moves inside it. `.sp-frame__head` is the top bar, and a new `.sp-frame__scroll` holds the body and the footer links. It carries the ref, `data-frame-scroll`, the reset to the top on a new path, and `useFrameKeys`.
- Below 1024, `.sp-frame__scroll` is `display: contents`, so every phone rule for the frame keeps working and phones look the same until Phase 6.
- `kind="self"` keeps its meaning: the page scrolls its own region, and `.sp-frame__scroll` is the column that holds it. One with no footer links (a template, Generate beside its editor) ends 32 over the panel's foot, where it ended 16 over the window's.
- While `.sp-builder__bar` or `.sp-linkpage__bar` is on screen, the sidebar, the panel's inset, edge and corner, and the top bar all step out, and the page fills the window (D64). The rule at `shell.css` 86 to 91 already does this for the sidebar.

### What to measure

At 1440 by 900. Each part must land within half a pixel of this. The last three rows are Phase 4's.

| Part | Sidebar open | Sidebar closed |
|---|---|---|
| Sidebar | 252 wide, y 8, 884 tall | 72 wide |
| Panel | x 252, y 8, 1180 by 884, corner 28 | x 72, 1360 by 884 |
| Logo | 122 by 22 at x 16, y 25 | The mark, 20 square, at x 26, y 26 |
| Collapse, or Expand | A 32 circle at x 204, y 20, 18 icon | A 32 circle at x 84, y 20, in the top bar |
| Account dropdown | 220 by 36 at x 16, y 76 | 40 by 36, the initials |
| Library's row | 220 by 32 at x 16, y 136. Generate at y 170 | 40 by 32 |
| STUDIO | Capitals from y 226, text at x 28. Its rows at y 245, 279 and 313 | No label. Its rows at y 226, 260 and 294 |
| Profile row | 220 by 44 at x 16, y 832. Picture 36 at the left edge | 40 by 44, the picture centered |
| Top bar | 56 tall. The name's text at x 272 | The name's text at x 124 |
| Theme switch | 68 by 36 at x 1352, y 18 | The same |
| Search | A 36 circle at x 324, y 104 | x 144 |
| First filter name | x 372, 36 tall | x 192 |
| First card | x 316, y 172, 340 wide. The next at x 672 and 1028 | x 136, 400 wide |

### Sidebar

- 12 of padding at the top and 16 at the sides and foot, then 24 between the header, the dropdown, the nav and each group. Collapse is a ghost Icon button with no outline round it.
- **Rows** are 32 tall and 2 apart, 12 in, an 18 icon, 8, then the name in Body/L. At rest the icon and name are `text/secondary`. Hover fills `state/hover`, selected fills `state/selected`, and both take `text/primary`. The nav's scroll area keeps 4 of room for focus rings.
- **Groups.** Library and Generate have no visible label, and their group keeps `aria-label="Content"`. STUDIO is Label/Eyebrow on `text/secondary`, 12 above its rows.
- **Account dropdown.** `surface/field` with 1 of `border/strong`, 12 on the left and 8 on the right, the workspace's name in Body/L on `text/primary`, a 16 chevron. Hover lays `state/hover` over it. Closed, it's a 40 by 36 tile with the initials in Label/XS caps. It opens the same menu it does now.
- **Profile row.** One button that opens Settings, with the person's name and "Settings" in its accessible name: the 36 picture (`surface/field`, 1 of `border/strong`, initials in Label/XS caps), 8, the name in Label/M over the role in Body/S 6 apart, and the 18 gear at the right edge on `text/secondary`. `aria-current="page"` and `state/selected` while Settings is open. Its hover and selected fill reaches 4 past the row on each side, so the picture never touches the fill's corner. The picture stays 36 in every state, and the gear takes `text/primary` with the fill. Give Avatar's Large size Label/XS caps everywhere, so a person looks the same here and in People.
- **Closing it.** Expand moves to the start of the top bar. Focus follows the control: closing from the keyboard lands on Expand, opening lands on Collapse. The width animation at `shell.css` 379 to 400 stays; its selector names `.t-label-m`, which a row no longer has.

### Top bar

- `surface/shell`, 56 tall, 12 at both ends, a hairline of `border/strong` inside its foot. It never scrolls.
- **Start.** Expand (only while the sidebar is closed), then the parent and the name 8 further in. The parent is a link in Body/L on `text/secondary`, one level up, then 8, a 16 chevron, 8. The name is Body/L on `text/primary` and is the page's `h1`. The badge sits 12 after it.
- **When it gets tight.** The name shortens first, down to 96, then the parent, down to 64. Both keep their full text in `title`. Buttons never shorten or wrap. The admin template page is the tightest: while its bar is under 880 wide (a container query, so the sidebar counts), Preview as member is a round neutral Icon button with the same name and a Tooltip.
- **End.** The save status, then the page's buttons 8 apart with the primary last, then 12, a 1 by 16 line of `border/strong`, 12, then the theme switch. With no buttons there is no line.
- **Theme switch.** One button, 68 by 36, a pill with 1 of `border/strong` and 3 of padding, holding two 30 circles 2 apart with 16 icons: a sun, then a moon. The lit half is `control/thumb` with 1 of `border/strong` and its icon on `text/primary`; the other icon is `text/secondary`. It's named "Switch to dark mode" or "Switch to light mode", with a Tooltip saying the same, reads `resolved` from `useColorScheme()`, and sets `light` or `dark`. It changes at once.
- **Names without a header (J81).** When a page passes no `header`, the bar names itself from `phoneChromeFor`: the title, and as its parent the title of the spec's `back` route. A page named by its data (a template) shows its parent and a skeleton 112 by 10 while that loads, as `TemplateUsePage.tsx` 70 to 79 already does with its two bars, so no word swaps under the reader. AppShell works the spec out at every width and passes it down beside the phone override. On `/template-builder/:id` the name is "Create templates", for the moment before the editor's own bar is up and for a load error. Outside the shell, and below 1024, it draws nothing.
- Expand and the switch read their contexts through versions of `useChrome` and `useColorScheme` that return null outside a provider, so a page rendered alone in a test still renders. Both draw from 1024 up.

### Every page's bar

| Page | Name, with its parent | Beside the name | Buttons, in order |
|---|---|---|---|
| Library | Library | | |
| A template | Its name, under Library | | Bulk fill, Public link |
| Bulk fill | Bulk fill, under the template's name | | |
| Template chat | The template's name, under Library. Edit details, under the template's name | | Fill in by hand, Bulk fill, Public link (primary). In Edit details, Back to chat |
| Generate | Generate, as a paragraph, because the greeting is the `h1` | | |
| A chat | Its title, or Chat, under Generate | | History, New chat |
| History | History, under Generate | | New chat |
| Create templates | Create templates | | More, New template (primary) |
| New template | New template, under Create templates | | |
| Template page (admin) | Its name, under Create templates | Published or Draft | More, Preview as member, Edit design (primary) |
| Brand Studio | Brand Studio | | |
| Colors, Fonts, Logos, Images, Type styles, Import | Its name, under Brand Studio | | The save status, with Undo or Retry |
| Insights | Insights | | Export CSV |
| Settings | Settings | | |

Roles still decide who sees which button. More is the outlined Icon button on both pages (the admin template page draws it as a ghost today). Below 1024 each page keeps what it puts in the phone header.

**Library replaces Home in this phase**, everywhere the interface says it: the nav, the page, `phoneChromeFor`, breadcrumbs, "Open Library", "Back to Library", "Save to Library", "Saved to Library.", "{name} is live in the Library for your team." and "It goes live in the Library for your team." Comments that name the place follow. The Home key, and home in any other sense, stay.

### The page under it

- `--page-pad` is 64, 48 under 1440, 40 under 1280, 24 under 1024 and 16 under 768. The local 40 at `shell.css` 225 goes, so Generate's thread and History reach the right gutter.
- Content starts 40 under the bar. The footer links sit 48 under the content and 32 over the panel's foot, in Body/S, 24 apart.
- `.sp-frame` exposes the scroller's height as a custom property worked out from the window, the banner, the inset and the bar. The Edit panel beside a chat (`socialpaint.css` 892 to 896) takes its `max-height` from it in place of `100dvh`. Check Bulk fill's live preview too: `BulkFillPage.tsx` 731 allows 180 for everything around it.

## 6. The library (Phase 4)

- **One grid** for browsing, a platform and a search, in the order the shelves have today. Shelves, shelf titles, group titles, View all and the visible result line all go. The live region that reads the result count to a screen reader stays.
- **Columns (J80):** `Math.ceil((width + gap) / (440 + gap))` with 16 between cards, both ways. That's three at 1440 with the sidebar open or closed. Below 1024 it stays three on a tablet and two on a phone, 12 across and 20 down.
- **Packing.** Each card goes to the shortest column, the leftmost on a tie, by explicit grid lines worked out in a pure function with its own tests. The DOM order doesn't change, so Tab still runs left to right and down. When every template has the same shape it's a plain grid.
- **Card.** Corner 20, 8 of padding and 12 at the foot, the card's own fill, edge and shadow. The graphic is whole, at its own shape, at 12 with a `border/raised` hairline. Then 12, and a row 8 in on the left: the name in Label/M over the size in Body/S, 8 apart, and a 28 circle on `control/soft` with an 18 `arrow-right` on `text/secondary`, whose right edge lines up with the graphic's. On hover and keyboard focus the circle turns `surface/inverse` and the arrow `text/inverse`, at once. The arrow is hidden below 768.
- The size line is the size alone, also while the card steps through its variations on hover. The card's accessible name still says how many it has. The card stays one button.
- **Filter row.** It starts 8 in, in line with the graphics, and the grid starts 32 under it. Search, then 12, then the names 8 apart.
- **Names.** `var(--size-control)` tall pills, 16 on the left and 12 on the right (16 when there's no count), Body/L, then 8 and the count in Label/Eyebrow. At rest there's no fill and the text is `text/secondary`. Hover fills `state/hover` and the name turns `text/primary`. The chosen one is `surface/inverse`, with `text/inverse` and a count on `text/inverse-secondary`.
- They're a new primitive, `FilterPills`, with `useRovingSelect`'s radio-group keys and `PlatformFilter`'s sideways scroll and edge fade. It takes options with an optional count. Library counts follow the search, as the facets already do. Then delete `PlatformFilter`. `PlatformChip` stays for onboarding's "Where do you post the most?".
- **Search.** Closed, a circle on `control/soft` with an 18 glyph, and `state/hover` over it on hover. It grows in place to a 320 pill on the same fill. The glyph is 18 in both states and doesn't move. The names give way and scroll, so opening it never moves the grid. The 150ms debounce, ⌘K, Escape, the address and "a field holding a query never closes" all stay.
- **Loading** is six 4:5 skeleton cards in the same grid. The empty and no-match states keep their words and buttons.

## 7. The other pages (Phase 5) and phones (Phase 6)

**Create templates.** In progress stays first when there are drafts. The filter row is the search, then All, Published and Drafts with counts that follow the search and the size, then at the right the size and sort Selects and Grid or List. The names take the room between and scroll when it runs short. The row sits 8 in at both ends. `status` in the address keeps its values.

**Template page.** Its first line, 16 over the cards, is the category, the last edit and the exports in Body/S on `text/secondary`, as separate pieces 16 apart with no dots between them.

**Insights.** Export CSV moves to the bar from 1024. Below that it stays the phone header's icon and isn't drawn a second time (`mobile.css` 732 to 736). The four Selects stay 160 wide, at the content's edge.

**History and the size dialog** take `FilterPills` with no counts. History's facets carry zeros on purpose, so pass none.

**Settings** keeps its rail, with the new rows 2 apart. **Brand Studio, Bulk fill, New template and Generate** change only through the primitives, the bar and the gutters. **Sign in, onboarding, connecting an app and the public link page** take the type and the shapes, and keep their layouts, their 40 controls and D53's outlined fields with 12 at the sides.

**Phones and tablets, below 1024:**

- The header is 56 tall on `surface/shell` with a `border/strong` hairline. The page's name is Body/L, 20 in. A pushed screen keeps Back before it. Then up to two icon buttons and the menu button, a 32 circle on `control/soft` with the `sidebar` icon, 12 from the edge. Every one of them has a 44 hit area.
- The menu is a modal dialog on Radix Dialog, as `Sheet.tsx` is: from the left, 300 wide and never closer than 40 to the right edge, on `surface/page`, right corners 16, padding 12, 16, 16 and 16 with the safe areas added. It slides in over `--motion-duration-slow` while `surface/scrim` fades in, and fades instead under reduced motion.
- It holds the logo, the theme switch and Close in its first row, then the account dropdown, the nav and the profile row, at 44 each. Focus goes to Close, stays inside, and returns to the menu button. Escape, the scrim, any move to another page and a window past 1023 all close it. Quick edit's guard still takes the menu away while there are unpublished changes.
- The drop-down drawer, its scrim and the three morphing bars go (`mobile.css` 71 to 210).
- A filter row is one line that scrolls sideways past the page's sides, search first, at 44. The library's search leaves the phone header and sits in the row like every other. An open field's text is 16, so iOS doesn't zoom.
- The Action bar, Sheets, touch rows, the two-across grids and every page's own phone layout stay as they are.

## 8. Read before writing

Read each of these at `1117fa8` before you change it.

| File | Lines | What is there | What changes |
|---|---|---|---|
| `src/styles/socialpaint.css` | 14 to 90 | The private-name policy, the font history, three "Inter Platform" faces | Phase 1. Keep the policy, add a dated history entry |
| | 121 to 125 | A comment on Inter's tracking | Phase 1 |
| | 302 to 332 | The full-viewport rules below 1024 | Nothing. Check they still hold with the new scroller |
| | 757 to 763 | Scroll padding for a thread, on `.sp-frame` | Phase 3, onto `.sp-frame__scroll` |
| | 892 to 896 | The Edit panel's sticky height | Phase 3 |
| `src/styles/platformFonts.test.ts` | all | The guard on chrome fonts | Phase 1. Cover `--font-label` too |
| `scripts/design-system/library-css.mjs` | 44 to 47 | `FAMILY_STACK`, `WEIGHT` | Phase 1 |
| | 64 to 68 | Letter spacing, rounded to a thousandth of an em | Phase 1. Round to ten-thousandths, or -0.25% comes out as -0.002em |
| `design/tokens/library/export.js` | 176 | Its own `WEIGHT` | Phase 1. Add `SemiBold` |
| `scripts/design-system/figma-text-audit.js` | 34 to 47, 167 to 185 | The tracking scale it checks, for the family Inter | Phase 1 |
| `src/styles/shell.css` | 17 to 37 | `--page-pad`, `--chrome-top` | Phase 3 |
| | 48 to 92 | The app frame | Phase 3 |
| | 104 to 249 | Main, below and above 1024 | Phase 3 |
| | 340 to 583 | The sidebar | Phase 3 |
| | 587 to 633 | Settings' rail | Phase 5 |
| `src/app/components/AppShell.tsx` | 35 to 91 | The frame, and the phone spec worked out only when narrow | Phases 3 and 6 |
| `src/app/components/Sidebar.tsx` | 31 to 72, 95 to 158, 163 to 212, 217 to 278, 285 to 304, 311 to 393 | The nav, the switcher, the account row, the groups, the phone drawer, the sidebar | Phases 3, 4 and 6 |
| `src/app/components/layout/Page.tsx` | 28 to 92 | The frame is the scroller | Phase 3 |
| `src/app/components/layout/ChromeContext.tsx`, `src/lib/colorScheme.tsx` | 71 to 75, 86 to 90 | Hooks that throw outside their provider | Phase 3 |
| `src/app/components/primitives/PageHeader.tsx` | 19 to 47, 94 to 192, 197 to 218 | The crumb, the header, the footer links | Phase 3. `meta` goes |
| `src/app/components/generate/GeneratePage.tsx` | 847 to 884 | Makes the header and footer inert under the editor sheet, and finds the footer with `:scope > .sp-frame__foot` | Phase 3. The footer is no longer a child of the frame, and the whole bar has to go inert |
| | 1132 to 1192 | Generate's start, with no header | Phase 3 |
| `src/styles/generate.css` | 239 to 275 | The Attach panel (20) and the Add a detail popover (12) | Phase 2. The popover takes `--radius-menu` |
| | 361 to 366 | No ring on the History heading that takes focus, on a class the page no longer draws | Phase 3. Point it at `.ui-page-header__title` |
| `src/styles/primitives.css` | 252 to 480, 486 to 640, 720 to 935, 943 to 1080, 1152 to 1267, 1491 to 1650, 1730 to 1790, 1940 to 1958, 2036 to 2048, 2097 to 2250 | Buttons, fields, uploads, Selects, search, menus, segments, chips, nav items, Toasts, breadcrumbs, the header and footer links | Phases 2 and 3 |
| `src/app/components/primitives/Navigation.tsx` | 17 to 33, 118 to 123 | Nav items in Label/M, the initials' styles | Phase 3 |
| `src/app/components/Portal.tsx` | 50 to 377 | The library | Phase 4 |
| `src/app/components/templates/`, `src/lib/templates/libraryLayout.ts`, `src/lib/templates/groups.ts` | all | Cards, chips, search, shelves, columns, facets | Phase 4 |
| `src/styles/brand-templates.css` | 16 to 339 | The library | Phase 4 |
| | 898 to 937 | The template page stacks once its content is under 764 wide | Nothing. With the new sides that's every window under 1104 with the sidebar open, so check it there |
| | 979 to 986 | The fill panel's paragraph fields | Phase 2 |
| `src/app/components/admin/AdminTemplates.tsx` | 205 to 255, 324 to 371 | The header's meta and buttons, the filter bar | Phases 3 and 5 |
| `src/app/components/admin/TemplateHubPage.tsx` | 196 to 252 | The meta line and the header | Phases 3 and 5 |
| `src/app/components/admin/Dashboard.tsx` | 57, 229 to 283 | The title, Export CSV in the filter row | Phases 3 and 5 |
| `src/app/components/generate/GenerateHistoryPage.tsx` | 384 to 419 | The header and filter bar | Phases 3 and 5 |
| `src/app/components/builder/SizeGallery.tsx` | 370 to 385 | The dialog's filter row | Phase 5 |
| `src/app/components/mobile/PhoneHeader.tsx`, `phoneChrome.tsx`, `Sheet.tsx` | all | The phone header, each route's name, the dialog to copy | Phases 3, 4 and 6 |
| `src/styles/mobile.css` | 32 to 210, 430 to 450, 458 to 502, 550 to 598, 733 to 760 | The phone header and drawer, page headers, touch sizes, the library, Insights | Phases 4, 5 and 6 |
| `scripts/new-look/shots.mjs` | 1 to 50, 592 to 640 | The commands, and how a shot grows the window around `[data-frame-scroll]` | Nothing |

## 9. What must not change

1. No color value and no font size. The only new colors are the three in section 3, made from the white, black and ink the library already has.
2. Template artwork and exports. `SchemaRenderer`'s output is pixel-identical, and the fidelity harness moves by nothing. One exception you will see: an empty image slot writes its own label ("Product image") in the interface's font, so that word changes face in previews. A member's export never has it.
3. Tenant fonts. The defaults that name Inter and Montserrat (`src/lib/theme.ts` 47, `kitPlumbing.ts` 31, `OnboardingFlow.tsx` 130, `src/lib/brand/fontRoles.ts`, `src/lib/render/fonts.ts` 34, `src/lib/render/fontCatalog.ts`) are what customers' templates use.
4. The template editor, and the menus it opens. Its heights, padding, corners and rails stay. Only its type changes, so a part that hugs its words can come out a little narrower. The dialogs it opens round like every other dialog, as they do now.
5. Routes, addresses, filters in the address, roles, permissions, saved data and keyboard behavior.
6. Every chrome face ends in " Platform". Registering the public "Inter Tight" would replace a customer's Inter Tight inside their templates.
7. `src/styles/tokens.css` and `design/tokens/library/` change only through the export and the build.
8. Text never clips (D34), and nothing scrolls sideways at 320.

## 10. Phases

Every gate runs these, on the routes the phase touches, in both themes:

- `npm run verify`
- `node scripts/new-look/shots.mjs capture .shots/pN` at 1440, 1024 and 390, once more with `--collapsed` at 1440 and 1024 from Phase 3 on, then `compare` with the phase before
- `node scripts/new-look/shots.mjs fit` with zero clipped findings, and `a11y` with nothing new
- a look at every changed screen at full size, in Light and Dark
- the `phase-reviewer` subagent, and the `fidelity-checker` for Phases 1 and 4

### Phase 0: Baseline (read only)

1. `npm ci`, then `npm run verify`. It must be green before you start.
2. Capture `.shots/before` with popups, a second set with `--collapsed`, `props .shots/props-before.json` and `fit .shots/fit-before.json`. Run the fidelity harness and keep a copy of `test/fidelity/out/`, so Gate 1 compares two runs from the same machine.
3. Load `figma-use`. With read-only calls, confirm you reach both Figma files, that `listAvailableFontsAsync()` has Inter Tight Regular, Medium and SemiBold and Buvera Regular, and that the library's text styles still match the Today column. If the Figma tools are missing, stop here. Never edit the token JSON by hand instead.
4. Check whether the repo is public: `gh repo view --json visibility`. It was on 2026-12-31, and that decides step 3 of Phase 1.
5. Confirm section 8's lines.

### Phase 1: Type

1. **Library file.** Load the four fonts first. Set `font/sans`, create `font/label`, then set each style: rebind the weight to `type/weight/medium` where it becomes Medium, set the line height and letter spacing, and create Label/Eyebrow (bound to `font/label`, `type/size/11` and `type/weight/regular`, capitals, trimmed to cap height). Inter Tight's style is spelled "SemiBold", with no space. Read every style back with its bindings and put the list in the report.
2. **Export** the `scale` and `textStyles` sections through `use_figma`, and splice in only the rows of section 3 that belong to this phase. List any other difference instead of applying it. Set `source.exported`, run prettier, then `ds:tokens` and `tokens`.
3. **Fonts.** `git checkout 76e9379^ -- src/assets/fonts/inter-tight/` brings back the three Inter Tight files and their license. Replace the three Inter faces with the three "Inter Tight Platform" ones from `git show 76e9379^:src/styles/socialpaint.css` (lines 51 to 79). Delete `src/assets/fonts/inter/`.
   **Buvera is a commercial font, and a public repo would give it away.** Commit it only if the repo is private and CJ has confirmed that his license covers the app's domain. Then add `src/assets/fonts/buvera/Buvera-VF.woff2` (the file from his portfolio, 45,844 bytes) as "Buvera Platform", weight 400, `font-display: swap`. Until then leave the face out and say so in the pull request: labels fall back to Inter Tight capitals, and nothing else waits for it.
4. **Generator.** `FAMILY_STACK` gets `"Inter Tight": '"Inter Tight Platform", system-ui, -apple-system, sans-serif'` and `Buvera: '"Buvera Platform", "Inter Tight Platform", system-ui, -apple-system, sans-serif'`, and loses `Inter`. `WEIGHT` gets `SemiBold`. Fix the rounding.
5. **Labels.** To `.t-label-eyebrow`: `Sidebar.tsx` 268; `Menu.tsx` 180, 181, 223, 275, 312; `Select.tsx` 235, 319; `InspectorSelect.tsx` 356; `AttachMenu.tsx` 423; `ShortcutsPanel.tsx` 127; `Chips.tsx` 42; `BulkFillPage.tsx` 351, 475; `Containers.tsx` 129; `onboarding/pieces.tsx` 247. To `.t-label-xs-caps`: `Chips.tsx` 116, 253; `Navigation.tsx` 119, 120; `ChangeBadge.tsx` 52 (and its test); `TemplateHubPage.tsx` 300, 301; `Overlays.tsx` 59; `ColorControl.tsx` 209; `Boards.tsx`; `devUi.css` 29, 30. Nothing in the app is left on `.t-label-xs`.
6. **Words.** `foundations.md` section 2, the comments that name Inter, `ATTRIBUTIONS.md` (Inter Tight in, Inter out, and Buvera by Yukita Creative if it's in), the text audit's scale, the decisions rows, and the change table in `tokens.md` section 7.

**Gate 1.** Both faces have the same vertical metrics (ascent 0.969, descent 0.241, capitals 0.728 of the size), so nothing moves up or down except where a line height changed. Inter Tight sets the interface's own strings 2 to 6% narrower. Buvera runs 7 to 23% wider than today's small capitals, so check that no group label or count wraps. The Insights change arrows come from Inter Tight and not a system font.

The fidelity harness matches Phase 0's run. Watch one thing there: the export embeds only a template's own fonts, so in the starter fixtures an empty image slot's label is drawn by the machine's system font, inside a box as wide as Inter Tight makes it. On a Mac it fits, as it did when the interface was last in Inter Tight. On Linux the label can wrap and move those fixtures. If that's the only change in a heatmap, report it and go on. Never bless a golden or a baseline.

### Phase 2: Shapes

Section 4, with its rows of the token table. Update `/dev/ui`'s specimens and `foundations.md` section 4 as you go.

**Gate 2.** In the editor, `compare` against Phase 1 shows no moved box on any `builder-editor*` route, and its Select lists and right-click menus measure 12, 4, 28 and 9 as before. In the app, every row of the shapes table is measured on a real screen. A one-line paragraph field and an Input beside it are both 40 tall. A focus ring now reaches 4 out from its control, so tab through every scroller and row that clips and find none that cuts it.

### Phase 3: Shell, top bar and sidebar

Section 5. Draw the switch's sun and moon in `icons/local.tsx`, and name them in `docs/design-system/icons.json` as the roles `theme-light` and `theme-dark` with `local:` sources, because the set's own `sun` and `moon` are outlines. On the 24 grid:

- Sun: a circle at 12, 12 with radius 4.5, filled. Rays at a fixed 2.25 stroke, round: `M12 2.25V4.125M12 19.875V21.75M21.75 12H19.875M4.125 12H2.25M18.9 5.1L17.55 6.45M6.45 17.55L5.1 18.9M18.9 18.9L17.55 17.55M6.45 6.45L5.1 5.1`
- Moon, filled: `M20.4 15.15C19.85 16.5 18.97 17.69 17.84 18.62C16.72 19.54 15.38 20.18 13.95 20.46C12.52 20.75 11.05 20.68 9.65 20.26C8.26 19.83 6.99 19.07 5.96 18.04C4.93 17.01 4.17 15.74 3.74 14.35C3.32 12.95 3.25 11.48 3.54 10.05C3.82 8.62 4.46 7.28 5.38 6.16C6.31 5.03 7.5 4.15 8.85 3.6C7.87 5.21 7.45 7.1 7.67 8.98C7.89 10.85 8.74 12.59 10.07 13.93C11.41 15.26 13.15 16.11 15.03 16.33C16.9 16.55 18.79 16.13 20.4 15.15Z`

Tests that assert the old shell change with it: `Page.test.tsx` (31, 45, 58 to 66), `Sidebar.test.tsx` (66 to 116), `PageHeader.test.tsx`, and the header tests of the pages in the table. Write new ones for the bar's name on a page with no header, focus following Collapse and Expand, the switch's name and what it stores, and the bar going inert with the editor sheet.

**Gate 3.** A throwaway Playwright script reads the boxes in "What to measure" and prints each beside its target. `/templates` sits beside Figma `4:2`, `6:216` and `6:240` at the same size. Every row of "Every page's bar" is checked at 1440 and 1024, open and closed, with a badge, a long name and a member's role. Page Down, Space, Home and End still scroll the page from the sidebar. A thread still follows its newest message, and the composer still docks 24 over the panel's foot. The editor and the public link page still fill the window.

### Phase 4: Library

Section 6. Add `"arrow-right": "arrow-right"` to `icons.json` and run `npm run icons`. When the grid is in, delete what nothing reads: `PlatformShelf`, `useCardsPerRow`, the shelves half of `libraryLayout.ts`, `buildGroups` if it has no other reader, the search's `startOpen` and `onClosed`, and their styles and tests. The focus hand-back in `Portal.tsx` (168 to 191) existed because cards remounted when the layout flipped. They don't any more, so remove it once a test shows a focused card keeps its focus when the column count changes.

**Gate 4.** Three cards at 340 and 400. With the fixture's mixed shapes no hole is taller than the gap between cards, and Tab moves in reading order. Search, each platform, both together, no match, empty as an admin and as a member, loading and error all hold, by keyboard too. Opening the search moves no card.

### Phase 5: The other pages

Section 7's first half, with the hover rule for the cards those pages use.

**Gate 5.** Every route in `shots.mjs`, at 1440, 1280, 1024 and 390, both themes. The Sharing table and the People rows still fit beside the Settings rail at 1024 with the sidebar open.

### Phase 6: Phones and tablets

Section 7's second half.

**Gate 6.** Every phone route at 390, 768 and 320. The menu by keyboard and by touch, on a page with a guard, on a route change and on a window that widens. Every target is at least 44. Nothing sits under the notch or the home indicator.

### Phase 7: Sweep and docs

1. Every route once more, then the readiness tests in `ai-readiness.md`.
2. In `docs/design-system/`, bring these up to date: `foundations.md` (1, 5, 6, 7 and 12), `docs/design-system/patterns.md` (1, 2, 3 and 5), `content.md` (3 and 5: Library in, Home out), `icons.md`, `tokens.md` (3 and 7), `components.json` with `npm run ds:docs`, and a DS 4 row in `operating-model.md`.
3. Add a row to the drift table in `design-code.md` section 4 for each library component whose drawing no longer matches: App shell, Sidebar, Nav item, Account row, Workspace switcher, Page header, Page footer, Input, Text area, Select, Search field, Upload field, Stepper, Icon button, Segmented control, Chip, Menu, Menu item, Template card, Template shelf, Filter bar and the Phone header. Say what the code draws, and leave the drawings to CJ.
4. List the tokens and classes nothing reads any more, for CJ to remove.

## 11. What not to do

- Don't change a font size, a color, a spacing token or `radius/card`.
- Don't touch the library file beyond section 3: no component, no other style, no publish.
- Don't restyle the editor's panels, or widen its rails to fit the new type.
- Don't add hover lifts, moving arrows, fades on scroll or a gradient.
- Don't add helper lines, tooltips that explain, or an icon in a filter name.
- Don't join facts with a middle dot in anything new.
- Don't change a page's content beyond the tables here. List what you'd change instead.
- Don't rewrite the dated programs in `docs/design/`.
- Don't commit `.shots/`, scratch scripts or build output.

## 12. Report and names

Branches are `portfolio-shell/N-<name>`. Each pull request is titled "Portfolio shell, Phase N: <name>" and opens with what changed, why, what it reaches and what a reader has to do, one line each. Then:

```
Gate N: PASS | FAIL
Commands: each one with its result
Figma: what was written, the read-back list, any difference found and not applied
Tokens: every changed name, old and new, in both themes
Screens: route, width and theme, share of pixels moved, what moved
Measured: each part against its target (Phases 2, 3, 4)
Proposed: any string, prop, icon or component this prompt didn't name
Findings: problems and fixes, and what's left open
For CJ: none, or the question with options and your pick
```

## Status

| Phase | State | Pull request |
|---|---|---|
| 0 Baseline | Done 2026-12-31, read only | None |
| 1 Type | In review | [#351](https://github.com/christophermunafo25/SocialPaint-Graphic-Generator/pull/351) |
| 2 Shapes | In review | [#354](https://github.com/christophermunafo25/SocialPaint-Graphic-Generator/pull/354) |
| 3 Shell, top bar and sidebar | In review | [#356](https://github.com/christophermunafo25/SocialPaint-Graphic-Generator/pull/356) |
| 4 Library | | |
| 5 The other pages | | |
| 6 Phones and tablets | | |
| 7 Sweep and docs | | |
