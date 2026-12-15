<!-- GENERATED FILE. Edit docs/design-system/components.json, then run npm run ds:docs. -->

# Patterns

Organisms composed for one product area, with the route each one serves. 76 components. Read `../components.md` first for the rules every component follows; each entry below adds only what is specific to it.

| Component | Group | Status | Code |
|---|---|---|---|
| [Studio section tile](#studio-section-tile) | Brand Studio | Spec | `BrandOverview` |
| [Setup banner](#setup-banner) | Brand Studio | Spec | `BrandOverview` |
| [Manager header](#manager-header) | Brand Studio | Spec | `BrandDetailHeader` |
| [Asset grid](#asset-grid) | Brand Studio | Spec | `ColorsDetail` |
| [Style list](#style-list) | Brand Studio | Spec | `FontsDetail` |
| [Import source card](#import-source-card) | Brand Studio | Spec | `ImportDetail` |
| [Filter bar](#filter-bar) | Create templates | Spec | `AdminTemplates` |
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
| [Settings section](#settings-section) | Create templates | Spec | `LinkPageEditor` |
| [Public links dialog](#public-links-dialog) | Create templates | Spec | `TemplateLinksDialog` |
| [Composer](#composer) | Generate | Spec | `ChatComposer` |
| [Composer menu](#composer-menu) | Generate | Spec | `AttachMenu` |
| [Generate home](#generate-home) | Generate | Spec | `GeneratePage` |
| [Result card](#result-card) | Generate | Spec | `ResultCard` |
| [Variation tile](#variation-tile) | Generate | Spec | `VariationTile` |
| [Edit panel](#edit-panel) | Generate | Spec | `EditorPanel` |
| [Chat state](#chat-state) | Generate | Spec | `ChatLoading` |
| [Template card](#template-card) | Home | Spec | `TemplateCard` |
| [Library filter bar](#library-filter-bar) | Home | Spec | `Portal` |
| [Template shelf](#template-shelf) | Home | Spec | `PlatformShelf` |
| [Fill panel](#fill-panel) | Home | Spec | `TemplateFill` |
| [Fill layout](#fill-layout) | Home | Spec | `TemplateUsePage` |
| [Bulk fill drop zone](#bulk-fill-drop-zone) | Home | Spec | `BulkFillPage` |
| [Bulk export card](#bulk-export-card) | Home | Spec | `BulkFillPage` |
| [Post preview](#post-preview) | Home | Spec | `PublicFillView` |
| [Insights filters](#insights-filters) | Insights | Spec | `FilterMenu` |
| [Stat row](#stat-row) | Insights | Spec | `Dashboard` |
| [Chart card](#chart-card) | Insights | Spec | `TrendCard` |
| [Ranked list card](#ranked-list-card) | Insights | Spec | `TopTemplatesCard` |
| [Public links card](#public-links-card) | Insights | Spec | `PublicLinksCard` |
| [Phone/Home](#phone-home) | Mobile | Spec | `BrandTemplatesPage` |
| [Phone/Fill](#phone-fill) | Mobile | Spec | `TemplateFillPage` |
| [Phone/Generate](#phone-generate) | Mobile | Spec | `GeneratePage` |
| [Phone/Generate thread](#phone-generate-thread) | Mobile | Spec | `ChatThread` |
| [Phone/Profile](#phone-profile) | Mobile | Spec | `ProfileScreen` |
| [Phone/Studio](#phone-studio) | Mobile | Spec | `StudioScreen` |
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
| [Draft card](#draft-card) | Create templates | Roadmap | None yet |
| [Hub card/Checks](#hub-card-checks) | Create templates | Roadmap | None yet |
| [Hub card/Activity](#hub-card-activity) | Create templates | Roadmap | None yet |
| [Brand elements panel](#brand-elements-panel) | Create templates | Roadmap | None yet |
| [Test samples panel](#test-samples-panel) | Create templates | Roadmap | None yet |
| [Test issue panel](#test-issue-panel) | Create templates | Roadmap | None yet |
| [Coverage card](#coverage-card) | Brand Studio | Exploration | None yet |

## Brand Studio

<a id="studio-section-tile"></a>

### Studio section tile

**Spec** · Figma `40:2559` · Code `BrandOverview` in `src/app/components/admin/brand/BrandOverview.tsx` · Route `/brand-studio`

One Brand Studio section on its home page.

**Use**

- Colors, Logos, Fonts, Type styles, Images, Import in a three-column grid on desktop, Layout Tile.
- On phones they stack one per row as framed cards, Layout Card (J65): surface/card with Elevation/Card at radius/card, 8 padding, the cover inside at radius/xl, and the title, count and chevron inside the card under it.
- Ready covers are SocialPaint brand art, the same for every workspace (J42): one brand family per section (Colors green, Logos and Import blue, Fonts violet and pink, Type styles purple, Images pink to peach) on a soft field of that family, with one oversized card that says what the section holds.

**Avoid**

- Mixing green with blue or pink on one cover.
- Text straight on the field: it always sits on a card.
- Flat cards: each card carries a 6 white edge at 45% and a shadow for its layer, Elevation/Overlay on a lower card and Elevation/Floating on the top one.

**Properties.** Section Colors | Logos | Fonts | Type styles | Images | Import. State Ready | Empty (Import has no Empty). Layout Tile | Card.

**States and look.** Tile (desktop) is thumbnail first: the cover carries a border/raised hairline at radius/card, with the title and count under it and no frame. Card (phones) frames the same cover and copy in a card (J65). Covers stay in Light in both themes, like the art they are. Empty keeps the gray cover with what to add and Not set up in feedback/warning-text.

**Accessibility.** The tile is a link to its section.

**Tokens.** green/*, blue/*, pink/*, purple/*, warm/* (the brand families), alpha/white-45, Elevation/Overlay, Elevation/Floating, Elevation/Card, surface/raised, surface/card, border/raised, radius/card, radius/xl, space/8, space/16, feedback/warning-text.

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

- Breadcrumb, title, Save status, the Primary add action; Logos and Images add a filter row.

**Properties.** Filter No | Yes.

**States and look.** The breadcrumb and title stack on the left; Save status and the add action sit on the right, centered vertically on that whole stack.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Breadcrumb](molecules.md#breadcrumb), [Save status](molecules.md#save-status), [Button](atoms.md#button), [Segmented control](molecules.md#segmented-control)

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

**States and look.** A card: surface/card with Elevation/Card at radius/card, 8 padding and no border (J49, J50). The scheme tile sits inside at radius/xl with no shadow; the name and count sit under it inside the card.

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

**States and look.** A card: surface/card with Elevation/Card at radius/card, 8 padding and no border (J49, J50). The reference image is the whole preview at its own aspect, at radius/xl with a border/raised hairline and no shadow; the name and status sit under it inside the card.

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

- Edit form opens the editor in Form mode.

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

**States and look.** The window sits at radius/xl on surface/page with a border/raised hairline, centered in the preview column on surface/stage (64 top, 40 at the sides and bottom, the switch 24 above it). Desktop shows the post at its own width (Post preview); Phone shows the phone public link. Content uses the tenant logo, colors and fonts.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/stage, surface/page, border/raised, radius/xl, space/64, space/40, space/24.

**Built from.** [Segmented control](molecules.md#segmented-control), [Post preview](#post-preview), [Phone/Fill](#phone-fill), [Fill panel](#fill-panel)

**Code notes.** LinkPageEditor.

<a id="settings-section"></a>

### Settings section

**Spec** · Figma `24:782` · Code `LinkPageEditor` in `src/app/components/admin/LinkPageEditor.tsx` · Route `/template-builder/:id/links/:linkId`

A titled group of fields in a focused flow.

**Use**

- Title Label/L, fields 16 apart, sections 32 apart.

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

**Tokens.** surface/shell at 65% (the surface beneath), Elevation/Glass, surface/backdrop, Elevation/Backdrop, radius/card, border/subtle.

**Built from.** [Button](atoms.md#button), [Icon button](atoms.md#icon-button), [Badge](atoms.md#badge), [Alert](molecules.md#alert), [Skeleton](atoms.md#skeleton), [Error state](molecules.md#error-state)

**Code notes.** PublicLinksBody.

<a id="draft-card"></a>

### Draft card

**Roadmap** · Figma `2102:3084` · Code: none yet · Route `/template-builder`

A template still in progress.

**Use**

- Up to three, most recent first, in an In progress section.

**Avoid**

- Building before the drafts phase.

**Properties.** Status Ready | Warning | Info. Name, Edited (text).

**States and look.** 88 thumbnail, name, when edited, Status line.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Preview well](atoms.md#preview-well), [Status line](molecules.md#status-line)

**Code notes.** Roadmap.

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

**States and look.** New template: surface/field, border/field, radius/composer. Generate floats as glass (D39): surface/shell at 65% (the surface beneath) with Elevation/Glass at radius/glass and no border (J40, J48), docked over the thread on desktop and phones.

**Accessibility.** A form; the text area is labelled by the page question; Send is a labelled button.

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

**States and look.** Floating glass like Menu (surface/shell at 65%, J48); scrolls past its max height.

**Accessibility.** role=menu with menuitem rows; arrow keys move, Enter activates, Escape closes and returns focus to the trigger. Type-ahead jumps by first letter.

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

**States and look.** Icons swap to a check for 2 seconds after copy or download; Loading shows a skeleton stage.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Segmented control](molecules.md#segmented-control), [Icon button](atoms.md#icon-button), [Preview well](atoms.md#preview-well), [Button](atoms.md#button)

<a id="variation-tile"></a>

### Variation tile

**Spec** · Figma `21:327` · Code `VariationTile` in `src/app/components/primitives/Previews.tsx` · Route `/templates/:id/chat`

One variation in the template chat picker.

**Use**

- The template drawn in that variation and its number.

**Properties.** State Default | Hover | Selected. Name (text).

**States and look.** Hover rings the thumbnail border/strong, selected text/primary.

**Accessibility.** Native radio inside a named group. Arrow keys move the choice.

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

**States and look.** 340 wide on surface/raised at radius/card. Save to library confirms with a Toast: Saved to Home.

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

- A gray well around the graphic: the graphic is the whole preview (J50).

**Properties.** Size Default | Phone (173 wide, Default and Loading only; exports and variation dots hidden). State Default | Hover | Loading. Name, Details, Exports (text).

**States and look.** A card: surface/card with Elevation/Card at radius/card, 8 padding and no border (J49, J50). The graphic is the whole preview, at the template's own aspect, at radius/xl with a border/raised hairline and no shadow; name Label/M and details Caption/M sit under it inside the card, 16 below and 8 in from the graphic's edges. On hover the card lifts to Elevation/Card hover at once, with no animation (J54), and shows a Secondary More button on the graphic's top-right corner, so the name and details never move. Loading shows a full-width well and two skeleton lines, the same height as the card.

**Accessibility.** The card is a link to the template; More is a labelled Icon button.

**Tokens.** surface/card, Elevation/Card, Elevation/Card hover, border/raised, radius/card, radius/xl, space/8, space/16, Label/M, Caption/M.

**Built from.** [Preview well](atoms.md#preview-well), [Color dot](atoms.md#color-dot)

**Code notes.** BuilderTemplateCard for admins.

<a id="library-filter-bar"></a>

### Library filter bar

**Spec** · Figma `2339:46535` · Code `Portal` in `src/app/components/Portal.tsx` · Route `/templates`

Search and the platform chips at the top of Home.

**Use**

- Under the Home page header, above the first shelf, when the library has templates. Search first, then All templates and one Platform chip per platform the library serves.

**Avoid**

- Showing it on the empty library: there is nothing to search or filter.

**Properties.** No properties.

**States and look.** One row, 8 apart, centered: the search is a Secondary Icon button with the search icon held at the chips' 36, and opens into the Search field at 280; then Platform chips, All templates first and selected, with no mark. A chip narrows the shelves to its platform; search matches across every shelf; both live in the URL.

**Accessibility.** The search button is labelled Search templates; the chips are a radio group labelled Platform, with the count in each chip's accessible name.

**Tokens.** space/8.

**Built from.** [Icon button](atoms.md#icon-button), [Search field](molecules.md#search-field), [Platform chip](molecules.md#platform-chip)

**Code notes.** LibrarySearch and PlatformFilter in .sp-lib-filterbar.

<a id="template-shelf"></a>

### Template shelf

**Spec** · Figma `37:1825` · Code `PlatformShelf` in `src/app/components/templates/PlatformShelf.tsx` · Route `/templates`

One size group on Home.

**Use**

- Section heading with the platform and shape and the count, View all, up to four cards in a row. Each template sits in one shelf only (LinkedIn Square, Instagram Portrait, and so on).

**Avoid**

- More than one row per group.

**Properties.** No properties.

**States and look.** Cards scroll sideways past four. A graphic that is not square shows whole inside the square preview.

**Accessibility.** A labelled region (aria-labelledby its title).

**Built from.** [Section heading](molecules.md#section-heading), [Template card](#template-card)

<a id="fill-panel"></a>

### Fill panel

**Spec** · Figma `37:1904` · Code `TemplateFill` in `src/app/components/TemplateFill.tsx` · Route `/templates/:id`

The member fill panel on a template page.

**Use**

- Variation and size first, then fields in Form order, then the caption with Copy on its label row, then Download.
- Download is the last item in the panel (J64): a Primary L Button filling the panel's width at radius/xl, 24 under the caption, in the form's flow with no glass. The saved line sits 8 over it when shown. The public link page uses the same panel.

**Avoid**

- Helper text; placeholders come from the template.

**Properties.** Show saved (boolean, off): Saved on this device over Download after a public link download.

**States and look.** Switching size or variation keeps everything typed. One card: surface/card with Elevation/Card at radius/card, 20 padding all round, 24 between items.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card, radius/xl.

**Built from.** [Field](molecules.md#field), [Color dot](atoms.md#color-dot), [Divider](atoms.md#divider), [Upload field](molecules.md#upload-field), [Caption box](molecules.md#caption-box), [Select](atoms.md#select), [Button](atoms.md#button)

**Code notes.** TemplateUsePage.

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

**States and look.** Default dashed; Drag over wash/green with an accent/green border.

**Accessibility.** A <button> that opens the file picker, plus the drop target. Announce the dropped file name with role=status.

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

<a id="post-preview"></a>

### Post preview

**Spec** · Figma `2212:7197` · Code `PublicFillView` in `src/app/public/PublicFillView.tsx` · Route `/l/:token`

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

**Code notes.** The sp-pub__post article.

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

**Code notes.** kpis.ts.

<a id="chart-card"></a>

### Chart card

**Spec** · Figma `2090:3030` · Code `TrendCard` in `src/app/components/admin/insights/TrendCard.tsx` · Route `/insights`

Daily line for the chosen metric.

**Use**

- Metric switch (Exports, Opens, Posted); range on the right; Tooltip on hover.
- At rest the busiest day is highlighted with its Marker, Guide and Tooltip.
- Size=Phone below 768: the switch full width, then the highlighted day read out on one line (date in Body/S on text/secondary, value in Label/M) with the range on its right; tapping the plot moves the highlight to the nearest day.

**Avoid**

- A Tooltip over its own Marker or above the plot, where a high point pushes it into the switch.
- A floating Tooltip on phones.
- Markers or value labels on every day.

**Properties.** Size Default | Phone.

**States and look.** Line 2px accent/green with round caps and joins, a monotone curve through each day's value so it never dips below zero, running the full width of the gridlines; zero days sit on the baseline. Area under the line fills with accent/green at 50% at the top of the plot fading to clear at the baseline. Highlighted day: a 1px border/strong Guide from the top gridline to the baseline and an 8px accent/green Marker with a 2px surface/card ring. Axes Caption/S text/tertiary in sentence case; gridlines border/subtle; x labels centered under their day and kept inside the gridlines. The Tooltip sits beside its Marker, 8 from the ring, level with the point and clamped inside the plot; past two thirds of the width it takes the left side.

**Accessibility.** The chart has an aria-label summary and a visually hidden data table.

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Segmented control](molecules.md#segmented-control), [Tooltip](atoms.md#tooltip)

<a id="ranked-list-card"></a>

### Ranked list card

**Spec** · Figma `41:2812` · Code `TopTemplatesCard` in `src/app/components/admin/insights/TopTemplatesCard.tsx` · Route `/insights`

A ranked list: each row is a name and its count, highest first.

**Use**

- Top templates, Top members.

**Properties.** No properties.

**States and look.** Rows are separated by border/subtle hairlines, with one above the first row and one below the last; no share bars. Beside the Chart card it stretches to the chart's height, with the rows at the top.

**Accessibility.** A list (ul/li or role=list). Each row's main action is one focusable element; secondary actions are buttons with labels.

**Tokens.** surface/card, Elevation/Card, radius/card.

**Built from.** [Button](atoms.md#button)

<a id="public-links-card"></a>

### Public links card

**Spec** · Figma `2309:46193` · Code `PublicLinksCard` in `src/app/components/admin/insights/PublicLinksCard.tsx` · Route `/insights`

How each live public link is used: its opens, exports, last use and expiry, with Copy.

**Use**

- The last card on Insights, under the chart and Top templates, when the workspace has live links. Most exports first, five at most; View all opens Settings, Sharing.

**Avoid**

- Revoked links: they stay in Settings, Sharing.
- Share bars: the numbers carry the comparison.

**Properties.** Size Default | Phone.

**States and look.** A card (surface/card, Elevation/Card, radius/card, 16 20 20 20 padding, 16 gap) with the title and View all (Ghost S) on top. Default holds the Link table row Header, then one Active or Expiring Link table row per link, full width. Phone stacks each link as its name and status Badge, its template, then its opens and exports in Caption/M on text/secondary, with a Secondary 32 Icon button for Copy, rows between border/subtle hairlines.

**Accessibility.** A labelled region (aria-labelledby its title) holding a table on desktop and a list on phones. Copy names its link (Copy the link for {name}); on phones its hit area is 44.

**Tokens.** surface/card, Elevation/Card, radius/card, border/subtle, Title/Card, Label/M, Caption/M.

**Built from.** [Link table row](molecules.md#link-table-row), [Badge](atoms.md#badge), [Button](atoms.md#button), [Icon button](atoms.md#icon-button)

## Mobile

<a id="phone-home"></a>

### Phone/Home

**Spec** · Figma `2054:161` · Code `BrandTemplatesPage` in `src/app/components/templates/` · Route `/templates`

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

**Code notes.** phone layout in L13.

<a id="phone-fill"></a>

### Phone/Fill

**Spec** · Figma `2054:544` · Code `TemplateFillPage` in `src/app/components/templates/` · Route `/templates/:id, /l/:token`

Filling a template on a phone, signed in or from a public link.

**Use**

- The graphic in a surface/stage well, then Variation as 24 Color dots 20 apart, Size as a Touch Select, then every field as a Touch Field and the Caption box.
- Download stays fixed in the Action bar; the page pads its bottom so no field sits under it.
- Member: Phone header Pushed with More (Bulk fill, Public link) in a Sheet. Public link: the workspace mark and name instead of Back.

**Avoid**

- The tab bar: fill is a focused flow.
- Helper lines under fields.

**Properties.** Kind Member | Public link.

**States and look.** No preview toggle: the graphic updates as fields change, and tapping it opens it full screen.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/stage, radius/card, space/16, space/20.

**Built from.** [Phone header](molecules.md#phone-header), [Field](molecules.md#field), [Upload field](molecules.md#upload-field), [Caption box](molecules.md#caption-box), [Color dot](atoms.md#color-dot), [Action bar](molecules.md#action-bar)

**Code notes.** PublicLinkPage for Public link.

<a id="phone-generate"></a>

### Phone/Generate

**Spec** · Figma `2055:382` · Code `GeneratePage` in `src/app/components/generate/` · Route `/generate`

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

<a id="phone-profile"></a>

### Phone/Profile

**Spec** · Figma `2056:527` · Code `ProfileScreen` in `src/app/components/mobile/ProfileScreen.tsx` · Route `Profile tab`

The Profile tab: the signed-in person, the workspace, Settings, Appearance and the legal links.

**Use**

- The signed-in person first, then the workspace switcher (opens the workspace Sheet), Settings and Appearance (System, Light, Dark), then Terms of Service and Privacy Policy.
- The same for members and admins (J58).

**Avoid**

- Terms and Privacy at the foot of every app screen: they live here.

**Properties.** No properties.

**States and look.** Group cards are surface/card with Elevation/Card and no border (J49) at radius/card, with 4 padding around Touch rows at radius/xl.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card, radius/xl, space/24.

**Built from.** [Phone header](molecules.md#phone-header), [Touch row](molecules.md#touch-row), [Avatar](atoms.md#avatar), [Tab bar](organisms.md#tab-bar)

**Code notes.** new in L13; replaces the More screen.

<a id="phone-studio"></a>

### Phone/Studio

**Spec** · Figma `2149:1859` · Code `StudioScreen` in `src/app/components/mobile/StudioScreen.tsx` · Route `Studio tab`

The Studio tab, for admins: Create templates, Brand Studio and Insights.

**Use**

- Admins only (J58). Building stays on desktop, so these open quick edits and read-only views on a phone.

**Avoid**

- Showing it to members.

**Properties.** No properties.

**States and look.** A group card (surface/card with Elevation/Card, no border) at radius/card, with 4 padding around Touch rows at radius/xl, like Phone/Profile.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, radius/card, radius/xl.

**Built from.** [Phone header](molecules.md#phone-header), [Touch row](molecules.md#touch-row), [Tab bar](organisms.md#tab-bar)

**Code notes.** new in L13.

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

**Code notes.** replaces the "needs a bigger screen" block in L13.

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

- Sidebar: Home, Generate, Create templates, Insights.
- Sidebar and sub nav: Brand Studio Roadmap and Settings.
- Editor: the template editor (no Sidebar).
- Focused: one-task flows such as a public link (no Sidebar).
- Main is padded 32 top and 40 sides; content 1120 wide at 1440; sections 32 apart; the page scrolls, the Sidebar stays.

**Avoid**

- Gray page backgrounds: the app sits on surface/shell; only the editor stage is gray.

**Properties.** Layout Sidebar | Sidebar and sub nav | Editor | Focused.

**States and look.** White shell (surface/shell) with border/subtle hairlines between regions.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/shell, border/subtle, space/32, space/40.

**Built from.** [Sidebar](organisms.md#sidebar), [Page header](organisms.md#page-header)

**Code notes.** layout/Page.tsx for the main column.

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

- Tab root for Home, Generate and More and the screens pushed from them.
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
