# Patterns

How components combine into the layouts the screens repeat. Each pattern names its frames in the Studio file, its parts, its measures and its rules. Status follows `components.md`: *Spec* builds as drawn, *Roadmap* waits for its phase, *Carried* keeps today's behavior in the new look.

## 1. App shell (Spec)

**Frames.** Every Creator screen except the editor and the public link flow; the Sidebar component `8:30`.

- **Sidebar.** 240 wide on `surface/shell` with a `border/subtle` hairline on its right, `space/12` padding, rows `space/2` apart. Top to bottom: the lockup at 18 with Collapse; the workspace switcher (the mark on `plate/dark`, the workspace name and its domain, a chevron); Search with its ⌘K shortcut (Roadmap, R5: left out until command search exists); Brand Templates and Generate; a "Studio" group label in Label/XS with Creator, Brand Studio and Insights; a spacer; the account row (avatar, name and role, Settings).
- **Main.** On `surface/page`, padded `space/32` at the top and `space/40` on the sides and bottom, content 1120 wide at 1440. Sections stack `space/32` apart. The page scrolls as one; the sidebar stays put.
- **Behavior.** Collapse turns the sidebar into a rail of icons with tooltips, and the choice is remembered. Below 1024 the sidebar becomes the mobile bar. Settings opens from the account row and its nav item disappears from the list.
- **Routes keep their paths.** Creator lives at `/template-builder` and Brand Studio at `/brand-studio`; only labels change (`decisions.md`, judgement call 5).

## 2. Page header (Spec)

**Frames.** 01 `10:2`, 02 `11:254`, 03 `12:378`.

- A breadcrumb one level up (Body/S on `text/secondary`, a 14 chevron, the parent links back) when the page sits under another; none on a top-level page.
- The title in Title/Page, `space/12` under the breadcrumb. A status badge may sit `space/12` after the title.
- A meta line in Body/S on `text/secondary`, `space/8` under the title, built from counts and dates joined by a middle dot: "21 templates · 3 in progress", "Hiring · Edited 2 days ago by CJ Munafo".
- Actions on the right, `space/8` apart and centered on the title row: a ghost More first, neutral buttons, then the one primary last.
- The area icon no longer leads the header; it lives in the sidebar. `PageHeader` changes in the shell phase.

## 3. Section (Spec)

- A section header in Label/L (or Title/Group on long pages) with an optional count in Label/M on `text/secondary` `space/8` after it, and the section's actions on the right.
- Its content starts `space/16` below. Sections are `space/32` apart and carry no dividers; spacing groups them.
- Text that belongs together sits closer than the blocks around it: a title and its description `space/8` apart, then `space/20` to the next block (CJ, 2026-12-10).
- An empty section is hidden unless its emptiness is information, and then it is an Empty State with one action.

## 4. Filter bar (Spec)

**Frames.** 01 `10:2`, All templates.

- Left: use case Chips with counts, single select, "All" first. Right: Selects for size and sort, then a Segmented Control for grid or list, `space/8` apart, all 36 tall.
- Filters change the grid at once, keep their state in the URL, and show their result count in the chip.
- No filter hides the only way out: when a filter empties the grid, the Empty State offers to clear it.

## 5. Card grid and template card (Spec)

**Frames.** 01 template grid, 02 starters.

- Cards are 268 wide with `space/16` gaps, four across at 1440 and three under 1280.
- A card is flat: `surface/card`, a `border/raised` hairline, `radius/lg`, `space/8` padding. Its preview well is 252 by 236 on `surface/stage` at `radius/sm`, with the template rendered through `SchemaRenderer` and centered with its true aspect. A `border/raised` hairline outlines the graphic so a light or dark design never melts into the well.
- Under the well, `space/8` in: the name in Label/M and a meta line in Caption/M on `text/secondary` ("Hiring · 4 sizes · 3 variations", "Product · 4 sizes").
- The whole card is the link. Hover turns its edge to `border/card-hover`; nothing moves. Its More menu sits in the meta row and shows on hover and focus.
- While loading, the grid shows skeleton cards of the same shape.

## 6. Draft card (Spec)

**Frames.** 01, In progress.

- A flat card 363 wide in a row of three, `space/16` gaps, padded `space/12`: an 88 thumbnail well on `surface/stage`, then the name in Label/M, "Edited 2 hours ago" in Caption/M, and a status line of an icon and words that say what is left or that it is ready ("Ready to publish").
- The row shows at most three drafts, most recent first. With none, the section is hidden.

## 7. Composer and sources (Spec, with Roadmap parts)

**Frames.** 02 `11:254`, Start.

- The New template composer is a 1120 field on `surface/field` with a `border/field` hairline at `radius/xl`, padded `space/20`, with no shadow (`Elevation/Composer` stays with the chat composer in Generate): Body/L text, an attach Icon Button on the left, a size Select and the send button on the right.
- Under it, the sources row: neutral sm buttons for Figma frame, Canva design and Upload an image or PDF, each opening today's import dialog.
- **Roadmap.** Typing a description to create a template, and pasting a Canva link into the composer, wait for their phase. Until then the composer is the paste target for a Figma link only, and the Canva button keeps its plan gate.

## 8. Size tiles (Spec)

**Frames.** 02, Start blank.

- Five flat cards 211 wide, `space/16` apart, padded `space/12`: a 64 well on `surface/stage` with the size's true aspect drawn inside, then the name in Label/M and its pixel size in Caption/M. Custom size draws a plus in the well.
- Picking one creates a blank template at that size and opens the editor.

## 9. Content card with header (Spec, with Roadmap parts)

**Frames.** 03 `12:378`: Sizes and variations, What members fill, Sharing (Spec); Checks and Activity (Roadmap).

- `surface/card`, `border/raised`, `radius/lg`, `space/20` padding, like every card. A card header: title in Label/L, an optional count, and actions (ghost sm buttons or Icon Buttons) on the right. Content starts `space/16` below.
- **Sizes and variations.** A matrix with one column per size and one row per variation, each cell a real render on `surface/stage`, column headers in Label/XS.
- **What members fill.** One row per member field: its type icon, name, kind and limits, `Optional` where it is, and the caption with its `{Field}` tokens shown as chips.
- **Sharing.** Each public link with its name, address and visits, a copy Icon Button, and a row into Bulk fill.
- **Roadmap.** Checks (issues and passes from Test mode) and Activity (exports over 30 days with `accent/green` bars and the most exported size) wait for their phases.
- Columns: a 728 main column and a 376 side column, `space/16` apart.

## 10. Editor frame (Spec, with Roadmap parts)

**Frames.** 04 Design `13:970`, 04 Dark `25:2645`, 05 Test `14:1131` (Roadmap).

- **Top bar** (56, `surface/raised`, a `border/subtle` bottom edge): back, the template name in Label/M, a status Badge ("3 changes not live"); the Design, Form and Test modes in a Segmented Control at the center; undo, redo, Preview (neutral) and Publish changes (primary) on the right.
- **Layers panel** (264): a header with Add; group labels "Members fill" and "Locked" in Label/XS with counts; layer rows 32 tall in Label/M on `text/item`, each with its element icon at 16, "Optional" in Caption/M and a lock mark on locked layers. Brand elements sit at the bottom as a tile grid. Today's grouping of layers is kept; the group labels name what members can edit.
- **Stage** (fills the rest, `surface/stage`): the variation switcher at top left, the canvas rendered through `SchemaRenderer`, member areas outlined, the selection in `editor/selection` with handles and a label chip ("Role · members fill"), a floating tool strip on the left, the size switcher at bottom center and zoom at bottom right.
- **Inspector** (300): a header with the element's icon, name and kind, and More; then sections (Members can edit, Type, Color, Position) `space/16` padded with `space/12` between rows, labels 12 above controls.
- **Color stays free** (D14). The Color section is today's fill row (a swatch, the value and its opacity) that opens today's fill picker: any color, solid or gradient, with the brand's colors and recent colors as suggestions. Nothing limits, flags or corrects the choice, and the colors stay baked hex.
- **Form mode** shows what members fill as they will see it. **Test mode** (Roadmap) renders long, short and missing copy across every size and variation and lists the failures with fixes.

## 11. Focused flow (Spec)

**Frames.** 06 New public link `18:1316`.

- No sidebar. A 56 top bar: Close, then the breadcrumb (template name, chevron, "New public link"), and the one primary action on the right ("Create link").
- A 560 settings column on `surface/raised` padded `space/32` and `space/40`, sections `space/32` apart (Link, Page, What visitors make, Limits), fields `space/16` apart with labels 12 above.
- A live preview fills the rest on `surface/stage`, with a Phone and Desktop Segmented Control and the visitor's page drawn at device size.
- Leaving with unsaved changes asks before discarding. Esc closes when nothing is unsaved.

## 12. Live preview (Spec)

- The public page, a member's fill page or an export, drawn with the real renderer at the device's size, centered on `surface/stage`. Template content inside uses the tenant's fonts and colors and is never restyled by chrome tokens.
- The preview updates as fields change, and shows a skeleton while a render is pending.

## 13. States in every pattern

- **Loading.** Skeletons shaped like the content, on `surface/skeleton`, pulsing at `motion/duration/pulse`; none under 400 ms.
- **Empty.** An Empty State with the area icon, a title in Label/L and one action. No helper line under it. Keep the title and action the area already has in code; a new string is proposed copy.
- **Error.** An Alert in place of the failed content, with what failed in words and a retry. Field errors sit under the field in `feedback/error-text`.
- **Success.** A Toast for actions that finish out of view ("Link copied"); nothing for actions whose result is on screen.

## 14. Brand Studio (Carried layout, Roadmap additions)

- Brand Studio keeps today's layout and function (CJ, 2026-12-10) and takes the new tokens, components, icons and logo.
- The Brand Studio · Roadmap page holds explorations and roadmap frames: Overview `21:1403` (Exploration), Color roles and pairings `22:1531`, Type rules `23:1687`, Element rules `24:1885` and References `25:1988`. They show what each addition contains (roles with their provenance, pairings with their contrast, rules per element, references with what was learned and proposed rules), never where it goes. Each addition fits inside today's layout in its own phase.
