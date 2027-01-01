<!-- GENERATED FILE. Edit docs/design-system/components.json, then run npm run ds:docs. -->

# Organisms

Shared structures built from molecules: the shell, menus, dialogs, cards and the editor rails. 31 components. Read `../components.md` first for the rules every component follows; each entry below adds only what is specific to it.

| Component | Group | Status | Code |
|---|---|---|---|
| [Card](#card) | Content | Spec | `Card` |
| [Image source dialog](#image-source-dialog) | Content | Spec | `ImageSourceDialog` |
| [Image cropper](#image-cropper) | Content | Spec | `ImageCropper` |
| [Publish dialog](#publish-dialog) | Editor | Spec | `PublishDialog` |
| [Import dialog](#import-dialog) | Editor | Spec | `FigmaImportDialog` |
| [Auto build dialog](#auto-build-dialog) | Editor | Spec | `AutoBuildDialog` |
| [Background reflow dialog](#background-reflow-dialog) | Editor | Spec | `BackgroundReflowDialog` |
| [Size gallery](#size-gallery) | Editor | Spec | `SizeGallery` |
| [Shortcuts panel](#shortcuts-panel) | Editor | Spec | `ShortcutsPanel` |
| [Modal](#modal) | Feedback | Spec | `Modal` |
| [Confirm dialog](#confirm-dialog) | Feedback | Spec | `ConfirmModal` |
| [Menu](#menu) | Menus | Spec | `Menu` |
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
| [Color picker](#color-picker) | Rails | Spec | `FillPicker` |
| [Effects pop-up](#effects-pop-up) | Rails | Spec | `EffectsEditor` |
| [Constraints pop-up](#constraints-pop-up) | Rails | Spec | None yet |
| [Blend mode pop-up](#blend-mode-pop-up) | Rails | Spec | None yet |
| [Canvas size pop-up](#canvas-size-pop-up) | Rails | Spec | `CanvasSizePicker` |
| [Icon picker](#icon-picker) | Rails | Spec | `IconPicker` |
| [Sidebar](#sidebar) | Shell | Spec | `Sidebar` |
| [Page header](#page-header) | Shell | Spec | `PageHeader` |
| [Tab bar](#tab-bar) | Mobile | Roadmap | None yet |

## Content

<a id="card"></a>

### Card

**Spec** · Figma `10:346` · Code `Card` in `src/app/components/primitives/Containers.tsx`

Groups related content on a page.

**Use**

- Header in Title/Card or Label/L with actions on the right; padding 16 to 24.

**Avoid**

- A shadow for the edge: the edge is a border, heavier at the sides.
- Cards inside cards.

**Properties.** State Default | Hover | Loading.

**States and look.** surface/card with Elevation/Card and its edge: border/raised, 0.5 at the top and bottom and 1 at the sides (CJ, 2026-12-14) (J49); on hover, a card that is a link lifts to Elevation/Card hover at once, with no animation (J54). radius/card; Loading swaps content for Skeletons of the same shape.

**Accessibility.** A labelled region (aria-labelledby its title).

**Tokens.** surface/card, Elevation/Card, Elevation/Card hover, radius/card.

**Built from.** [Icon button](atoms.md#icon-button)

**Code notes.** title, description, action, loading; SettingsCard.

<a id="image-source-dialog"></a>

### Image source dialog

**Spec** · Figma `2174:2339` · Code `ImageSourceDialog` in `src/app/components/ImageSourceChooser.tsx`

Choose where a replacement image comes from: the brand's images or this device.

**Use**

- Replacing an image or logo field in Fill, the Edit panel or the editor. It opens on the question; Your brand swaps to the asset grid with Back.

**Avoid**

- Opening the file picker straight away when the brand has images.

**Properties.** View Choose | Your brand.

**States and look.** The brand option hides when there are none. The picked asset shows the focus ring.

**Accessibility.** role=dialog with aria-modal and aria-labelledby the title. Focus moves in on open, is trapped, and returns to the trigger on close. Escape closes. The grid is a listbox; the picked asset is aria-selected.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, surface/backdrop, Elevation/Backdrop, radius/card, radius/md.

**Built from.** [Option tile](molecules.md#option-tile), [Button](atoms.md#button)

**Code notes.** ImageSourceChooser.

<a id="image-cropper"></a>

### Image cropper

**Spec** · Figma `2174:2361` · Code `ImageCropper` in `src/app/components/ImageCropper.tsx`

Crop a photo to the shape its field needs before it goes in.

**Use**

- After choosing a photo for an image field with an aspect guardrail; square by default.

**Avoid**

- Free-form crops on fields that fix the aspect.

**Properties.** No properties.

**States and look.** The crop window has a white edge; outside it the photo sits under surface/scrim. Zoom is a slider; drag the photo to place it. The dialog itself is solid surface/raised with Elevation/Overlay and a border/raised edge.

**Accessibility.** role=dialog with aria-modal and aria-labelledby the title. Focus moves in on open, is trapped, and returns to the trigger on close. Escape closes. The slider is labelled Zoom.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, surface/backdrop, Elevation/Backdrop, surface/scrim, text/on-color at stroke/focus (the window), border/subtle, text/primary.

**Built from.** [Button](atoms.md#button)

## Editor

<a id="publish-dialog"></a>

### Publish dialog

**Spec** · Figma `2169:2035` · Code `PublishDialog` in `src/app/components/builder/PublishDialog.tsx` · Route `/template-builder/:id`

Make the editor's changes live for members, then offer a public link.

**Use**

- Publish changes from the editor top bar; Published says the template is live in the Library, with Create a public link and Done.

**Avoid**

- Publishing without the dialog when checks have issues; the checks show first.

**Properties.** Kind Publish | Published.

**States and look.** A Modal at 440 that opens above the editor, so it takes the app's corners like every dialog (radius/card 20, controls 9, J51), on solid surface/raised with Elevation/Overlay and a border/raised edge (stroke/thin at the top and bottom, a hairline at the sides; CJ, 2026-12-14), over surface/backdrop.

**Accessibility.** role=dialog with aria-modal and aria-labelledby the title. Focus moves in on open, is trapped, and returns to the trigger on close. Escape closes.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, surface/backdrop, Elevation/Backdrop, radius/card, Title/Card, Body/M.

**Built from.** [Button](atoms.md#button), [Icon button](atoms.md#icon-button)

<a id="import-dialog"></a>

### Import dialog

**Spec** · Figma `2169:2264` · Code `FigmaImportDialog` in `src/app/components/builder/FigmaImportDialog.tsx` · Route `/template-builder`

Bring a Figma frame or a Canva design in as a template.

**Use**

- From New template or the editor; Not connected sends admins to Settings, Integrations.

**Avoid**

- Importing into a template that has unpublished changes without saying so.

**Properties.** Source Figma | Canva x State Ready | Importing | Error | Not connected.

**States and look.** Importing shows a Progress bar; Error says the frame or design didn't import, with Try again.

**Accessibility.** role=dialog with aria-modal and aria-labelledby the title. Focus moves in on open, is trapped, and returns to the trigger on close. Escape closes.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, surface/backdrop, Elevation/Backdrop, radius/card.

**Built from.** [Field](molecules.md#field), [Button](atoms.md#button), [Progress bar](atoms.md#progress-bar)

**Code notes.** CanvaImportDialog for Source Canva.

<a id="auto-build-dialog"></a>

### Auto build dialog

**Spec** · Figma `2169:2344` · Code `AutoBuildDialog` in `src/app/components/builder/AutoBuildDialog.tsx` · Route `/template-builder/:id`

Build a first draft of a template from a description and the brand.

**Use**

- Ready takes the description; Building lists the build steps as they finish, with Cancel.

**Avoid**

- Starting a build over unsaved work.

**Properties.** State Ready | Building.

**States and look.** Building marks each step done, current or waiting.

**Accessibility.** role=dialog with aria-modal and aria-labelledby the title. Focus moves in on open, is trapped, and returns to the trigger on close. Escape closes.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, surface/backdrop, Elevation/Backdrop, radius/card.

**Built from.** [Text area](atoms.md#text-area), [Button](atoms.md#button)

**Code notes.** BuildProgress draws the steps.

<a id="background-reflow-dialog"></a>

### Background reflow dialog

**Spec** · Figma `2169:2429` · Code `BackgroundReflowDialog` in `src/app/components/builder/BackgroundReflowDialog.tsx` · Route `/template-builder/:id`

Ask how a background image should fit when a new size changes its shape.

**Use**

- When a size with another aspect is added and the background can't change shape; three choices with crop previews.

**Avoid**

- Asking for images that can stretch.

**Properties.** No properties.

**States and look.** The choice shows its crop preview; one is preselected.

**Accessibility.** role=dialog with aria-modal and aria-labelledby the title. Focus moves in on open, is trapped, and returns to the trigger on close. Escape closes.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, surface/backdrop, Elevation/Backdrop, radius/card.

**Built from.** [Option tile](molecules.md#option-tile), [Button](atoms.md#button)

<a id="size-gallery"></a>

### Size gallery

**Spec** · Figma `2169:2529` · Code `SizeGallery` in `src/app/components/builder/SizeGallery.tsx` · Route `/template-builder/new`

Choose a size for a new template or a new version of one.

**Use**

- Search sizes, platforms or dimensions; Size tiles grouped by platform; Use custom size at the foot.

**Avoid**

- Sizes the renderer can't export.

**Properties.** No properties.

**States and look.** The chosen tile is Selected; custom size takes width and height in pixels.

**Accessibility.** role=dialog with aria-modal and aria-labelledby the title. Focus moves in on open, is trapped, and returns to the trigger on close. Escape closes.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, surface/backdrop, Elevation/Backdrop, radius/card.

**Built from.** [Search field](molecules.md#search-field), [Size tile](patterns.md#size-tile), [Button](atoms.md#button)

**Code notes.** ChooseSizeDialog wraps it.

<a id="shortcuts-panel"></a>

### Shortcuts panel

**Spec** · Figma `2169:2587` · Code `ShortcutsPanel` in `src/app/components/builder/ShortcutsPanel.tsx` · Route `/template-builder/:id`

Every shortcut the canvas answers to, grouped the way an admin thinks about them.

**Use**

- Opened with ? and closed with Escape.

**Avoid**

- Shortcuts the canvas does not answer to.

**Properties.** No properties.

**States and look.** Rows pair a Kbd with what it does.

**Accessibility.** role=dialog with aria-modal and aria-labelledby the title. Focus moves in on open, is trapped, and returns to the trigger on close. Escape closes.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, surface/backdrop, Elevation/Backdrop, radius/card.

**Built from.** [Kbd](atoms.md#kbd)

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

**States and look.** Solid surface/raised with Elevation/Overlay and a border/raised edge (stroke/thin at the top and bottom, a hairline at the sides; CJ, 2026-12-14), over surface/backdrop with Elevation/Backdrop blurring the page. radius/card, close X top right. Fields and buttons on it keep their own fills.

**Accessibility.** role=dialog with aria-modal and aria-labelledby the title. Focus moves in on open, is trapped, and returns to the trigger on close. Escape closes.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, surface/backdrop, Elevation/Backdrop, radius/card, Title/Section (Title/Card for the Image cropper), Body/M.

**Built from.** [Icon button](atoms.md#icon-button), [Button](atoms.md#button)

**Code notes.** ModalPanel, ModalBody (size sm | md), ModalActions; titleStyle section | group | card; ConfirmDialog.

<a id="confirm-dialog"></a>

### Confirm dialog

**Spec** · Figma `2174:2268` · Code `ConfirmModal` in `src/app/components/admin/settings/SettingsConfirm.tsx`

Asks once before a change that is hard to take back.

**Use**

- Default for a change you can live with (Regenerate, Transfer); Destructive when something stops working for good (Revoke link); Typed when a whole workspace goes, with its name typed to unlock the button.

**Avoid**

- Confirming routine edits; a second Are you sure.

**Properties.** Kind Default | Destructive | Typed.

**States and look.** The title names the thing and the action as a question; the body says what happens next. Cancel is neutral and comes first.

**Accessibility.** role=dialog with aria-modal and aria-labelledby the title. Focus moves in on open, is trapped, and returns to the trigger on close. Escape closes.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, surface/backdrop, Elevation/Backdrop, radius/card, action/danger.

**Built from.** [Field](molecules.md#field), [Button](atoms.md#button), [Icon button](atoms.md#icon-button)

**Code notes.** TypedConfirmModal for Kind Typed; TemplateLinksDialog's Confirm. 440 wide with ModalBody size sm.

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

**States and look.** Solid surface/raised with Elevation/Overlay and a border/raised edge (stroke/thin at the top and bottom, a hairline at the sides; CJ, 2026-12-14), radius/xl, 4 padding.

**Accessibility.** role=menu with menuitem rows; arrow keys move, Enter activates, Escape closes and returns focus to the trigger. Type-ahead jumps by first letter.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, radius/xl.

**Built from.** [Menu item](molecules.md#menu-item), [Divider](atoms.md#divider)

**Code notes.** MenuPanel, MenuItem, MenuLabel, MenuDivider, RowMenu, RowContextMenu.

## Mobile

<a id="sheet"></a>

### Sheet

**Spec** · Figma `2053:197` · Code `Sheet` in `src/app/components/mobile/Sheet.tsx`

A panel that rises from the bottom of a phone screen.

**Use**

- Options: every Menu and Select list on phones (platform filter, workspace switcher, format, size), one Touch row per choice.
- Field: one quick edit (a headline, a name) with a Touch Text area and Done.

**Avoid**

- Long forms: push a screen instead.
- Dark menu styling: sheets are glass in both themes, like pop-ups and menus.

**Properties.** Kind Options | Field. Title (text). Show row 3, Show row 4, Show row 5 (boolean).

**States and look.** Solid surface/raised with Elevation/Overlay and a border/raised edge (stroke/thin at the top and bottom, a hairline at the sides; CJ, 2026-12-14), radius/card on the top corners, a 36 by 4 grabber on border/strong, Title/Group header with a Close icon button, then the content and the bottom safe area. surface/backdrop with Elevation/Backdrop behind; tapping it or dragging down closes.

**Accessibility.** role=dialog with aria-modal and aria-labelledby the title. Focus moves in on open, is trapped, and returns to the trigger on close. Escape closes.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, surface/backdrop, Elevation/Backdrop, border/strong, radius/card, Title/Group.

**Built from.** [Touch row](molecules.md#touch-row), [Icon button](atoms.md#icon-button), [Text area](atoms.md#text-area), [Button](atoms.md#button)

**Code notes.** Menu, RowMenu and Select render as a Sheet when the pointer is coarse and the viewport is under 768.

<a id="tab-bar"></a>

### Tab bar

**Roadmap** · Figma `2051:1964` · Code: none yet

Phone and tablet navigation below 1024.

**Use**

- Members: Home, Generate and Profile. Admins: Home, Generate, Studio and Profile.
- Studio holds Create templates, Brand Studio and Insights; Profile holds the account, the workspace, Settings, Appearance and the legal links.

**Avoid**

- Focused flows (fill, public link, bulk fill, quick edit, a Generate thread): they hide it and show Back.
- A fifth tab without a decision.

**Properties.** Active Home | Generate | Studio | Profile.

**States and look.** Floating glass (D39): the Items row is surface/shell at 65% (the surface beneath, J47, J48) with Elevation/Glass at radius/full, 4 padding, 12 in from the screen edges, holding equal Tab bar items over the bottom safe area. Fixed; the page scrolls under it and pads its bottom by the bar.

**Accessibility.** <nav> with aria-label. The current item has aria-current=page.

**Tokens.** surface/shell at 65% (J48), Elevation/Glass, radius/glass.

**Built from.** [Tab bar item](molecules.md#tab-bar-item)

**Code notes.** Not in code since D46 (2026-12-15): CJ took the Tab bar out; below 1024 the Phone header's menu button opens the Sidebar's nav as a drawer.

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

**States and look.** Solid surface/raised with Elevation/Overlay and a border/raised edge (stroke/thin at the top and bottom, a hairline at the sides; CJ, 2026-12-14), radius/card. Settings sit on it; their fields keep their own fills.

**Accessibility.** dialog (non-modal): focus moves in, Escape closes and returns focus to the opener.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, radius/card.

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

<a id="color-picker"></a>

### Color picker

**Spec** · Figma `2170:143` · Code `FillPicker` in `src/app/components/builder/FillPicker.tsx` · Route `/template-builder/:id`

The Fill pop-up: a solid color or a gradient, with the brand's colors first.

**Use**

- From a Fill row in the Inspector, 256 wide beside the rail. Template color stays free (D14).

**Avoid**

- Rules or warnings about the color an admin picks.

**Properties.** Kind Solid | Gradient.

**States and look.** Solid: saturation square, hue bar, hex and opacity, Brand colors and Recent. Gradient: type, stops, angle. The color art is content, not tokens. Editor context (Compact).

**Accessibility.** dialog (non-modal): focus moves in, Escape closes and returns focus to the opener.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, radius/card, editor/selection for stops.

**Built from.** [Select](atoms.md#select), [Input](atoms.md#input), [Color dot](atoms.md#color-dot)

**Code notes.** GradientEditor for Kind Gradient.

<a id="effects-pop-up"></a>

### Effects pop-up

**Spec** · Figma `2170:199` · Code `EffectsEditor` in `src/app/components/builder/EffectsEditor.tsx` · Route `/template-builder/:id`

Settings for one effect on the selection: drop shadow, inner shadow or blur.

**Use**

- From the Effects section of the Inspector.

**Avoid**

- More than one effect in one pop-up.

**Properties.** No properties.

**States and look.** X, Y, Blur, Spread and a color row with opacity. Editor context (Compact).

**Accessibility.** dialog (non-modal): focus moves in, Escape closes and returns focus to the opener.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, radius/card.

**Built from.** [Select](atoms.md#select), [Input](atoms.md#input), [Color dot](atoms.md#color-dot)

<a id="constraints-pop-up"></a>

### Constraints pop-up

**Spec** · Figma `2170:227` · Code: none yet · Route `/template-builder/:id`

How the selection holds its place when the canvas changes size.

**Use**

- From the Position section of the Inspector. Horizontal: Left, Right, Left and right, Center, Scale. Vertical: Top, Bottom, Top and bottom, Center, Scale. Auto keeps today's guess from where the element sits (J44).

**Avoid**

- Constraints on locked layers members never move.

**Properties.** No properties.

**States and look.** A widget marks the pinned edges in editor/selection beside the Horizontal and Vertical Selects; Left and right and Top and bottom mark both edges, Scale marks none. Editor context (Compact).

**Accessibility.** dialog (non-modal): focus moves in, Escape closes and returns focus to the opener.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, editor/selection.

**Built from.** [Select](atoms.md#select)

**Code notes.** L8 adds TemplateField.constraints (J44) through the field-property checklist; reflowTemplate and the canvas size change read it before falling back to the inferred thirds.

<a id="blend-mode-pop-up"></a>

### Blend mode pop-up

**Spec** · Figma `2170:291` · Code: none yet · Route `/template-builder/:id`

How a layer mixes with what is under it.

**Use**

- From the Layer section of the Inspector, beside Opacity, and in a variation's own section (J44).

**Avoid**

- Modes beyond the six: Normal, Darken, Multiply, Lighten, Screen, Overlay.

**Properties.** No properties.

**States and look.** One Menu item per mode, Selected on the current one, icons off. Normal clears the setting. Editor context (Compact).

**Accessibility.** dialog (non-modal): focus moves in, Escape closes and returns focus to the opener.

**Tokens.** surface/raised, Elevation/Overlay, border/raised.

**Built from.** [Menu item](molecules.md#menu-item)

**Code notes.** L8 adds TemplateField.blendMode and VariantFieldOverride.blendMode (J44) through the field-property checklist; the renderer draws it as mix-blend-mode and the fidelity checker proves the export in every engine.

<a id="canvas-size-pop-up"></a>

### Canvas size pop-up

**Spec** · Figma `2170:338` · Code `CanvasSizePicker` in `src/app/components/builder/CanvasSizePicker.tsx` · Route `/template-builder/:id`

The canvas size for the current variation, from platform sizes or custom.

**Use**

- From the Canvas section of the Inspector.

**Avoid**

- Changing the aspect silently; a new aspect becomes a new version.

**Properties.** No properties.

**States and look.** Platform sizes as rows with dimensions; Custom size with W, H and Lock the aspect ratio. Errors: Enter both sides., Numbers only., Whole pixels only. Editor context (Compact).

**Accessibility.** dialog (non-modal): focus moves in, Escape closes and returns focus to the opener.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, state/selected.

**Built from.** [Input](atoms.md#input), [Icon button](atoms.md#icon-button)

<a id="icon-picker"></a>

### Icon picker

**Spec** · Figma `2170:501` · Code `IconPicker` in `src/app/components/builder/IconPicker.tsx` · Route `/template-builder/:id`

Choose an icon for an Icon element on the canvas.

**Use**

- From the Icon element's Inspector: Search icons, then a grid of the Solar set.

**Avoid**

- Emoji, sparkles or another icon family (D7).

**Properties.** No properties.

**States and look.** 32 cells, the current icon on state/selected. Editor context (Compact).

**Accessibility.** dialog (non-modal): focus moves in, Escape closes and returns focus to the opener. The grid is a listbox; arrow keys move.

**Tokens.** surface/raised, Elevation/Overlay, border/raised, state/selected, radius/sm.

**Built from.** [Input](atoms.md#input)

## Shell

<a id="sidebar"></a>

### Sidebar

**Spec** · Figma `10:189` · Code `Sidebar` in `src/app/components/Sidebar.tsx`

The app navigation.

**Use**

- Open at 252 or closed at 72, on every app page from 1024 up; below that the Phone header's menu opens the same parts as a drawer (D46).
- Order: header (logo, Collapse), Workspace switcher, Content group (Library, Generate), Studio group (Create templates, Brand Studio, Insights), spacer, Account row. It has no search (D60).

**Avoid**

- The editor and focused flows: they have no Sidebar.
- New nav items without a decision.

**Properties.** Layout Expanded | Collapsed.

**States and look.** Straight on surface/page beside the page's panel and as tall as it, with no fill, edge or shadow of its own (D54). 12 in at the top and 16 at the sides and foot; 24 between the header, the switcher, the nav and each group, and rows 2 apart. Closed: the mark at 20, the workspace's initials, the icons with Tooltips and the person's picture, all on one axis. Collapse sits at the end of the header and Expand at the start of the top bar.

**Accessibility.** An aside that holds the Primary nav. The current item has aria-current=page. Collapse and Expand take the focus from each other, from the keyboard too. In a short window the nav scrolls and the Account row stays.

**Tokens.** surface/page, layout/sidebar-width, layout/sidebar-width-collapsed, space/12, space/16, space/24.

**Built from.** [Workspace switcher](molecules.md#workspace-switcher), [Nav group label](molecules.md#nav-group-label), [Nav item](molecules.md#nav-item), [Account row](molecules.md#account-row), [Icon button](atoms.md#icon-button)

**Code notes.** AppShell.tsx composes it, and ChromeContext holds open or closed. The editor borrows it closed while it is open.

<a id="page-header"></a>

### Page header

**Spec** · Figma `10:190` · Code `PageHeader` in `src/app/components/primitives/PageHeader.tsx`

A page's name, its status and its buttons, in the top bar.

**Use**

- The parent as a link, the page's name, a Badge, then the Save status and the page's buttons with the one Primary last (D58).

**Avoid**

- The area icon in the header; it lives in the Sidebar.
- A big title in the page, or a line that explains it (D55).

**Properties.** title or crumbs (the parent, then the name; pending while the name loads). badge, status, actions.

**States and look.** One row in the 56 top bar: the parent in Body/L on text/secondary, a 16 chevron, the name in Body/L on text/primary, and a Badge 12 after it. At the end the Save status, then the buttons 8 apart and 36 tall. Short of room, the name shortens first, down to 96, then the parent, down to 64, and a button never does. A name still loading is a 112 by 10 bar.

**Accessibility.** The name is the page h1 (Generate's is a paragraph, because its greeting is the h1). A shortened name keeps its whole text in title.

**Tokens.** Body/L, text/primary, text/secondary, size/control-bar, layout/top-bar.

**Built from.** [Breadcrumb](molecules.md#breadcrumb), [Badge](atoms.md#badge), [Save status](molecules.md#save-status), [Button](atoms.md#button), [Icon button](atoms.md#icon-button)

**Code notes.** layout/TopBar.tsx puts it in the bar, between Expand and the theme switch (layout/ThemeSwitch.tsx, D59), and names a page that passes none (J81). Below 1024 the Phone header names the screen and this keeps the buttons.
