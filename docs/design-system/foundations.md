# Foundations

What each foundation means, the tokens that carry it, how to use them and the limits every decision keeps. Token names are Figma names; the CSS name swaps each slash for a dash. Values are in `src/styles/tokens.css`, and the reasons behind each token are in its Figma description and in `design/tokens/master.tokens.json`.

## 1. Color

**Meaning.** The interface is neutral gray so a tenant's templates carry the color. Brand color is for data marks, the logo mark and template content.

**Roles**

| Role | Tokens | Use |
|---|---|---|
| Page and shell | `surface/page`, `surface/shell` | The app background; the sidebar, a step lighter than the page |
| Raised | `surface/raised`, `surface/card` | Panels, top bars, menus and dialogs on `surface/raised`; cards on `surface/card` |
| Fields | `surface/field` | Inputs, selects, text areas, uploads |
| Insets | `surface/sunken`, `surface/soft`, `surface/stage` | Wells inside a raised surface; icon tiles, tracks and progress tracks; the stage behind a template preview |
| Inverse and overlays | `surface/inverse`, `surface/overlay`, `surface/scrim`, `surface/skeleton` | Ink fills; tags on images; the dimmer behind a dialog; skeleton loaders |
| Text | `text/primary`, `text/secondary`, `text/item`, `text/disabled`, `text/inverse`, `text/on-color` | Default text and icons; supporting text and quiet icons; nav, menu and layer rows at rest; disabled; on ink; on dark fills that stay dark |
| Edges | `border/subtle`, `border/raised`, `border/strong`, `border/field`, `border/field-hover`, `border/control`, `border/card`, `border/focus` | Dividers; cards and panels; controls; fields; a field under the pointer; off checkboxes, radios and switches; marks inside a card; the focus ring |
| Actions | `action/primary`, `action/neutral`, `action/accent`, `action/danger`, `action/disabled`, each with `-hover`, `-pressed` and `on-` | The one primary button; every other button; the send button; destructive buttons; disabled controls |
| States | `state/hover`, `state/selected`, `state/pressed` | Rows, ghost buttons and menu items. Selected rows, nav items and chips use `state/selected`, never a brand tint |
| Controls | `control/track`, `control/thumb`, `control/on`, `control/on-mark` | Segmented control tracks; the selected segment and the switch knob; on switches, checked boxes; their marks |
| Status and feedback | `status/*`, `feedback/error*`, `feedback/warning*` | Badges that name a state; errors; warnings |
| Canvas | `editor/selection` | Selection outlines, handles and labels in the editor |
| Logo | `logo/mark`, `logo/ink`, `plate/dark`, `plate/light` | The Slime mark; the wordmark; logo proof grounds that stay one color in both themes |
| Brand families | `accent/*`, `deep/*`, `tint/*`, `wash/*` | Charts, trends and brand moments, and template content |

**Usage rules**

- Chrome reads gray tokens only. A brand family token in chrome is limited to data marks (chart bars, trend lines) and the logo.
- One `action/primary` per view. Every other button is `action/neutral` or ghost.
- Selected is `state/selected` under `text/primary`. Never mark selection with a brand color or a colored stripe.
- Errors use `feedback/error*` and warnings `feedback/warning*`, always with an icon and words, never color alone.
- Cards are flat: `surface/card` with a `border/raised` hairline and no shadow (CJ, 2026-12-10).
- No hex values in TSX, and no primitive read by a component. A color that has no token is a gap to flag.
- Template content is the admin's to color. In Creator the fill picker takes any color, with the brand's colors as suggestions, and no rule limits the choice (D14). These rules govern chrome only.

**Contrast** (WCAG 2.2 AA, measured on the token values)

| Pair | Light | Dark |
|---|---|---|
| `text/primary` on `surface/page` | 17.6 | 19.0 |
| `text/secondary` on `surface/page` | 4.9 | 7.9 |
| `text/secondary` on white surfaces | 5.3 | 7.2 (on `surface/raised`) |
| `feedback/warning-text` on `feedback/warning-surface` | 5.8 | 9.7 |
| `feedback/error-text` on `feedback/error-surface` | 4.8 | 7.8 |
| `action/on-primary` on `action/primary` | 19.2 | 19.2 |
| White label on `action/danger` | 5.6 | 5.6 |

`text/disabled` (2.5 on white) is only for disabled controls. `accent/green` on a light surface is 1.3, so it never carries meaning alone in Light. `editor/selection` is 3.0 on white and 2.6 on the stage, a recorded exception: handles and a label chip mark a selection along with the outline. The logo mark is exempt as a logotype, and the wordmark beside it carries the name at 16.6.

## 2. Typography

**Meaning.** One family, Inter, in Regular and Medium. Every text style is trimmed to cap height, so the gap between two text boxes is the gap you see.

| Style | Size / line | Weight | Use | Class |
|---|---|---|---|---|
| Title/Display | 40 / 110% | Medium, -1.5% | Rare hero moments | `.t-title-display` |
| Title/Metric | 40 / 110% | Medium, -2% | Headline numbers | `.t-title-metric` |
| Title/Page | 28 / 120% | Medium, -0.5% | The page title in the page header (28 since D22) | `.t-title-page` |
| Title/Section | 24 / 120% | Medium, -0.5% | Section titles on long pages | `.t-title-section` |
| Title/Group | 18 / 125% | Medium | Section and group titles inside a page or card | `.t-title-group` |
| Title/Card | 18 / 125% | Medium | Card titles | `.t-title-card` |
| Label/L | 16 / 24 | Medium | Card and panel titles, editor bar titles | `.t-label-l` |
| Label/M | 14 / 20 | Medium | Buttons, nav items, field labels, row titles | `.t-label-m` |
| Label/S | 14 / 20 | Medium | Compact labels | `.t-label-s` |
| Label/XS | 12 / 16 | Medium, +1% | Badges, group labels, captions that name something | `.t-label-xs` |
| Body/L | 16 / 24 | Regular | The New template composer, long reading | `.t-body-l` |
| Body/M | 14 / 20 | Regular | Default text and field values | `.t-body-m` |
| Body/S | 14 / 20 | Regular | Meta lines and supporting text | `.t-body-s` |
| Caption/M | 12 / 16 | Regular | Counts, timestamps, units | `.t-caption-m` |
| Caption/S | 12 / 16 | Regular | The smallest meta | `.t-caption-s` |

**Rules.** Numbers use tabular figures. Text is sentence case. Nothing in the interface is smaller than 12. The mono styles are retired (CJ, 2026-12-10): what used Mono/Eyebrow takes Label/XS in sentence case, Mono/S and Mono/Code take Caption/M, Mono/M takes Body/M, and Mono/Display takes Title/Metric, all with tabular figures. Template artwork, font specimens and previews use the tenant's fonts and are content, never a text style.

**Trimmed text never clips.** Trimming to cap height lets ascenders, descenders and accents draw outside the text box, so anything that clips cuts them off. In Figma, layout frames never clip content; only screens, preview wells, image frames and device previews do (checked on every page, 2026-12-10). In code, text that truncates widens its clip box past the descenders with `padding-block: 0.3em; margin-block: -0.3em`, the pattern `primitives.css` and `brand-templates.css` already use, and no other rule puts `overflow: hidden` on trimmed text.

## 3. Spacing

**Scale.** `space/2`, `4`, `6`, `8`, `12`, `16`, `20`, `24`, `32`, `40`, `48`, `64`, `96`. Every gap and padding is one of these, bound to its variable in Figma. These values are read from the Studio screens as CJ left them on 2026-12-10, his own spacing changes included, with the page spacing normalized (D16).

| Where | Value |
|---|---|
| Main content inset | `space/32` top, `space/40` sides and bottom |
| Between page sections | `space/32` |
| Page section header to its content | `space/16` |
| Page title to its meta line | `space/8` |
| A card title to its meta line | `space/4` in the library's template and draft cards (CJ set the drafts to 4); `space/6` in other cards and rows |
| A card's title block to its description | `space/8` (CJ grouped the coverage card's header this way) |
| Between blocks inside a card | `space/20` in content cards, `space/16` by default, `space/12` in a short list of checks, `space/8` between rows of links |
| Field label to its control | `space/8`, the label flush with the control's edge (D22) |
| Between fields | `space/24` in every form; in the editor's inspector `space/24` between sections and `space/12` between the rows of one section (D22) |
| Between library shelves and groups | `space/48`, and `space/32` from a result line to its first group (D22) |
| Card padding | `space/8` around a preview well (template and starter cards), `space/12` in compact cards (drafts, size tiles), `space/20` in content cards (the hub), `space/20` and `space/16` in the New template composer |
| Between buttons and controls in a row | `space/8`; `space/8` between an icon and its label |

## 4. Radius

Radii follow nesting: an inner corner equals the outer corner minus the padding, so curves stay concentric. One exception: wells inside a 12 card padded 8 keep 8 corners, as drawn (D15).

| Token | Value | Use |
|---|---|---|
| `radius/xs` | 6 | Checkboxes and the smallest marks |
| `radius/sm`, `radius/md`, `radius/chip`, `radius/tile`, `radius/tag` | 8 | Buttons, fields, chips, tags, icon tiles, wells and thumbnails inside a card |
| `radius/lg` | 12 | Cards and panels on the page, menus, popovers, toasts (CJ, 2026-12-10) |
| `radius/xl` | 16 | Dialogs and large surfaces that float |
| `radius/full` | 999 | Switches, avatars and dots |
| `radius/composer` | 27 | The chat composer |
| `radius/shell` | 0 | The sidebar, which runs flush |

## 5. Borders and elevation

**Meaning.** Surfaces are flat and separated by hairlines. Only things that float cast a shadow.

- Hairlines are `stroke/hairline` (1): `border/raised` around cards and panels, `border/subtle` for dividers, `border/strong` around neutral controls, `border/field` around fields.
- Focus is a `border/focus` ring of `stroke/focus` (2), `focus/offset` (2) outside the control, on every interactive element.
- Shadows: `Elevation/2 Overlay` under menus, popovers and toasts; `Elevation/3 Floating` under dialogs; `Elevation/Thumb` under the selected segment and the switch knob; `Elevation/Composer` under the composer in Light. Nothing else casts a shadow. Cards and the sidebar do not (CJ, 2026-12-10).
- `Elevation/1 Raised` and `Glow/Accent` resolve to transparent and stay only so code keeps one shape for elevation.

## 6. Layout

- **Shell.** The sidebar is `layout/sidebar-width` (240) on `surface/shell` with a `border/subtle` hairline on its right, flush to the window (`radius/shell` 0). Main sits on `surface/page` and scrolls as one page. Below 1024 the sidebar becomes the mobile bar.
- **Page header.** Breadcrumb (one level up only) over the page title in Title/Page, a meta line in Body/S on `text/secondary`, and the page's actions on the right with the primary last.
- **Grids.** The Creator library is four 268 cards with `space/16` gaps at 1440, three under 1280. The template hub is a 728 main column beside a 376 side column, `space/16` apart, at 1440.
- **Editor.** A 56 top bar, a 264 layers panel, the stage on `surface/stage`, a 300 inspector.
- **Focused flows** (New public link): a 56 top bar with Close, the breadcrumb and the one primary action, a 560 settings column and a live preview. No sidebar.
- Pages can scroll. Never cram or shrink content to fit one screen.

## 7. Motion

Tokens: `motion/duration/fast` (120) for hover, press and focus, `base` (200) for menus, tooltips and panels, `slow` (320) for dialogs, `pulse` (1500) for skeletons. Easing: `standard`, `enter`, `exit`.

- Hover changes color only and never moves, scales or animates an arrow.
- A pressed button, icon button, send button or chip shrinks to 0.97.
- The Segmented Control's thumb travels with a liquid drop on a pointer click, and lands at once from the keyboard or under reduced motion.
- Toasts ease in, wait while the pointer or focus is on them, and ease out. Results and uploads develop in from a 4 px blur. Changed digits roll.
- Reduced motion sets every duration to 0. Nothing animates on first paint.

The interaction specs and their reference builds are in `docs/design/elevenlabs/PROMPT.md` section 7 and `docs/design/elevenlabs/reference/`.

## 8. Iconography

Solar, Linear style: a 24 grid, 1.5 stroke, round caps and joins, drawn on `currentColor`. 16 (`size/icon-sm`) in chips, tags and compact controls, 18 (`size/icon-md`) everywhere else. At rest icons are `text/secondary`, or `text/item` inside nav and menu rows; selected and hovered they are `text/primary`. Where Solar has no glyph, draw one locally on the same grid and stroke. No sparkle icons, no emoji, no Lucide (CJ, 2026-12-10). The full map is `icons.md`.

## 9. Logo

- The lockup is the mark beside the wordmark. The mark reads `logo/mark` (Slime, both themes), and the wordmark reads `logo/ink` (near-black in Light, off-white in Dark).
- Heights: 18 in the sidebar, 24 on sign in. The mark alone is 21.16 in the collapsed rail and draws Generate's byline and the public link page's footer (CJ, 2026-12-10, the new mark everywhere).
- On a Slime or Mint ground the mark takes `logo/ink`. On a photo the lockup sits on a plate (`plate/dark` or `plate/light`). The workspace tile is the mark on `plate/dark`.
- Keep clear space of half the mark's height. Never recolor, stretch or outline it. The lockup's accessible name is SocialPaint.
- The favicon is the mark in Slime at 20 on a 32 black tile (`plate/dark`, 8 corners), with no grain (D17); the Components page holds it as Logo/Favicon.
- Path data lives in `src/app/components/brandArt.ts` (`LOCKUP_MARK`, `LOCKUP_WORDMARK`). The older `MARK` is retired.

## 10. Voice and copy

- Sentence case, second person, plain verbs. Buttons are a verb and an object: Publish changes, Create link, Add a sample.
- No exclamation points, no em dashes, no helper lines, no "it's not X, it's Y", no "From X to Y".
- The product word is "variations". Sizes are Portrait, Square, Story and Landscape, with their ratio in Caption.
- Counts and dates are meta: "21 templates · 3 in progress", "Ends Dec 20". Numbers carry their unit.
- A confirmation names the result in a few words, "Link copied", in a Toast when the action finishes out of view (`patterns.md` section 13).
- Product copy never presents sample data as real. Any string a frame does not show is proposed copy, listed in the pull request for CJ.

## 11. Accessibility

WCAG 2.2 AA on every screen in both themes. Every interactive element has a visible focus ring, a keyboard path and a name. Targets are at least 24 by 24 and 36 for primary controls. Color is never the only signal. Motion respects reduced motion. Moving content can be paused. Terms of Service and Privacy Policy stay at the bottom of every page.
