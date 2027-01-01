<!-- GENERATED FILE. Edit docs/design-system/components.json, then run npm run ds:docs. -->

# Molecules

Rows, fields and items built only from atoms. 83 components. Read `../components.md` first for the rules every component follows; each entry below adds only what is specific to it.

| Component | Group | Status | Code |
|---|---|---|---|
| [Asset card](#asset-card) | Brand Studio | Spec | `ColorsDetail` |
| [Font row](#font-row) | Brand Studio | Spec | `FontsDetail` |
| [Type style row](#type-style-row) | Brand Studio | Spec | `TypeStylesDetail` |
| [Add slot](#add-slot) | Brand Studio | Spec | `AddSlot` |
| [Inline edit](#inline-edit) | Brand Studio | Spec | `InlineEdit` |
| [Table row](#table-row) | Content | Spec | `TableRow` |
| [Metric](#metric) | Content | Spec | `Metric` |
| [Section heading](#section-heading) | Content | Spec | `SectionHeading` |
| [Member field row](#member-field-row) | Content | Spec | `TemplateHubPage` |
| [Link row](#link-row) | Content | Spec | `TemplateHubPage` |
| [Row link](#row-link) | Content | Spec | `TemplateHubPage` |
| [Caption box](#caption-box) | Content | Spec | `DetailsPanel` |
| [Platform chip](#platform-chip) | Controls | Spec | `PlatformChip` |
| [Template list row](#template-list-row) | Create templates | Spec | `TemplateListRow` |
| [Variation item](#variation-item) | Editor | Spec | `VariationSwitch` |
| [Size item](#size-item) | Editor | Spec | `SizeGallery` |
| [Element tile](#element-tile) | Editor | Spec | `ElementPalette` |
| [Form field row](#form-field-row) | Editor | Spec | `FieldListPanel` |
| [Crumb rename](#crumb-rename) | Editor | Spec | `CrumbRename` |
| [Canvas selection](#canvas-selection) | Editor | Spec | `FieldOverlayEditor` |
| [Snap guides](#snap-guides) | Editor | Spec | None yet |
| [Alignment grid](#alignment-grid) | Editor | Spec | `AlignmentGrid` |
| [Alert](#alert) | Feedback | Spec | `Alert` |
| [Toast](#toast) | Feedback | Spec | `Toast` |
| [Empty state](#empty-state) | Feedback | Spec | `EmptyState` |
| [Status line](#status-line) | Feedback | Spec | None yet |
| [Save status](#save-status) | Feedback | Spec | `SaveStatus` |
| [Error state](#error-state) | Feedback | Spec | `ErrorState` |
| [Field crash fallback](#field-crash-fallback) | Feedback | Spec | `FieldCrashFallback` |
| [Field](#field) | Forms | Spec | `Field` |
| [Segmented control](#segmented-control) | Forms | Spec | `SegmentedControl` |
| [Search field](#search-field) | Forms | Spec | `SearchField` |
| [Option tile](#option-tile) | Forms | Spec | `OptionTile` |
| [Upload](#upload) | Forms | Spec | `Upload` |
| [Detail tag](#detail-tag) | Forms | Spec | `DetailTag` |
| [Upload field](#upload-field) | Forms | Spec | `Upload` |
| [Chat card](#chat-card) | Generate | Spec | `RecentCard` |
| [Message](#message) | Generate | Spec | `MessageBubble` |
| [Template interview](#template-interview) | Generate | Spec | `TemplateInterviewLive` |
| [Attachment tile](#attachment-tile) | Generate | Spec | `PhotoTile` |
| [Stat card](#stat-card) | Insights | Spec | `StatCard` |
| [Menu item](#menu-item) | Menus | Spec | `MenuItem` |
| [Menu row](#menu-row) | Menus | Spec | `MenuRow` |
| [Menu label](#menu-label) | Menus | Spec | `MenuLabel` |
| [Touch row](#touch-row) | Mobile | Spec | `TouchRow` |
| [Phone header](#phone-header) | Mobile | Spec | `PhoneHeader` |
| [Action bar](#action-bar) | Mobile | Spec | `ActionBar` |
| [Tabs](#tabs) | Navigation | Spec | `Tabs` |
| [Nav item](#nav-item) | Navigation | Spec | `NavItem` |
| [Nav group label](#nav-group-label) | Navigation | Spec | `Sidebar` |
| [Breadcrumb](#breadcrumb) | Navigation | Spec | `PageHeader` |
| [Account row](#account-row) | Navigation | Spec | `Sidebar` |
| [Workspace switcher](#workspace-switcher) | Navigation | Spec | `Sidebar` |
| [Progress segments](#progress-segments) | Onboarding | Spec | `ProgressSegments` |
| [Workspace preview](#workspace-preview) | Onboarding | Spec | `WorkspacePreview` |
| [Inspector header](#inspector-header) | Rails | Spec | `InspectorHeader` |
| [Section header](#section-header) | Rails | Spec | `InspectorControls` |
| [Switch row](#switch-row) | Rails | Spec | `FieldInspector` |
| [Applied style](#applied-style) | Rails | Spec | `InspectorControls` |
| [Layer row](#layer-row) | Rails | Spec | `LayersPanel` |
| [Fill row](#fill-row) | Rails | Spec | `FillPicker` |
| [Setting row](#setting-row) | Settings | Spec | `settingsShared` |
| [Workspace row](#workspace-row) | Settings | Spec | `WorkspacesCard` |
| [Member row](#member-row) | Settings | Spec | `PeopleSection` |
| [Invite bar](#invite-bar) | Settings | Spec | `PeopleSection` |
| [Link table row](#link-table-row) | Settings | Spec | `LinkTable` |
| [Figma connect form](#figma-connect-form) | Settings | Spec | `FigmaConnectForm` |
| [Page footer](#page-footer) | Shell | Spec | `FooterLinks` |
| [Palette swatch](#palette-swatch) | Brand Studio | Roadmap | None yet |
| [Color role row](#color-role-row) | Brand Studio | Roadmap | None yet |
| [Pairing cell](#pairing-cell) | Brand Studio | Roadmap | None yet |
| [Type role row](#type-role-row) | Brand Studio | Roadmap | None yet |
| [Element item](#element-item) | Brand Studio | Roadmap | None yet |
| [Proposed rule row](#proposed-rule-row) | Brand Studio | Roadmap | None yet |
| [Measure row](#measure-row) | Brand Studio | Roadmap | None yet |
| [Spec row](#spec-row) | Content | Roadmap | None yet |
| [Check row](#check-row) | Editor | Roadmap | None yet |
| [Issue callout](#issue-callout) | Editor | Roadmap | `StageChecks` |
| [Sample row](#sample-row) | Editor | Roadmap | None yet |
| [Fix option](#fix-option) | Editor | Roadmap | None yet |
| [Banner](#banner) | Feedback | Roadmap | None yet |
| [Tab bar item](#tab-bar-item) | Mobile | Roadmap | None yet |
| [Sub nav item](#sub-nav-item) | Navigation | Roadmap | None yet |

## Brand Studio

<a id="asset-card"></a>

### Asset card

**Spec** · Figma `35:485` · Code `ColorsDetail` in `src/app/components/admin/brand/ColorsDetail.tsx`

One color, logo or image in a Brand Studio manager grid.

**Use**

- Colors, Logos, Images; Add is the last tile of every grid.

**Avoid**

- Mixing card heights in one grid.

**Properties.** Kind Color | Logo | Image | Add. State Default | Hover.

**States and look.** A card: surface/card with Elevation/Card and its edge: border/raised, 0.5 at the top and bottom and 1 at the sides (CJ, 2026-12-14), at radius/card with 8 padding (J49, J50). The preview (the color, the logo on plate/light or plate/dark, or the image) sits inside at radius/xl with no shadow; name, detail and More sit under it inside the card. On hover the card lifts to Elevation/Card hover at once, with no animation (J54). Add is a dashed slot of the same height.

**Accessibility.** The card is a button that opens the asset; More is a labelled Icon button.

**Tokens.** surface/card, Elevation/Card, Elevation/Card hover, plate/light, plate/dark, surface/stage, radius/card, radius/xl, Label/M, Caption/M.

**Built from.** [Icon button](atoms.md#icon-button), [Tag](atoms.md#tag)

**Code notes.** LogosDetail, ImagesDetail draw their own cards today; unify (Phase L9).

<a id="font-row"></a>

### Font row

**Spec** · Figma `35:516` · Code `FontsDetail` in `src/app/components/admin/brand/FontsDetail.tsx`

One uploaded font family.

**Use**

- Fonts page; rows 4 apart in one card.

**Avoid**

- Showing the file name; show weights and format.

**Properties.** State Default | Hover. Family, Detail (text).

**States and look.** Aa tile and sample render in the family itself.

**Accessibility.** A list (ul/li or role=list). Each row's main action is one focusable element; secondary actions are buttons with labels.

**Tokens.** surface/soft, state/hover, Label/M, Caption/M, Body/L.

**Built from.** [Icon button](atoms.md#icon-button)

<a id="type-style-row"></a>

### Type style row

**Spec** · Figma `35:563` · Code `TypeStylesDetail` in `src/app/components/admin/brand/TypeStylesDetail.tsx`

One brand type style.

**Use**

- Type styles page.

**Avoid**

- Unlabeled metrics (Auto / 100 / -3px).
- Flat 0% tracking.

**Properties.** State Default | Hover. Name, Font (text).

**States and look.** Specimen in the style; source family and weight; role Badge; Size, Line and Tracking labeled.

**Accessibility.** A list (ul/li or role=list). Each row's main action is one focusable element; secondary actions are buttons with labels.

**Tokens.** state/hover, Title/Section (specimen stand-in), Caption/S, Label/S.

**Built from.** [Badge](atoms.md#badge), [Icon button](atoms.md#icon-button)

<a id="add-slot"></a>

### Add slot

**Spec** · Figma `2175:1397` · Code `AddSlot` in `src/app/components/admin/brand/primitives/AddSlot.tsx` · Route `/brand-studio`

The dashed slot that ends every Brand Studio collection.

**Use**

- After the last color, logo, font or image. Button runs an action (Add color); File opens a picker and takes a drop (Add logo, SVG or PNG).

**Avoid**

- A separate Add button above the collection.

**Properties.** Kind Button | File x State Default | Hover.

**States and look.** radius/lg (radius/sm inside a list card), a 1 dashed edge in text/secondary, a 16 plus 8 before a Label/M label. Hover and Drag over fill with state/hover.

**Accessibility.** A button, or a label wrapping a file input whose ring follows the input's focus.

**Tokens.** text/secondary, state/hover, radius/lg, Label/M, Caption/M.

<a id="inline-edit"></a>

### Inline edit

**Spec** · Figma `2175:1426` · Code `InlineEdit` in `src/app/components/admin/brand/primitives/InlineEdit.tsx` · Route `/brand-studio`

Rename a color, logo, font or image where its name sits.

**Use**

- Click the name; it becomes a field with the text selected, with Save and Cancel beside it (under it on a narrow card). Enter or Save keeps it, Escape or Cancel drops it, leaving the field keeps it.

**Avoid**

- A rename dialog. Empty or unchanged names are dropped silently.

**Properties.** State Rest | Hover | Editing.

**States and look.** The pen shows on hover and keyboard focus only. The field is the Small control height with the focus ring.

**Accessibility.** The field is named Rename and the item's name; Save and Cancel are labelled icon buttons.

**Tokens.** state/hover, field/fill, border/focus, state/selected, radius/xs.

**Built from.** [Icon button](atoms.md#icon-button)

<a id="palette-swatch"></a>

### Palette swatch

**Roadmap** · Figma `20:276` · Code: none yet

One brand color in a palette family.

**Use**

- Palette family columns.

**Avoid**

- The shipping Colors page: use Asset card (Color).

**Properties.** Name, Hex (text).

**States and look.** Fill is the brand color; labels text/primary or text/on-color by contrast.

**Accessibility.** Presentational. The text inside is read in order; nothing is focusable.

**Tokens.** text/primary, text/on-color.

**Code notes.** Roadmap.

<a id="color-role-row"></a>

### Color role row

**Roadmap** · Figma `20:297` · Code: none yet

A color role with where it was learned.

**Use**

- Color roles card.

**Avoid**

- Building before its phase.

**Properties.** Status Learned | Proposed. Role, Color, Hex, Provenance (text).

**States and look.** Proposed carries an Outline badge until approved.

**Accessibility.** A list (ul/li or role=list). Each row's main action is one focusable element; secondary actions are buttons with labels.

**Tokens.** border/subtle.

**Code notes.** Roadmap: Color roles.

<a id="pairing-cell"></a>

### Pairing cell

**Roadmap** · Figma `20:319` · Code: none yet

One text and ground pairing with its contrast.

**Use**

- Pairings grid.

**Avoid**

- Blocking a choice: it informs only (D14).

**Properties.** Result Pass | Fail | Same.

**States and look.** Fails reads in feedback/warning-text.

**Accessibility.** The ratio and result are text.

**Tokens.** feedback/warning-text.

**Code notes.** Roadmap: Color roles.

<a id="type-role-row"></a>

### Type role row

**Roadmap** · Figma `20:320` · Code: none yet

A brand type role with a specimen.

**Use**

- Type roles card.

**Avoid**

- Setting the specimen in the chrome font.

**Properties.** Name, Spec, Specimen (text).

**States and look.** Specimen in the tenant font.

**Accessibility.** A list (ul/li or role=list). Each row's main action is one focusable element; secondary actions are buttons with labels.

**Tokens.** border/subtle.

**Code notes.** Roadmap: Type rules.

<a id="element-item"></a>

### Element item

**Roadmap** · Figma `20:340` · Code: none yet

A brand element with its usage.

**Use**

- Element list.

**Avoid**

- Building before its phase.

**Properties.** State Default | Hover | Selected. Name, Meta (text).

**States and look.** Selected state/selected.

**Accessibility.** A list (ul/li or role=list). Each row's main action is one focusable element; secondary actions are buttons with labels.

**Tokens.** state/selected.

**Code notes.** Roadmap: Element rules.

<a id="proposed-rule-row"></a>

### Proposed rule row

**Roadmap** · Figma `20:352` · Code: none yet

A rule learned from edits, with its evidence.

**Use**

- Proposed rules card.

**Avoid**

- Building before its phase.

**Properties.** Rule, Evidence (text).

**States and look.** Approve and Dismiss.

**Accessibility.** A list (ul/li or role=list). Each row's main action is one focusable element; secondary actions are buttons with labels.

**Tokens.** border/subtle.

**Built from.** [Button](atoms.md#button)

**Code notes.** Roadmap: References.

<a id="measure-row"></a>

### Measure row

**Roadmap** · Figma `20:379` · Code: none yet

A labeled measure with a Bar.

**Use**

- Learned card, Coverage card.

**Avoid**

- Insights: use Ranked list card.

**Properties.** Layout Stacked | Inline. Label, Count (text).

**States and look.** Zero shows None yet in feedback/warning-text.

**Accessibility.** Presentational. The text inside is read in order; nothing is focusable.

**Tokens.** feedback/warning-text.

**Built from.** [Bar](atoms.md#bar)

**Code notes.** Roadmap.

## Content

<a id="table-row"></a>

### Table row

**Spec** · Figma `9:356` · Code `TableRow` in `src/app/components/primitives/TableRow.tsx`

A row in a list table.

**Use**

- Header and rows of plain tables.

**Avoid**

- Purpose-built rows exist for links, templates and members: use those.

**Properties.** Type Header | Row. State Default | Hover | Selected.

**States and look.** Header Label/XS on text/secondary; rows with a border/subtle hairline; hover state/hover; selected state/selected. Rows load as skeletons.

**Accessibility.** A real <table> (or role=table) with header cells; row actions are labelled buttons.

**Tokens.** border/subtle, state/hover, state/selected, Label/XS, Body/S.

**Code notes.** Table, TableCell.

<a id="metric"></a>

### Metric

**Spec** · Figma `9:370` · Code `Metric` in `src/app/components/primitives/Containers.tsx`

A number with its label and change, inside a card.

**Use**

- Plan and usage, hub Activity.

**Avoid**

- Insights headline numbers: use Stat card.

**Properties.** Label, Value, Delta (text).

**States and look.** Title/Metric with tabular figures; changed digits roll in code.

**Accessibility.** The label and value are read together; the change is read in words.

**Tokens.** Title/Metric, Body/S, text/secondary.

**Code notes.** Stat.

<a id="section-heading"></a>

### Section heading

**Spec** · Figma `18:238` · Code `SectionHeading` in `src/app/components/primitives/SectionHeading.tsx`

Heads a section of a page.

**Use**

- Size groups in the Library, Recent in Generate, In progress.
- An optional count and section actions on the right.

**Avoid**

- Dividers between sections: 32 of space separates them.

**Properties.** Action None | Button. Title, Count (text). Show count (boolean).

**States and look.** Label/L (Title/Group on long pages); count Label/M on text/secondary 8 after it; content starts 16 below.

**Accessibility.** A heading (h2) for its section.

**Tokens.** Label/L, Label/M, text/secondary.

**Code notes.** title, count, countLabel, meta, actions, size default | group; PlatformShelf and Portal groups.

<a id="member-field-row"></a>

### Member field row

**Spec** · Figma `18:276` · Code `TemplateHubPage` in `src/app/components/admin/TemplateHubPage.tsx`

One field members fill, on the template page.

**Use**

- What members fill card.

**Avoid**

- Editing the field here; Edit form opens the editor in Form mode.

**Properties.** Need Required | Optional. Name, Meta (text). Type icon (swap).

**States and look.** Type tile 32 on surface/sunken, name, kind and limits, Required (text/primary) or Optional (text/secondary); border/subtle between rows.

**Accessibility.** A list (ul/li or role=list). Each row's main action is one focusable element; secondary actions are buttons with labels.

**Tokens.** surface/sunken, border/subtle, Label/M, Body/S.

<a id="link-row"></a>

### Link row

**Spec** · Figma `18:281` · Code `TemplateHubPage` in `src/app/components/admin/TemplateHubPage.tsx`

A public link in the template page Public links card.

**Use**

- Name, opens, exports, end date and Copy.

**Avoid**

- The full table: use Link table row in Settings and Insights.

**Properties.** Name, Meta (text).

**States and look.** Copy confirms with a Toast (Link copied).

**Accessibility.** A list (ul/li or role=list). Each row's main action is one focusable element; secondary actions are buttons with labels.

**Tokens.** Label/M, Body/S, text/secondary.

**Built from.** [Icon button](atoms.md#icon-button)

<a id="row-link"></a>

### Row link

**Spec** · Figma `18:295` · Code `TemplateHubPage` in `src/app/components/admin/TemplateHubPage.tsx`

A row that opens another place.

**Use**

- Bulk fill from the template page.

**Avoid**

- Actions: use a Button.

**Properties.** Name, Meta (text). Icon (swap).

**States and look.** Icon tile, name, meta, chevron; the whole row is the link; hover state/hover.

**Accessibility.** Native <a> or router link; Enter activates. Never a <button> for navigation.

**Tokens.** surface/sunken, state/hover.

<a id="caption-box"></a>

### Caption box

**Spec** · Figma `18:329` · Code `DetailsPanel` in `src/app/components/details/DetailsPanel.tsx`

The post caption with its field tokens.

**Use**

- The template page Fill panel, with Copy on the label row. The public link page and Generate's edit panel draw the caption as a plain Text area for now.

**Avoid**

- A field fill at rest: the caption reads as finished content until someone points at it or clicks it.
- Helper text saying it can be edited.

**Properties.** Caption (text).

**States and look.** Rest: no fill, a border/subtle hairline at radius/control, Body/M, with the words that came from the fields (or {Field} tokens on the hub) on text/primary and the template's own words on text/secondary. Hover: the field look, field/fill-hover. Focus: field/fill with focus/ring, every word on text/primary, as a Text area. Once the person types in it, the caption stops following the fields and becomes a plain Text area on field/fill; a generated caption (Generate) has no template words, so it is all text/primary (J63).

**Accessibility.** A Text area labelled Caption; Copy is a labelled button on its label row. The coloured words are a copy drawn under the area's own text and hidden from assistive tech.

**Tokens.** border/subtle, field/fill, field/fill-hover, focus/ring, text/primary, text/secondary, Body/M, radius/control.

**Code notes.** The fill page passes the caption with onChange and its runs (captionRuns in src/lib/caption.ts) while it follows the fields (TemplateFill); the editor keeps its own CaptionEditor.

<a id="spec-row"></a>

### Spec row

**Roadmap** · Figma `20:351` · Code: none yet

A label and value in a definition list.

**Use**

- Element rules.

**Properties.** Learned No | Yes. Label, Value (text).

**States and look.** Learned values marked.

**Accessibility.** A <dl> pair.

**Tokens.** text/secondary.

**Code notes.** Roadmap.

## Controls

<a id="platform-chip"></a>

### Platform chip

**Spec** · Figma `18:208` · Code `PlatformChip` in `src/app/components/primitives/Chips.tsx`

Picks a platform.

**Use**

- Library and History filters; All first.

**Avoid**

- Use-case filters: use Chip.

**Properties.** State Default | Hover | Selected. Label (text).

**States and look.** 32 tall on action/neutral with border/strong; selected state/selected under text/primary; the platform mark at 16 and the label in Label/S, sentence case, not all caps (CJ, 2026-12-14).

**Accessibility.** role=radiogroup (choice) or role=group (action set) with aria-label. Arrow keys move between segments; the selected one has aria-checked.

**Tokens.** action/neutral, border/strong, state/selected, radius/sm, Label/S.

**Code notes.** platform, selected; PlatformLogo.

## Create templates

<a id="template-list-row"></a>

### Template list row

**Spec** · Figma `36:672` · Code `TemplateListRow` in `src/app/components/admin/BuilderTemplateCard.tsx`

List view of the Create templates library.

**Use**

- Grid or list switch.

**Avoid**

- Hiding data the card shows.

**Properties.** Status Published | Draft. State Default | Hover.

**States and look.** Thumbnail, name, use case and size, sizes, exports, last edit, status, More.

**Accessibility.** The row is a link; More is a labelled Icon button.

**Tokens.** state/hover, surface/stage, Label/M, Body/S.

**Built from.** [Badge](atoms.md#badge), [Icon button](atoms.md#icon-button)

**Code notes.** view=list; BuilderTemplateCard draws it.

## Editor

<a id="variation-item"></a>

### Variation item

**Spec** · Figma `18:340` · Code `VariationSwitch` in `src/app/components/builder/VariationSwitch.tsx`

One variation in the editor variation switcher.

**Use**

- Variation 1, Variation 2: variations are numbered, never named.

**Avoid**

- Naming variations.

**Properties.** State Default | Selected. Name (text).

**States and look.** Color dot 12 and the name; selected state/selected.

**Accessibility.** Native radio inside a named group. Arrow keys move the choice.

**Tokens.** state/selected, Label/M.

**Built from.** [Color dot](atoms.md#color-dot)

<a id="size-item"></a>

### Size item

**Spec** · Figma `18:351` · Code `SizeGallery` in `src/app/components/builder/SizeGallery.tsx`

One size in the editor size switcher.

**Use**

- Shape, name and ratio.

**Properties.** State Default | Selected. Name, Ratio (text).

**States and look.** Selected state/selected; ratio in text/secondary.

**Accessibility.** Native radio inside a named group. Arrow keys move the choice.

**Tokens.** state/selected, Label/M, Caption/M.

<a id="element-tile"></a>

### Element tile

**Spec** · Figma `34:464` · Code `ElementPalette` in `src/app/components/builder/ElementPalette.tsx`

One element type in the editor Add grid.

**Use**

- Text, Paragraph, Dropdown, Image, Logo, Pill, Rectangle, Ellipse, Line, Triangle, Star, Icon; Import: Figma, Auto build.
- Click inserts at the center of the view; drag drops where released.

**Avoid**

- Choosing a shape type later from the rail.

**Properties.** State Default | Hover | Pressed. Label (text). Icon (swap).

**States and look.** 72 by 64 on surface/soft; hover state/hover; pressed state/pressed.

**Accessibility.** Native <button>. Enter and Space activate. Visible focus ring. Disabled uses the disabled attribute; busy sets aria-busy.

**Tokens.** surface/soft, state/hover, state/pressed, Caption/M, radius/md.

<a id="form-field-row"></a>

### Form field row

**Spec** · Figma `36:780` · Code `FieldListPanel` in `src/app/components/builder/FieldListPanel.tsx`

One field in the editor Form tab.

**Use**

- In the order members fill them; drag by the handle to reorder.

**Avoid**

- Logo as its own question: it is an Image field named Logo.

**Properties.** State Default | Hover | Selected | Dragging. Name, Type, Number (text). Show optional (boolean). Type icon (swap).

**States and look.** Dragging lifts with Elevation/Floating.

**Accessibility.** A reorderable list: the handle is a button with keyboard move (Alt plus arrow).

**Tokens.** state/hover, state/selected, Compact/Value, Compact/Value strong.

<a id="crumb-rename"></a>

### Crumb rename

**Spec** · Figma `2170:527` · Code `CrumbRename` in `src/app/components/builder/CrumbRename.tsx` · Route `/template-builder/:id`

The template's name in the editor top bar, renamed in place.

**Use**

- Double-click or Enter on the name; Enter saves, Escape cancels.

**Avoid**

- A separate rename dialog.

**Properties.** State Rest | Editing.

**States and look.** Editing swaps the name for a Compact Input at 160.

**Accessibility.** The name is a button named Template name; the field keeps that name.

**Tokens.** text/secondary, text/primary, Label/M.

**Built from.** [Input](atoms.md#input)

<a id="canvas-selection"></a>

### Canvas selection

**Spec** · Figma `2170:560` · Code `FieldOverlayEditor` in `src/app/components/builder/FieldOverlayEditor.tsx` · Route `/template-builder/:id`

What the canvas draws around the layers you point at or pick.

**Use**

- Hover draws a 2 outline; Selected adds eight handles and the size under it; Text editing keeps the outline with the caret; Multiple outlines each layer inside the group's box.

**Avoid**

- Handles on locked layers; any color but editor/selection.

**Properties.** Kind Hover | Selected | Text editing | Multiple.

**States and look.** Handles are 7 squares, white on a 1 editor/selection edge; the size pill is Caption/S on editor/selection.

**Accessibility.** The canvas announces the selection through the Layers panel and the Inspector header.

**Tokens.** editor/selection, text/on-color, Caption/S.

**Code notes.** Gestures come from canvasGesture.ts.

<a id="snap-guides"></a>

### Snap guides

**Spec** · Figma `2170:574` · Code: none yet · Route `/template-builder/:id`

The lines and distances the canvas shows while you move or resize.

**Use**

- Align shows the edge or center a layer snaps to; Spacing shows the gap to its neighbours. Holding the modifier key suppresses them.

**Avoid**

- Guides at rest; they show only during a drag.

**Properties.** Kind Align | Spacing.

**States and look.** 1 lines and Caption/S distance pills on editor/selection.

**Accessibility.** Decorative; the result is read from the Inspector's position fields.

**Tokens.** editor/selection, text/on-color, Caption/S.

**Code notes.** L8 draws them from canvasGesture.ts while a drag is live (J44). The Shortcuts panel already lists the modifier that suppresses snapping.

<a id="alignment-grid"></a>

### Alignment grid

**Spec** · Figma: not drawn, code and docs only (auto layout panel, CJ 2026-12-17) · Code `AlignmentGrid` in `src/app/components/builder/AlignmentGrid.tsx` · Route `/template-builder/:id`

Sets where a stack's children sit, as one of nine cells, in the Auto layout section of its Inspector.

**Use**

- A vertical stack: the rows set the point that holds still as its content grows (top, center or bottom) and the columns set where children sit across (left, center or right). A horizontal stack swaps them.

**Avoid**

- Plain groups: their children keep their own places.

**Properties.** Row Top | Center | Bottom. Column Left | Center | Right. Direction Vertical | Horizontal (picks the glyph). Disabled.

**States and look.** Nine 24 cells on segment/track with a 2 inset at radius/lg, 76 square. Rest: a 4 dot on icon/default (text/tertiary waits on Q9). Hover: segment/hover and the cell's glyph. Selected: the segment thumb (segment/thumb, segment/thumb-border, Elevation/Thumb) at radius/md with the glyph on icon/active. The glyph shows how the children line up: left, center or right lines for a vertical stack, top, middle or bottom for a horizontal one.

**Accessibility.** role=radiogroup named Alignment; each cell is a radio named for its place (Top left to Bottom right) with aria-checked. One tab stop; arrow keys move and select, stopping at the edges.

**Tokens.** segment/track, segment/hover, segment/thumb, segment/thumb-border, Elevation/Thumb, icon/default, icon/active, radius/lg, radius/md, radius/full.

**Code notes.** row, col, direction, onSelect(row, col). alignmentCellOf and alignmentPatch in src/lib/templates/stackSizing.ts turn a cell into the stack's anchor and align and keep the frame where it was drawn.

<a id="check-row"></a>

### Check row

**Roadmap** · Figma `18:309` · Code: none yet

A passed check in the Checks card or Test panel.

**Use**

- Test mode results.

**Avoid**

- Building before the Test mode phase.

**Properties.** Label (text).

**States and look.** check-circle icon and Body/S.

**Accessibility.** Presentational. The text inside is read in order; nothing is focusable.

**Tokens.** text/secondary, Body/S.

**Code notes.** Roadmap: Test mode.

<a id="issue-callout"></a>

### Issue callout

**Roadmap** · Figma `18:314` · Code `StageChecks` in `src/app/components/builder/StageChecks.tsx`

A failed check with where it happens and one action.

**Use**

- Test mode, template page Checks.

**Avoid**

- Building before the Test mode phase.

**Properties.** Title, Body (text).

**States and look.** feedback/warning-surface under feedback/warning-text.

**Accessibility.** role=alert for errors that need attention now; role=status otherwise.

**Tokens.** feedback/warning-surface, feedback/warning-text.

**Built from.** [Button](atoms.md#button)

**Code notes.** Roadmap: Test mode.

<a id="sample-row"></a>

### Sample row

**Roadmap** · Figma `18:376` · Code: none yet

A sample in the Test panel.

**Use**

- Your sample, Longest copy, Optional fields empty, No photo.

**Avoid**

- Building before the Test mode phase.

**Properties.** Result Pass | Issue. State Default | Selected. Name (text).

**States and look.** Selected state/selected.

**Accessibility.** Native radio inside a named group. Arrow keys move the choice.

**Tokens.** state/selected.

**Code notes.** Roadmap: Test mode.

<a id="fix-option"></a>

### Fix option

**Roadmap** · Figma `18:384` · Code: none yet

One proposed fix for a failed check.

**Use**

- Chosen with a Radio; Apply fix commits it.

**Avoid**

- Building before the Test mode phase.

**Properties.** State Default | Selected. Label (text).

**States and look.** Selected edge text/primary.

**Accessibility.** Native radio inside a named group. Arrow keys move the choice.

**Tokens.** surface/field, border/control.

**Built from.** [Radio](atoms.md#radio)

**Code notes.** Roadmap: Test mode.

## Feedback

<a id="alert"></a>

### Alert

**Spec** · Figma `9:303` · Code `Alert` in `src/app/components/primitives/Alert.tsx`

An inline message about the state of what is on screen.

**Use**

- 3 changes are not live; a missing font; a plan limit reached.

**Avoid**

- Confirming a finished action: use Toast.
- Load failures: use Error state.

**Properties.** Tone Info | Positive | Warning | Danger. Title, Body (text). Show body (boolean).

**States and look.** Tone surfaces (status/neutral-surface, status/active-surface, feedback/warning-surface, feedback/error-surface); radius/lg.

**Accessibility.** role=alert for errors that need attention now; role=status otherwise.

**Tokens.** status/*, feedback/*, radius/lg, Label/M, Body/S.

<a id="toast"></a>

### Toast

**Spec** · Figma `9:304` · Code `Toast` in `src/app/components/primitives/Overlays.tsx`

Confirms a finished action and offers one undo.

**Use**

- Bottom center, one at a time, leaves after 5 seconds or on its action.

**Avoid**

- Errors that need action: use Alert or Error state.

**Properties.** Message, Action (text). Show action (boolean).

**States and look.** menu/surface under menu/text, radius/md, Elevation/Floating; dark in both themes.

**Accessibility.** Announced with role=status (polite).

**Tokens.** menu/surface, menu/text, Elevation/Floating, Body/M.

<a id="empty-state"></a>

### Empty state

**Spec** · Figma `9:375` · Code `EmptyState` in `src/app/components/primitives/EmptyState.tsx`

What an empty list or grid looks like.

**Use**

- An icon, a short title and one Primary action.

**Avoid**

- Explainer copy.

**Properties.** Title (text).

**States and look.** Centered in the area the content would fill.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** text/primary, Label/L.

**Built from.** [Button](atoms.md#button)

<a id="status-line"></a>

### Status line

**Spec** · Figma `18:257` · Code: none yet

One line that says what is left or that something is ready.

**Use**

- Reference cards, Test issues.

**Avoid**

- Full messages: use Alert.

**Properties.** Tone Ready | Warning | Info. Label (text). Icon (swap).

**States and look.** Icon 16 and Body/S; Warning uses feedback/warning-text.

**Accessibility.** Presentational. The text inside is read in order; nothing is focusable.

**Tokens.** text/secondary, feedback/warning-text, Body/S.

**Code notes.** no code yet.

<a id="save-status"></a>

### Save status

**Spec** · Figma `34:375` · Code `SaveStatus` in `src/app/components/primitives/SaveStatus.tsx`

Autosave status with Undo.

**Use**

- In the top bar, before the theme switch, on every Brand Studio manager and any page that saves as you go.

**Avoid**

- A Save button beside it.

**Properties.** State Saved | Saving | Unsaved | Failed.

**States and look.** Saved: check and Undo (live). Saving: Spinner, Undo disabled. Unsaved: warning dot. Failed: error icon and Retry.

**Accessibility.** Announced with role=status (polite).

**Tokens.** text/secondary, feedback/warning, feedback/error-text, Caption/M.

**Built from.** [Button](atoms.md#button)

**Code notes.** state saved | saving | unsaved | failed, message, action; BrandDetailHeader passes it to PageHeader as status. Undo is disabled after save today; keep it live (L9).

<a id="error-state"></a>

### Error state

**Spec** · Figma `34:408` · Code `ErrorState` in `src/app/components/ErrorState.tsx`

What a card, dialog or page shows when its data fails to load.

**Use**

- Panel replaces the content area (Settings integrations, Public links); Inline sits inside a card above what did load.

**Avoid**

- Empty results: use Empty state.

**Properties.** Layout Inline | Panel. Title, Detail (text).

**States and look.** Title says what failed; Detail says what to do; Retry re-runs the request and keeps the last good data on screen.

**Accessibility.** role=alert for errors that need attention now; role=status otherwise.

**Tokens.** feedback/error-surface, feedback/error-text, Label/M, Body/S.

**Built from.** [Button](atoms.md#button)

**Code notes.** layout panel | inline; Inline in the Settings cards.

<a id="field-crash-fallback"></a>

### Field crash fallback

**Spec** · Figma `2175:1663` · Code `FieldCrashFallback` in `src/app/components/ErrorBoundary.tsx` · Route `/template-builder/:id`

Stands in for one canvas field that failed to draw, so one bad field never takes the canvas.

**Use**

- Fills the field's own box in the builder; the element stays selectable and deletable.

**Avoid**

- Error detail; it goes to monitoring.

**Properties.** No properties.

**States and look.** A 1.5 dashed border/strong edge on border/subtle at 18%; the line scales with the field (at least 16), in text/secondary.

**Accessibility.** The text is read as the element's content.

**Tokens.** border/strong, border/subtle, text/secondary.

<a id="banner"></a>

### Banner

**Roadmap** · Figma `20:260` · Code: none yet

A page-level prompt that something waits for the admin.

**Use**

- Learned rules ready to review.

**Avoid**

- Errors: use Alert. Setup progress: use Setup banner.

**Properties.** Message (text).

**States and look.** Under the page header with one action.

**Accessibility.** Announced with role=status (polite).

**Tokens.** surface/card, border/raised.

**Built from.** [Button](atoms.md#button)

**Code notes.** Roadmap: References.

## Forms

<a id="field"></a>

### Field

**Spec** · Figma `8:62` · Code `Field` in `src/app/components/primitives/Field.tsx`

A label above a control, with the error under it when invalid.

**Use**

- Every Input and Select in a form or rail.
- Default in pages and dialogs; Compact in rails.

**Avoid**

- Helper text under the control.
- Placeholder text as the only label.

**Properties.** Density Default | Compact | Touch. Control Input | Select. Error No | Yes. Label (text).

**States and look.** Default: Label/S on text/primary, 8 above the control, fields 24 apart in a form (D42, J39). Compact: Compact/Field label (8px) on text/field-label, 8 above a 30 control, fields 12 apart, pairs 8 apart. Touch: Label/M on text/primary, 8 above a 44 Touch control, fields 24 apart. Error: feedback/error-text in Caption/M under the control.

**Accessibility.** Native <input> or <textarea> with a <label> (Field). Error text is tied with aria-describedby and aria-invalid.

**Tokens.** text/primary, text/field-label, feedback/error-text, Label/S, Compact/Field label, Caption/M.

**Built from.** [Input](atoms.md#input), [Select](atoms.md#select)

**Code notes.** label, error, children, density default | compact | touch; focusFirstInvalid on submit, which brings the whole field into view.

<a id="segmented-control"></a>

### Segmented control

**Spec** · Figma `8:105` · Code `SegmentedControl` in `src/app/components/primitives/Toggles.tsx`

Chooses one of two to four options that stay visible, or groups related one-shot actions.

**Use**

- View switches (grid or list, Design or Form, Phone or Desktop), Appearance, text sizing, alignment groups.

**Avoid**

- Five or more options: use Select.
- Switching views of an object with their own content: use Tabs.

**Properties.** Density Default | Compact. Count 2 | 3 | 4.

**States and look.** Track segment/track (the field color in both themes), 2 padding, radius/lg (9). Exactly one Selected for a choice; none for an action group. Default track at size/control (40), Compact 30 (J55).

**Accessibility.** role=radiogroup (choice) or role=group (action set) with aria-label. Arrow keys move between segments; the selected one has aria-checked.

**Tokens.** segment/track, segment/thumb, segment/thumb-border, Elevation/Thumb, radius/lg.

**Built from.** [Segment](atoms.md#segment)

**Code notes.** options, selectedId, onSelect, aria-label; density default | compact = Density. The thumb slides on pointer; keyboard and reduced motion move it at once.

<a id="search-field"></a>

### Search field

**Spec** · Figma `8:130` · Code `SearchField` in `src/app/components/primitives/SearchField.tsx`

Search with its shortcut hint.

**Use**

- Library search (opens from the search icon on Library and Create templates), History search.

**Avoid**

- Filtering a short list that fits on screen.

**Properties.** State Default | Focus.

**States and look.** Filled like Input; focus adds focus/ring and hides the Kbd. Corners: radius/control.

**Accessibility.** Native input type=search with a label; results count announced with role=status.

**Tokens.** field/fill, focus/ring, Body/M.

**Built from.** [Kbd](atoms.md#kbd)

**Code notes.** Search for the inline library variant.

<a id="option-tile"></a>

### Option tile

**Spec** · Figma `9:328` · Code `OptionTile` in `src/app/components/primitives/OptionTile.tsx`

A large choice with an icon.

**Use**

- Format, size or starter choices in a dialog.

**Avoid**

- Long lists: use Select.

**Properties.** State Default | Hover | Selected. Title, Meta (text). Icon (swap).

**States and look.** No edge and state/selected when Selected; in a group the check shows. Stacked puts the icon over the text.

**Accessibility.** Native radio inside a named group. Arrow keys move the choice.

**Tokens.** action/neutral, border/strong, state/selected, text/primary, radius/lg.

**Code notes.** OptionRadioGroup, OptionCheckboxGroup (layout grid, full, hug or chips, where chips draws Chips and Platform chips); stacked for a tile on its own (Image source dialog) and for onboarding's groups, whose check sits in the corner.

<a id="upload"></a>

### Upload

**Spec** · Figma `9:369` · Code `Upload` in `src/app/components/primitives/Upload.tsx`

A file drop zone for import dialogs.

**Use**

- Import an image or PDF, upload fonts or logos from a dialog.

**Avoid**

- Member image fields: use Upload field.

**Properties.** State Default | Drag over. Title, Meta (text).

**States and look.** Dashed border/strong; drag over state/selected with a text/primary dash. Meta lists real limits only.

**Accessibility.** A <button> that opens the file picker, plus the drop target. Announce the dropped file name with role=status.

**Tokens.** border/strong, state/selected.

<a id="detail-tag"></a>

### Detail tag

**Spec** · Figma `18:209` · Code `DetailTag` in `src/app/components/primitives/Chips.tsx`

A detail attached in the Generate composer.

**Use**

- A link, a date, a name set from the plus menu.

**Avoid**

- After sending: it becomes a Default Tag in the message.

**Properties.** Value (text).

**States and look.** Chip look around the value (which edits it) and a remove button.

**Accessibility.** The value is a button that edits it; remove is labelled Remove <value>.

**Tokens.** action/neutral, border/strong, radius/chip.

**Built from.** [Icon button](atoms.md#icon-button)

**Code notes.** state "editable" | "sent".

<a id="upload-field"></a>

### Upload field

**Spec** · Figma `36:715` · Code `Upload` in `src/app/components/primitives/Upload.tsx`

An image field members fill.

**Use**

- Fill panel; Large on the Public link page.

**Avoid**

- Import dialogs: use Upload.

**Properties.** State Empty | Hover | Filled. Size Default | Large (code only, D48). Prompt (text, code only).

**States and look.** Empty and Hover dashed on field/fill (border/field, then border/control on field/fill-hover); the upload icon on a 40 surface/card tile at radius/sm, the prompt in Label/S over the formats in Caption/M. Filled is solid field/fill: the crop, the file name over what was done, Replace and remove. The prompt is Add and the field's name (Add a headshot); on the Public link page it is Drag or upload image, or Upload image under 1024 (D53). The box rounds at radius/control. Its label is Label/S on text/primary above the box, as Field. Large is a drop zone, 3:2 and up to 320 tall, with the tile, the prompt in Label/M and the formats centred; filled, the photo sits whole and centred over a row with its name, Replace and remove, in the same box, so nothing under it moves.

**Accessibility.** A <button> that opens the file picker, plus the drop target. Announce the dropped file name with role=status.

**Tokens.** field/fill, field/fill-hover, border/field, border/control, surface/card, surface/stage, radius/control, radius/sm, Label/S, Caption/M.

**Code notes.** appearance="field" with a note, size="lg" for Large; the photo field in DetailsPanel adds the remove button and opens ImageSourceChooser and ImageCropper. DetailField's uploadPrompt replaces the prompt, in the box and in its accessible name.

## Generate

<a id="chat-card"></a>

### Chat card

**Spec** · Figma `36:591` · Code `RecentCard` in `src/app/components/generate/RecentCard.tsx`

One past Generate chat.

**Use**

- Recent on Generate, History.

**Avoid**

- Empty gray previews: show the image glyph.

**Properties.** State Ready | No preview | Generating. Title, Detail (text).

**States and look.** A card: surface/card with Elevation/Card and its edge: border/raised, 0.5 at the top and bottom and 1 at the sides (CJ, 2026-12-14), at radius/card with 8 padding (J49, J50). The preview is 150 tall on surface/stage at radius/xl with no shadow; the title and detail sit 16 under it, 8 in and 6 apart. A chat with no draft shows the image glyph. Generating shows progress in the preview.

**Accessibility.** The card is a link to the chat.

**Tokens.** surface/card, Elevation/Card, surface/stage, radius/card, radius/xl, Label/M, Caption/M.

**Code notes.** HistoryCard.

<a id="message"></a>

### Message

**Spec** · Figma `2171:39` · Code `MessageBubble` in `src/app/components/chat/Messages.tsx` · Route `/generate/c/:id`

One turn in a Generate thread.

**Use**

- User is what the member typed, right-aligned in a bubble; Assistant is the reply under the mark; Question asks one thing with tappable answers.

**Avoid**

- Long replies; results carry the detail. More than one question in a turn.

**Properties.** Role User | Assistant | Question.

**States and look.** Body/L. The bubble is surface/sunken at radius/card, 16 by 12 in, at most 420 wide.

**Accessibility.** Turns are a log; the newest is announced politely.

**Tokens.** surface/sunken, radius/card, Body/L, text/primary.

**Built from.** [Chip](atoms.md#chip)

**Code notes.** UserMessage, AssistantMessage; GenerateTurn places them.

<a id="template-interview"></a>

### Template interview

**Spec** · Figma `2171:108` · Code `TemplateInterviewLive` in `src/app/components/chat/TemplateChatViews.tsx` · Route `/templates/:id/chat`

Filling a template by answering one question at a time in its chat.

**Use**

- Question asks for one field with Back, Skip and Fill in; Answers lists what was given (Photo attached, Skipped); Done offers Build it.

**Avoid**

- Asking for fields the template does not have; asking twice.

**Properties.** Kind Question | Answers | Done.

**States and look.** A Card on surface/raised at radius/card, 20 in, 560 wide.

**Accessibility.** Answers is a list labelled Answers; the live question moves focus to its field.

**Tokens.** surface/raised, border/raised, radius/card, Title/Section, Caption/M.

**Built from.** [Field](#field), [Button](atoms.md#button)

**Code notes.** TemplateInterviewTranscript for Answers.

<a id="attachment-tile"></a>

### Attachment tile

**Spec** · Figma `2171:137` · Code `PhotoTile` in `src/app/components/chat/Attachments.tsx` · Route `/generate`

A photo or file attached to a Generate message before it is sent.

**Use**

- Above the composer's text: photos as 64 squares with Remove, files as a row with name and size.

**Avoid**

- Previews inside the sent bubble; the turn says Attached photo.

**Properties.** Kind Photo | File x State Ready | Uploading.

**States and look.** Photos are 64 squares at radius/md with a 20 Remove on surface/inverse; files sit on surface/sunken at radius/md, 8 by 12 in, the document glyph, then the name over its type 6 apart. Uploading lays surface/scrim and a Spinner over it.

**Accessibility.** Remove is a button named Remove photo.

**Tokens.** surface/sunken, surface/scrim, surface/inverse, radius/md, Label/S, Caption/M.

**Built from.** [Spinner](atoms.md#spinner)

**Code notes.** FileTile for Kind File.

## Insights

<a id="stat-card"></a>

### Stat card

**Spec** · Figma `34:323` · Code `StatCard` in `src/app/components/admin/insights/StatCard.tsx`

A headline number for Insights.

**Use**

- Four in a row at the top of Insights, equal widths.
- The series dot matches the chart metric.

**Avoid**

- Numbers inside other cards: use Metric.

**Properties.** Series Green | Blue | Purple | None. Label, Value, Comparison (text).

**States and look.** Card surface with Elevation/Card and its edge; the label in Body/S on text/secondary after an 8 series dot; Title/Metric value; the Delta pill and the comparison in Caption/M in the footer. The footer fills the card and wraps: when the card is narrow (two to a row on phones), the comparison drops under the Delta pill, 8 below it.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, border/raised, accent/green, accent/blue, accent/purple, Title/Metric, Body/S, Caption/M.

**Built from.** [Delta pill](atoms.md#delta-pill)

**Code notes.** label, series, value, delta, comparison, roll, loading. Dashboard draws four in the Stat row.

## Menus

<a id="menu-item"></a>

### Menu item

**Spec** · Figma `8:243` · Code `MenuItem` in `src/app/components/primitives/Menu.tsx`

One action or option in a Menu.

**Use**

- Row menus, more menus, Select lists, the composer menu.
- Danger last, after a Divider.

**Avoid**

- Items that lead to a submenu or show a value: use Menu row.

**Properties.** Tone Default | Danger. State Default | Hover | Selected | Disabled. Label (text). Show icon + Icon (swap). Show shortcut + Shortcut (text).

**States and look.** 28 tall on the Menu's solid surface/raised; hover state/hover; Selected shows a check on the right; Danger feedback/error-text; disabled text/disabled. Body/M, icon 16.

**Accessibility.** role=menu with menuitem rows; arrow keys move, Enter activates, Escape closes and returns focus to the trigger. Type-ahead jumps by first letter.

**Tokens.** surface/raised, text/primary, text/secondary, state/hover, feedback/error-text, radius/lg (radius/sm for a Menu row).

<a id="menu-row"></a>

### Menu row

**Spec** · Figma `36:807` · Code `MenuRow` in `src/app/components/primitives/Menu.tsx`

A menu row that leads somewhere or shows its current value.

**Use**

- Generate plus menu: Platform, Headline, Date and time, Location.

**Avoid**

- Plain actions: use Menu item.

**Properties.** State Default | Hover. Label, Value (text). Show value, Show chevron (boolean). Icon (swap).

**States and look.** As Menu item; Value in text/secondary; chevron 14.

**Accessibility.** role=menu with menuitem rows; arrow keys move, Enter activates, Escape closes and returns focus to the trigger. Type-ahead jumps by first letter.

**Tokens.** menu/*.

**Code notes.** icon, label, value, chevron; AttachMenu renders its rows with it.

<a id="menu-label"></a>

### Menu label

**Spec** · Figma `36:808` · Code `MenuLabel` in `src/app/components/primitives/Menu.tsx`

Heads a group inside a menu.

**Use**

- Output, Upload, Details in the composer menu.

**Avoid**

- Making it clickable.

**Properties.** Label (text).

**States and look.** Label/XS on text/secondary (J58); a Divider above every group after the first.

**Accessibility.** role=presentation; the group is role=group with aria-label.

**Tokens.** text/secondary, Label/XS.

## Mobile

<a id="touch-row"></a>

### Touch row

**Spec** · Figma `2051:1838` · Code `TouchRow` in `src/app/components/mobile/TouchRow.tsx`

One choice or destination in a phone list or sheet.

**Use**

- Sheet options (Trailing Check on the current one).
- The Profile and Studio tabs and phone Settings (Trailing Chevron).
- Quick edit elements with their current value.

**Avoid**

- Desktop menus: use Menu item.
- Explaining the row under its label.

**Properties.** Trailing Chevron | Check | None. State Default | Pressed. Label, Value (text). Show icon, Show value (boolean). Icon (swap).

**States and look.** 52 tall, 12 padding, 12 gap, radius/xl (12, concentric inside a 16 group with 4 padding). Label Body/L on text/primary, Value Body/L on text/secondary. Pressed fills state/pressed. No hover: touch only.

**Accessibility.** A list (ul/li or role=list). Each row's main action is one focusable element; secondary actions are buttons with labels.

**Tokens.** size/touch, state/pressed, Body/L, text/primary, text/secondary, radius/xl.

**Code notes.** TouchList frames a group (4 padding, radius/card).

<a id="phone-header"></a>

### Phone header

**Spec** · Figma `2052:155` · Code `PhoneHeader` in `src/app/components/mobile/PhoneHeader.tsx`

The top of a phone screen.

**Use**

- Root on a destination the menu drawer lists (Library, Generate, Create templates, Brand Studio, Insights, Settings): Title/Page.
- Pushed on a screen opened from one (a template, a chat, a Settings section): Back, then Title/Group.
- At most two icon actions, 12 apart so each keeps a 44 target, then the menu button (D46).

**Avoid**

- The logo or the theme toggle (Appearance lives in Settings, Account).
- A primary text button: commit actions go in the Action bar.

**Properties.** Kind Root | Pushed. Title (text). Show action 1, Show action 2 (boolean); each action is an Icon button with its Icon swapped.

**States and look.** 56 tall on surface/shell, padded by the top safe area (env(safe-area-inset-top)). Root pads 16 left, Pushed 8 so Back lines up with the 44 grid.

**Accessibility.** The title is the screen h1. Back is a labelled button that returns to the tab root.

**Tokens.** surface/shell, Title/Page, Title/Group, space/16, space/8.

**Built from.** [Icon button](atoms.md#icon-button)

**Code notes.** replaces the Sidebar in AppShell.tsx below 1024; its menu button (40, outlined, three bars that turn to an X) drops the Sidebar's nav down as a drawer over surface/scrim (NavDrawer in Sidebar.tsx, D46). A page that asks before it is left (Quick edit with unpublished changes) hides the menu while it does.

<a id="action-bar"></a>

### Action bar

**Spec** · Figma `2052:194` · Code `ActionBar` in `src/app/components/mobile/ActionBar.tsx`

The commit action on a phone, within thumb reach.

**Use**

- Download on fill and public links: Format Select (Touch, 96) and Download.
- Primary for one action (Publish in quick edit).
- Pair for a Secondary and a Primary: Edit details and Post to LinkedIn on a public link's caption. They share the row in halves, and a label that needs more than its half takes it from the other.

**Avoid**

- More than one Primary.
- Covering content: the scroll area pads its bottom by the bar height.

**Properties.** Kind Download | Primary | Pair.

**States and look.** Floating glass (D39): the Row is surface/shell at 65% (the surface beneath) with Elevation/Glass at radius/glass (J40, J48), 8 padding, 12 in from the screen edges, over the bottom safe area (34 in the drawing, env(safe-area-inset-bottom) in code). Fixed to the viewport; the page scrolls under it and pads its bottom so the last field clears it at rest.

**Accessibility.** A labelled region, named for what its button does: Download, Publish, Post.

**Tokens.** surface/shell at 65%, Elevation/Glass, radius/glass, size/touch, space/8, space/12.

**Built from.** [Button](atoms.md#button), [Select](atoms.md#select)

**Code notes.** Download on the fill page and on a public link's details, Post on its caption, Publish in Quick edit.

<a id="tab-bar-item"></a>

### Tab bar item

**Roadmap** · Figma `2051:1855` · Code: none yet

One destination in the phone Tab bar.

**Use**

- Inside Tab bar only.

**Avoid**

- More than four items without a decision.
- Color alone for the current tab.

**Properties.** State Default | Selected. Label (text). Icon (swap).

**States and look.** Icon only: the icon at 24 on icon/active in every state, in a 48 slot; the current item sits in a state/selected pill at radius/full. The label is the item's accessible name.

**Accessibility.** <nav> with aria-label. The current item has aria-current=page.

**Tokens.** state/selected, icon/active, radius/full.

**Code notes.** Not in code since D46 (2026-12-15): CJ took the Tab bar out; below 1024 the Phone header's menu button opens the Sidebar's nav as a drawer.

## Navigation

<a id="tabs"></a>

### Tabs

**Spec** · Figma `8:106` · Code `Tabs` in `src/app/components/primitives/Toggles.tsx`

A row of Tab atoms for views of one object.

**Use**

- Object pages with several views.

**Avoid**

- Page-level navigation: use the Sidebar or Sub nav.

**Properties.** No properties; swap Tab instances.

**States and look.** Tabs 20 apart over a border/subtle hairline.

**Accessibility.** role=tablist with role=tab items and aria-selected; arrow keys move, panels are role=tabpanel labelled by their tab.

**Tokens.** border/subtle.

**Built from.** [Tab](atoms.md#tab)

<a id="nav-item"></a>

### Nav item

**Spec** · Figma `8:164` · Code `NavItem` in `src/app/components/primitives/Navigation.tsx`

A destination in the Sidebar or Settings nav.

**Use**

- Expanded with icon and label; Collapsed as the icon alone, 40 wide, with the label in a Tooltip.

**Avoid**

- Actions: Nav items only navigate.
- Changing the icon when selected.

**Properties.** Layout Expanded | Collapsed. State Default | Hover | Selected. Icon (swap). Label (text).

**States and look.** The icon and label on text/secondary at rest. Hover state/hover and selected state/selected (J41), both under text/primary. 32 tall, 12 in, radius/control, an 18 icon, then Body/L 8 after it.

**Accessibility.** <nav> with aria-label. The current item has aria-current=page.

**Tokens.** text/secondary, text/primary, state/hover, state/selected, radius/control, Body/L.

**Code notes.** selected, icon, children; showLabel={false} in the closed Sidebar; SettingsRailItem in Settings.

<a id="nav-group-label"></a>

### Nav group label

**Spec** · Figma `8:165` · Code `Sidebar` in `src/app/components/Sidebar.tsx`

Heads a group of Nav items.

**Use**

- Studio in the Sidebar; group labels in Sub navs.

**Avoid**

- Showing it when the Sidebar is collapsed.

**Properties.** Label (text).

**States and look.** Label/Eyebrow on text/secondary (J85), 12 in on the Nav items' icon edge and 12 above them.

**Accessibility.** Names its group: the group is role=group, aria-labelledby the label. A group with no label on screen (Content, and every group of the closed Sidebar) keeps its name as aria-label.

**Tokens.** text/secondary, Label/Eyebrow.

**Code notes.** NavGroups. Library and Generate read without a heading, so their Content group draws none.

<a id="breadcrumb"></a>

### Breadcrumb

**Spec** · Figma `8:252` · Code `PageHeader` in `src/app/components/primitives/PageHeader.tsx`

One level up, before the page's name in the top bar.

**Use**

- Every page below an area root.

**Avoid**

- Repeating the current page; it is the title.

**Properties.** Parent (text).

**States and look.** The parent in Body/L on text/secondary, text/primary on hover, then a 16 chevron 8 from the words on each side. It shortens after the page's name does, down to 64.

**Accessibility.** Native <a> or router link; Enter activates. Never a <button> for navigation.

**Tokens.** text/secondary, text/primary, Body/L.

**Code notes.** PageHeader draws it from crumbs. The Breadcrumb primitive, a whole trail in Body/S, is on no screen.

<a id="account-row"></a>

### Account row

**Spec** · Figma `8:256` · Code `Sidebar` in `src/app/components/Sidebar.tsx`

The signed-in person at the foot of the Sidebar, and the way into Settings (D60).

**Use**

- One button that opens Settings, selected while a Settings page shows.
- In the closed Sidebar, the picture alone with a Settings Tooltip.

**Avoid**

- Workspace switching: that is the Workspace switcher at the top.

**Properties.** Name, Role (text).

**States and look.** 44 tall, with no box at rest. Avatar 36, 8, the name in Label/M over the role in Body/S on text/secondary 6 apart, and the 18 settings icon at the end on text/secondary. Hover state/hover and selected state/selected, at radius/control, reach 4 past the row on each side; on that fill the icon takes text/primary and the role text/item (J87).

**Accessibility.** A button named by the person, their role and Settings, with aria-current=page while Settings shows. A long name ends in an ellipsis with the whole name in title.

**Tokens.** text/primary, text/secondary, text/item, state/hover, state/selected, radius/control, Label/M, Body/S.

**Built from.** [Avatar](atoms.md#avatar)

**Code notes.** ProfileRow. The phone's menu drawer draws the same one.

<a id="workspace-switcher"></a>

### Workspace switcher

**Spec** · Figma `8:280` · Code `Sidebar` in `src/app/components/Sidebar.tsx`

Shows and switches the current workspace.

**Use**

- Top of the Sidebar, under the logo.

**Avoid**

- Putting it in the footer; switching changes everything below it.

**Properties.** State Default | Hover. Workspace (text).

**States and look.** 36 tall on surface/field under a border/strong hairline at radius/control: the name in Body/L 12 in, and a 16 chevron on text/secondary 8 from the end. Hover lays state/hover over the fill. Opens the Menu of workspaces with Current checked and Workspace settings last. In the closed Sidebar, a tile 40 wide with the workspace's initials in Label/XS caps.

**Accessibility.** A button labelled Workspace: name, with aria-haspopup=menu and aria-expanded; the list is a menu of menuitems. Arrow keys move, Enter picks, Escape closes and returns focus.

**Tokens.** surface/field, border/strong, state/hover, size/control-bar, radius/control, Body/L, Label/XS caps.

**Code notes.** WorkspaceSwitcher, one button open and closed. The phone's menu drawer draws the same one.

<a id="sub-nav-item"></a>

### Sub nav item

**Roadmap** · Figma `20:259` · Code: none yet

A page in the Brand Studio second-column nav.

**Use**

- Brand Studio Roadmap navigation.

**Avoid**

- Settings: it uses Nav item with icons (Settings nav).

**Properties.** State Default | Hover | Selected. Label, Count (text). Show count (boolean).

**States and look.** Text only; selected state/selected under text/primary.

**Accessibility.** <nav> with aria-label. The current item has aria-current=page.

**Tokens.** state/selected, Label/M.

**Code notes.** Roadmap: Brand Studio nav.

## Onboarding

<a id="progress-segments"></a>

### Progress segments

**Spec** · Figma `2126:44` · Code `ProgressSegments` in `src/app/components/onboarding/pieces.tsx` · Route `/onboarding`

How far through onboarding someone is: six segments, the current step counted as done.

**Use**

- Under the actions on every onboarding step except the last.

**Avoid**

- Numbers or step names beside it; the title says where you are.

**Properties.** Done 1 to 6.

**States and look.** Segments are 4 tall, 4 apart, radius/chip; text/primary when done, surface/sunken ahead.

**Accessibility.** role progressbar, aria-label Setup progress, aria-valuemin 0, aria-valuemax 6, aria-valuenow the steps done.

**Tokens.** text/primary, surface/sunken, radius/chip, space/4.

**Code notes.** done = Done; total stays 6.

<a id="workspace-preview"></a>

### Workspace preview

**Spec** · Figma `2126:177` · Code `WorkspacePreview` in `src/app/components/onboarding/pieces.tsx` · Route `/onboarding`

The card on the onboarding art that fills in as someone answers: You, Workspace, First up, Brand and Templates.

**Use**

- Only on the onboarding panel. Empty on the first step, Partial while answers arrive, Complete once the brand is in.

**Avoid**

- Making it interactive: it is decorative, like the panel it sits on.

**Properties.** State Empty | Partial | Complete.

**States and look.** 440 wide, 24 in, rows 24 apart, inside a 6 edge on border/raised, with Elevation/Floating. Skeletons are surface/skeleton. Brand colors and template thumbnails are content, not tokens.

**Accessibility.** Hidden from assistive tech with the panel (aria-hidden, inert).

**Tokens.** surface/raised, border/raised, surface/sunken, surface/skeleton, text/primary, text/secondary, radius/card, radius/sm, space/24, space/12, space/8.

**Built from.** [Avatar](atoms.md#avatar), [Preview well](atoms.md#preview-well)

**Code notes.** state = State.

## Rails

<a id="inspector-header"></a>

### Inspector header

**Spec** · Figma `9:110` · Code `InspectorHeader` in `src/app/components/builder/InspectorHeader.tsx`

Top of every editor rail: what is selected.

**Use**

- Element type tile, element name (the field name members see), more menu.

**Avoid**

- Showing form settings here.

**Properties.** Title (text). Type icon (swap).

**States and look.** Compact/Section title; 32 type tile on surface/sunken.

**Accessibility.** The name is a heading (h2) for the rail region; more is a labelled Icon button.

**Tokens.** surface/sunken, Compact/Section.

**Built from.** [Icon button](atoms.md#icon-button)

<a id="section-header"></a>

### Section header

**Spec** · Figma `9:150` · Code `InspectorControls` in `src/app/components/builder/InspectorControls.tsx`

Titles a rail section with up to two actions.

**Use**

- Position, Layout, Typography, Fill, Stroke, Effects, Canvas.

**Avoid**

- More than two actions.

**Properties.** Action None | One | Two. Title (text).

**States and look.** Compact/Section; actions are 24 Icon buttons. Sections pad 12 top and bottom and 16 at the sides, rows 12 apart, a border/subtle hairline below.

**Accessibility.** A heading (h3) inside the rail.

**Tokens.** Compact/Section, border/subtle.

<a id="switch-row"></a>

### Switch row

**Spec** · Figma `9:159` · Code `FieldInspector` in `src/app/components/builder/FieldInspector.tsx`

A rail setting that applies at once.

**Use**

- Members fill this in, Required.

**Avoid**

- Settings on pages: use Setting row.

**Properties.** Value On | Off. Label (text).

**States and look.** Compact/Row label and a Toggle on one 20 row; rows 12 apart.

**Accessibility.** role=switch with aria-checked. Space toggles. Takes effect at once, so no Save.

**Tokens.** Compact/Row label.

**Built from.** [Toggle](atoms.md#toggle)

<a id="applied-style"></a>

### Applied style

**Spec** · Figma `9:180` · Code `InspectorControls` in `src/app/components/builder/InspectorControls.tsx`

Shows the brand type style applied to a text element.

**Use**

- Replaces the font controls while a style is applied; Detach brings them back.

**Avoid**

- Picking styles from a dropdown: the section action opens Text styles.

**Properties.** State Default | Hover. Style name, Spec (text).

**States and look.** A filled 30 field with Ag, the style name and its size spec; Detach Icon button.

**Accessibility.** Button that opens Text styles, labelled with the style name; Detach is a labelled Icon button.

**Tokens.** field/fill, Compact/Value, Compact/Value strong.

**Built from.** [Icon button](atoms.md#icon-button)

<a id="layer-row"></a>

### Layer row

**Spec** · Figma `9:253` · Code `LayersPanel` in `src/app/components/builder/LayersPanel.tsx`

One element in the Layers panel.

**Use**

- Indent 16 per nesting level.

**Avoid**

- Showing hide and lock at rest: they appear on hover, except a lock that is on.

**Properties.** State Default | Hover | Selected. Locked No | Yes. Name (text). Icon (swap).

**States and look.** 30 tall; hover state/hover; selected state/selected; text/item at rest.

**Accessibility.** role=treeitem in a tree; arrow keys move, Enter selects; hide and lock are labelled toggle buttons.

**Tokens.** text/item, state/hover, state/selected, Compact/Value.

<a id="fill-row"></a>

### Fill row

**Spec** · Figma `9:254` · Code `FillPicker` in `src/app/components/builder/FillPicker.tsx`

One fill, stroke or effect in a rail list.

**Use**

- Fill, Stroke, Effects and Canvas sections; newest on top, 8 apart.

**Avoid**

- Separate sections for gradients: a gradient is a fill type.

**Properties.** Hex, Opacity (text).

**States and look.** Swatch, hex and opacity in a 30 filled field (opens the Color picker), then visibility and remove.

**Accessibility.** The field is a button labelled with the color; visibility and remove are labelled Icon buttons.

**Tokens.** field/fill, Compact/Value.

**Built from.** [Swatch](atoms.md#swatch), [Icon button](atoms.md#icon-button)

## Settings

<a id="setting-row"></a>

### Setting row

**Spec** · Figma `34:448` · Code `settingsShared` in `src/app/components/admin/settings/settingsShared.tsx`

One setting per row in a settings card.

**Use**

- Toggle for rules, Select for a choice, Button for an action, Segmented for 2 to 4 options (Theme).

**Avoid**

- A description line under the label.

**Properties.** Control Toggle | Select | Button | Segmented. Label (text). Show divider (boolean).

**States and look.** Label/M on the left, control on the right, a border/subtle hairline under it; hide the divider on the last row.

**Accessibility.** The control is labelled by the row label (aria-labelledby).

**Tokens.** border/subtle, Label/M.

**Built from.** [Toggle](atoms.md#toggle)

<a id="workspace-row"></a>

### Workspace row

**Spec** · Figma `35:585` · Code `WorkspacesCard` in `src/app/components/admin/settings/WorkspacesCard.tsx`

One workspace in Settings.

**Use**

- Workspaces card.

**Properties.** Current Yes | No.

**States and look.** Current: dark initials mark and a Current badge. Others: Switch.

**Accessibility.** A list (ul/li or role=list). Each row's main action is one focusable element; secondary actions are buttons with labels.

**Tokens.** surface/inverse, surface/soft, Label/M, Caption/M.

**Built from.** [Badge](atoms.md#badge)

<a id="member-row"></a>

### Member row

**Spec** · Figma `35:654` · Code `PeopleSection` in `src/app/components/admin/settings/PeopleSection.tsx`

One person in Settings People.

**Use**

- You (role locked), Member, Invited (Resend).

**Avoid**

- Changing your own role.

**Properties.** Kind You | Member | Invited.

**States and look.** Avatar, name and email, role Select, More (Remove, Transfer ownership). Invited puts Resend before the role, so the role and More line up with every other row.

**Accessibility.** A list (ul/li or role=list). Each row's main action is one focusable element; secondary actions are buttons with labels.

**Tokens.** Label/M, Caption/M.

**Built from.** [Avatar](atoms.md#avatar), [Select](atoms.md#select), [Icon button](atoms.md#icon-button)

<a id="invite-bar"></a>

### Invite bar

**Spec** · Figma `35:697` · Code `PeopleSection` in `src/app/components/admin/settings/PeopleSection.tsx`

Invites people by email with a role.

**Use**

- Top of Settings People; several emails separated by commas invite them all.

**Properties.** State Empty | Ready.

**States and look.** Invite is disabled until the email is valid.

**Accessibility.** A form with a labelled email input and role select.

**Tokens.** field/fill.

**Built from.** [Input](atoms.md#input), [Select](atoms.md#select), [Button](atoms.md#button)

<a id="link-table-row"></a>

### Link table row

**Spec** · Figma `36:567` · Code `LinkTable` in `src/app/components/admin/LinkTable.tsx`

One public link in the links table.

**Use**

- Settings Sharing and Insights.
- Expiring warns before a link stops; Revoked keeps its numbers and offers Restore.
- Insights lists live links only: revoked, expired and capped links are left out (J66). Settings Sharing keeps every link.

**Avoid**

- Revoke as a button beside Copy: one slip ends a live link.

**Properties.** Kind Header | Active | Expiring | Revoked.

**States and look.** Name with status Badge, template, opens, exports, last used, expiry, then Copy (Secondary S) and More. Revoke lives in More as a Danger item after a Divider and asks to confirm, so it never sits beside Copy (J53). Revoked rows offer Restore and More. Actions is one fixed width on every Kind so the columns line up.

**Accessibility.** A real <table> (or role=table) with header cells; row actions are labelled buttons.

**Tokens.** border/subtle, Label/M, Body/S, Caption/M.

**Built from.** [Badge](atoms.md#badge), [Button](atoms.md#button), [Icon button](atoms.md#icon-button)

**Code notes.** rows, renderActions, label; linkKind gives Active or Expiring (within 7 days); isLinkLive drops expired and capped links. Insights' Public links card since L10; SharingSection moves onto it in L11.

<a id="figma-connect-form"></a>

### Figma connect form

**Spec** · Figma `2174:7205` · Code `FigmaConnectForm` in `src/app/components/admin/settings/FigmaConnectForm.tsx` · Route `/settings/integrations`

Connect a workspace to Figma with a personal access token.

**Use**

- In Settings, Integrations, when Figma is not connected; the Import dialog sends admins here.

**Avoid**

- Showing the token after it is saved; the field is a password field.

**Properties.** State Default | Connecting | Error.

**States and look.** The label row carries How to get a token and ends where the field ends. The field and Connect share one row, centered on the field, so Connect stays beside the field in every state. Connect reads Connecting… and is disabled while it works; a failure shows under that row and never moves Connect.

**Accessibility.** The field is labelled Personal access token; the error is tied to it with aria-describedby.

**Tokens.** text/field-label, feedback/error-text, Label/M, Caption/M.

**Built from.** [Input](atoms.md#input), [Button](atoms.md#button)

## Shell

<a id="page-footer"></a>

### Page footer

**Spec** · Figma `34:409` · Code `FooterLinks` in `src/app/components/primitives/PageHeader.tsx`

Legal links at the bottom of every scrolling page.

**Use**

- Every app shell page; not the editor or focused flows.

**Properties.** No properties.

**States and look.** Body/S links on text/secondary, 24 apart and centered, 48 under the content and 32 over the panel's foot. Small: Caption/M, 16 apart, at every width below 1024 and on the public link page, where they share a line with Made using.

**Accessibility.** <footer> with links.

**Tokens.** text/secondary, Body/S, Caption/M.

**Code notes.** layout/Page.tsx draws it under every Sidebar page; the fill page and Generate place their own. Small is the small prop, and every width below 1024.
