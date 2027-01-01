<!-- GENERATED FILE. Edit docs/design-system/components.json, then run npm run ds:docs. -->

# Patterns

Organisms composed for one product area, with the route each one serves. 75 components. Read `../components.md` first for the rules every component follows; each entry below adds only what is specific to it.

| Component | Group | Status | Code |
|---|---|---|---|
| [Studio section tile](#studio-section-tile) | Brand Studio | Spec | `BrandOverview` |
| [Setup banner](#setup-banner) | Brand Studio | Spec | `BrandOverview` |
| [Manager header](#manager-header) | Brand Studio | Spec | `BrandDetailHeader` |
| [Asset grid](#asset-grid) | Brand Studio | Spec | `ColorsDetail` |
| [Style list](#style-list) | Brand Studio | Spec | `FontsDetail` |
| [Import source card](#import-source-card) | Brand Studio | Spec | `ImportDetail` |
| [Filter bar](#filter-bar) | Create templates | Spec | `AdminTemplates` |
| [Draft card](#draft-card) | Create templates | Spec | `DraftCard` |
| [Sources row](#sources-row) | Create templates | Spec | `NewTemplatePage` |
| [Size tile](#size-tile) | Create templates | Spec | `NewTemplatePage` |
| [Hub card/Sizes and variations](#hub-card-sizes-and-variations) | Create templates | Spec | `TemplateHubPage` |
| [Hub card/What members fill](#hub-card-what-members-fill) | Create templates | Spec | `TemplateHubPage` |
| [Hub card/Public links](#hub-card-public-links) | Create templates | Spec | `TemplateHubPage` |
| [Editor top bar](#editor-top-bar) | Create templates | Spec | `TemplateBuilder` |
| [Tool strip](#tool-strip) | Create templates | Spec | `TemplateBuilder` |
| [Variation switcher](#variation-switcher) | Create templates | Spec | `VariationSwitch` |
| [Size switcher](#size-switcher) | Create templates | Spec | `CanvasSizePicker` |
| [Zoom control](#zoom-control) | Create templates | Spec | `TemplateBuilder` |
| [Add panel](#add-panel) | Create templates | Spec | `ElementPalette` |
| [Form panel](#form-panel) | Create templates | Spec | `FieldListPanel` |
| [Selection toolbar](#selection-toolbar) | Create templates | Spec | `SelectionToolbar` |
| [Inspector section/Canvas](#inspector-section-canvas) | Create templates | Spec | `InspectorControls` |
| [Focused top bar](#focused-top-bar) | Create templates | Spec | `TemplateLinkPage` |
| [Device preview](#device-preview) | Create templates | Spec | `DevicePreview` |
| [Settings section](#settings-section) | Create templates | Spec | `TemplateLinkPage` |
| [Public links dialog](#public-links-dialog) | Create templates | Spec | `TemplateLinksDialog` |
| [Composer](#composer) | Generate | Spec | `ChatComposer` |
| [Composer menu](#composer-menu) | Generate | Spec | `AttachMenu` |
| [Generate home](#generate-home) | Generate | Spec | `GeneratePage` |
| [Result card](#result-card) | Generate | Spec | `ResultCard` |
| [Variation tile](#variation-tile) | Generate | Spec | `VariationTile` |
| [Edit panel](#edit-panel) | Generate | Spec | `EditorPanel` |
| [Chat state](#chat-state) | Generate | Spec | `ChatLoading` |
| [Template card](#template-card) | Home | Spec | `TemplateCard` |
| [Template shelf](#template-shelf) | Home | Spec | `PlatformShelf` |
| [Fill panel](#fill-panel) | Home | Spec | `TemplateFill` |
| [Fill layout](#fill-layout) | Home | Spec | `TemplateUsePage` |
| [Bulk fill drop zone](#bulk-fill-drop-zone) | Home | Spec | `BulkFillPage` |
| [Bulk export card](#bulk-export-card) | Home | Spec | `BulkFillPage` |
| [Public link page](#public-link-page) | Home | Spec | `PublicFillView` |
| [Insights filters](#insights-filters) | Insights | Spec | `FilterMenu` |
| [Stat row](#stat-row) | Insights | Spec | `Dashboard` |
| [Chart card](#chart-card) | Insights | Spec | `TrendCard` |
| [Ranked list card](#ranked-list-card) | Insights | Spec | `RankedListCard` |
| [Phone/Home](#phone-home) | Mobile | Spec | `Portal` |
| [Phone/Fill](#phone-fill) | Mobile | Spec | `TemplateUsePage` |
| [Phone/Generate](#phone-generate) | Mobile | Spec | `GeneratePage` |
| [Phone/Generate thread](#phone-generate-thread) | Mobile | Spec | `ChatThread` |
| [Phone/Quick edit](#phone-quick-edit) | Mobile | Spec | `QuickEdit` |
| [Settings nav](#settings-nav) | Settings | Spec | `SettingsAdmin` |
| [Settings card](#settings-card) | Settings | Spec | `SettingsCard` |
| [App shell](#app-shell) | Shell | Spec | `AppShell` |
| [Pre-app shell](#pre-app-shell) | Shell | Spec | `PreAppShell` |
| [Phone shell](#phone-shell) | Shell | Spec | `AppShell` |
| [Brand Studio nav](#brand-studio-nav) | Brand Studio | Roadmap | None yet |
| [Palette family](#palette-family) | Brand Studio | Roadmap | None yet |
| [Color roles card](#color-roles-card) | Brand Studio | Roadmap | None yet |
| [Pairings grid](#pairings-grid) | Brand Studio | Roadmap | None yet |
| [Scheme card](#scheme-card) | Brand Studio | Roadmap | None yet |
| [Type specimen card](#type-specimen-card) | Brand Studio | Roadmap | None yet |
| [Type roles card](#type-roles-card) | Brand Studio | Roadmap | None yet |
| [Element list](#element-list) | Brand Studio | Roadmap | None yet |
| [Element rules](#element-rules) | Brand Studio | Roadmap | None yet |
| [Proposed rules card](#proposed-rules-card) | Brand Studio | Roadmap | None yet |
| [Learned card](#learned-card) | Brand Studio | Roadmap | None yet |
| [Reference card](#reference-card) | Brand Studio | Roadmap | None yet |
| [Hub card/Checks](#hub-card-checks) | Create templates | Roadmap | None yet |
| [Hub card/Activity](#hub-card-activity) | Create templates | Roadmap | None yet |
| [Brand elements panel](#brand-elements-panel) | Create templates | Roadmap | None yet |
| [Test samples panel](#test-samples-panel) | Create templates | Roadmap | None yet |
| [Test issue panel](#test-issue-panel) | Create templates | Roadmap | None yet |
| [Post preview](#post-preview) | Home | Roadmap | None yet |
| [Phone/Profile](#phone-profile) | Mobile | Roadmap | None yet |
| [Phone/Studio](#phone-studio) | Mobile | Roadmap | None yet |
| [Coverage card](#coverage-card) | Brand Studio | Exploration | None yet |

## Brand Studio

<a id="studio-section-tile"></a>

### Studio section tile

**Spec** · Figma `40:2559` · Code `BrandOverview` in `src/app/components/admin/brand/BrandOverview.tsx` · Route `/brand-studio`

One Brand Studio section on its home page.

**Use**

- Colors, Logos, Fonts, Type styles, Images, Import in a three-column grid.
- Ready covers are SocialPaint brand art, the same for every workspace (J42): one brand family per section (Colors green, Logos and Import blue, Fonts violet and pink, Type styles purple, Images pink to peach) on a soft field of that family, with one oversized card that says what the section holds.

**Avoid**

- Mixing green with blue or pink on one cover.
- Text straight on the field: it always sits on a card.
- Flat cards: each card carries a 6 white edge at 45% and a shadow for its layer, Elevation/Overlay on a lower card and Elevation/Floating on the top one.

**Properties.** Section Colors | Logos | Fonts | Type styles | Images | Import. State Ready | Empty (Import has no Empty).

**States and look.** Thumbnail first: the cover carries a border/raised hairline at radius/card; title and count under it. Covers stay in Light in both themes, like the art they are. Empty keeps the gray cover with what to add and Not set up in feedback/warning-text.

**Accessibility.** The tile is a link to its section.

**Tokens.** green/*, blue/*, pink/*, purple/*, warm/* (the brand families), alpha/white-45, Elevation/Overlay, Elevation/Floating, surface/raised, border/raised, radius/card, feedback/warning-text.

<a id="setup-banner"></a>

### Setup banner

**Spec** · Figma `40:2601` · Code `BrandOverview` in `src/app/components/admin/brand/BrandOverview.tsx` · Route `/brand-studio`

Setup progress for Brand Studio.

**Use**

- Until every section is ready; the action jumps to the first missing section; Done can be dismissed for good.

**Properties.** Progress Partial | Done.

**States and look.** Five segments: accent/green when ready, border/strong when not; Done on wash/green.

**Accessibility.** Announced with role=status (polite).

**Built from.** [Button](atoms.md#button), [Icon button](atoms.md#icon-button)

<a id="manager-header"></a>

### Manager header

**Spec** · Figma `40:2663` · Code `BrandDetailHeader` in `src/app/components/admin/brand/BrandDetailHeader.tsx` · Route `/brand-studio/:category`

Header for a Brand Studio section page.

**Use**

- In the top bar: Brand Studio as the parent, the page's name and the Save status; Logos and Images add a filter row under it. A collection adds through its Add slot, so the header has no Primary.

**Properties.** Filter No | Yes.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Page header](organisms.md#page-header), [Save status](molecules.md#save-status), [Button](atoms.md#button), [Segmented control](molecules.md#segmented-control)

<a id="asset-grid"></a>

### Asset grid

**Spec** · Figma `40:2666` · Code `ColorsDetail` in `src/app/components/admin/brand/ColorsDetail.tsx` · Route `/brand-studio/colors, /logos, /images`

Grid of Asset cards with Add last.

**Use**

- Gap 16, five per row at 1120.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Asset card](molecules.md#asset-card)

**Code notes.** LogosDetail, ImagesDetail.

<a id="style-list"></a>

### Style list

**Spec** · Figma `40:2819` · Code `FontsDetail` in `src/app/components/admin/brand/FontsDetail.tsx` · Route `/brand-studio/typography, /type-styles`

The Fonts and Type styles list card.

**Use**

- Rows with a dashed Add row last.

**Properties.** Kind Fonts | Type styles.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Font row](molecules.md#font-row), [Type style row](molecules.md#type-style-row)

**Code notes.** TypeStylesDetail.

<a id="import-source-card"></a>

### Import source card

**Spec** · Figma `40:2924` · Code `ImportDetail` in `src/app/components/admin/brand/ImportDetail.tsx` · Route `/brand-studio/import`

One import source.

**Use**

- Figma (a file link) and Tokens (a JSON file); Imported reports what came in.

**Avoid**

- A link in a sentence: if Figma is not connected, the card shows Connect Figma.

**Properties.** Source Figma | Tokens. State Ready | Imported.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Input](atoms.md#input), [Button](atoms.md#button)

<a id="brand-studio-nav"></a>

### Brand Studio nav

**Roadmap** · Figma `24:465` · Code: none yet · Route `/brand-studio`

Second-column nav for the Brand Studio roadmap.

**Use**

- Foundations, Library and System groups.

**Avoid**

- Building before its phase; shipping Brand Studio uses section tiles.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Sub nav item](molecules.md#sub-nav-item), [Nav group label](molecules.md#nav-group-label)

**Code notes.** Roadmap.

<a id="palette-family"></a>

### Palette family

**Roadmap** · Figma `24:509` · Code: none yet · Route `/brand-studio/colors`

A color family column.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Palette swatch](molecules.md#palette-swatch)

**Code notes.** Roadmap.

<a id="color-roles-card"></a>

### Color roles card

**Roadmap** · Figma `24:524` · Code: none yet · Route `/brand-studio/colors`

Each role a color plays.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Color role row](molecules.md#color-role-row)

**Code notes.** Roadmap.

<a id="pairings-grid"></a>

### Pairings grid

**Roadmap** · Figma `24:554` · Code: none yet · Route `/brand-studio/colors`

Text on ground pairings with contrast.

**Avoid**

- Blocking a choice (D14).

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Pairing cell](molecules.md#pairing-cell)

**Code notes.** Roadmap.

<a id="scheme-card"></a>

### Scheme card

**Roadmap** · Figma `24:612` · Code: none yet · Route `/brand-studio/colors`

A color scheme with usage.

**Properties.** Name, Count (text).

**States and look.** A card: surface/card with Elevation/Card and its edge: border/raised, 0.5 at the top and bottom and 1 at the sides (CJ, 2026-12-14), at radius/card with 8 padding (J49, J50). The scheme tile sits inside at radius/xl with no shadow; the name and count sit under it inside the card.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card, radius/xl.

**Code notes.** Roadmap.

<a id="type-specimen-card"></a>

### Type specimen card

**Roadmap** · Figma `24:620` · Code: none yet · Route `/brand-studio/typography`

The brand font with how it is used.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card.

**Code notes.** Roadmap.

<a id="type-roles-card"></a>

### Type roles card

**Roadmap** · Figma `24:627` · Code: none yet · Route `/brand-studio/typography`

Brand type roles on their scale.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Type role row](molecules.md#type-role-row)

**Code notes.** Roadmap.

<a id="element-list"></a>

### Element list

**Roadmap** · Figma `24:638` · Code: none yet · Route `/brand-studio`

Brand elements with usage.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Element item](molecules.md#element-item)

**Code notes.** Roadmap.

<a id="element-rules"></a>

### Element rules

**Roadmap** · Figma `24:659` · Code: none yet · Route `/brand-studio`

The rules of one brand element.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Spec row](molecules.md#spec-row)

**Code notes.** Roadmap.

<a id="proposed-rules-card"></a>

### Proposed rules card

**Roadmap** · Figma `24:675` · Code: none yet · Route `/brand-studio`

Rules learned from edits.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Proposed rule row](molecules.md#proposed-rule-row)

**Code notes.** Roadmap.

<a id="learned-card"></a>

### Learned card

**Roadmap** · Figma `24:714` · Code: none yet · Route `/brand-studio`

What Generate learned from references.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Measure row](molecules.md#measure-row)

**Code notes.** Roadmap.

<a id="reference-card"></a>

### Reference card

**Roadmap** · Figma `24:781` · Code: none yet · Route `/brand-studio`

A reference graphic Generate learns from.

**Properties.** Status Learned | Needs a look. Name (text).

**States and look.** A card: surface/card with Elevation/Card and its edge: border/raised, 0.5 at the top and bottom and 1 at the sides (CJ, 2026-12-14), at radius/card with 8 padding (J49, J50). The reference image is the whole preview at its own aspect, at radius/xl with a border/raised hairline and no shadow; the name and status sit under it inside the card.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, border/raised, radius/card, radius/xl.

**Built from.** [Preview well](atoms.md#preview-well), [Status line](molecules.md#status-line)

**Code notes.** Roadmap.

<a id="coverage-card"></a>

### Coverage card

**Exploration** · Figma `24:737` · Code: none yet · Route `/brand-studio`

References per use case.

**Avoid**

- Building it: Exploration is a direction only.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Measure row](molecules.md#measure-row), [Button](atoms.md#button)

**Code notes.** Exploration.

## Create templates

<a id="filter-bar"></a>

### Filter bar

**Spec** · Figma `21:89` · Code `AdminTemplates` in `src/app/components/admin/AdminTemplates.tsx` · Route `/template-builder`

Filters a card grid.

**Use**

- Search icon that expands to a Search field, then status, size and sort Selects, then grid or list.
- Filters apply at once and live in the URL.

**Avoid**

- Use-case chips until the library has use cases (the live app filters by status, size and sort).

**Properties.** No properties.

**States and look.** When a filter empties the grid, the Empty state offers to clear it.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Icon button](atoms.md#icon-button), [Search field](molecules.md#search-field), [Select](atoms.md#select), [Segmented control](molecules.md#segmented-control)

<a id="draft-card"></a>

### Draft card

**Spec** · Figma `2102:3084` · Code `DraftCard` in `src/app/components/admin/AdminTemplates.tsx` · Route `/template-builder`

A template still in progress.

**Use**

- Up to three, most recent first, in an In progress section.

**Avoid**

- A status line or a count of member fields under the date (CJ, 2026-12-17).

**Properties.** Name, Edited (text).

**States and look.** A card on surface/card at radius/card with 12 padding and its edge: an 88 Preview well on surface/soft at radius/lg holding the template whole, then 16 after it the name in Label/M over when it was last edited in Caption/M on text/secondary, 8 apart and centred on the well. Hover lifts it to Elevation/Card hover.

**Accessibility.** One button that opens the template's hub, named by its text.

**Tokens.** surface/card, surface/soft, Elevation/Card, border/raised, radius/card, radius/lg, space/8, space/12, space/16, Label/M, Caption/M.

**Built from.** [Preview well](atoms.md#preview-well)

**Code notes.** Shown when the workspace has drafts.

<a id="sources-row"></a>

### Sources row

**Spec** · Figma `21:200` · Code `NewTemplatePage` in `src/app/components/admin/NewTemplatePage.tsx` · Route `/template-builder/start`

Import sources under the New template composer.

**Use**

- Figma frame and Upload an image or PDF.

**Avoid**

- Canva design before its Roadmap phase.

**Properties.** No properties.

**States and look.** Each opens its import dialog.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Button](atoms.md#button)

<a id="size-tile"></a>

### Size tile

**Spec** · Figma `21:228` · Code `NewTemplatePage` in `src/app/components/admin/NewTemplatePage.tsx` · Route `/template-builder/start`

Starts a blank template at a size.

**Use**

- Portrait, Square, Story, Landscape, Custom size; five in a row.

**Properties.** Name, Pixels (text).

**States and look.** A 64 well with the true aspect drawn inside.

**Accessibility.** Native <button>. Enter and Space activate. Visible focus ring. Disabled uses the disabled attribute; busy sets aria-busy.

**Built from.** [Preview well](atoms.md#preview-well)

<a id="hub-card-sizes-and-variations"></a>

### Hub card/Sizes and variations

**Spec** · Figma `23:165` · Code `TemplateHubPage` in `src/app/components/admin/TemplateHubPage.tsx` · Route `/template-builder/:id/overview`

Every size and variation as real renders.

**Use**

- One column per size, one row per variation; Add size and Add variation in the header.

**Properties.** No properties.

**States and look.** Cells render through SchemaRenderer.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Button](atoms.md#button), [Variation item](molecules.md#variation-item), [Preview well](atoms.md#preview-well)

<a id="hub-card-what-members-fill"></a>

### Hub card/What members fill

**Spec** · Figma `23:219` · Code `TemplateHubPage` in `src/app/components/admin/TemplateHubPage.tsx` · Route `/template-builder/:id/overview`

The fields members fill and the caption.

**Use**

- Edit form opens the editor in Form mode (openInForm, builder/startHandoff.ts).

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Button](atoms.md#button), [Member field row](molecules.md#member-field-row), [Caption box](molecules.md#caption-box)

<a id="hub-card-public-links"></a>

### Hub card/Public links

**Spec** · Figma `23:299` · Code `TemplateHubPage` in `src/app/components/admin/TemplateHubPage.tsx` · Route `/template-builder/:id/overview`

The template public links and Bulk fill.

**Use**

- New link opens the public link focused flow.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Button](atoms.md#button), [Link row](molecules.md#link-row), [Row link](molecules.md#row-link)

**Code notes.** TemplateLinksDialog.

<a id="editor-top-bar"></a>

### Editor top bar

**Spec** · Figma `23:391` · Code `TemplateBuilder` in `src/app/components/builder/TemplateBuilder.tsx` · Route `/template-builder/:id`

The top of the editor.

**Use**

- Back, template name, change status Badge; Design and Form at the center; undo, redo, Preview, Publish changes.

**Avoid**

- Test in the switch before Test mode.

**Properties.** No properties.

**States and look.** 48 tall on surface/raised with a border/subtle bottom edge.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Icon button](atoms.md#icon-button), [Badge](atoms.md#badge), [Segmented control](molecules.md#segmented-control), [Button](atoms.md#button)

**Code notes.** PublishDialog.

<a id="tool-strip"></a>

### Tool strip

**Spec** · Figma `23:441` · Code `TemplateBuilder` in `src/app/components/builder/TemplateBuilder.tsx` · Route `/template-builder/:id`

Floating insert tools on the stage.

**Use**

- Select, text, shape, image, element; the active tool shows Pressed.

**Properties.** No properties.

**States and look.** surface/raised, Elevation/Floating.

**Accessibility.** A toolbar (role=toolbar) with arrow-key movement.

**Built from.** [Icon button](atoms.md#icon-button)

<a id="variation-switcher"></a>

### Variation switcher

**Spec** · Figma `23:482` · Code `VariationSwitch` in `src/app/components/builder/VariationSwitch.tsx` · Route `/template-builder/:id`

The variations of the template.

**Use**

- Top center of the stage, with Add.

**Avoid**

- Naming variations.

**Properties.** No properties.

**Accessibility.** role=radiogroup (choice) or role=group (action set) with aria-label. Arrow keys move between segments; the selected one has aria-checked.

**Built from.** [Variation item](molecules.md#variation-item), [Icon button](atoms.md#icon-button)

<a id="size-switcher"></a>

### Size switcher

**Spec** · Figma `23:503` · Code `CanvasSizePicker` in `src/app/components/builder/CanvasSizePicker.tsx` · Route `/template-builder/:id`

The sizes of the template.

**Use**

- Bottom center of the stage, with Add.

**Properties.** No properties.

**Accessibility.** role=radiogroup (choice) or role=group (action set) with aria-label. Arrow keys move between segments; the selected one has aria-checked.

**Built from.** [Size item](molecules.md#size-item), [Icon button](atoms.md#icon-button)

**Code notes.** SizeGallery.

<a id="zoom-control"></a>

### Zoom control

**Spec** · Figma `23:533` · Code `TemplateBuilder` in `src/app/components/builder/TemplateBuilder.tsx` · Route `/template-builder/:id`

Zoom level.

**Use**

- Bottom right; opens Zoom to fit, 50%, 100%, 200%.

**Properties.** No properties.

**Accessibility.** Button with aria-haspopup=listbox and aria-expanded; the list is role=listbox with options. Arrow keys move, Enter picks, Escape closes and returns focus.

<a id="add-panel"></a>

### Add panel

**Spec** · Figma `39:2147` · Code `ElementPalette` in `src/app/components/builder/ElementPalette.tsx` · Route `/template-builder/:id`

Element insertion grid.

**Use**

- Twelve Element tiles in three columns, then Import (Figma, Auto build).
- Collapses to give Layers room once a template is built.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Icon button](atoms.md#icon-button), [Element tile](molecules.md#element-tile)

<a id="form-panel"></a>

### Form panel

**Spec** · Figma `39:2267` · Code `FieldListPanel` in `src/app/components/builder/FieldListPanel.tsx` · Route `/template-builder/:id`

The editor left panel in Form mode.

**Use**

- Form field rows in fill order with a count.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Form field row](molecules.md#form-field-row)

<a id="selection-toolbar"></a>

### Selection toolbar

**Spec** · Figma `39:2432` · Code `SelectionToolbar` in `src/app/components/builder/SelectionToolbar.tsx` · Route `/template-builder/:id`

Floats 8 above the selected element.

**Use**

- Text adds a style chip that opens the type style list; order, duplicate and delete for every element.

**Avoid**

- Repeating rail controls beyond the style shortcut.

**Properties.** Kind Text | Shape.

**States and look.** surface/raised, border/raised, radius/md, Elevation/Floating.

**Accessibility.** A toolbar (role=toolbar) labelled Selection.

**Built from.** [Icon button](atoms.md#icon-button)

<a id="inspector-section-canvas"></a>

### Inspector section/Canvas

**Spec** · Figma `39:2435` · Code `InspectorControls` in `src/app/components/builder/InspectorControls.tsx` · Route `/template-builder/:id`

The rail when nothing is selected.

**Use**

- Size Select, Background fills, background image with Replace and remove, Effects.

**Avoid**

- A separate Gradient section: gradient is a fill type.

**Properties.** No properties.

**States and look.** Compact density.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Section header](molecules.md#section-header), [Select](atoms.md#select), [Fill row](molecules.md#fill-row), [Icon button](atoms.md#icon-button)

<a id="focused-top-bar"></a>

### Focused top bar

**Spec** · Figma `23:624` · Code `TemplateLinkPage` in `src/app/components/admin/TemplateLinkPage.tsx` · Route `/template-builder/:id/links/:linkId`

The top of a focused flow.

**Use**

- Close, breadcrumb and step title, the one Primary.

**Properties.** Title (text).

**States and look.** Esc closes when nothing is unsaved; otherwise it asks first.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Icon button](atoms.md#icon-button), [Breadcrumb](molecules.md#breadcrumb), [Button](atoms.md#button)

<a id="device-preview"></a>

### Device preview

**Spec** · Figma `23:703` · Code `DevicePreview` in `src/app/components/admin/DevicePreview.tsx` · Route `/template-builder/:id/links/:linkId`

The visitor's page, as it will look, at device size beside the link's settings.

**Use**

- A Phone and Desktop switch above it, Phone first. The page inside is the real public page in a window of the device's own size, phone 390 by 844 and desktop 1280 by 800, scaled down to fit the room and never up, so the graphic shows as large as the page itself shows it.
- Updates as the settings change; it takes no clicks and scrolls.

**Avoid**

- A mock of the page with a small graphic in a gray well; the preview is the page.

**Properties.** Device Phone | Desktop.

**States and look.** The window sits at radius/xl on surface/page with a border/raised hairline, centered in the preview column on surface/stage (64 top, 40 at the sides and bottom, the switch 24 above it). Each window holds the Public link page as it is laid out at that width, at its first step, since the preview takes no clicks. Content uses the tenant logo, colors and fonts.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/stage, surface/page, border/raised, radius/xl, space/64, space/40, space/24.

**Built from.** [Segmented control](molecules.md#segmented-control), [Public link page](#public-link-page)

**Code notes.** TemplateLinkPage.

<a id="settings-section"></a>

### Settings section

**Spec** · Figma `24:782` · Code `TemplateLinkPage` in `src/app/components/admin/TemplateLinkPage.tsx` · Route `/template-builder/:id/links/:linkId`

A titled group of fields in a focused flow.

**Use**

- Title Label/L 12 over the fields, fields 24 apart (J39), sections 32 apart.

**Avoid**

- Settings pages: use Settings card.

**Properties.** Title (text).

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Field](molecules.md#field), [Toggle](atoms.md#toggle)

<a id="public-links-dialog"></a>

### Public links dialog

**Spec** · Figma `2174:5662` · Code `TemplateLinksDialog` in `src/app/components/admin/TemplateLinksDialog.tsx` · Route `/template-builder/:id/overview`

Every public link for one template, opened from the template's hub.

**Use**

- New link adds one; each row shows its name, when it was made or last used, opens against its limit, and Copy, Edit and More (Regenerate, Revoke). A reached limit or a revoked link carries a Badge.

**Avoid**

- Editing a link here; Edit opens the link's own page.

**Properties.** State Links | Just created | Empty | Loading | Error.

**States and look.** Loading uses Skeletons; Error uses the inline Error state; Just created shows a Positive Alert.

**Accessibility.** role=dialog with aria-modal and aria-labelledby the title. Focus moves in on open, is trapped, and returns to the trigger on close. Escape closes.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, surface/backdrop, Elevation/Backdrop, radius/card, border/subtle.

**Built from.** [Button](atoms.md#button), [Icon button](atoms.md#icon-button), [Badge](atoms.md#badge), [Alert](molecules.md#alert), [Skeleton](atoms.md#skeleton), [Error state](molecules.md#error-state)

**Code notes.** PublicLinksBody.

<a id="hub-card-checks"></a>

### Hub card/Checks

**Roadmap** · Figma `23:261` · Code: none yet · Route `/template-builder/:id/overview`

Results of the last Test run.

**Use**

- Issues first, then passes.

**Avoid**

- Building before Test mode.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Button](atoms.md#button), [Issue callout](molecules.md#issue-callout), [Check row](molecules.md#check-row)

**Code notes.** Roadmap: Test mode.

<a id="hub-card-activity"></a>

### Hub card/Activity

**Roadmap** · Figma `23:357` · Code: none yet · Route `/template-builder/:id/overview`

Exports over 30 days.

**Use**

- Metric with accent/green bars.

**Avoid**

- Building before its phase.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Metric](molecules.md#metric)

**Code notes.** Roadmap.

<a id="brand-elements-panel"></a>

### Brand elements panel

**Roadmap** · Figma `23:537` · Code: none yet · Route `/template-builder/:id`

Brand elements to drag onto the canvas.

**Use**

- Foot of the Layers panel.

**Avoid**

- Building before its phase.

**Properties.** No properties.

**States and look.** Each tile shows a small live preview of its element on surface/stage (radius/sm, 80 by 48) over its name: an Apply button, a Detail tag, a Stat, the Logo. Previews are the brand's own elements, drawn small, never a placeholder block.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Tag](atoms.md#tag), [Logo/Mark](atoms.md#logo-mark)

**Code notes.** Roadmap.

<a id="test-samples-panel"></a>

### Test samples panel

**Roadmap** · Figma `23:558` · Code: none yet · Route `/template-builder/:id`

Test mode left panel.

**Use**

- Each sample renders across every size and variation.

**Avoid**

- Building before Test mode.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Sample row](molecules.md#sample-row), [Button](atoms.md#button)

**Code notes.** Roadmap: Test mode.

<a id="test-issue-panel"></a>

### Test issue panel

**Roadmap** · Figma `23:595` · Code: none yet · Route `/template-builder/:id`

Test mode right panel.

**Use**

- The selected issue, its fixes, Apply fix.

**Avoid**

- Building before Test mode.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Status line](molecules.md#status-line), [Fix option](molecules.md#fix-option), [Button](atoms.md#button)

**Code notes.** Roadmap: Test mode.

## Generate

<a id="composer"></a>

### Composer

**Spec** · Figma `21:199` · Code `ChatComposer` in `src/app/components/chat/ChatComposer.tsx` · Route `/generate, /template-builder/start`

Where a request starts.

**Use**

- Generate: the chat composer with Detail tags, the template Select, the inline Stepper (1 to 4, default 2) and Send. Enter sends; Shift Enter adds a line.
- New template: the paste target for a Figma link.
- Size=Phone docked at the bottom of Phone/Generate and the thread.

**Avoid**

- Describe-to-create, Canva links and the size Select on New template before their Roadmap phase.

**Properties.** Kind New template | Generate. Size Default | Phone (Generate only: 358 wide, Touch/Value text, 40 Attach and Send, the Touch Stepper; Detail tags and the template Select move to the Attach sheet).

**States and look.** New template: surface/field, border/field, radius/composer. Generate floats as glass (D39): surface/shell at 65% (the surface beneath) with Elevation/Glass at radius/glass and no border (J40, J48), docked over the thread on desktop and phones. Generate is two rows: the message on top, then Attach (paperclip, 32) on the left and the Stepper and Send on the right; 18 and 20 in, 12 at the foot.

**Accessibility.** A form; the text area is labelled by the page question; Send is a labelled button.

**Tokens.** surface/shell, Elevation/Glass, radius/glass, Body/L.

**Built from.** [Icon button](atoms.md#icon-button), [Select](atoms.md#select), [Stepper](atoms.md#stepper), [Send button](atoms.md#send-button)

**Code notes.** NewTemplatePage for New template.

<a id="composer-menu"></a>

### Composer menu

**Spec** · Figma `38:2015` · Code `AttachMenu` in `src/app/components/chat/AttachMenu.tsx` · Route `/generate`

The plus menu of the Generate composer.

**Use**

- Output (Platform), Upload (Photo, File), Details (Headline, Date and time, Location).
- A set detail shows as a Detail tag in the composer and as the row value.

**Properties.** No properties.

**States and look.** Solid like Menu (surface/raised, Elevation/Overlay, border/raised edge), 260 wide at radius/glass, 6 in; scrolls past its max height.

**Accessibility.** role=menu with menuitem rows; arrow keys move, Enter activates, Escape closes and returns focus to the trigger. Type-ahead jumps by first letter.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, radius/glass.

**Built from.** [Menu label](molecules.md#menu-label), [Menu row](molecules.md#menu-row), [Menu item](molecules.md#menu-item)

<a id="generate-home"></a>

### Generate home

**Spec** · Figma `38:2131` · Code `GeneratePage` in `src/app/components/generate/GeneratePage.tsx` · Route `/generate`

The Generate landing page.

**Use**

- One Title/Display question, the Composer about a third down the viewport, then Recent with the last four chats.

**Avoid**

- A second heading or explainer.

**Properties.** No properties.

**States and look.** Recent hides when there are no chats.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Composer](#composer), [Section heading](molecules.md#section-heading), [Chat card](molecules.md#chat-card)

**Code notes.** RecentChats.

<a id="result-card"></a>

### Result card

**Spec** · Figma `21:311` · Code `ResultCard` in `src/app/components/primitives/Previews.tsx` · Route `/generate/c/:id`

A generated post.

**Use**

- Size switcher, pixel meta, Edit and Download on top; the render; the caption; Copy caption and Download all.

**Properties.** State Ready | Loading.

**States and look.** A card on surface/card with Elevation/Card and its edge, 16 in and 16 between parts: the top row, a 400 stage on surface/inverse at radius/xl, the caption on surface/page 20 in at radius/xl, then Copy caption and Download together at the right. Icons swap to a check for 2 seconds after copy or download; Loading shows a skeleton stage.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, border/raised, surface/inverse, surface/page, radius/card, radius/xl.

**Built from.** [Segmented control](molecules.md#segmented-control), [Icon button](atoms.md#icon-button), [Preview well](atoms.md#preview-well), [Button](atoms.md#button)

<a id="variation-tile"></a>

### Variation tile

**Spec** · Figma `21:327` · Code `VariationTile` in `src/app/components/primitives/Previews.tsx` · Route `/templates/:id/chat`

One variation in the template chat picker.

**Use**

- The template drawn in that variation and its number.

**Properties.** State Default | Hover | Selected. Name (text).

**States and look.** An 88 ring at radius/lg, 4 in, round an 80 square thumbnail on surface/stage at radius/xl; the name 8 under it. Hover rings it 2 on border/strong, selected 2 on text/primary.

**Accessibility.** Native radio inside a named group. Arrow keys move the choice.

**Tokens.** surface/stage, border/strong, text/primary, radius/lg, radius/xl, Label/S.

**Built from.** [Preview well](atoms.md#preview-well)

<a id="edit-panel"></a>

### Edit panel

**Spec** · Figma `2171:138` · Code `EditorPanel` in `src/app/components/generate/EditorPanel.tsx` · Route `/generate/c/:id`

Change a Generate result's details without opening the editor, then save or download it.

**Use**

- Beside a result after Edit details; tabs pick the size; fields are the template's member fields.

**Avoid**

- Layout controls; members never drag on a canvas.

**Properties.** No properties.

**States and look.** 340 wide on surface/raised at radius/card. Save to Library confirms in place, with Saved to Library. and Open in the builder where the button was.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/raised, border/raised, radius/card, Title/Card.

**Built from.** [Segmented control](molecules.md#segmented-control), [Field](molecules.md#field), [Button](atoms.md#button)

**Code notes.** SaveToLibrary.

<a id="chat-state"></a>

### Chat state

**Spec** · Figma `2171:237` · Code `ChatLoading` in `src/app/components/generate/ChatLoadStates.tsx` · Route `/generate/c/:id`

A Generate thread before it can show.

**Use**

- Loading holds the shape of a turn with Skeletons; Not found and Error use the Error state with one next step.

**Avoid**

- A spinner in the middle of an empty page.

**Properties.** State Loading | Not found | Error.

**States and look.** Skeletons pulse on motion/duration/pulse.

**Accessibility.** Loading is aria-busy with the label Loading chat.

**Tokens.** surface/skeleton.

**Built from.** [Skeleton](atoms.md#skeleton), [Error state](molecules.md#error-state)

**Code notes.** ChatUnavailable for Not found and Error.

## Home

<a id="template-card"></a>

### Template card

**Spec** · Figma `21:45` · Code `TemplateCard` in `src/app/components/templates/TemplateCard.tsx` · Route `/templates, /template-builder`

A template in a card grid.

**Use**

- Members: details show pixel size and variation count; exports and variation dots hidden.
- Admins: details show use case and sizes, variation dots and exports.
- Grid gaps 16; four across at 1440, three under 1280.
- Size=Phone in the two-column phone grid (Phone/Home, Phone/Generate).

**Avoid**

- A gray well around the graphic on members' cards: there the graphic is the whole preview (J50). Admins' cards in Create templates keep it in a surface/sunken well (CJ, 2026-12-17).

**Properties.** Size Default | Phone (173 wide, Default and Loading only; exports and variation dots hidden). State Default | Hover | Loading. Name, Details, Exports (text).

**States and look.** A card: surface/card with Elevation/Card and its edge: border/raised, 0.5 at the top and bottom and 1 at the sides (CJ, 2026-12-14), at radius/card with 8 padding (J49, J50). The graphic is the whole preview, at the template's own aspect, at radius/xl with a border/raised hairline and no shadow; name Label/M and details Caption/M sit under it inside the card, 16 below and 8 in from the graphic's edges. On hover the card lifts to Elevation/Card hover at once, with no animation (J54), and shows a Secondary More button on the graphic's top-right corner, so the name and details never move. Loading shows a full-width well and two skeleton lines, the same height as the card.

**Accessibility.** The card is a link to the template; More is a labelled Icon button.

**Tokens.** surface/card, Elevation/Card, Elevation/Card hover, border/raised, radius/card, radius/xl, space/8, space/16, Label/M, Caption/M.

**Built from.** [Preview well](atoms.md#preview-well), [Color dot](atoms.md#color-dot)

**Code notes.** BuilderTemplateCard for admins; its More is a Secondary RowMenu (variant filled).

<a id="template-shelf"></a>

### Template shelf

**Spec** · Figma `37:1825` · Code `PlatformShelf` in `src/app/components/templates/PlatformShelf.tsx` · Route `/templates`

One size group in the Library.

**Use**

- Section heading with the format name and count, View all, up to four cards in a row.

**Avoid**

- More than one row per group.

**Properties.** No properties.

**States and look.** Cards scroll sideways past four.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Section heading](molecules.md#section-heading), [Template card](#template-card)

<a id="fill-panel"></a>

### Fill panel

**Spec** · Figma `37:1904` · Code `TemplateFill` in `src/app/components/TemplateFill.tsx` · Route `/templates/:id`

The member fill panel on a template page.

**Use**

- Variation and size first, then fields in Form order, then the caption with Copy on its label row, then Download.
- Download is the last item in the panel (J64): a Primary Button filling the panel's width, 24 under the caption, in the form's flow with no glass. The saved line sits 8 over it when shown.

**Avoid**

- Helper text; placeholders come from the template.

**Properties.** Show saved (boolean, off): Saved on this device over Download. The member page keeps no draft, so it draws none; the Public link page draws the same line at the foot of its form.

**States and look.** One card: surface/card with Elevation/Card at radius/card, 20 padding all round, 24 between items, with no title drawn. Variation is a row of 24 Color dots, numbered Variation 1, Variation 2 (D27), over a Divider. Switching size or variation keeps everything typed.

**Accessibility.** A labelled region (aria-labelledby its title, which is drawn for assistive tech only); the variation dots are a radio group labelled Variation.

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Field](molecules.md#field), [Color dot](atoms.md#color-dot), [Divider](atoms.md#divider), [Upload field](molecules.md#upload-field), [Caption box](molecules.md#caption-box), [Select](atoms.md#select), [Button](atoms.md#button)

**Code notes.** TemplateUsePage; DetailsPanel with titleHidden and footerInFlow, the saved line as its footer lead. Below 1024 the saved line and Download move to the Action bar (L13).

<a id="fill-layout"></a>

### Fill layout

**Spec** · Figma `37:1996` · Code `TemplateUsePage` in `src/app/components/TemplateUsePage.tsx` · Route `/templates/:id`

The member template page body.

**Use**

- Live preview fills the remaining width on surface/stage; Fill panel 380 on the right.
- Bulk fill and Public link are Secondary buttons in the page header.

**Properties.** No properties.

**States and look.** The graphic is centered at its real aspect; it is tenant content.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Fill panel](#fill-panel)

<a id="bulk-fill-drop-zone"></a>

### Bulk fill drop zone

**Spec** · Figma `37:2112` · Code `BulkFillPage` in `src/app/components/bulk/BulkFillPage.tsx` · Route `/templates/:id/bulk`

The CSV drop target for Bulk fill.

**Use**

- Choose CSV and Download starter CSV; after a drop, each row becomes a draft with its own errors.

**Properties.** State Default | Drag over.

**States and look.** The drop zone is the card: a border/control dashed edge on surface/card at radius/card, 48 above and below and 32 at the sides, its parts 16 apart: the upload icon in a 48 circle on surface/soft, the title in Title/Card, then Choose CSV (Primary) and Download starter CSV (Secondary) 8 apart. Drag over: wash/green with a 1.5 accent/green dashed edge, the title saying Drop to fill one graphic per row; the wash stays light in Dark, so the zone keeps its Light mode (J43).

**Accessibility.** Choose CSV is a <button> that opens the file picker, and a press anywhere on the zone opens it too; the zone is the drop target.

**Tokens.** surface/card, border/control, surface/soft, wash/green, accent/green, radius/card, Title/Card.

**Built from.** [Button](atoms.md#button)

<a id="bulk-export-card"></a>

### Bulk export card

**Spec** · Figma `2174:6230` · Code `BulkFillPage` in `src/app/components/bulk/BulkFillPage.tsx` · Route `/templates/:id/bulk`

The last step of Bulk fill: graphics rendering one row at a time, then what came out.

**Use**

- Rendering shows the row count and a Progress bar with Stop after this row; Done, Stopped and Nothing rendered say what is in the ZIP and why rows were left out, then Start over or Back to the template.

**Avoid**

- Hiding skipped or failed rows; each one is named.

**Properties.** State Rendering | Done | Stopped | Nothing rendered.

**States and look.** A Card on surface/raised; the title is Label/L and the notes Body/S in text/secondary.

**Accessibility.** The Progress bar is labelled Bulk export progress; the result title is announced.

**Tokens.** surface/raised, Elevation/Card, radius/card, Label/L, Body/S.

**Built from.** [Progress bar](atoms.md#progress-bar), [Button](atoms.md#button)

**Code notes.** The running and done steps.

<a id="public-link-page"></a>

### Public link page

**Spec** · Figma `5:2` and `8:800` in SocialPaint · Public Link Page (`IV0Ei0G7eO76SbISnMBT6S`), not in the library (D53) · Code `PublicFillView` in `src/app/public/PublicFillView.tsx` · Route `/l/:token`

The page a public link opens: a visitor fills the template in, downloads the graphic and posts it, with no account.

**Use**

- Two steps (D53). The details: the form alone, with Download across its foot. The caption, once a download or a share finishes: the caption's Card in the form's place, with Edit details, then Post to LinkedIn. An empty required field, a closed share sheet or a failed export stays on the details.
- Edit details gives the form back with every entry, the photo and its crop. Download there makes a new file and opens the caption again, with whatever the visitor wrote in it. Post to LinkedIn gives it back too, at the field, when a required one was emptied while the file was being made.
- From 1024, two columns 40 apart, 652 to 556, centred: 48 in at the sides up to a 1248 wide window, then half the window plus 528 wide, up to 1520, and 32 over and under. Left, the workspace's logo or name, the link's heading, and the step's Card. Right, held 32 from the window's top while they scroll, Live preview on a Card: its label with the size the graphic downloads at, over the graphic on its stage.
- Its words fit any graphic (D50). What is particular to a link comes from its heading and its template, as a photo's name does. The browser tab repeats the heading, and a pasted link previews as SocialPaint (D51).
- Neighbouring short answers (text and dropdowns) sit two across, and so do neighbouring photos; an odd one leads at full width, as a name does over a job title and a company. A paragraph takes the row. A joined line's entries stay together.
- A template with no caption has one step: once a file exists, Download turns into Download again with Post to LinkedIn beside it. A link with nothing to edit (no fields and one variation) has Download again in the caption's step, where Edit details would be.
- Under 1024, one column in the same order, with the step's buttons in the Action bar. With nothing to fill in and no variation to choose, the form's Card goes.

**Avoid**

- A line that explains the page. The steps and their buttons say it (principle 5).
- A line that assumes an event, a speaker or a network. Only Post to LinkedIn names one, because it opens LinkedIn.
- A mock post around the graphic.
- Unmounting the form while the caption is up: a photo's file name and its uncropped original live in its field.

**Properties.** No properties: the variations, the fields and the caption come from the template and the link. The step is the page's own state, with no address and no history entry.

**States and look.** Loading is the page's shape in Skeletons; a link that no longer opens is an Error state on its own. A graphic that can't be drawn leaves an Error state on the preview's Card, in the stage's place. The stage is surface/inverse at radius/xl, as on the Result card, and surface/stage in Dark, where surface/inverse turns white. It hugs the graphic, 32 round it (16 under 1024), so a wide graphic gets a shorter stage. It grows to the shape it is drawn in, 514 by 550, and still to 550 tall in a narrower column, or to the height the window leaves, never under 360, whichever is less. The graphic keeps its own aspect at radius/xl under a border/raised hairline with Elevation/Card, and stops at 480 wide under 1024. The form's Inputs and Text areas are outlined here and nowhere else: select/fill under a select/border hairline, select/border-hover on hover, with focus and errors as on every Input, and 12 at the sides, as its Selects have. A photo's label sits 16 over its drop zone. The caption's Text area stays filled, starts 320 tall and grows with its text, 12 in at the sides and 16 from the box to the capitals of its first and last lines, with the buttons 40 under it. Edit details and Download again are Secondary and hug their words; the Primary beside them takes the rest.

**Accessibility.** One h1, then an h2 for Live preview and for Post caption, each naming its region; the form sits in a region named Details. Focus follows the step, to the caption's title and back to the Details region, with no ring on either, since neither can be pressed, and the card comes into view when it is out of it. Under 1024 the Action bar is a region named for its step, Download or Post. An error sits under its field, and the first field with one takes focus and scrolls into view whole, clear of the Action bar. In one step, Download again keeps the focus Download had.

**Tokens.** surface/shell, surface/card, surface/inverse, surface/stage, select/fill, select/border, select/border-hover, field/fill, border/raised, border/subtle, Elevation/Card, radius/card, radius/xl, Title/Display, Label/M, Caption/M, space/48, space/40, space/32, space/24, space/16, space/12, space/8.

**Built from.** [Card](organisms.md#card), [Field](molecules.md#field), [Upload field](molecules.md#upload-field), [Text area](atoms.md#text-area), [Button](atoms.md#button), [Action bar](molecules.md#action-bar), [Skeleton](atoms.md#skeleton), [Error state](molecules.md#error-state)

**Code notes.** TemplateFill (variant="public") holds the state, the step included, and passes the buttons in. fieldSpans.ts in src/lib/publicLink pairs the fields. PublicFillPage names the browser tab.

<a id="post-preview"></a>

### Post preview

**Roadmap** · Figma `2212:7197` · Code: none yet · Route `/l/:token`

The post as the visitor's network will see it, on the public link page's stage.

**Use**

- From 1024 the post is as wide as lets the whole graphic show: the smallest of 480, the stage's width, and its height less the post's chrome, times the graphic's ratio.
- The Device preview shows it in the link page editor.

**Avoid**

- A gray well around the graphic; the post is the frame.

**Properties.** Name, Role, Caption (text); Show caption.

**States and look.** The visitor's photo, or a person icon on surface/soft; name Label/M and title Caption/M 6 apart, one line each; the caption to three lines; the graphic edge to edge at its own aspect.

**Accessibility.** An article inside the stage region labelled Preview; the graphic is the template's rendering.

**Tokens.** surface/raised, border/strong, surface/soft, radius/lg, Label/M, Caption/M, Body/M, space/16, space/12, space/6.

**Code notes.** Not in code since D48 (2026-12-29): the Public link page shows the graphic on its own, and its caption on a Card in the form's place once a file exists (D53).

## Insights

<a id="insights-filters"></a>

### Insights filters

**Spec** · Figma `41:2657` · Code `FilterMenu` in `src/app/components/admin/insights/FilterMenu.tsx` · Route `/insights`

Period, template, member and platform filters.

**Use**

- Export CSV at the end of the row.

**Properties.** No properties.

**States and look.** Filters change every card at once and live in the URL.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Select](atoms.md#select), [Button](atoms.md#button)

**Code notes.** exportCsv.

<a id="stat-row"></a>

### Stat row

**Spec** · Figma `41:2686` · Code `Dashboard` in `src/app/components/admin/Dashboard.tsx` · Route `/insights`

Four Stat cards.

**Use**

- Exports, Opens, Posted to LinkedIn, Active members.

**Properties.** No properties.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Stat card](molecules.md#stat-card)

**Code notes.** kpis.ts; StatCard.

<a id="chart-card"></a>

### Chart card

**Spec** · Figma `2090:3030` · Code `TrendCard` in `src/app/components/admin/insights/TrendCard.tsx` · Route `/insights`

A daily line for the chosen metric.

**Use**

- Metric switch (Exports, Opens, Posted); range on the right; Tooltip on hover.
- At rest the busiest day is highlighted with its Marker, Guide and Tooltip.
- Size=Phone below 768: the switch full width, then the highlighted day read out on one line (date in Body/S on text/secondary, value in Label/M) with the range on its right; tapping the plot moves the highlight to the nearest day.

**Avoid**

- A Tooltip over its own Marker or above the plot, where a high point pushes it into the switch.
- A floating Tooltip on phones.
- Markers or value labels on every day.

**Properties.** Size Default | Phone.

**States and look.** Line 2px in the metric's series accent (accent/green for Exports) with round caps and joins, a monotone curve through each day's value so it never dips below zero, running the full width of the gridlines; zero days sit on the baseline. The area under it fills with the accent at 50% at the top of the plot fading to clear at the baseline. Highlighted day: a 1px border/strong Guide from the top gridline to the baseline and an 8 Marker with a 2px surface/card ring. Three gridlines on border/subtle; axes Caption/S in sentence case (text/secondary until Q9); x labels centered under their day and kept inside the gridlines. The Tooltip sits beside its Marker, 8 from the ring, level with the point and clamped inside the plot; past two thirds of the width it takes the left side.

**Accessibility.** The chart has an aria-label summary and a visually hidden data table.

**Tokens.** surface/card, Elevation/Card, radius/card, accent/green, accent/blue, accent/purple, border/strong, border/subtle, Caption/S, Caption/M.

**Built from.** [Segmented control](molecules.md#segmented-control), [Tooltip](atoms.md#tooltip)

<a id="ranked-list-card"></a>

### Ranked list card

**Spec** · Figma `41:2812` · Code `RankedListCard` in `src/app/components/admin/insights/RankedListCard.tsx` · Route `/insights`

A ranked list: each row a name and its count, highest first.

**Use**

- Top templates, Top members.

**Properties.** No properties.

**States and look.** Rows are separated by border/subtle hairlines, with one above the first row and one below the last; no share bars. Beside the Chart card it stretches to the chart's height, with the rows at the top.

**Accessibility.** A list (ul/li or role=list). Each row's main action is one focusable element; secondary actions are buttons with labels.

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Button](atoms.md#button)

**Code notes.** id, title, items, viewAll, empty, error. Top templates on Insights.

## Mobile

<a id="phone-home"></a>

### Phone/Home

**Spec** · Figma `2054:161` · Code `Portal` in `src/app/components/Portal.tsx` · Route `/templates`

The member library on a phone.

**Use**

- Phone header Root with Search, platform chips, then each size as a section: Label/L title, View all, and a two-column grid of Template card Size=Phone, 12 apart and 20 between rows.
- Tab bar with Home active.

**Avoid**

- Sideways shelves and half-visible cards.
- Chips that run past the content padding: the row scrolls and bleeds to the screen edge, or the extra platforms move into a Sheet.

**Properties.** No properties.

**States and look.** Search opens a full-width Touch Input under the header.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** space/12, space/16, space/20.

**Built from.** [Phone header](molecules.md#phone-header), [Platform chip](molecules.md#platform-chip), [Template card](#template-card), [Tab bar](organisms.md#tab-bar)

**Code notes.** each size a grid of up to two rows below 1024 (PlatformShelf), Search in the Phone header.

<a id="phone-fill"></a>

### Phone/Fill

**Spec** · Figma `2054:544` · Code `TemplateUsePage` in `src/app/components/TemplateUsePage.tsx` · Route `/templates/:id, /l/:token`

Filling a template on a phone, signed in or from a public link.

**Use**

- Member: the graphic in a surface/stage well, then Variation as 24 Color dots 20 apart, Size as a Touch Select, then every field as a Touch Field and the Caption box. Phone header Pushed with More (Bulk fill, Public link) in a Sheet.
- Public link: the Public link page's one column (D53), its heading first, then the form and the live preview, with the workspace's logo or name instead of Back. A finished download brings the caption in where the form was.
- Download stays fixed in the Action bar; the page pads its bottom so no field sits under it. On a public link the bar holds the step's buttons: Download, then Edit details and Post to LinkedIn.

**Avoid**

- The tab bar: fill is a focused flow.
- Helper lines under fields.

**Properties.** Kind Member | Public link.

**States and look.** No preview toggle: the graphic updates as fields change, and tapping it opens it full screen.

**Accessibility.** A labelled region (aria-labelledby its title). The Action bar is named Download, and Post on a public link's caption.

**Tokens.** surface/stage, radius/card, space/16, space/20.

**Built from.** [Phone header](molecules.md#phone-header), [Field](molecules.md#field), [Upload field](molecules.md#upload-field), [Caption box](molecules.md#caption-box), [Color dot](atoms.md#color-dot), [Action bar](molecules.md#action-bar)

**Code notes.** TemplateFill below 1024 puts Download in the Action bar; PublicFillView for Public link.

<a id="phone-generate"></a>

### Phone/Generate

**Spec** · Figma `2055:382` · Code `GeneratePage` in `src/app/components/generate/GeneratePage.tsx` · Route `/generate`

Generate home on a phone.

**Use**

- Phone header Root with History, Recent as a two-column grid of Template card Size=Phone (the chat name and platform and date), and Composer Size=Phone docked above the Tab bar.

**Avoid**

- A second heading above Recent: the header names the tab.

**Properties.** No properties.

**States and look.** With no chats, Recent hides and the composer moves up under the header.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Phone header](molecules.md#phone-header), [Template card](#template-card), [Composer](#composer), [Tab bar](organisms.md#tab-bar)

**Code notes.** phone layout in L13.

<a id="phone-generate-thread"></a>

### Phone/Generate thread

**Spec** · Figma `2055:550` · Code `ChatThread` in `src/app/components/chat/` · Route `/generate/:id`

A Generate chat on a phone.

**Use**

- Phone header Pushed with New chat; your message in a surface/sunken bubble on the right; the reply text, size Chips, the graphic in a stage well, Edit, Download and Copy as Icon buttons 12 apart, and the Caption box.
- Composer Size=Phone docked at the bottom with the safe area; no Tab bar.

**Avoid**

- The desktop Result card at phone width.

**Properties.** No properties.

**States and look.** The composer rises with the keyboard; the thread scrolls under the header.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Phone header](molecules.md#phone-header), [Chip](atoms.md#chip), [Icon button](atoms.md#icon-button), [Caption box](molecules.md#caption-box), [Composer](#composer)

**Code notes.** phone layout in L13.

<a id="phone-quick-edit"></a>

### Phone/Quick edit

**Spec** · Figma `2056:910` · Code `QuickEdit` in `src/app/components/mobile/QuickEdit.tsx` · Route `/template-builder/:id`

Quick edits to a template on a phone.

**Use**

- Admins change text, swap images and switch the variation, then Publish from the Action bar. Each editable element is a Touch row with its current value.
- Editing opens a Sheet Kind=Field with the selection outlined in editor/selection on the graphic.

**Avoid**

- Layout, sizes, layers, the inspector and building new templates: those stay on desktop, and New template is hidden below 1024.

**Properties.** State Elements | Editing.

**States and look.** Back asks before leaving with unpublished changes.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/stage, editor/selection, surface/scrim.

**Built from.** [Phone header](molecules.md#phone-header), [Touch row](molecules.md#touch-row), [Color dot](atoms.md#color-dot), [Sheet](organisms.md#sheet), [Action bar](molecules.md#action-bar)

**Code notes.** replaces the "needs a bigger screen" block below 1024 (App.tsx routes builder to it).

<a id="phone-profile"></a>

### Phone/Profile

**Roadmap** · Figma `2056:527` · Code: none yet · Route `/profile`

The account, the workspace, Settings and Appearance on a phone.

**Use**

- Account card (36 avatar, Label/L name, Caption/M role) to Settings, Account; the workspace card opens the switcher Sheet.
- A list card with Settings and Appearance (its value is the theme, the same store Settings, Account writes), then the legal links.

**Avoid**

- A second theme control: Appearance reads and writes the one Settings holds.
- Studio areas: they live in the Studio tab.

**Properties.** No properties.

**States and look.** Group cards are border/card hairlines at radius/card with 4 padding around Touch rows at radius/xl, so the corners stay concentric.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** border/card, radius/xl, space/24.

**Built from.** [Phone header](molecules.md#phone-header), [Touch row](molecules.md#touch-row), [Avatar](atoms.md#avatar), [Tab bar](organisms.md#tab-bar)

**Code notes.** Not in code since D46 (2026-12-15): CJ took the Tab bar out; below 1024 the Phone header's menu button opens the Sidebar's nav as a drawer. /profile opens Settings, Account; the account and workspace sit in the drawer, Appearance in Settings, Account and the legal links in the Page footer.

<a id="phone-studio"></a>

### Phone/Studio

**Roadmap** · Figma `2149:1859` · Code: none yet · Route `/studio`

The admin areas on a phone.

**Use**

- One list card: Create templates, Brand Studio and Insights, each a Touch row with a chevron.

**Avoid**

- Members: they have no Studio tab.

**Properties.** No properties.

**States and look.** Group cards are border/card hairlines at radius/card with 4 padding around Touch rows at radius/xl, so the corners stay concentric.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** border/card, radius/xl, space/24.

**Built from.** [Phone header](molecules.md#phone-header), [Touch row](molecules.md#touch-row), [Avatar](atoms.md#avatar), [Tab bar](organisms.md#tab-bar)

**Code notes.** Not in code since D46 (2026-12-15): CJ took the Tab bar out; below 1024 the Phone header's menu button opens the Sidebar's nav as a drawer. /studio opens Create templates; the drawer lists the Studio areas.

## Settings

<a id="settings-nav"></a>

### Settings nav

**Spec** · Figma `43:2732` · Code `SettingsAdmin` in `src/app/components/admin/SettingsAdmin.tsx` · Route `/settings/:section`

The Settings section navigation.

**Use**

- Workspace, People, Sharing, Integrations, Plan and usage; then Account and Advanced apart.

**Properties.** No properties.

**Accessibility.** <nav> with aria-label. The current item has aria-current=page.

**Built from.** [Nav item](molecules.md#nav-item)

**Code notes.** settingsSections.ts, SettingsRailItem.

<a id="settings-card"></a>

### Settings card

**Spec** · Figma `43:3178` · Code `SettingsCard` in `src/app/components/primitives/Containers.tsx` · Route `/settings/:section`

One card per topic on a Settings page.

**Use**

- Workspaces, Details, Brand rules, People, Sharing (1000 wide), Usage, Preferences, Danger zone.
- Header with the title and at most one action.

**Avoid**

- Sentences that explain a setting.

**Properties.** Kind Workspaces | Details | Brand rules | People | Sharing | Usage | Preferences | Danger zone.

**States and look.** Danger zone has a feedback/error-surface edge; destructive buttons stay on the right. Transfer is disabled while you are the only member; its Tooltip says why.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Button](atoms.md#button), [Workspace row](molecules.md#workspace-row), [Field](molecules.md#field), [Setting row](molecules.md#setting-row), [Invite bar](molecules.md#invite-bar), [Member row](molecules.md#member-row), [Link table row](molecules.md#link-table-row), [Metric](molecules.md#metric)

**Code notes.** each section file in admin/settings/.

## Shell

<a id="app-shell"></a>

### App shell

**Spec** · Figma `24:1943` · Code `AppShell` in `src/app/components/AppShell.tsx` · Route `Every route`

How organisms combine into each kind of page.

**Use**

- Sidebar: Library, Generate, Create templates, Insights.
- Sidebar and sub nav: Brand Studio Roadmap and Settings.
- Editor: the template editor, which fills the window (no Sidebar, no panel; D64).
- Focused: one-task flows such as a public link (no Sidebar).
- The page sits in one panel, layout/shell-inset from the window's top, right and foot. Its top bar never scrolls; under it the page does. Content starts 40 under the bar, 64 in at the sides (48 under 1440, 40 under 1280; J79), with sections 32 apart.

**Avoid**

- Gray inside the panel: a page is surface/shell, and only the canvas round the panel is surface/page.

**Properties.** Layout Sidebar | Sidebar and sub nav | Editor | Focused.

**States and look.** A surface/page canvas that holds the Sidebar, and one surface/shell panel at radius/shell. Its stroke/shell-edge on border/strong is drawn over the content, so it takes no room. In Dark the canvas is the darkest surface and the panel is lighter.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/page, surface/shell, border/strong, radius/shell, stroke/shell-edge, layout/shell-inset, layout/top-bar.

**Built from.** [Sidebar](organisms.md#sidebar), [Page header](organisms.md#page-header)

**Code notes.** layout/Page.tsx for the panel, its top bar and its scroller.

<a id="pre-app-shell"></a>

### Pre-app shell

**Spec** · Figma `2127:3234` · Code `PreAppShell` in `src/app/components/PreAppShell.tsx` · Route `Sign in and onboarding`

The way in, before someone has a workspace: a column with the logo, the form and the legal links, beside the Auth art panel.

**Use**

- Form (400) for the six sign in views; Wide (480) for the ten onboarding steps.
- Always Light, on surface/shell, so filled fields read the way they do in the app.

**Avoid**

- The Sidebar or any app navigation.
- A second Primary in the form.

**Properties.** Width Form | Wide.

**States and look.** 16 around the panel on three sides. The column is 48 in at the sides and 32 at top and bottom; the form sits centred, 32 between its parts on the gate and 40 in onboarding.

**Accessibility.** One main landmark holding the form; the title is the h1 and takes focus on each step.

**Tokens.** surface/shell, text/secondary, space/16, space/32, space/40, space/48.

**Built from.** [Logo/Lockup](atoms.md#logo-lockup), [Auth art panel](organisms.md#auth-art-panel)

**Code notes.** width form | wide = Width; panel = the Auth art panel card. auth.css paints the page surface/page today; the library uses surface/shell (drift, L2).

<a id="phone-shell"></a>

### Phone shell

**Spec** · Figma `2127:3301` · Code `AppShell` in `src/app/components/AppShell.tsx` · Route `Every member route under 768`

How a phone screen is put together on the member side (D37).

**Use**

- Tab root for Library, Generate and More and the screens pushed from them.
- Focused for fill, public links, bulk fill, a Generate thread and quick edit: Back in the header, the Tab bar hidden, the one commit in the Action bar.

**Avoid**

- The desktop Sidebar or Page header on a phone.
- Content under the floating bar at rest.

**Properties.** Kind Tab root | Focused.

**States and look.** Drawn at 390, working down to 360. The Phone header (56) sits under the top safe area; the floating dock sits over the bottom safe area (34), and the page pads its bottom by the bar and its inset.

**Accessibility.** The Tab bar is a nav landmark; Back is a labelled button.

**Tokens.** surface/shell, space/16, space/20.

**Built from.** [Phone header](molecules.md#phone-header), [Tab bar](organisms.md#tab-bar), [Action bar](molecules.md#action-bar)

**Code notes.** Below 768, with the phone Tab bar and Phone header (L13).
