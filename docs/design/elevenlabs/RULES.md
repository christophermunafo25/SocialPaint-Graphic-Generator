# ElevenLabs: rules for every phase

Every phase in this folder follows these rules. They are `docs/design/new-brand/RULES.md` with the ElevenLabs file's changes applied, and they stand alone: a phase reads this file, not the earlier one. Where a rule here and the Figma file disagree, the file wins and the pull request records the exception. Where a rule here and a comment in a stylesheet disagree, this file wins.

Phase E1 points `CLAUDE.md` at this file.

## 1. Sources of truth

- **Figma file "Master UX-UI New Brand Eleven Labs Inspired"** (`dQ8bQq3V7Bue5pvFrI2g9X`) is the visual and behavioral spec. Foundations is `4012:1192`, the Components index `4012:1193` with one page per type after it, Product components `4012:1194`, Patterns `4012:1195`, Docs `4012:1196`, and each area has its own page (`PLAN.md`, Screen map). The file `1dYWgFH2V8i9Jez2ylI3ky` is retired as a source. Component node ids are the same in both files and screen ids are not, so always pass the new key.
- **Tokens** come from the file's Primitives, Color and Scale collections through `design/tokens/master.tokens.json` and the generated `src/styles/tokens.css`. Never edit either by hand. A value the file lacks is added in Figma first, exported and regenerated.
- Read frames and components by node id (`get_design_context`, `get_screenshot`, `get_variable_defs`). Frames are 1440 wide. Compare against the file, not against memory.
- Every component board draws its variants in a Light panel and a Dark panel above the main component. Both are the spec, and so is each Pattern's Dark panel.

## 2. Multi-tenant

- The frames show sample content: workspace names, people, templates, brand colors, logos, numbers and chart data. Build the interface and leave the content to each account.
- Never seed SocialPaint's brand (colors, fonts, logos, templates, copy or imagery) into an account. New accounts start the way they start today.
- Tenant brand kits style the graphics members make. They never restyle the platform chrome, and the chrome reads only `tokens.css`. The one exception is a public link's own page: its admin can set the page color, the color behind the graphic and the primary button's color on each link, and the page's theme follows the page color (migration 0053, CJ, 2026-12-08).
- Shared platform art (the Brand Studio covers, the size covers, the sign-in panel art) is the same in every account and is committed as static assets.
- Interface labels in the frames are copy to use. Anything that names or counts tenant data is sample data.
- The artboard, a preview and an export are a tenant's graphic. They are never themed and never read a platform token.

## 3. Tokens

- Components read semantic tokens from the Color collection: `--surface-*` (page, raised, sunken, field, card, shell, stage, soft, inverse, overlay, scrim, skeleton), `--text-*` (`--text-item` for nav, menu, layer and form rows at rest, CJ, 2026-11-25), `--border-*` (subtle, strong, field, field-hover, raised, control, focus), `--action-*`, `--state-*`, `--control-*`, `--status-*`, `--feedback-*`, `--editor-selection`, `--plate-dark`, `--plate-light` and `--logo-ink`, the `--accent-*`, `--deep-*`, `--tint-*` and `--wash-*` families, `--shadow-*`, `--bevel-*` and `--glow-accent`. From Scale they read `--space-*`, `--radius-*`, `--size-control-*`, `--size-icon-*`, `--stroke-*`, `--focus-offset`, `--layout-shell-inset` and `--motion-*`. Add the elevation composites and the text style classes and that is everything.
- Never read a primitive (`--gray-900`, `--neutral-0`, `--green-slime`, `--alpha-ink-45`) in a component, and never write a raw color. The `--neutral-*` primitives exist for template content only. A public link's page colors are the one raw color in the chrome: `pageLook.ts` writes them, with the black or white ink that reads on each, as custom properties on the page (CJ, 2026-12-08).
- New code never reads a name from the earlier systems. `BRIDGE.md` and `docs/design/new-brand/BRIDGE.md` list them. Phase E9 deleted `legacy-bridge.css` (2026-11-23), so no bridged name exists any more.
- `npm run tokens:check` fails if any stylesheet declares a token-owned name at theme level. Override a token inside a component selector only when a frame shows that component on a different surface.
- In Light the page is gray/100 (#F5F5F5), the Brand Templates Options frame's canvas, and `--surface-stage` one step under it at gray/150, so the stage still reads on it (CJ, 2026-11-30; from 2026-11-25 they were gray/50 and gray/100). Cards, panels, fields, menus and the composer stay white so they lift off it. Light's states are translucent black: `--state-hover`, `--action-neutral-hover` and `--action-disabled` are 4%, `--state-selected` and `--action-neutral-pressed` 6%, and `--state-pressed` 9%. They darken whatever they sit on by one step, so on white they are the solids they were and on the gray page they still show (CJ, 2026-11-30). The sidebar's `--surface-shell` is lighter than the page it floats over: white in Light, gray/890 in Dark (CJ, 2026-11-30; from 2026-11-25 it shared the page's gray). Dark keeps its values. The composer's two shadow colors, `--shadow-composer-near` (black 5%) and `--shadow-composer-far` (the primitive black 3%), are transparent in Dark (CJ, 2026-11-25).
- Themes are `[data-theme="light"]` and `[data-theme="dark"]` on `<html>`. A nested `[data-theme]` recomputes every token and composite, which is how the sign-in gate and onboarding stay Light. Logo plates do not need a nested theme any more: `--plate-dark` and `--plate-light` are the same in both themes.

## 4. Corners, spacing, sizes and elevation

Radius is a step, and each component names its step. Do not pick a step by nearest value to an old radius.

| Token | Value | Use |
|---|---|---|
| `--radius-xs` | 6 | Checkboxes and the smallest marks, the Upload thumbnail |
| `--radius-sm` | 8 | Buttons, Ghost and Outline icon buttons, inputs, selects, search, nav and menu items, table rows, builder rows, the Medium Search Field, and every preview or well set 8 inside a 16 card: the template card's preview, the builder card's well, the Recent and History wells, Brand Studio's covers, swatches, plates and the Fonts and Type styles lists' Add slot, so nested corners stay concentric (CJ, 2026-11-25) |
| `--radius-md` | 8 | Wells and thumbnails inside a card, tooltips, alerts, Upload. The same curve as `--radius-sm`: radii follow nesting (CJ, 2026-11-25; it was 10) |
| `--radius-lg` | 12 | Menus, popovers, toasts and message bubbles, and previews that sit in no card: the size covers and their plates, the Publish preview, the Details stage and the builder's tools column. Card previews moved to `--radius-sm` (CJ, 2026-11-25) |
| `--radius-xl` | 16 | Cards, dialogs, metrics, panels, the preview stage |
| `--radius-full` | 999 | Filled icon buttons, Send, avatars, switches, the stepper capsule |
| `--radius-chip` | 8 | Chips, badges, the Large Search Field. Platform Chips are on `--radius-sm` (CJ, 2026-11-25; it was 10) |
| `--radius-tile` | 8 | Icon tiles in option tiles. Platform Chips have no logo tile (CJ, 2026-11-25) |
| `--radius-tag` | 8 | Tags (CJ, 2026-11-25; it was 6) |
| `--radius-composer` | 27 | The chat composer, so one line reads as a pill |
| `--radius-shell` | 16 | The sidebar's right corners, at the card radius. It runs flush to the window's top, left and bottom (CJ, 2026-11-30; it was 0) |

Spacing is named by value: `--space-2`, `-4`, `-6`, `-8`, `-12`, `-16`, `-20`, `-24`, `-32`, `-40`, `-48`, `-64`, `-96`. A gap the frames draw off this scale is kept as drawn and noted in the pull request.

Controls share four heights: `--size-control-xs` 24 (badges, tags), `--size-control-sm` 28, `--size-control-md` 36 and `--size-control-lg` 44. Every filter bar is 36: Platform Chips and the Medium Search Field are `--size-control-md` with their hairline edge inside, like every other toolbar, with no exception (CJ, 2026-11-25). Give a control its height from the token and center its content. Never build a control's height from padding around its label.

A text-only Ghost button at the end of a header row, View all on a library shelf and on Generate's Recent, takes a negative inline margin equal to its padding, so its label lines up with the content edge and its hit area keeps its size. A shelf's header row keeps its 8 inset at the start only, over the cards' previews, so its View all reaches the edge too (CJ, 2026-11-25).

Raised surfaces are flat. A card, panel or metric draws its edge with a `--border-raised` hairline. The sidebar floats instead: it draws no hairline, rounds its right corners on `--radius-shell` and sits on `--elevation-card`, the frame's one Card Elevation, a layer above Main so its shadow falls over Main's edge (CJ, 2026-11-30). The composer keeps its hairline and also lifts in Light on `--elevation-composer`, transparent in Dark (CJ, 2026-11-25). Cards on `--surface-card` (the template, builder template, recent and history cards, and Brand Studio's cards) are the exception, and the one resting surface with a shadow: white in Light, with a `--stroke-thin` edge in `--border-card` (CJ, 2026-11-24) and `--elevation-card`, the frame's Card Elevation, 2 2 10 1 at black 7% (CJ, 2026-11-30; it sat under the bottom edge from 2026-11-24). Every other shadow is for something that floats.

| Composite | Figma style | Use |
|---|---|---|
| `--elevation-1-raised` | Elevation/1 Raised, every layer transparent | Kept so raised components keep one rule. It draws nothing |
| `--elevation-card` | Elevation/Card, 2 2 10 1 `--shadow-card` (black 7% in Light, 30% in Dark) | Cards on `--surface-card`, under their thin `--border-card` edge, and the sidebar: the frame's Card Elevation (CJ, 2026-11-30) |
| `--elevation-composer` | Elevation/Composer, 0 1 6 -1 `--shadow-composer-near` and 0 6 88 2 `--shadow-composer-far` | The chat composer in Light, tuned to CJ's reference (CJ, 2026-11-25) |
| `--elevation-2-overlay` | Elevation/2 Overlay, 0 4 16 `--shadow-floating` | Menus, popovers, tooltips, toasts |
| `--elevation-3-floating` | Elevation/3 Floating, 0 8 32 `--shadow-floating` | Dialogs |
| `--elevation-thumb` | Elevation/Thumb, 0 1 3 `--shadow-thumb` | The switch thumb and the selected segment |
| `--glow-accent-shadow` | Glow/Accent, transparent | Nothing |

Grain/Coarse has no CSS equivalent and is not built.

### A shadow is never cut off

No menu, popover, toast, dialog or thumb loses part of its shadow to a container edge, and no focus ring is cut either.

- A container that does not scroll does not clip. An element may still clip its own content (an image crop inside rounded corners, a truncated line of text).
- A container that scrolls gets 12 of padding on every side it does not scroll toward, and a matching negative margin so nothing moves. The chip rail is the model: `overflow-x: auto; padding: 12px 0 12px 12px; margin: -12px 0 -12px -12px`.
- An edge fade covers the padded box.

## 5. Type

- Every text in chrome uses one of the twenty text style classes from `tokens.css`: `.t-title-display`, `.t-title-metric`, `.t-title-page`, `.t-title-section`, `.t-title-group`, `.t-title-card`, `.t-body-l`, `.t-body-m`, `.t-body-s`, `.t-label-l`, `.t-label-m`, `.t-label-s`, `.t-label-xs`, `.t-caption-m`, `.t-caption-s`, `.t-mono-display`, `.t-mono-m`, `.t-mono-s`, `.t-mono-eyebrow`, `.t-mono-code`. Title/Display is 40 now, down from 44.
- All twenty trim to cap height, so spacing is measured from the letters, the way the frames measure it, and a control's height comes from `--size-control-*` with its label centered.
- No inline font sizes, weights or tracking, and no Tailwind text-size utilities in chrome.
- An `<input>` and a `<textarea>` take no text style class. `primitives.css` sets their type from the style's variables.
- A trim needs a block, so put the class on the text's own element.
- Inter Regular sets reading text and Medium sets controls and titles (D19 in `docs/design-system/decisions.md`). Geist Mono Regular sets the mono styles. The text styles use six sizes, 12, 14, 16, 18, 24 and 40, and none is below 12 (CJ, 2026-11-25). Mono/Display (32) and Title/Display have no reader in the app. Body/S, Label/S and Caption/S match Body/M, Label/M and Caption/M, Title/Group matches Title/Card and Title/Page matches Title/Section; their classes keep their names.
- Chrome faces are self-hosted under private " Platform" names, so a tenant's font cannot collide with them.
- Text and icons use `--text-primary`, supporting text `--text-secondary`, and `--text-disabled` is for disabled controls only. Nav Items (the sidebar and the Settings rail), Menu Items and the builder's Layer and Form Rows rest on `--text-item`, icons included, and lift to `--text-primary` on hover and selected. Metadata, labels, placeholders, header titles and footer links stay on `--text-secondary` (CJ, 2026-11-25).

## 6. Interaction states

Each component's board is the spec for its states in both themes.

- **Hover and pressed** change color. Hover does nothing else, and pressed also shrinks a Button, Icon Button, Send Button, Chip or Platform Chip to 0.97 (`PROMPT.md` section 7.5). Each action has its own tokens (`--action-primary-hover` and `-pressed`, and the same for neutral, accent and danger). Rows, ghost controls, menu items and nav items use `--state-hover` and `--state-pressed`. Three exceptions are drawn and built as drawn: a Switch, Checkbox or Radio hovers with a `--state-pressed` halo 4 larger than the control; a field (Input, Select, Text Area, Upload) hovers by moving its hairline from `--border-field` to `--border-field-hover`; the builder's Element Tile lays `--state-hover` over its fill. A card you click as a whole grows to 1.01 on hover, with its edge unchanged, and a pointer press shrinks it to 0.98 (CJ, 2026-11-24 and 2026-11-25). Hover that only changes a color, an edge or a size shows only where the pointer can hover: on a touch screen a tap would leave it lit until the next tap elsewhere, so there pressed is the only feedback (Phones and touch, section 10).
- **Rest** for a field is `--surface-field` with a `--border-field` hairline. Nothing about a field's rest state is a filled gray any more.
- **Selected** is for things that stay chosen: `--state-selected` on rows, nav items, menu items and ghost icon buttons, `--action-neutral-pressed` on Filled and Outline icon buttons, `--state-selected` under `--text-primary` on a Chip or Platform Chip (CJ, 2026-11-25: solid ink stays for the one primary action per view), and `--control-thumb` with `--elevation-thumb` for a segment in its track. On, a switch, checkbox or radio is `--control-on` with `--control-on-mark`. Off, a checkbox or radio is `--surface-raised` with a `--border-control` edge.
- **Icons** in a Nav Item sit on `--text-item` at rest (CJ, 2026-11-25), and in an Outline icon button and the sidebar's Ghost icon buttons on `--text-secondary`, all lifting to `--text-primary` on hover and selected. Everywhere else an icon takes the color of the label beside it.
- **Open** menus count as selected for the control that opened them.
- **Disabled** controls take their own colors: `--action-disabled` under `--text-disabled`, with no hover. Never dim with opacity.
- **Focus** is the keyboard ring on `:focus-visible`: `var(--stroke-focus)` of `--border-focus`, `var(--focus-offset)` outside the element, on every interactive control, text fields included.
- **Error**: a destructive action is `--action-danger` under `--action-on-danger`. Error text is `--feedback-error-text`, a field's error edge is `--feedback-error`, an alert's ground is `--feedback-error-surface`. Warning has the same three roles. A load that fails shows the error state in the Empty state's layout, centered, 20 apart with 32 around: its title in Label/M on `--feedback-error-text`, the detail in Body/M on `--text-primary`, then Try again (mobile pass, 2026-11-30).
- **Loading** keeps its shape. Lists and cards load as skeletons on `--surface-skeleton`, pulsing on `--motion-duration-pulse`. A busy button shows its spinner only once the wait passes 400 ms, and an upload that runs past 400 ms pulses its tile.
- **Motion** is for things that open, close or move, with reduced motion setting durations to zero. Hover never animates beyond the color change. Every duration and curve is a motion token. A press, a check and an icon swap follow the pointer and land at once from the keyboard, a toast, a result, an upload and new numbers play for everyone, and nothing animates on first paint. An arrow only ever fades.
- **The liquid selection.** A Segmented Control's thumb travels to a new choice with a drop trailing it when the pointer picks it (`PROMPT.md` section 7). The keyboard, reduced motion, first paint and a resize place it at once.
- **The microinteractions.** The Toast eases in and waits while the pointer or focus is on it, icons swap with a drawn check, the checkbox mark draws in, controls shrink while pressed, results and uploads develop in, and Insights numbers roll (`PROMPT.md` sections 7.2 to 7.7, `reference/microinteractions.html`).
- **The template card** steps through its variations on hover and keyboard focus, its size line naming the one showing in place of the count. No variation tag is drawn over the preview, and the card has no go arrow (CJ, 2026-11-25). With reduced motion on it shows its first variation only.

## 7. Brand color in chrome

The interface is gray. The primary action is ink (`--action-primary` under `--action-on-primary`), and Send is the same (`--action-accent`). Use one Primary button per view. Brand color appears only where a frame draws it, through the semantic token that frame uses: the Positive and Active badges (`--status-*`), the logo, chart series, the Brand Studio covers. It never carries meaning on its own. On Insights a change badge is Neutral whatever its metric, and the color that ties a headline number to its chart is the series' own: an 8 dot before the Metric's label for Exports, Opens and Posted, and none for Active members (CJ, 2026-11-25). Error red, warning amber and the editor's selection blue are functional signals and keep their meaning.

## 8. Icons and hit areas

- Use the icon the component uses. The set is the 62 lucide icons on the Icons board, each at 16 and 18, and lucide `SquarePen`, Generate's area icon in place of Sparkles, which the board does not draw yet (CJ, 2026-11-25). Controls use `--size-icon-sm` and navigation uses `--size-icon-md`. The Search Field keeps its 20 glyph, and its clear is a Small Ghost Icon Button with `Icon/x`.
- A hit area is at least 24 by 24 even when its glyph is smaller, and 44 where touch reaches the mobile bar and its drawer (Phones and touch, section 10).
- Every icon-only control has an accessible name.

## 9. Copy

- Sentence case. Second person. No exclamation points. No em dashes.
- No "it's not X, it's Y" constructions, no three-part rhetorical lists and no runs of sentences that open the same way.
- Never "ship" or "shipped". No testimonials or quotes from invented people. No bracketed placeholders.
- No helper copy. Nothing in the interface explains how the interface works. Page headers are a title alone, and Field's help text stays off. The public link page's two notes about saving on this device are one status line by Download PNG, "Saved on this device", shown while the visitor's entries are kept there (CJ, 2026-11-25).
- Fields show an error when the value is invalid or a required value is missing. A label row may carry "Optional" or a text action.
- "Variations", never "looks", in every string the interface shows. The variations bar reads Variation 1, Variation 2 and Variation 3.
- Terms of Service and Privacy Policy sit at the bottom of every page.
- Strings the frames do not show are proposed copy: list them in the pull request for CJ to confirm.

## 10. Structure

Measured from the frames at 1440. Fixed sizes stay fixed and everything marked "fills" takes what is left. Below desktop width, today's behavior on the new tokens. The Layout board on Foundations (`6216:488`) draws the shell to scale, and `PROMPT.md` section 4 lists its measures.

### The app frame

| Part | Measure |
|---|---|
| Viewport | No padding. `--layout-shell-inset` is 0, so the sidebar and Main meet the window and each other. At 1024 and wider the document does not scroll, Main does |
| Sidebar | 280 wide (CJ, 2026-11-30; it was 300), 76 collapsed, full height, on `--surface-shell`, lighter than the page: white in Light, gray/890 in Dark. It floats on `--elevation-card` with its right corners on `--radius-shell` (16) and no hairline (CJ, 2026-11-30). 20 padding, 24 between its groups. The Logo in a 28 header beside the theme toggle and a collapse button, 8 apart. Collapsed, the lockup's mark above Expand. Nav Items 36 tall, 4 apart. The account row at the bottom with a settings button. The theme toggle, Collapse, Expand and Settings are Ghost Small icon buttons (CJ, 2026-11-25) |
| Main | Fills, on `--surface-page`, gray/100 in Light (CJ, 2026-11-30; off-white from 2026-11-25) |
| Page header | 64 tall, with no hairline under it (CJ, 2026-11-25). A 36 row centered in it, 32 at the sides. The area's icon at 18 on `--text-secondary`, then the page name in Label/M on `--text-secondary` (a top-level page) or the Breadcrumb (one level down). Actions on the right 8 apart |
| Content | 24 at the top, 32 at the sides. Sections 32 apart. The header row, the content and the footer links scroll together inside Main, and nothing sticks (CJ, 2026-11-16), except the fill page's footer below 1024, which CJ kept from the mobile pass (2026-11-30; Phones and touch) |
| Footer Links | Centered at the bottom of the content on every page, 16 above Main's foot. A page that scrolls its own region and sets its own links keeps the same 16 under its content (CJ, 2026-11-18). The frames draw none, and decision 14 keeps them |

A dialog's close button sits in its top right corner.

### Areas

Each area keeps the new-brand structure (`docs/design/new-brand/RULES.md` section 10) except where its frames now draw something else. These are the differences known when this kit was made. Read the frames for everything else.

| Area | What changed |
|---|---|
| Brand Templates | The filter bar is 36: the Medium Search Field, then Platform Chips 8 apart, each a 16 mark and its label with no tile (CJ, 2026-11-25). The chips keep their container, `--action-neutral` with a `--border-strong` hairline, and draw no chevron, since they open no menu (CJ, 2026-11-26). Template cards are on `--surface-card` with the thin card edge and `--elevation-card`, 8 padding, the preview inset on `--radius-sm` (CJ, 2026-11-25) under a `--border-subtle` hairline ring, then the name over the size line, with no go arrow (CJ, 2026-11-25). Browsing, a library whose every shelf fits in one row shows one grid instead: the Template Builder list's grid in shelf order, with no shelf headers. The shelves return once one overflows (CJ, 2026-11-25). The grid's cards draw their previews in the builder list's square well, the template fitted 12 in, so mixed shapes keep even rows. While the library is empty it shows no search; an admin gets one primary button, Open Template Builder, and a member gets "No templates yet" (CJ, 2026-11-25) |
| Fill page | The preview stage on `--surface-stage` at `--radius-xl` with 40 padding. The Details panel is 380 on `--surface-raised` with a `--border-raised` hairline, 20 padding, the Variation picker first, fields 24 apart with each label 12 above its control, Download PNG pinned to the bottom, drawn as the enabled primary in every state but exporting, when it is `aria-disabled`. Pressed before a required value is in, it shows the field's error and takes the person there (CJ, 2026-11-25). Caption carries one copy control, Copy in its label row, here and on the public link, while the template chat's generated caption keeps its button in the field too (CJ, 2026-11-25). The public link page opens with whose page it is: the workspace's primary logo 24 tall on the plate its tag asks for (the page's own for a logo tagged for both surfaces), or the workspace's name in Label/M, on a 40 row 24 over the form (CJ, 2026-11-25). Each link can head its page with another of the workspace's logos, the name, or nothing, and can add a heading in Title/Page and a message in Body/L, 12 apart and 32 over the form (CJ, 2026-12-08). Customize page edits that page where it stands, full screen under a 64 bar with the title, Cancel and Save page: the words are typed in their own styles, the logo opens its choices, and the page, the stage and Download PNG each open their color, while the form stays as visitors first see it and takes no input (CJ, 2026-12-09). Below 1024 its color editors still open by the part they color, so Download PNG stays in view while its color is chosen |
| Generate | Start has a header row with the Generate title, and its column is one 720 column. The composer is one line on `--radius-composer` between the plus and Send, with the stepper beside Send, and attachments and details stack above the line. Recent cards are on `--surface-card` with the thin card edge and `--elevation-card`. A History card with no draft to show, because its chat made none or the draft's template is gone, shows Generate's area icon at 18 on `--text-secondary` in its well (CJ, 2026-11-25). The Result Card's stage is `--surface-stage` |
| Template Builder | The editor's bar is the 64 header row now, with no hairline under it (CJ, 2026-11-25), with the breadcrumb, the save status, the mode switch and Publish, where the earlier editor drew its own 44 bar. Rail and inspector are flat panels with `--border-raised` edges. The stage is `--surface-stage`, with the variations bar floating under its top edge. The inspector is 320. Its sections are headed in Mono/Eyebrow, and every field label under them is Label/XS on `--text-secondary`, a switch's name included. A field whose label would repeat its section's heading takes none, so the canvas's Size section holds its size picker alone (CJ, 2026-11-25). In the list, a card shows a status Badge only for Draft (CJ, 2026-11-25) |
| Brand Studio | Logo plates read `--plate-dark` and `--plate-light`. The progress strip, the section cards and the color, logo, image and import cards take the thin card edge and `--elevation-card` |
| Settings and Insights | Settings Cards and Metrics are flat with `--border-raised` edges |
| Sign in and Create account | Light only. Fields rest on `--surface-field` with a hairline |

### Phones and touch

The frames are measured at 1440. The mobile pass CJ asked for (2026-11-30) refines today's narrow layouts on the same tokens without redrawing them.

| Part | What changed |
|---|---|
| Hover | Hover that only changes a color, an edge or a size sits in `@media (hover: hover)`: the primitives' fills, tints, fields, switches, checks, tabs, table rows, breadcrumb and footer links and the variation tile's ring, the links and quiet actions on sign-in, Insights, Settings and Brand Studio, the color swatch's 1.12 and the menu button's nudge. Hover that reveals a control (a swatch's veil, a remove button, the pencil, the preview's Edit) stays, since on a touch screen the tap is the way to it, and so does the Template Builder's, a desktop tool. A `[data-demo-state]` still shows hover on the component sheets, and a clickable card's 1.01 was already for a fine pointer only |
| Mobile bar and drawer | Below 1024 the home lockup (18 tall) and the theme toggle, the drawer's Nav Items and the account row's Settings are 44, the floor the menu button keeps. Glyphs keep their size and the rows stay 4 apart |
| Fill page and public link | Below 1024, where the Details panel stacks under the stage, its footer sticks to the foot of the screen while the panel is on it and rests in place past the panel's end, the one thing in a page that sticks (CJ, 2026-11-30). It spans the panel's edges on `--surface-raised`, with a `--border-raised` edge continuing the panel's and 12 over the buttons, and sits above the local backend's banner. A focused field keeps clear of it (`scroll-padding-bottom`), and the export toast rises over it, keeping at least its 32. From 1024, where the app frame stacks the fill page in its own scrolling column (the sidebar open, up to about 1107), the footer does not stick |
| Option tiles | Under 480 a grid of option tiles is one column, so onboarding's role and first-up labels keep their room. Onboarding's starters are two across, and a long starter name ends in an ellipsis at every width, as a template card's title does |
| Color cards | Under 480, and from a sixth item at any width, the color cards on onboarding's Your brand step wrap into a grid of equal cells, each at least as wide as the widest hex (8ch of Caption/M with tabular figures) plus the card's padding, with the add tile in the next cell. A hex always shows in full on one line |
| Font cards | Under 480 the two font cards on onboarding's Your brand step stack, one to a row, so each picker keeps room for the family's name. A name longer than the picker still ends in an ellipsis |
| Settings People | Under 480 a member row takes two lines: the avatar, the name over the email and the row menu, then the role select under the name, reaching the menu's edge. The name and the email each hold one line and end in an ellipsis at every width |

## 11. What no phase touches

- `SchemaRenderer`, `renderSchemaBlob`, `exportSchemaPng` and `canvasGesture.ts`, beyond class names on the chrome around them.
- `TemplateSchema`, `TemplateField`, `LayoutGroup`, `BrandKit` and every table column. If a frame needs data the types cannot carry, build everything else and propose the exact shape in the pull request.
- Tenant data, starter templates' content and anything a new account is seeded with.
- `docs/brand-system/` and the work it has in flight. Where a frame and that program disagree, list the difference in the pull request.
- Data names: when a component takes the word "variation" (`VariationTile`), data types and columns keep their names.
- The "Chat box options" frame (`6023:4409`).
- Anything outside the phase you are in. Report it instead.

Migrations stay additive, and Edge Function mirrors stay byte-identical to their twins.

## 12. How every phase works

1. Read `PLAN.md`, this file, `BRIDGE.md` and the phase prompt in full, then build. CJ dropped plan mode and the recon gates for this program (2026-11-17), so no phase stops for a plan or for answers. Take the recommended answer to each open question a phase lists and record it in the pull request.
2. Capture the baseline: `npm run shots -- capture .shots/before`, and `npm run shots -- props .shots/props-before.json` when the phase claims values stay put.
3. Work in steps. Run `npm run verify` and commit after each one, with a message that names the phase and step. Never start a step on a red build.
4. The gate: `npm run verify` and `npm run build` pass, the screenshot comparison shows only the expected changes, the changed screens match their frames in Light and in Dark, no shadow or focus ring is cut off, and a keyboard pass finds the ring on every control.
5. Run the `phase-reviewer` subagent before opening the pull request, and the `fidelity-checker` subagent when the phase touches anything near rendering, export, import or template types.
6. One pull request into `main` per phase, listing what changed, the screenshot report, the answer taken to each open question, every exception to the frames or these rules, and any proposed copy.
7. If something turns out to be impossible or wrong once you are in the code, build the closest thing the frames allow and explain the conflict in the pull request instead of improvising a different design. Stop and ask only before something that cannot be undone.

## 13. Known open items

- Field edges read 1.23:1 in Light (`--border-field` on white) and 1.38:1 in Dark. WCAG 1.4.11 asks 3:1 for the boundary that identifies a control. Every field has a visible label above it, so the ElevenLabs look is kept, and raising the edge is CJ's call.
- White on `--action-danger` read 3.80:1 on red 600. Since 2026-11-24 the fill is red 700 and reads 5.55:1 (hover red 800; pressed red 950 in Light, red 800 in Dark).
- Disabled text reads 2.52:1 in Light and 3.72:1 in Dark. Disabled controls are exempt.
- `--text-secondary` reads 4.89:1 on the gray/100 page, 4.63:1 on `--surface-stage` and `--surface-sunken`, and 5.33:1 on cards in Light, and 7.85:1 on the page in Dark (CJ, 2026-11-30). Over the page, a translucent `--state-selected` row reads 4.28:1 under `--text-secondary` and 4.46:1 under `--feedback-error-text`, so a selected row on the page lifts its text to `--text-primary` (15.40:1), as every selected row does. `--text-item` reads 12.63:1 on the white shell and 11.59:1 on the `--state-hover` row in Light (CJ, 2026-11-30), and 12.64:1 on the shell in Dark. Primary buttons read 19.17:1 in Light and 18.36:1 in Dark.
- The Insights digest draws `--surface-scrim` at its full 50% over its art, where the frame draws 35%. White text there measured 4.56:1 at its lightest spot at 2x, in both themes (CJ, 2026-11-25).
