<!-- GENERATED FILE. Edit docs/design-system/components.json, then run npm run ds:docs. -->

# Organisms

Shared structures built from molecules: the shell, menus, dialogs, cards and the editor rails. 16 components. Read `../components.md` first for the rules every component follows; each entry below adds only what is specific to it.

| Component | Group | Status | Code |
|---|---|---|---|
| [Card](#card) | Content | Spec | `Card` |
| [Modal](#modal) | Feedback | Spec | `Modal` |
| [Menu](#menu) | Menus | Spec | `Menu` |
| [Tab bar](#tab-bar) | Mobile | Spec | `TabBar` |
| [Sheet](#sheet) | Mobile | Spec | `Sheet` |
| [Auth art panel](#auth-art-panel) | Onboarding | Spec | `AuthPanel` |
| [Pop-up](#pop-up) | Rails | Spec | `FillPicker` |
| [Inspector section/Position](#inspector-section-position) | Rails | Spec | `AlignControls` |
| [Inspector section/Layout](#inspector-section-layout) | Rails | Spec | `InspectorControls` |
| [Inspector section/Typography](#inspector-section-typography) | Rails | Spec | `InspectorControls` |
| [Inspector section/Fill](#inspector-section-fill) | Rails | Spec | `FillPicker` |
| [Inspector section/Form](#inspector-section-form) | Rails | Spec | `FieldInspector` |
| [Inspector](#inspector) | Rails | Spec | `InspectorControls` |
| [Layers panel](#layers-panel) | Rails | Spec | `LayersPanel` |
| [Sidebar](#sidebar) | Shell | Spec | `Sidebar` |
| [Page header](#page-header) | Shell | Spec | `PageHeader` |

## Content

<a id="card"></a>

### Card

**Spec** · Figma `10:346` · Code `Card` in `src/app/components/primitives/Containers.tsx`

Groups related content on a page.

**Use**

- Header in Title/Card or Label/L with actions on the right; padding 16 to 24.

**Avoid**

- Shadows: cards are flat.
- Cards inside cards.

**Properties.** State Default | Hover | Loading.

**States and look.** surface/card, border/raised (border/card-hover when the whole card is a link), radius/card; Loading swaps content for Skeletons of the same shape.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, border/raised, border/card-hover, radius/card.

**Built from.** [Icon button](atoms.md#icon-button)

**Code notes.** title, description, action, loading; SettingsCard.

## Feedback

<a id="modal"></a>

### Modal

**Spec** · Figma `10:290` · Code `Modal` in `src/app/components/primitives/Containers.tsx`

A decision that blocks the page.

**Use**

- Delete, publish, discard. Title asks the question; body states the consequence; confirm repeats the verb.

**Avoid**

- Forms that deserve a page or focused flow.

**Properties.** Title, Body (text).

**States and look.** surface/raised over surface/scrim, radius/card, Elevation/Floating, close X top right.

**Accessibility.** role=dialog with aria-modal and aria-labelledby the title. Focus moves in on open, is trapped, and returns to the trigger on close. Escape closes.

**Tokens.** surface/raised, surface/scrim, radius/card, Elevation/Floating, Title/Card, Body/L.

**Built from.** [Icon button](atoms.md#icon-button), [Button](atoms.md#button)

**Code notes.** ModalPanel, ModalBody, ModalActions; ConfirmDialog.

## Menus

<a id="menu"></a>

### Menu

**Spec** · Figma `10:214` · Code `Menu` in `src/app/components/primitives/Menu.tsx`

A floating list of actions or options.

**Use**

- More menus, row menus, open Selects, the workspace menu.
- Destructive items last, after a Divider.

**Avoid**

- Settings that need explanation: use a Pop-up or a page.

**Properties.** No properties; swap Menu item, Menu row and Menu label instances.

**States and look.** Floating glass in both themes (surface/shell at 70%, J40), no border, radius/lg, 4 padding, Elevation/Glass.

**Accessibility.** role=menu with menuitem rows; arrow keys move, Enter activates, Escape closes and returns focus to the trigger. Type-ahead jumps by first letter.

**Tokens.** floating glass (surface/shell at 70%, J40), no border, Elevation/Glass, radius/lg.

**Built from.** [Menu item](molecules.md#menu-item), [Divider](atoms.md#divider)

**Code notes.** MenuPanel, MenuItem, MenuLabel, MenuDivider, RowMenu, RowContextMenu.

## Mobile

<a id="tab-bar"></a>

### Tab bar

**Spec** · Figma `2051:1964` · Code `TabBar` in `src/app/components/mobile/TabBar.tsx`

Phone and tablet navigation below 1024.

**Use**

- Brand Templates, Generate and More on every tab root and on screens pushed from them.
- More holds the workspace, the Studio areas for admins (Creator, Brand Studio, Insights), Settings, Appearance and the account.

**Avoid**

- Focused flows (fill, public link, bulk fill, quick edit, a Generate thread): they hide it and show Back.
- A fourth tab without a decision.

**Properties.** Active Brand Templates | Generate | More.

**States and look.** Floating glass (D39): the Items row is surface/shell at 70% (the surface beneath) with Elevation/Glass at radius/glass (J40), 4 padding, 12 in from the screen edges, holding three equal Tab bar items over the bottom safe area. Fixed; the page scrolls under it and pads its bottom by the bar.

**Accessibility.** <nav> with aria-label. The current item has aria-current=page.

**Tokens.** surface/shell at 70%, Elevation/Glass, radius/glass.

**Built from.** [Tab bar item](molecules.md#tab-bar-item)

**Code notes.** AppShell.tsx renders it instead of the Sidebar below 1024.

<a id="sheet"></a>

### Sheet

**Spec** · Figma `2053:197` · Code `Sheet` in `src/app/components/mobile/Sheet.tsx`

A panel that rises from the bottom of a phone screen.

**Use**

- Options: every Menu and Select list on phones (platform filter, workspace switcher, format, size), one Touch row per choice.
- Field: one quick edit (a headline, a name) with a Touch Text area and Done.

**Avoid**

- Long forms: push a screen instead.
- Dark menu styling: sheets are light panels in both themes, like pop-ups.

**Properties.** Kind Options | Field. Title (text). Show row 3, Show row 4, Show row 5 (boolean).

**States and look.** surface/raised, radius/card on the top corners, Elevation/Floating, a 36 by 4 grabber on border/strong, Title/Group header with a Close icon button, then the content and the bottom safe area. surface/scrim behind; tapping it or dragging down closes.

**Accessibility.** role=dialog with aria-modal and aria-labelledby the title. Focus moves in on open, is trapped, and returns to the trigger on close. Escape closes.

**Tokens.** surface/raised, surface/scrim, border/strong, radius/card, Elevation/Floating, Title/Group.

**Built from.** [Touch row](molecules.md#touch-row), [Icon button](atoms.md#icon-button), [Text area](atoms.md#text-area), [Button](atoms.md#button)

**Code notes.** Menu and Select render as a Sheet when the pointer is coarse and the viewport is under 768.

## Onboarding

<a id="auth-art-panel"></a>

### Auth art panel

**Spec** · Figma `2126:306` · Code `AuthPanel` in `src/app/components/auth/AuthPanel.tsx` · Route `Sign in and onboarding`

The watercolor beside sign in and onboarding, with one card centred on it.

**Use**

- Gate: the Generate composer as an illustration. Onboarding: the Workspace preview.
- Only inside the Pre-app shell, always Light.

**Avoid**

- Text straight on the art.
- A second card.

**Properties.** Kind Gate | Onboarding.

**States and look.** 688 at 1440, the art at radius/lg under surface/scrim at 40% (the drawn 20%). It narrows to 1024 and goes below the column on smaller screens. The art is content (src/assets/socialpaint/watercolor.webp).

**Accessibility.** Decorative: aria-hidden and inert, never focusable; the art loads after the form.

**Tokens.** surface/scrim, surface/sunken, radius/lg, space/24.

**Built from.** [Composer](patterns.md#composer), [Workspace preview](molecules.md#workspace-preview)

**Code notes.** Kind Gate = ComposerIllustration; Onboarding = WorkspacePreview.

## Rails

<a id="pop-up"></a>

### Pop-up

**Spec** · Figma `10:260` · Code `FillPicker` in `src/app/components/builder/FillPicker.tsx`

The shell for every rail pop-up.

**Use**

- Color picker, Gradient editor, Effect settings, Blend mode, Constraints, Type settings, Text styles; 256 wide beside the rail.

**Avoid**

- Repeating a control that is already in the rail.

**Properties.** No properties; replace Content with Field, Segmented control or Fill row instances.

**States and look.** surface/raised, border/raised, radius/card, Elevation/Overlay. Light: pop-ups are panels, menus are dark.

**Accessibility.** dialog (non-modal): focus moves in, Escape closes and returns focus to the opener.

**Tokens.** surface/raised, border/raised, Elevation/Overlay, radius/card.

**Built from.** [Icon button](atoms.md#icon-button), [Field](molecules.md#field)

**Code notes.** GradientEditor, EffectsEditor share the shell.

<a id="inspector-section-position"></a>

### Inspector section/Position

**Spec** · Figma `11:208` · Code `AlignControls` in `src/app/components/builder/AlignControls.tsx`

Alignment, X and Y, constraints and rotation.

**Use**

- Every element type.

**Properties.** No properties.

**States and look.** Two icon Segmented controls as action groups (nothing selected), then fields.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** Compact density.

**Built from.** [Section header](molecules.md#section-header), [Segmented control](molecules.md#segmented-control), [Field](molecules.md#field), [Icon button](atoms.md#icon-button)

**Code notes.** InspectorControls.

<a id="inspector-section-layout"></a>

### Inspector section/Layout

**Spec** · Figma `11:315` · Code `InspectorControls` in `src/app/components/builder/InspectorControls.tsx`

Size and what text does when it runs long.

**Use**

- W and H, Shrink | Wrap | Grow, minimum text size.

**Avoid**

- Putting these on the Form tab.

**Properties.** No properties.

**States and look.** Compact density.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** Compact density.

**Built from.** [Section header](molecules.md#section-header), [Field](molecules.md#field), [Segmented control](molecules.md#segmented-control)

<a id="inspector-section-typography"></a>

### Inspector section/Typography

**Spec** · Figma `11:362` · Code `InspectorControls` in `src/app/components/builder/InspectorControls.tsx`

Text style, line height, spacing and alignment.

**Use**

- Applied style when a brand style is on; the section action opens Text styles.

**Avoid**

- Alignment in the Type settings pop-up.

**Properties.** No properties.

**States and look.** Compact density.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** Compact density.

**Built from.** [Section header](molecules.md#section-header), [Applied style](molecules.md#applied-style), [Field](molecules.md#field), [Segmented control](molecules.md#segmented-control)

<a id="inspector-section-fill"></a>

### Inspector section/Fill

**Spec** · Figma `11:457` · Code `FillPicker` in `src/app/components/builder/FillPicker.tsx`

Fills, and the same list for Stroke and Effects.

**Use**

- Plus adds a row on top.

**Properties.** No properties.

**States and look.** Fill rows 8 apart.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** Compact density.

**Built from.** [Section header](molecules.md#section-header), [Fill row](molecules.md#fill-row)

<a id="inspector-section-form"></a>

### Inspector section/Form

**Spec** · Figma `11:481` · Code `FieldInspector` in `src/app/components/builder/FieldInspector.tsx`

The Form tab for a member-editable element.

**Use**

- Order: Members fill this in, Required, Field name, Answer type, Placeholder (always shown), then type settings.

**Avoid**

- Form settings on the Design tab.
- Changing the placeholder when Members fill this in flips.

**Properties.** No properties.

**States and look.** Compact density.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** Compact density.

**Built from.** [Switch row](molecules.md#switch-row), [Field](molecules.md#field)

<a id="inspector"></a>

### Inspector

**Spec** · Figma `11:794` · Code `InspectorControls` in `src/app/components/builder/InspectorControls.tsx`

The editor right rail.

**Use**

- Built only from section organisms; element types swap sections. Design and Form appear only for member-editable elements.

**Avoid**

- Controls outside sections.

**Properties.** Tab Design | Form.

**States and look.** 300 wide on surface/shell, scrolls with a pinned header; Compact density throughout.

**Accessibility.** A complementary region labelled Inspector.

**Tokens.** surface/shell, border/subtle.

**Built from.** [Inspector header](molecules.md#inspector-header), [Segmented control](molecules.md#segmented-control), [Inspector section/Position](#inspector-section-position), [Inspector section/Layout](#inspector-section-layout), [Inspector section/Typography](#inspector-section-typography), [Inspector section/Fill](#inspector-section-fill)

**Code notes.** FieldInspector, GroupInspector.

<a id="layers-panel"></a>

### Layers panel

**Spec** · Figma `11:795` · Code `LayersPanel` in `src/app/components/builder/LayersPanel.tsx`

Every element on the canvas, top layer first.

**Use**

- Under the Add panel in Design mode; drag to reorder.

**Properties.** No properties.

**States and look.** Layer rows; nested groups indent 16 per level.

**Accessibility.** A tree (role=tree) labelled Layers.

**Tokens.** surface/shell.

**Built from.** [Layer row](molecules.md#layer-row)

## Shell

<a id="sidebar"></a>

### Sidebar

**Spec** · Figma `10:189` · Code `Sidebar` in `src/app/components/Sidebar.tsx`

The app navigation.

**Use**

- Expanded 240 on every app page; Collapsed 68 on demand; below 1024 the Tab bar and Phone header replace it (Mobile).
- Order: header (lockup, theme toggle, collapse), Workspace switcher, Search (Roadmap R5), Content group (Brand Templates, Generate), Studio group (Create templates, Brand Studio, Insights), spacer, Account row.

**Avoid**

- The editor and focused flows: they have no Sidebar.
- New nav items without a decision.

**Properties.** Layout Expanded | Collapsed.

**States and look.** surface/shell with a border/subtle hairline on the right; 12 padding, 24 between groups; every icon and label on one 24 line when expanded; collapsed icons on the rail axis with Tooltips, the workspace as its square 30 mark under the logo (never a round avatar, which means a person) and the theme toggle above Settings.

**Accessibility.** <nav> with aria-label. The current item has aria-current=page.

**Tokens.** surface/shell, border/subtle, layout/sidebar-width.

**Built from.** [Workspace switcher](molecules.md#workspace-switcher), [Search field](molecules.md#search-field), [Nav group label](molecules.md#nav-group-label), [Nav item](molecules.md#nav-item), [Account row](molecules.md#account-row), [Icon button](atoms.md#icon-button)

**Code notes.** AppShell.tsx composes it.

<a id="page-header"></a>

### Page header

**Spec** · Figma `10:190` · Code `PageHeader` in `src/app/components/primitives/PageHeader.tsx`

The top of every app page.

**Use**

- Optional Breadcrumb, Title/Page, a meta line, up to two actions with one Primary.

**Avoid**

- The area icon in the header; it lives in the Sidebar.
- A subtitle that explains the page.

**Properties.** Title, Meta (text). Show breadcrumb (off on an area root), Show meta, Show secondary action (boolean).

**States and look.** Meta Body/S on text/secondary built from real counts.

**Accessibility.** The title is the page h1.

**Tokens.** Title/Page, Body/S, text/secondary.

**Built from.** [Breadcrumb](molecules.md#breadcrumb), [Button](atoms.md#button)
