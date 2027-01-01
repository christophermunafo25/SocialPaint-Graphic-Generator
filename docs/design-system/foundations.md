# Foundations

What each foundation means, the tokens that carry it, how to use them, and the limits every decision keeps. Token names are Figma names; the CSS name swaps each slash for a dash. Values and the reason behind each token are in `design/tokens/library/library.tokens.json` (its `description` fields are the Figma descriptions word for word).

## 1. Color

**Meaning.** The interface is neutral gray so a tenant's templates carry the color. Brand color is for data marks, the logo mark and template content. Floating layers that hold actions (menus, tooltips, toasts) are dark in both themes, so they read as one layer above the page.

**Roles**

| Role | Tokens | Use |
|---|---|---|
| Shell and page | `surface/shell`, `surface/page` | `surface/page` is the app's canvas: the Sidebar sits straight on it, and it shows round the page's panel (D54). `surface/shell` is that panel: the page, its top bar and its rails. In Dark the canvas is the darkest surface and the panel is lighter. Nothing inside the panel is a gray page background |
| Raised | `surface/raised`, `surface/card` | Panels and top bars on `surface/raised`; cards on `surface/card`. Pop-ups, dialogs, menus and Sheets are glass (section 5, J48) |
| Insets | `surface/sunken`, `surface/soft`, `surface/stage` | Type tiles and wells inside a raised surface; icon tiles, tracks and element tiles; the stage behind a template preview and the editor canvas |
| Fields | `field/fill`, `field/fill-hover`, `surface/field` | Inputs, text areas and search are filled (`field/fill`) with no border at rest. The Public link page's form is the exception, outlined as a Select is (D53). `surface/field` is the outlined Stepper and the Composer |
| Selects | `select/fill`, `select/border`, `select/border-hover` | Selects are outlined. In Dark the fill is transparent so only the border shows |
| Segmented controls | `segment/track`, `segment/thumb`, `segment/thumb-border`, `segment/hover` | The track is the field color in both themes; the selected segment is a raised thumb |
| Inverse and overlays | `surface/inverse`, `surface/overlay`, `surface/scrim`, `surface/backdrop`, `surface/skeleton` | Ink fills; tags on photos; the dim over a photo where controls sit on it; the light dim behind a dialog or Sheet (J48); skeletons |
| Text | `text/primary`, `text/secondary`, `text/tertiary`, `text/item`, `text/field-label`, `text/disabled`, `text/inverse`, `text/on-color` | Default text; supporting text and meta; the quietest meta, drawn in five components and held back in code until Q9 is answered; nav, menu and layer rows at rest; the 8px rail field labels; disabled; on ink; on fills that stay dark |
| Icons | `icon/default`, `icon/active`, `icon/disabled` | At rest; on hover, press, focus and selection; disabled |
| Edges | `border/subtle`, `border/raised`, `border/strong`, `border/card`, `border/card-hover`, `border/control`, `border/field`, `border/field-hover`, `border/focus`, `focus/ring` | Dividers; cards, thumbnails and panels; neutral buttons and chips; marks inside a card; a whole-card link on hover; off checkboxes, radios and toggles; outlined fields (Stepper, Composer) and their hover; the focus ring |
| Actions | `action/primary`, `action/neutral`, `action/accent`, `action/danger`, `action/disabled`, each with `-hover` and `-pressed`, and the `action/on-*` labels | The one Primary button; Secondary buttons; the Send button; Danger buttons; disabled controls |
| States | `state/hover`, `state/selected`, `state/pressed` | Rows, ghost buttons, nav items, chips and options. Selected is `state/selected` under `text/primary`, never a brand tint |
| Controls | `control/track`, `control/thumb`, `control/on`, `control/on-mark` | Toggle tracks and progress tracks; the toggle knob; on toggles and checked boxes; their marks |
| Menus | `menu/surface`, `menu/text`, `menu/text-secondary`, `menu/text-disabled`, `menu/hover`, `menu/border`, `menu/danger-text` | Menus, open Selects, the Composer menu, Tooltips and Toasts. Dark in both themes |
| Status and feedback | `status/positive-*`, `status/active-*`, `status/neutral-surface`, `feedback/error*`, `feedback/warning*` | Badges that name a state; errors; warnings |
| Canvas | `editor/selection` | Selection outlines, handles and labels in the editor |
| Logo | `logo/mark`, `logo/ink`, `plate/dark`, `plate/light` | The Slime mark; the wordmark; logo proof grounds that keep one color in both themes |
| Brand families | `accent/*`, `deep/*`, `tint/*`, `wash/*` for green, blue, pink, warm and purple | Chart bars and trend lines, setup progress, and template content |
| Shadows | `shadow/floating`, `shadow/thumb`, `shadow/card`, `shadow/card-hover`, `shadow/composer-near`, `shadow/composer-far` | Only inside effect styles (section 5) |

**Usage rules**

- Chrome reads gray tokens only. A brand family token in chrome is limited to data marks (Bar, Chart card, Stat card sparkline), the Setup banner and the logo.
- One `action/primary` per view. Every other button is Secondary (`action/neutral` with `border/strong`) or Ghost.
- Selected is `state/selected` under `text/primary`. Never mark selection with a brand color or a colored stripe.
- Errors use `feedback/error*` and warnings `feedback/warning*`, always with an icon and words, never color alone.
- Cards are solid with the glass shadows: `surface/card` with `Elevation/Card` and its edge, a `border/raised` border 0.5 at the top and bottom and 1 at the sides (J49; CJ, 2026-12-14). Cards that show a graphic hold it inside their 8 padding at `radius/xl` with no shadow, the copy under it inside the card (J50); tiles inside cards stay flat.
- **Dark mode: fields are lighter than the surface they sit on** (CJ, 2026-12-11, D24). `field/fill` is `gray/850` on a `gray/890` shell and `gray/880` raised surfaces; `surface/field` and `segment/track` follow. In Light, fields are a step darker than white (`gray/100`), so a field always sits on `surface/shell`, `surface/card` or `surface/raised`, never on `surface/page`, where it would vanish.
- **Dark mode: outlined controls keep only their border** (Select, Secondary chips). Their fill is transparent or the surface itself.
- **Tooltips and Toasts are dark in both themes** (J16) on `menu/*`. Everything else that pops up is floating glass on `text/*` and `state/hover`: Menu, the Composer menu, Pop-up and the editor's settings pop-ups, Modal and every dialog, and the phone Sheet (J40, J48).
- No hex values in TSX, and no primitive read by a component. A color without a token is a gap to flag.
- Template content is the admin's to color. In the editor the fill picker takes any color, with the brand's colors as suggestions, and no rule limits the choice (D14, D18). These rules govern chrome only.

**Contrast** (WCAG 2.2 AA, measured on the token values; text needs 4.5, large text and UI marks 3)

| Pair | Light | Dark |
|---|---|---|
| `text/primary` on `surface/shell` | 19.2 | 17.9 |
| `text/secondary` on `surface/shell` | 5.3 | 7.4 |
| `text/secondary` on `surface/page` | 4.9 | 7.9 |
| `text/item` on `surface/page` under `state/hover`, `state/selected` or `state/pressed` | 9.5 | 10.2 |
| `text/secondary` on `field/fill` | 4.9 | 6.5 |
| `text/field-label` on `surface/shell` | 5.3 | 7.4 |
| `text/tertiary` on `surface/shell` | 3.3 | 5.6 |
| `text/item` on `surface/shell` | 12.6 | 12.6 |
| `menu/text` on `menu/surface` | 16.5 | 16.5 |
| `menu/text-secondary` on `menu/surface` | 6.7 | 6.7 |
| `menu/danger-text` on `menu/surface` | 7.8 | 7.8 |
| `action/on-primary` on `action/primary` | 19.2 | 18.4 |
| `action/on-danger` on `action/danger` | 5.5 | 5.5 |
| `feedback/error-text` on `feedback/error-surface` | 4.8 | 7.8 |
| `feedback/warning-text` on `feedback/warning-surface` | 5.8 | 9.7 |
| `status/positive-text` on `status/positive-surface` | 9.1 | 11.5 |
| `status/active-text` on `status/active-surface` | 10.6 | 11.5 |
| `border/control` on `surface/shell` | 3.2 | 4.5 |

On `surface/page`, `text/secondary` doesn't stay over a state fill, where Light falls to between 4.0 and 4.5. What is hovered, pressed or selected there takes `text/primary`, and a second line under it takes `text/item` (J87).

Recorded exceptions: `text/tertiary` is 3.3 in Light, below 4.5. The library draws it on the Chart card axes, the Type style row metrics, the Member row, the Form field row and the Form panel count. Until CJ answers Q9, code reads `text/secondary` in those places (principle 1 wins), and the token stays as exported so the answer is one alias change in Figma. `text/disabled` (2.5) and `menu/text-disabled` (4.4) mark disabled controls, which WCAG exempts. `editor/selection` is 3.0 on white and 2.6 on the stage (J4). The logo mark is exempt as a logotype. Fields are told apart from their surface by shape and position, not by fill contrast (1.1 to 1.2), the way Figma draws them; every field has a visible label and a 1px `focus/ring` when focused. The library's Motion & access page draws this table.

## 2. Typography

**Meaning.** Two families (D56). Inter Tight sets everything you read or press, in Regular, Medium and SemiBold. Buvera Regular, in capitals, sets the labels that name a group or give a count. Titles of 28 and up are SemiBold, smaller titles and controls are Medium, and body text is 13 Regular. Every text style is trimmed to cap height, so the gap between two text boxes is the gap you see.

| Style | Size / line | Weight | Tracking | Use | Class |
|---|---|---|---|---|---|
| Title/Display | 32 / 37 | SemiBold | -1.5% | The one hero line on a page (Generate's question) | `.t-title-display` |
| Title/Metric | 32 / 37 | SemiBold | -1.5% | Headline numbers in Stat cards and Metrics, tabular | `.t-title-metric` |
| Title/Page | 28 / 32 | SemiBold | -1% | The phone header on a root (28 since D42), and the one title on a page outside the shell: sign in, connecting an app, onboarding, a public link that has ended. No page inside the shell has a big title (D55) | `.t-title-page` |
| Title/Section | 18 / 22 | Medium | -0.25% | A section title inside a long page | `.t-title-section` |
| Title/Group | 16 / 20 | Medium | -0.25% | Group titles; Section heading on long pages | `.t-title-group` |
| Title/Card | 14 / 18 | Medium | 0 | Card, Settings card and dialog titles | `.t-title-card` |
| Label/L | 14 / 18 | Medium | 0 | Section heading titles and emphasized row labels | `.t-label-l` |
| Body/L | 14 / 21 | Regular | 0 | Lead paragraphs: a Modal body, composer text | `.t-body-l` |
| Body/M | 13 / 20 | Regular | 0 | Default body text, field values, menu items | `.t-body-m` |
| Body/S | 12 / 18 | Regular | 0 | Meta lines, footer links in the panel, secondary row text | `.t-body-s` |
| Label/M | 14 / 18 | Medium | 0 | Buttons, nav items, chips, tabs, segments, row names | `.t-label-m` |
| Label/S | 12 / 16 | Medium | 0 | Field labels in Default density, small buttons | `.t-label-s` |
| Label/XS | 11 / 14 | Medium | +1% | Small labels in sentence case. Nothing in the app reads it today | `.t-label-xs` |
| Label/XS caps | 11 / 14 | Medium, uppercase | +1% | Labels that state something: badges, tags, delta pills, avatar initials (J85) | `.t-label-xs-caps` |
| Label/Eyebrow | 11 / 13 | Buvera Regular, uppercase | +9% | Labels that name a group or give a count: nav and menu group labels, table headers, eyebrows, chip counts (J85) | `.t-label-eyebrow` |
| Caption/M | 11 / 16 | Regular | +1% | Captions, comparison text, keyboard hints | `.t-caption-m` |
| Caption/S | 11 / 14 | Regular | +1% | Chart axes, timestamps under thumbnails | `.t-caption-s` |
| Compact/Section | 11 / 16 | Medium | +1% | Rail section titles. Rails only | `.t-compact-section` |
| Compact/Row label | 11 / 16 | Regular | +1% | Rail row labels beside a toggle or action. Rails only | `.t-compact-row-label` |
| Compact/Field label | 8 / 12 | Medium | +1% | The label above a rail control, on `text/field-label`. Rails only | `.t-compact-field-label` |
| Compact/Value | 11 / 16 | Regular | +1% | Values inside rail inputs and selects. Rails only | `.t-compact-value` |
| Compact/Value strong | 11 / 16 | Medium | +1% | Emphasized rail values and suffixes (Hug, Fixed). Rails only | `.t-compact-value-strong` |
| Touch/Value | 16 / 24 | Regular | -0.25% | Values in Touch fields, Selects and text areas (section 12) | `.t-touch-value` |

**Rules**

- Letter spacing goes by size (D56): +1% at 8 and 11, 0 from 12 to 14, -0.25% at 16 and 18, -1% at 28 and -1.5% at 32. Label/Eyebrow is the one exception, at +9%. A new size takes its place on the scale, and graphics never take it: template artwork keeps its own tracking.
- Buvera is a commercial font and this repo is public, so its file is not in it. Until it goes in, Label/Eyebrow draws in Inter Tight capitals (`src/styles/socialpaint.css`).
- Body text is 13 (Body/M) and rail field labels are 8 (Compact/Field label); CJ kept both on 2026-12-11 (D22). Outside the rails nothing is smaller than 11.
- Numbers that line up or change (metrics, counts in tables, the Stepper) use tabular figures.
- Copy is sentence case everywhere, including labels, badges and table headers. Label/XS caps and Label/Eyebrow draw it in capitals.
- Compact styles are for the editor rails only (Inspector, Layers panel, Form panel, Pop-ups). A page never uses them.
- Template artwork, font specimens and brand previews use the tenant's fonts and are content, never a text style.

**Text never clips, anywhere** (CJ, 2026-12-11, D34). Trimming to cap height lets ascenders, descenders and accents draw outside the text box, so anything that clips at the box cuts them off.

- No glyph is ever cut: not by a frame, a container with `overflow: hidden`, a fixed height, a line clamp, a scroll area or a parent that is too narrow.
- Long text either wraps (titles, descriptions, captions, messages) or truncates on one line with an ellipsis and keeps its full text in a Tooltip (names in cards, rows, menus and tabs). Which one a component does is in its spec. Nothing truncates mid-glyph.
- In Figma, layout frames never clip content; only preview wells, image frames and device previews do, and no text sits at their edge. Figma turns Clip content on for every new frame, so turn it off on any frame that holds text. Library text never uses Truncate text or a maximum number of lines either: Figma cuts trimmed text at its own box when it truncates, so long-text behavior lives in the component's spec and in code.
- `scripts/design-system/figma-text-audit.js` checks every text layer (section 5 of `design-code.md`). It measures each text's glyphs outside any frame, because Figma's render bounds are already cut by the frames around them and hide the problem. On 2026-12-11 it found 270 placements of text cut by 141 layout frames and 15 truncating text layers; clip content and truncation were turned off on all of them, and it now finds none across 2,031 text layers.
- In code, text that truncates widens its clip box past the descenders with `padding-block: 0.3em; margin-block: -0.3em`, the pattern `primitives.css` already uses, and nothing else puts `overflow: hidden` on an element that holds text. Containers size to their content or scroll; they never cut text to keep a fixed height. Phase L1 adds a browser check that fails when any rendered glyph is cut (`design-code.md` section 5), and every phase runs it in both themes.

## 3. Spacing

**Scale.** `space/2`, `4`, `6`, `8`, `12`, `16`, `20`, `24`, `32`, `40`, `48`, `64`, `96`. Every padding and gap in the library is bound to one of these (1,584 bindings, none raw, checked 2026-12-11). Values between steps (3, 5, 7, 10, 14, 18) do not exist; the library was snapped to the scale on 2026-12-11 (J19).

| Where | Value |
|---|---|
| The page in its panel | `space/40` under the top bar. `space/64` at the sides, `space/48` under 1440 and `space/40` under 1280 (J79). The footer links `space/24` apart, `space/48` under the content and `space/32` over the panel's foot. Small ones are `space/16` apart: below 1024, and on the public link page |
| Between page sections | `space/32` |
| Section heading to its content | `space/16` |
| Top bar | `space/12` in at both ends. The parent, its chevron and the name `space/8` apart, a Badge `space/12` after the name, buttons `space/8` apart, and `space/12` on each side of the line before the theme switch |
| Card padding | `space/20` (Card, Settings card, Chart card); `space/24` in a Modal |
| Card header to its content | `space/16` |
| Between blocks inside a card | `space/12` by default, `space/16` between rows that carry their own padding; fields in a form inside a card take the form spacing below |
| Grid gaps (cards, tiles, stats) | `space/16` |
| Thumbnail to its meta line | `space/8` |
| Field label to its control | `space/8` in every density, the label flush with the control's edge (D42, J39) |
| Between fields | `space/24` in forms, Default and Touch (D42, J39); `space/12` in rails; paired fields (X and Y) `space/8` apart |
| Between library shelves and groups | `space/48`, and `space/32` from a result line to its first group (D42) |
| Rail section | `space/12` top and bottom, `space/16` at the sides, rows `space/12` apart |
| Controls in a row; icon to label | `space/8` |
| Sidebar | `space/12` in at the top, `space/16` at the sides and foot. `space/24` between its parts and its groups, `space/12` from a group's label to its rows, rows `space/2` apart and `space/12` in |
| Menu | `space/6` padding, rows `space/2` apart, text `space/16` in from the menu's edge and `space/8` after its icon. In the editor `space/4` padding, and text `space/12` in |
| Empty state | `space/32` top and bottom, `space/24` sides, `space/12` between parts |
| Generate home | `space/96` above the question, `space/32` between blocks |

## 4. Radius

Outside the template editor a corner says what the part is (J74): search, filters, chips and segments are pills, and an icon button is a circle. A field with a name above it rounds at 10 like a text button, so its name starts at the field's edge and not over a curve (D65, J86). The editor keeps its crisp 7 and 9. Everywhere, corners follow nesting: an inner corner equals the outer corner minus the padding, so curves stay concentric, and nothing rounds under 7 (J56).

| Token | Value | Use |
|---|---|---|
| `radius/xs` | 7 | Checkboxes, Kbd, tags in rails, skeleton lines, Tooltips |
| `radius/tag` | 999 (`radius/full`) | Tags |
| `radius/sm` | 7 | Swatches, logos and small tiles; in the editor, its Compact fields and its layer and form rows |
| `radius/chip` | 7 (`radius/sm`) | The Progress segments |
| `radius/md` | 7 | Wells, thumbnails and tiles inside a card; the editor's selection toolbar |
| `radius/tile` | 7 (`radius/md`) | Icon tiles inside option tiles and rows |
| `radius/lg` | 9 | Alerts, option tiles, and frames inset inside a card; in the editor, menu rows, and cards, panels and pop-ups through `radius/card` |
| `radius/xl` | 12 | The preview inside a card (the card's 20 less its 8 of padding), Touch rows; in the editor, menus through `radius/menu` |
| `radius/composer` | 12 | The Generate and New template composers |
| `radius/glass` | 20 | Floating glass bars: the Download bar, the phone Action bar and Tab bar, the docked Generate composer (J40) |
| `radius/full` | 999 | Badges, avatars, toggles, the Send button, dots |
| `radius/shell` | 28 | The panel that holds the page, from 1024 up (D54) |
| `radius/control` | 10 (7 in the editor) | Buttons at every size, nav rows, the account dropdown, menu rows and Toasts (J74). Every field with a name above it: Input, Text area and the Caption box (D65), and Select and the Upload field (J86). The tile or photo in an Upload field is at `radius/xs` |
| `radius/pill` | 999 (7 in the editor) | Search, the Selects in a filter row, chips, segments and the outlined Stepper. Icon buttons too, which makes them circles. A segmented track is this plus its `space/2` of padding (J74) |
| `radius/area` | 20 (7 in the editor) | Nothing. Text areas and upload boxes were to take it (J74), and both take `radius/control` instead (D65, J86) |
| `radius/menu` | 16 (12 in the editor) | Menus, open Selects and the Add a detail popover, `space/6` around rows at `radius/control` (J74) |
| `radius/card` | 20 (9 in the editor) | Cards and panels, template previews and their skeletons, Modals and pop-ups, Sheets, the phone list groups, graphic wells and the chat bubble (D38) |

`radius/control`, `radius/pill`, `radius/area`, `radius/menu` and `radius/card` live in the Context collection. The app uses its App values; the template editor (`/template-builder/:id`) sets Editor, so its fields, buttons and chips stay at 7, its menus at 12 around rows at 9, and its panels and pop-ups at 9. The dialogs it opens sit above it and round like every other dialog (J51). In code the editor's root carries `data-context="editor"`. A menu or a pop-up leaves that root for the page body, so it carries the attribute itself (`useUiContextAttr`), and a Modal sets the context back to the app. `/dev/ui` draws the two side by side under Shapes.

## 5. Borders and elevation

**Meaning.** Surfaces are flat and separated by hairlines. Only things that float cast a shadow.

- Hairlines are `stroke/hairline` (1): `border/raised` around cards, thumbnails and panels, `border/subtle` for dividers, `border/strong` around Secondary buttons and chips.
- Focus is a `focus/ring` of `stroke/focus` (2), `focus/offset` (2) outside the control, on every interactive element, so it reaches 4 out (J84). A scroller, or a row that clips, keeps 4 of room inside its edge for it, and a row that scrolls sideways brings in the control the keyboard lands on (`revealFocused`). Fields show a 1px `focus/ring` edge inside instead, since they have no border at rest.
- Effect styles, and nothing else casts a shadow:

| Style | Layers | Use |
|---|---|---|
| `Elevation/Overlay` | 0 1 3, 0 6 16 on `shadow/floating` | The lower cards in Brand Studio covers and the color picker thumbs; pop-ups and open Selects moved to glass (J48) |
| `Elevation/Floating` | 0 2 6, 0 10 28 on `shadow/floating` | Toasts, the selection toolbar, the tool strip, dragged rows, the Workspace preview and the top card in Brand Studio covers; dialogs moved to glass (J48) |
| `Elevation/Thumb` | 0 1 2 on `shadow/thumb` | The selected segment and the toggle knob |
| `Elevation/Glass` | Inset 0.25 0 0.5 and -0.25 0 0.5 on `glass/edge`, 6 6 25 on `glass/shadow`, inset 0 1 4 and 0 -1 4 on `glass/highlight`, and Figma Glass (radius 32, refraction 0.29, depth 12, no dispersion) | Everything that floats over content: the bars, menus, pop-ups, dialogs and Sheets (below) |
| `Elevation/Card` | `Elevation/Glass` without the glass and with a slighter drop shadow: 1 2 6 on `shadow/card`, inset 0 1 4 and 0 -1 4 on `glass/highlight`. The edge is a stroke, not a layer: `border/raised`, 0.5 at the top and bottom and 1 at the sides (CJ, 2026-12-14) | Every card on a solid fill, and the stage well of thumbnail-led cards (J49) |
| `Elevation/Card hover` | `Elevation/Card` with the drop shadow at 2 4 10 on `shadow/card-hover` | A card that is a link, on hover, with no animation (J54) |
| `Elevation/Backdrop` | Background blur 16 (8 in CSS) | The page behind a dialog or Sheet, on `surface/backdrop` (J48) |

The Sidebar, Tooltips, tiles and the New template composer cast no shadow.

**Floating glass (D39).** Glass is for what floats over content, and nothing else: the Download bar on the fill page and public link (the Fill panel footer), the phone Action bar and Tab bar, the Generate composer docked over a thread, on desktop and phones, every menu and dropdown (J40), and every pop-up, dialog and phone Sheet (J48).

- **Recipe.** Glass has no color of its own: its fill is the surface it floats over at 65% (J48), so over the shell it is `surface/shell` at 65% and over a card `surface/card` at 65%. Then `Elevation/Glass` and no hairline. The bars sit at `radius/glass` (20), inset 12 from the edges they float over; menus, pop-ups, dialogs and Sheets keep their own radius. In Figma, bind the fill to that surface token with the paint at 65%. In code: `background: color-mix(in srgb, var(--surface-shell) 65%, transparent)` (with the surface it sits on), `box-shadow: var(--elevation-glass); backdrop-filter: var(--elevation-glass-backdrop)` (blur 16, saturate 180%).
- **What sits on it stays solid.** Buttons, fields, Selects and the Stepper keep their own fills. Text sits directly on glass in the composer, menus, pop-ups, dialogs and Sheets; the glass blur, and behind a dialog the backdrop, keep it readable.
- **Behind a dialog or Sheet.** The page dims lightly and blurs: `surface/backdrop` (black 20% in Light, 35% in Dark) with `Elevation/Backdrop`. In code: `background: var(--surface-backdrop); backdrop-filter: var(--elevation-backdrop)`. Clicking or tapping it closes what it holds, as Escape does. `surface/scrim` is for dimming a photo, never a page.
- **The page clears it.** The scroll area pads its bottom by the glass and its inset, so at rest nothing hides under it; content only passes under while scrolling.
- **Fallbacks.** With `prefers-reduced-transparency: reduce`, or where `backdrop-filter` is missing, the fill is solid `surface/raised` and the backdrop keeps its dim without the blur.
- **Never glass:** cards, panels and rails, the Sidebar, the selection toolbar and tool strip, and Tooltips and Toasts (dark, J16 and D39). They sit in the page rather than over it.

**Layering.** What sits above what, from the page up. The layers are the app's own measures in code (`socialpaint.css`); z-index is not a Figma token, so the library orders them by layer position: a layer that floats is the last sibling of its frame. A higher layer never sits under a lower one, so a menu opened from a dialog opens above it.

| Layer | z-index | What sits there | Elevation |
|---|---|---|---|
| Page | 0 (1 to 4 inside a component) | Cards, rows, panels and the canvas | None, hairlines only |
| Sticky | 100 (`--z-sticky`) | Bars that stay while the page scrolls, such as the Fill panel footer below 1024 | `Elevation/Glass` where it floats over content |
| Phone bar | 199 and 200 | The phone bar's scrim, then the bar | `Elevation/Glass` |
| Modal | 400 and 401 | `surface/backdrop` with `Elevation/Backdrop` behind a dialog, then the dialog | `Elevation/Glass` |
| Popover | 500 (`--z-popover`) | Menus, open Selects, the editor's pop-ups, the size picker | `Elevation/Glass` |
| Tooltip | 700 | Tooltips, above everything | None (dark fill) |

## 6. Layout

- **Shell** (D54). From 1024 up the window is one gray canvas, `surface/page`. The Sidebar sits straight on it, `layout/sidebar-width` (252) open and `layout/sidebar-width-collapsed` (72) closed. The page is one panel on `surface/shell` at `radius/shell`, `layout/shell-inset` (8) from the window's top, right and foot, with a `border/strong` edge drawn over its content so it takes no room. The page scrolls inside the panel; the Sidebar and the top bar stay. Below 1024 the Phone header replaces both, its menu opening the Sidebar's parts as a drawer (section 12, D46).
- **Top bar.** `layout/top-bar` (56) tall, along the top of the panel on every page, its loading, empty and error states included (J81). Expand while the Sidebar is closed, the page's parent as a link (one level up only), its name in Body/L, a Badge, then the Save status, the page's buttons with the Primary last, and the theme switch (D58, D59).
- **Page.** 1052 wide at 1440 with the Sidebar open, 1232 with it closed. Grids with the Sidebar open: four template cards across at 1440, three at 1280 and two at 1024 (closed, four at 1280 and three at 1024); Brand Studio tiles three across; asset grids five across at 1440; Stat cards four across.
- **Template page (member).** Live preview on `surface/stage` filling the width, the Fill panel 380 on the right, `space/24` apart.
- **Editor.** It fills the window, with no Sidebar, panel or page's top bar (D64). A 48 top bar of its own, a 264 left panel (Add, Layers, Form), the stage on `surface/stage`, a 300 inspector. Pop-ups open 256 wide beside the rail.
- **Public link page** (`/l/:token`). No shell and no Main column: it is centred, `space/48` in at the sides up to a 1248 wide window, then half the window plus 528 wide, up to 1520, with `space/32` over and under it. Its columns share it as 652 to 556, `space/40` apart (D53). Tablets are `space/32` in and phones `space/16`.
- **Focused flows** (the public link page editor): a 48 top bar with Close, the breadcrumb and the one Primary; a 480 settings column; a live Device preview (Phone 388, Desktop 880).
- **Settings.** A 216 Settings nav beside 760 cards; Sharing's table card is 1000.
- Pages can scroll. Never cram or shrink content to fit one screen height.

## 7. Density

Three densities, never mixed in one surface (D28, J29).

| Density | Control height | Field label | Where |
|---|---|---|---|
| Default | `size/control` 40 in the app: buttons, fields, Selects and search hug a 16 content line (`size/control-line`) with `space/control-y` 12 above and below; the outlined Stepper and segmented tracks are fixed to it, so a button and a field line up (J55) | Label/S, `space/12` above | Everywhere outside the editor rails |
| Compact | `size/control-compact` 30 (segments 26) | Compact/Field label, `space/8` above | The editor's Inspector, Layers panel, Form panel and Pop-ups only |
| Touch | `size/touch` 44, `space/control-y-touch` 14 around the content line, values in Touch/Value (16) | Label/M, `space/8` above | Phones and tablets below 1024 (section 12) |

Other sizes: `size/control-bar` 36, 44 on touch (every control in a filter row, through `.sp-bar`, J75), `size/control-md` 32 (nav rows, menu rows, icon buttons), `size/control-sm` 28 (Small buttons in rows, cards and Toasts, chips outside a filter row, the editor's menu rows), Button L on phones hugs to 44 like the Touch fields (J55), `size/control-xs` 24 (icon buttons in rail and pop-up headers, tags), `size/control-lg` 40 (sign in and onboarding only). Icons are `size/icon-md` 18 in default controls and navigation, `size/icon-sm` 16 in compact controls, menus, chips and rows.

## 8. Motion

Tokens: `motion/duration/instant` (0), `fast` (120) for hover, press and focus, `base` (200) for menus, tooltips and panels, `slow` (320) for dialogs and layout changes, `pulse` (1500) for skeletons. Easing: `standard` between two states, `enter` for things arriving, `exit` for things leaving.

- Hover changes color only and never moves, scales or animates an arrow.
- A pressed Button, Icon button, Send button or Chip shrinks to 0.97.
- The Segmented control's thumb slides on a pointer click and lands at once from the keyboard or under reduced motion.
- Toasts ease in, wait while the pointer or focus is on them, and ease out after 5 seconds. Tooltips appear after 500 ms.
- Reduced motion sets every duration to `instant`. Nothing animates on first paint.

## 9. Iconography

Solar, Linear style: a 24 grid drawn at 1.5, which renders about 1.1 at 16 and 18 (`stroke/icon`), round caps and joins, drawn on `currentColor`. At rest icons are `icon/default`; hovered, pressed, focused or selected they are `icon/active`; disabled `icon/disabled`. Inside nav, menu and layer rows they follow the row's text color. A nav icon keeps its shape when selected. No sparkle icons, no emoji, no Lucide (D7). The roles and the library icons not yet in code are in `icons.md`.

## 10. Logo

- The lockup is the mark beside the wordmark. The mark reads `logo/mark` (Slime, both themes) and the wordmark `logo/ink` (near-black in Light, off-white in Dark).
- The lockup is 122 wide in the Sidebar and 24 tall on sign in. The mark alone sits in the closed Sidebar (20) and Generate's byline (D8). The public link page's footer shows the whole lockup, 17 tall, after "Made using".
- On a Slime or Mint ground the mark takes `logo/ink`. On a photo the lockup sits on a plate (`plate/dark` or `plate/light`). The workspace tile is the mark on `plate/dark`.
- Keep clear space of half the mark's height. Never recolor, stretch or outline it. The lockup's accessible name is SocialPaint.
- The favicon is the Slime mark at 20 on a 32 black tile (`plate/dark`, 8 corners), with no grain (D17).
- Path data lives in `src/app/components/brandArt.ts` (`LOCKUP_MARK`, `LOCKUP_WORDMARK`).

## 11. Accessibility

WCAG 2.2 AA on every screen in both themes. Every interactive element has a visible focus ring, a keyboard path and an accessible name; icon-only controls take their name from `label`, which is also their Tooltip. Targets are at least 24 by 24 (Compact 30 and Default 32 controls pass). Color is never the only signal: states pair color with an icon, a word or a shape. Motion respects reduced motion, and moving content can be paused. Focus moves into dialogs and menus on open and returns to the trigger on close. Terms of Service and Privacy Policy stay in the Page footer of every app shell page. The baseline each component meets is in `components.md` section 5.

## 12. Phones and tablets

The member side (Library, fill, public links, Generate) and the editor's quick edits are designed for phones (D37). Their components and patterns are on the library's Mobile page.

- **Breakpoints.** Under 768 the phone layouts, drawn at 390 and working down to 360. From 768 to 1023 the same shell and patterns with grids three across (J33). From 1024 the desktop.
- **Shell.** The Phone header (56) sits under the top safe area and ends in the menu button, which drops the Sidebar's nav (the workspace switcher, every destination, the account row) down as a drawer over `surface/scrim` (D46; there is no Tab bar). Screens opened from another show Back. Focused flows (fill, public links, quick edit) put their commit action in the Action bar, and the page pads its bottom by it, so nothing sits under it.
- **Safe areas.** `viewport-fit=cover` and `env(safe-area-inset-*)`. The library draws the bottom inset as 34.
- **Targets.** 44 by 44 at least (`size/touch`). Fields, Selects, Text areas, the Stepper and Button grow to it (Touch density, Button L). Icon buttons (32), Chips (28) and Color dots (24) keep their drawn size with a 44 hit area padded around them, so they sit at least 12, 16 and 20 apart and no two hit areas overlap (J29).
- **Type.** Field values are Touch/Value at 16, because iOS zooms the page when a field under 16 takes focus. Row labels in Touch rows are Body/L (14). Everything else keeps its desktop style and tracking.
- **Menus and Selects** open as a glass Sheet from the bottom over `surface/backdrop`, one Touch row per choice (J30, J48). Nothing depends on hover, and there are no Tooltips on touch, so every control has a visible label or an `aria-label`.
- **Grids.** Templates and chats are two across: Template card Size=Phone (173) with Preview well Size=Phone, 12 apart and 20 between rows, inside 16 of page padding (J31).
- **The keyboard.** The docked composer and the Action bar rise above the on-screen keyboard (`visualViewport`), and the field in focus scrolls into view.
- **Stays on desktop.** Building templates and every layout tool in the editor (D37), Brand Studio editing, and the admin areas' own layouts. Insights, Settings, Creator and Brand Studio reached from the menu are one column of Touch components with no clipped text until they get a phone pattern; the Screens page draws all four that way, and the member routes at 834 for tablets.

## 13. Imagery

Photos and art belong to the brand or the member; the product frames them and keeps text off them. The library's Icons & logo page draws these rules.

- **Graphics show whole.** A template or a result keeps its own shape on `surface/stage`. Nothing crops it to fit a grid (CJ, 2026-12-12).
- **Photos in fields** come from Brand Studio or the member's device through the Image source dialog, and are cropped to the field's shape in the Image cropper.
- **Text never sits on a photo.** Tags use `surface/overlay`, the lockup sits on a plate (`plate/dark` or `plate/light`, section 10), and `surface/scrim` dims a photo where controls sit over it, as the Image cropper does outside the crop.
- **SocialPaint's own art** is the watercolor behind sign in and onboarding (the Auth art panel, always Light) and the brand compositions on Brand Studio covers (J42).
- **Sample content.** Sample photos and names in the library are samples (P6); the product never presents them as real.

## 14. Data and charts

Brand colors mark data and nothing else in the chrome (section 1). The library's Data & charts page draws these rules with the Insights components.

| Metric | Series | Token |
|---|---|---|
| Exports | Green | `accent/green` |
| Opens | Blue | `accent/blue` |
| Posted to LinkedIn | Purple | `accent/purple` |
| Active members | None | No series; it has no chart |

- **One color per metric**, the same on the Stat card's dot and the Chart card's line. The hovered day is `accent/green`.
- **Chart card.** A daily line for the chosen metric, as the library draws it (41:2758). At rest the busiest day is highlighted with its Tooltip, which never sits over its own point or above the plot; phones read the day out on one line instead. Axes and timestamps are Caption/S (`text/tertiary` in the library, `text/secondary` in code until Q9).
- **Delta pill.** Change against the previous period with its arrow and sign, so color is never the only signal: Up on `wash/green` with `deep/green`, Down on `feedback/error-surface` with `feedback/error-text`, Flat on `surface/sunken`. Where less is better, pass the opposite tone.
- **Bar.** (No screen draws one since L10: the Ranked list card shows its counts alone.) A share in a ranked list or a coverage count, in `accent/green`, ink or `feedback/warning` on `surface/soft`. A running job uses the Progress bar.
- **Numbers** are numerals with their unit and period (42 opens, Last 30 days).
- **Filters** change every card at once and live in the URL. With nothing recorded and no filter on, the page shows No usage yet with Open Library; with a filter on, the cards read zero.
