<!-- GENERATED FILE. Edit docs/design-system/components.json, then run npm run ds:docs. -->

# Atoms

The smallest parts: controls and display elements bound straight to tokens. 29 components. Read `../components.md` first for the rules every component follows; each entry below adds only what is specific to it.

| Component | Group | Status | Code |
|---|---|---|---|
| [Logo/Lockup](#logo-lockup) | Brand | Spec | `BrandLockup` |
| [Logo/Mark](#logo-mark) | Brand | Spec | `BrandMark` |
| [Button](#button) | Controls | Spec | `Button` |
| [Icon button](#icon-button) | Controls | Spec | `IconButton` |
| [Input](#input) | Controls | Spec | `Input` |
| [Select](#select) | Controls | Spec | `Select` |
| [Text area](#text-area) | Controls | Spec | `TextArea` |
| [Checkbox](#checkbox) | Controls | Spec | `Checkbox` |
| [Radio](#radio) | Controls | Spec | `Radio` |
| [Toggle](#toggle) | Controls | Spec | `Switch` |
| [Segment](#segment) | Controls | Spec | `Segment` |
| [Tab](#tab) | Controls | Spec | `Tab` |
| [Chip](#chip) | Controls | Spec | `Chip` |
| [Send button](#send-button) | Controls | Spec | `SendButton` |
| [Stepper](#stepper) | Controls | Spec | `Stepper` |
| [Badge](#badge) | Display | Spec | `Badge` |
| [Avatar](#avatar) | Display | Spec | `Avatar` |
| [Kbd](#kbd) | Display | Spec | `SearchField` |
| [Divider](#divider) | Display | Spec | `MenuDivider` |
| [Swatch](#swatch) | Display | Spec | `FillPicker` |
| [Tag](#tag) | Display | Spec | `Tag` |
| [Color dot](#color-dot) | Display | Spec | `ColorDot` |
| [Preview well](#preview-well) | Display | Spec | `TemplateThumbnail` |
| [Bar](#bar) | Display | Spec | None yet |
| [Delta pill](#delta-pill) | Display | Spec | `ChangeBadge` |
| [Skeleton](#skeleton) | Feedback | Spec | `Skeleton` |
| [Progress bar](#progress-bar) | Feedback | Spec | `ProgressBar` |
| [Tooltip](#tooltip) | Feedback | Spec | `Tooltip` |
| [Spinner](#spinner) | Feedback | Spec | `Button` |

## Brand

<a id="logo-lockup"></a>

### Logo/Lockup

**Spec** · Figma `3:17` · Code `BrandLockup` in `src/app/components/BrandMark.tsx`

The SocialPaint lockup: the mark and the wordmark.

**Use**

- Sidebar header (122 wide), sign in (24 tall), public pages (17 tall).

**Avoid**

- Recoloring it; the mark reads logo/mark, the wordmark logo/ink.

**Properties.** No properties.

**States and look.** Mark in logo/mark (Slime), wordmark in logo/ink.

**Accessibility.** Decorative (aria-hidden) unless it carries meaning, then it has alt text or an aria-label.

**Tokens.** logo/mark, logo/ink.

<a id="logo-mark"></a>

### Logo/Mark

**Spec** · Figma `3:20` · Code `BrandMark` in `src/app/components/BrandMark.tsx`

The SocialPaint mark alone.

**Use**

- The closed Sidebar (20), favicon (Slime mark on a black square).

**Avoid**

- A Slime mark on a Slime or Mint ground: there the mark takes logo/ink.

**Properties.** No properties.

**States and look.** logo/mark.

**Accessibility.** Decorative (aria-hidden) unless it carries meaning, then it has alt text or an aria-label.

**Tokens.** logo/mark.

## Controls

<a id="button"></a>

### Button

**Spec** · Figma `6:202` · Code `Button` in `src/app/components/primitives/Button.tsx`

Every action that is not a link.

**Use**

- One Primary per view; it is the action the view exists for.
- Secondary for every other action beside it; Ghost inside rows, toolbars and dense headers; Danger only for destroying something.
- M everywhere: 16 sides and 12 above and below a 16 content line, so it hugs to 40 (30 in the editor) and lines up with the dropdowns and fields beside it; S (28) inside cards, rows and Toasts (J52, J55).
- L on phones and tablets (the Action bar and sheets): 14 above and below, so it hugs to 44 like the Touch fields beside it (J55).

**Avoid**

- Two Primary buttons in one view.
- A button that navigates: use a link (Row link, Breadcrumb, Nav item).
- A label that is not a verb.

**Properties.** Style Primary | Secondary | Ghost | Danger. Size L (44, phones: Action bar and sheets, Label/L) | M (40 in the app, 30 in the editor) | S (28). State Default | Hover | Pressed | Focus | Disabled. Label (text). Show icon (boolean) + Icon (swap, 16, leading).

**States and look.** Hover and Pressed change the fill only (action/*-hover, action/*-pressed); code adds a 0.97 press scale. Focus is the 2px offset ring. Disabled is action/disabled under text/disabled; Ghost has no fill. Busy keeps the width and shows a Spinner after 400 ms.

**Accessibility.** Native <button>. Enter and Space activate. Visible focus ring. Disabled uses the disabled attribute; busy sets aria-busy.

**Tokens.** action/primary, action/neutral, action/danger and their -hover, -pressed and on- tokens; border/strong on Secondary; radius/control; Label/M; padding 16 (M) or 12 (S), gap 8 (M) or 6 (S).

**Code notes.** kind primary | neutral | ghost | destructive = Style Primary | Secondary | Ghost | Danger; size md | sm = M | S (lg 40 for sign-in and onboarding; L at 44 is L13); children = Label; icon = Icon.

<a id="icon-button"></a>

### Icon button

**Spec** · Figma `6:403` · Code `IconButton` in `src/app/components/primitives/IconButton.tsx`

A single icon action whose meaning is obvious from the icon and its tooltip.

**Use**

- Size 32 beside default controls, 28 in page and card headers, 30 at the end of rail rows, 24 in rail and pop-up section headers.
- Ghost by default; Secondary when it stands alone on the page.

**Avoid**

- An icon that needs a sentence to explain it: use a Button with a label.
- Mixing sizes in one row.

**Properties.** Style Ghost | Secondary. Size 32 | 30 | 28 | 24. State Default | Hover | Pressed | Focus | Disabled. Icon (swap).

**States and look.** Icon is icon/default at rest and icon/active on hover, press and focus; 18 at size 32, 16 below. Hover state/hover, pressed state/pressed. Corners: radius/control at 32 and 28, radius/sm at 30 (rails), radius/xs at 24.

**Accessibility.** Native <button> with aria-label from `label`, which is also the Tooltip. Never icon-only without a label.

**Tokens.** state/hover, state/pressed, icon/default, icon/active; radius/control.

**Code notes.** variant ghost | filled = Style Ghost | Secondary; size md | compact | sm | xs = 32 | 30 | 28 | 24; label is required.

<a id="input"></a>

### Input

**Spec** · Figma `6:474` · Code `Input` in `src/app/components/primitives/Field.tsx`

A one-line type-in field.

**Use**

- Default density (40 in the app: 16 sides, 12 above and below a 16 content line, J55) everywhere; Compact (30) only in editor rails.
- Prefix for rail axis letters (X, Y, W, H); Suffix for units.
- Always inside a Field for its label and error.
- Touch (44, value at 16) on phones and tablets, so iOS never zooms.

**Avoid**

- Helper text under the field.
- A border at rest: fields are filled. The Public link page's form is the one exception, outlined as a Select is (D53).

**Properties.** Density Default | Compact | Touch (44 tall, Touch/Value at 16, phones and tablets). State Default | Hover | Focus | Error | Disabled. Value (text). Show leading icon + Leading icon (swap). Show prefix + Prefix (text). Show suffix + Suffix (text).

**States and look.** Rest field/fill with no border; hover field/fill-hover; focus adds a 1px focus/ring; error a 1px feedback/error; disabled text/disabled. In Dark the fill is lighter than the page (CJ, 2026-12-11). Compact keeps radius/sm.

**Accessibility.** Native <input> or <textarea> with a <label> (Field). Error text is tied with aria-describedby and aria-invalid.

**Tokens.** field/fill, field/fill-hover, focus/ring, feedback/error; Body/M (Default) or Compact/Value (Compact); radius/control; padding 12 (Default) or 8 (Compact).

**Code notes.** value = Value; density default | compact | touch = Density; icon = Leading icon; prefix and suffix = Prefix and Suffix; wrap in Field for label and error.

<a id="select"></a>

### Select

**Spec** · Figma `6:515` · Code `Select` in `src/app/components/primitives/Select.tsx`

Chooses one value from a list that opens as a menu.

**Use**

- More than four options, or options that do not need to be seen at once.
- Default 40 on pages, hugging a 16 content line with 16 sides and 12 above and below, the same as the buttons beside it (J55); Compact 30 in rails.
- Touch (44, value at 16) on phones and tablets, where the list opens as a Sheet.

**Avoid**

- Two to four visible options: use Segmented control.
- A Select whose options are actions: use a Menu.

**Properties.** Density Default | Compact | Touch (44 tall, Touch/Value at 16; opens a Sheet on phones). State Default | Hover | Open | Error | Disabled. Value (text).

**States and look.** Outlined: select/fill with a select/border hairline; hover select/border-hover; open swaps the border for focus/ring and shows the dark Menu below. In Dark the fill is transparent so only the border shows. Compact keeps radius/sm.

**Accessibility.** Button with aria-haspopup=listbox and aria-expanded; the list is role=listbox with options. Arrow keys move, Enter picks, Escape closes and returns focus.

**Tokens.** select/fill, select/border, select/border-hover, focus/ring; Body/M or Compact/Value; chevron 16 (Default) or 12 (Compact); radius/control.

**Code notes.** options, value, onSelect, ariaLabel; density default | compact | touch = Density; the open list uses the Menu surface (menu/*).

<a id="text-area"></a>

### Text area

**Spec** · Figma `6:526` · Code `TextArea` in `src/app/components/primitives/Field.tsx`

Multi-line type-in, same treatment as Input.

**Use**

- Captions, descriptions, anything that can run past one line.
- Grows with content up to its max height, then scrolls.
- Touch (value at 16) on phones and tablets.

**Avoid**

- Using it for a one-line value.

**Properties.** Density Default | Touch (Touch/Value at 16). State Default | Hover | Focus | Error | Disabled. Value (text).

**States and look.** As Input. Corners: radius/control.

**Accessibility.** Native <input> or <textarea> with a <label> (Field). Error text is tied with aria-describedby and aria-invalid.

**Tokens.** As Input; Body/M; padding 12 above and below, 16 at the sides.

**Code notes.** value = Value; on a coarse pointer the value is 16 so iOS never zooms.

<a id="checkbox"></a>

### Checkbox

**Spec** · Figma `7:160` · Code `Checkbox` in `src/app/components/primitives/Toggles.tsx`

A yes or no choice inside a list or a form that is saved later.

**Use**

- Several independent choices; a parent of mixed children (Mixed).

**Avoid**

- A setting that applies at once: use Toggle.

**Properties.** Value Off | On | Mixed. State Default | Hover | Focus | Disabled.

**States and look.** Off surface/field with a border/control edge; On control/on with a control/on-mark check; 16 box at radius/xs. Hover fills the box with state/hover Off and action/primary-hover On. Disabled Off takes a border/strong edge; Disabled On is action/disabled under an icon/disabled mark; the label goes to text/disabled.

**Accessibility.** Native checkbox. Space toggles. Mixed sets aria-checked=mixed.

**Tokens.** surface/field, border/control, control/on, control/on-mark, radius/xs.

**Code notes.** checked, indeterminate, onChange, label.

<a id="radio"></a>

### Radio

**Spec** · Figma `7:173` · Code `Radio` in `src/app/components/primitives/Toggles.tsx`

One choice among a few visible options in a form.

**Use**

- Two to five options in a form with room to list them; Fix option rows.

**Avoid**

- Choices in a toolbar or rail: use Segmented control.

**Properties.** Value Off | On. State Default | Hover | Focus | Disabled.

**States and look.** Off surface/field with border/control; On control/on with a 6px control/on-mark dot. Hover fills the circle with state/hover Off and action/primary-hover On. Disabled Off takes a border/strong edge; Disabled On is action/disabled under an icon/disabled dot; the label goes to text/disabled.

**Accessibility.** Native radio inside a named group. Arrow keys move the choice.

**Tokens.** surface/field, border/control, control/on, control/on-mark.

<a id="toggle"></a>

### Toggle

**Spec** · Figma `7:190` · Code `Switch` in `src/app/components/primitives/Toggles.tsx`

A setting that takes effect the moment it changes.

**Use**

- Members fill this in, Required, notification and brand rules in Settings.

**Avoid**

- Inside a form with a Save button: use Checkbox.

**Properties.** Value On | Off. State Default | Hover | Focus | Disabled.

**States and look.** On control/on; Off control/track with a border/control edge; the knob is control/thumb with Elevation/Thumb, 16 and 2 in from each end. 34 by 20 in both densities. Hover recolours the track: state/pressed Off, action/primary-hover On. Disabled Off keeps control/track under a border/strong edge; Disabled On is action/disabled under a surface/raised knob; the label goes to text/disabled.

**Accessibility.** role=switch with aria-checked. Space toggles. Takes effect at once, so no Save.

**Tokens.** control/on, control/track, control/thumb, border/control, Elevation/Thumb.

**Code notes.** checked, onChange, label or ariaLabel.

<a id="segment"></a>

### Segment

**Spec** · Figma `7:239` · Code `Segment` in `src/app/components/primitives/Toggles.tsx`

One option inside a Segmented control. Never used alone.

**Use**

- Text segments for named options; Icon segments for alignment groups.

**Avoid**

- Placing a Segment outside a Segmented control.

**Properties.** Density Default | Compact. Content Text | Icon. State Default | Hover | Selected | Disabled. Label (text). Icon (swap).

**States and look.** Selected is the raised thumb (segment/thumb, segment/thumb-border, Elevation/Thumb) under text/primary; rest text/secondary; hover segment/hover. 36 in the 40 track (Default), 26 in the 30 track (Compact). Corners radius/md (7), concentric with the radius/lg (9) track at its 2 inset.

**Accessibility.** role=radiogroup (choice) or role=group (action set) with aria-label. Arrow keys move between segments; the selected one has aria-checked.

**Tokens.** segment/thumb, segment/thumb-border, segment/hover, Label/M or Compact/Value, radius/md.

**Code notes.** selected, disabled, icon = Content Icon; Density comes from its Segmented control.

<a id="tab"></a>

### Tab

**Spec** · Figma `7:252` · Code `Tab` in `src/app/components/primitives/Toggles.tsx`

Switches between views of one object.

**Use**

- Inside Tabs only.

**Avoid**

- The editor Design / Form switch: that is a Segmented control.

**Properties.** State Default | Hover | Selected | Disabled. Label (text).

**States and look.** Selected text/primary with a 2px ink underline; others text/secondary. 32 tall. Changes at once, no animation.

**Accessibility.** role=tablist with role=tab items and aria-selected; arrow keys move, panels are role=tabpanel labelled by their tab.

**Tokens.** text/primary, text/secondary, Label/M.

**Code notes.** selected, children = Label; Tabs gives the group its role and keyboard.

<a id="chip"></a>

### Chip

**Spec** · Figma `7:265` · Code `Chip` in `src/app/components/primitives/Chips.tsx`

A filter or a choice in a row of options.

**Use**

- Use-case and platform filters above a grid; All first.

**Avoid**

- Actions: use Button.
- Status: use Badge.

**Properties.** State Default | Hover | Selected | Disabled. Label (text). Show count + Count (text).

**States and look.** Rest action/neutral with border/strong; selected state/selected with its edge in its own fill and text/primary. 28 tall.

**Accessibility.** role=radiogroup (choice) or role=group (action set) with aria-label. Arrow keys move between segments; the selected one has aria-checked.

**Tokens.** action/neutral, border/strong, state/selected, radius/chip, Label/M; count Label/XS on text/secondary.

**Code notes.** selected, children = Label; count = Count.

<a id="send-button"></a>

### Send button

**Spec** · Figma `16:187` · Code `SendButton` in `src/app/components/primitives/Button.tsx`

Sends a composer message.

**Use**

- Generate and New template composers.
- Stop replaces Send while a run is going.

**Avoid**

- Any other action.

**Properties.** Action Send | Stop. State Default | Disabled.

**States and look.** A 32 circle on action/accent with the glyph on action/on-accent; disabled until there is something to send.

**Accessibility.** Native <button> with aria-label from `label`, which is also the Tooltip. Never icon-only without a label.

**Tokens.** action/accent, action/on-accent, radius/full.

**Code notes.** action "send" | "stop", label.

<a id="stepper"></a>

### Stepper

**Spec** · Figma `32:252` · Code `Stepper` in `src/app/components/primitives/IconButton.tsx`

Counts small whole numbers.

**Use**

- How many variations Generate paints (1 to 4, default 2): Inline inside the composer.
- Outlined as a standalone form control.
- Touch (44 buttons) in the phone composer.

**Avoid**

- Free numbers or units: use Input.

**Properties.** Density Default | Touch (44 tall with 44 buttons, Outlined only; the phone composer). Style Inline | Outlined. State Default | At min | At max. Value (text).

**States and look.** Minus disables at the minimum and plus at the maximum. Outlined sits on surface/field with border/field. Outlined corners: radius/control. Outlined default: 40 tall (size/control), with 32 icon buttons 4 from the edge at radius/xs (7).

**Accessibility.** role=spinbutton with aria-valuemin, aria-valuemax and aria-valuenow; arrow keys change the value; the two buttons are labelled Fewer and More.

**Tokens.** surface/field, border/field, Label/M.

**Code notes.** kind inline | outlined = Style; density default | touch = Density (Outlined only); value, min, max, onChange; at a limit the end button stays focusable.

## Display

<a id="badge"></a>

### Badge

**Spec** · Figma `7:280` · Code `Badge` in `src/app/components/primitives/Chips.tsx`

Names a state in one to three words.

**Use**

- Published, Draft, Active, Invited, Ends in 3 days, Current.

**Avoid**

- Anything clickable.
- Sentences.

**Properties.** Style Neutral | Positive | Active | Warning | Danger | Outline | Inverse. Label (text).

**States and look.** Static. 20 tall, radius/full, Label/XS.

**Accessibility.** Presentational. The text inside is read in order; nothing is focusable.

**Tokens.** status/*, feedback/*-surface and -text, border/strong (Outline), surface/inverse (Inverse).

**Code notes.** tone neutral | positive | active | warning | error | outline = Style Neutral | Positive | Active | Warning | Danger | Outline; Inverse is Figma only.

<a id="avatar"></a>

### Avatar

**Spec** · Figma `7:287` · Code `Avatar` in `src/app/components/primitives/Navigation.tsx`

A person, shown as a photo or initials.

**Use**

- 36 in the Sidebar's profile row and in member rows, 30 in onboarding's preview of a workspace, 24 in dense lists, 64 for your photo in Settings, Account.

**Avoid**

- Workspaces: use the square initials mark (Workspace row, Workspace switcher).

**Properties.** Size 24 | 30 | 36 | 64. Initials (text). Photo (optional).

**States and look.** Initials Label/XS caps, and Title/Section at 64, on surface/sunken; a photo fills the circle inside the edge and replaces them. The initials show while the photo loads and if it fails. In the Sidebar the circle is surface/field with a border/strong edge.

**Accessibility.** Decorative (aria-hidden) unless it carries meaning, then it has alt text or an aria-label.

**Tokens.** surface/sunken, text/primary, radius/full.

**Code notes.** size sm | md | lg | xl = 24 | 30 | 36 | 64; initials = Initials; photo is a fetchable URL. PersonAvatar (src/app/components/PersonAvatar.tsx) signs a stored photo. The 64 size is not in Figma yet (Proposed).

<a id="kbd"></a>

### Kbd

**Spec** · Figma `7:288` · Code `SearchField` in `src/app/components/primitives/SearchField.tsx`

A keyboard shortcut hint.

**Use**

- Search (⌘K), shortcuts in menus are plain text instead.

**Avoid**

- Shortcuts in menus: Menu item shows them as text.

**Properties.** Keys (text).

**States and look.** Caption/M on text/secondary with a border/strong hairline, radius/xs.

**Accessibility.** Presentational. The text inside is read in order; nothing is focusable.

**Tokens.** border/strong, text/secondary, Caption/M, radius/xs.

**Code notes.** drawn inside SearchField as .ui-kbd when shortcut is set (⌘K, Ctrl+K off a Mac); no standalone component.

<a id="divider"></a>

### Divider

**Spec** · Figma `7:296` · Code `MenuDivider` in `src/app/components/primitives/Menu.tsx`

A hairline between groups.

**Use**

- Between rail sections, between menu groups, under setting rows.

**Avoid**

- Between page sections: they are separated by 32 of space.

**Properties.** Direction Horizontal | Vertical.

**States and look.** Static. border/subtle at stroke/hairline (menu/border inside menus).

**Accessibility.** Presentational. The text inside is read in order; nothing is focusable.

**Tokens.** border/subtle, stroke/hairline.

**Code notes.** other dividers are a border on the container.

<a id="swatch"></a>

### Swatch

**Spec** · Figma `7:303` · Code `FillPicker` in `src/app/components/builder/FillPicker.tsx`

A chosen color in a fill row or picker.

**Use**

- 16 in rails, 20 in pickers.

**Avoid**

- Brand or variation colors in lists: use Color dot.

**Properties.** Size 16 | 20.

**States and look.** Its fill is content (the chosen color), with a border/strong hairline so light colors show.

**Accessibility.** Presentational. The text inside is read in order; nothing is focusable.

**Tokens.** border/strong, radius/xs.

**Code notes.** drawn inside the fill row.

<a id="tag"></a>

### Tag

**Spec** · Figma `16:174` · Code `Tag` in `src/app/components/primitives/Chips.tsx`

A small label that tags a thing with a fact.

**Use**

- Logo variant and role, a sent detail in a Generate message, a type role.
- Overlay on photos and graphics.

**Avoid**

- Status words: use Badge.
- Filters: use Chip.

**Properties.** Kind Default | Overlay | Outline. Label (text). Show icon + Icon (swap).

**States and look.** 24 tall, radius/tag, Label/XS. Default status/neutral-surface; Overlay surface/overlay under text/on-color; Outline border/strong only.

**Accessibility.** Presentational. The text inside is read in order; nothing is focusable.

**Tokens.** status/neutral-surface, surface/overlay, text/on-color, border/strong, radius/tag.

**Code notes.** kind default | overlay | outline; DetailTag state="sent" is a Default Tag.

<a id="color-dot"></a>

### Color dot

**Spec** · Figma `16:196` · Code `ColorDot` in `src/app/components/primitives/Chips.tsx`

A brand or variation color as a dot.

**Use**

- 12 beside a variation and in card meta; 24 in pickers (Fill panel variation).

**Avoid**

- A chosen fill in the editor: use Swatch.

**Properties.** Size 12 | 24. State Default | Selected.

**States and look.** Fill is content; a 1px border/control ring inside so dark and light colors both show on every surface in both themes; Selected adds a 1.5 text/primary ring.

**Accessibility.** When it is a choice (24), it is a radio named by the variation (Variation 1). Otherwise decorative.

**Tokens.** border/control, text/primary.

**Code notes.** color; size 12 | 24 = Size; selected = State Selected; label names it for assistive tech.

<a id="preview-well"></a>

### Preview well

**Spec** · Figma `16:205` · Code `TemplateThumbnail` in `src/app/components/TemplateThumbnail.tsx`

The stage a template render sits on.

**Use**

- Template card, draft card, size tile, the hub matrix.
- Phone in the two-column phone grid.

**Avoid**

- Restyling the render inside it: template content keeps the tenant fonts and colors.

**Properties.** Size Card | Draft | Tile | Cell | Phone (173 by 184, the two-column phone grid). Aspect Portrait | Square | Story | Landscape: set it to the template size the well shows.

**States and look.** surface/stage; the render is centered at its true aspect (4:5, 1:1, 9:16 or 1.91:1) at 84% of the well, with a border/raised hairline. Never a portrait frame for a square, story or landscape size.

**Accessibility.** Decorative (aria-hidden) unless it carries meaning, then it has alt text or an aria-label.

**Tokens.** surface/stage, border/raised, radius/md.

**Code notes.** renders through SchemaRenderer.

<a id="bar"></a>

### Bar

**Spec** · Figma `16:212` · Code: none yet

A horizontal measure of a share.

**Use**

- Ranked lists, coverage counts.

**Avoid**

- Progress of a running job: use Progress bar.

**Properties.** Tone Accent | Ink | Warning.

**States and look.** Value over a surface/soft track; Accent for activity data, Warning when the count is zero or short.

**Accessibility.** Presentational. The text inside is read in order; nothing is focusable.

**Tokens.** accent/green, text/primary, feedback/warning, surface/soft.

**Code notes.** No reader since L10: the Ranked list card shows its counts without share bars, and BarTrack went with them.

<a id="delta-pill"></a>

### Delta pill

**Spec** · Figma `32:265` · Code `ChangeBadge` in `src/app/components/admin/insights/ChangeBadge.tsx`

Change against the previous period.

**Use**

- Stat cards, tables of metrics.

**Avoid**

- Coloring by direction when less is better: pass the opposite tone.

**Properties.** Direction Up | Down | Flat. Value (text, no sign).

**States and look.** Up status/positive-surface under status/positive-text; Down feedback/error-surface under feedback/error-text; Flat surface/sunken under text/secondary, no arrow. A change with nothing to compare reads Flat.

**Accessibility.** The arrow is decorative; the accessible text says the direction in words (Up 100%).

**Tokens.** status/positive-surface, status/positive-text, feedback/error-surface, feedback/error-text, surface/sunken, Label/XS, radius/full.

**Code notes.** change: InsightChange; the arrow is a 12 arrow-up, turned for Down.

## Feedback

<a id="skeleton"></a>

### Skeleton

**Spec** · Figma `7:293` · Code `Skeleton` in `src/app/components/primitives/Skeleton.tsx`

Stands in for content while it loads.

**Use**

- Every list, grid and card loads as skeletons shaped like what replaces them.

**Avoid**

- Spinners for lists and cards.

**Properties.** Shape Line | Block | Circle.

**States and look.** surface/skeleton; code pulses with motion/duration/pulse, still under reduced motion.

**Accessibility.** Presentational. The text inside is read in order; nothing is focusable.

**Tokens.** surface/skeleton, motion/duration/pulse.

**Code notes.** SkeletonLines, SkeletonRows for lists.

<a id="progress-bar"></a>

### Progress bar

**Spec** · Figma `7:297` · Code `ProgressBar` in `src/app/components/primitives/Containers.tsx`

Determinate progress of a running job.

**Use**

- Bulk export, imports.

**Avoid**

- Unknown durations: use a Spinner in the button that started it.

**Properties.** No properties; resize the Value bar.

**States and look.** control/on over control/track, 4 tall, radius/full.

**Accessibility.** Announced with role=status (polite).

**Tokens.** control/on, control/track, radius/full.

**Code notes.** role=progressbar with aria-valuenow.

<a id="tooltip"></a>

### Tooltip

**Spec** · Figma `7:299` · Code `Tooltip` in `src/app/components/primitives/Overlays.tsx`

Names an icon-only control.

**Use**

- On hover and focus after 500 ms, for every Icon button and collapsed nav item.

**Avoid**

- Explaining how something works.
- Interactive content.

**Properties.** Label (text).

**States and look.** menu/surface under menu/text, Caption/M, radius/xs. Dark in both themes.

**Accessibility.** Rendered with role=tooltip and tied to its control with aria-describedby; the control keeps its own aria-label.

**Tokens.** menu/surface, menu/text, Caption/M.

**Code notes.** label = Label; wraps a control as its hint (opens after 500 ms), or stands alone as a chart bubble.

<a id="spinner"></a>

### Spinner

**Spec** · Figma `7:304` · Code `Button` in `src/app/components/primitives/Button.tsx`

Shows a short action is running.

**Use**

- Inside a Button after 400 ms, in Save status while saving, in a generating Chat card.

**Avoid**

- Loading lists or cards: use Skeleton.

**Properties.** No properties.

**States and look.** Spins at motion/duration/slow per quarter turn; static under reduced motion.

**Accessibility.** Announced with role=status (polite).

**Tokens.** icon/default.

**Code notes.** busy state; no standalone component.
