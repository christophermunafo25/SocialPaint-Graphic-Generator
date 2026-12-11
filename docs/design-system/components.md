# Components

Every component the platform uses, where it is drawn, where it lives in code, how its Figma properties map to React props, and how it behaves. Figma nodes are in the Studio file (`YrOEt4BJQa1T45FBZ56TWr`), Components page. Read a component on its main component, not from an instance on a screen.

**Status.** *Spec*: drawn in the Studio file; build it as drawn. *Carried*: not redrawn yet; its ElevenLabs board (`docs/design/elevenlabs/PROMPT.md` section 5) and its code stand, restyled through tokens. *Planned*: needed by a roadmap phase; not built yet.

## 1. Inventory

| Component | Status | Figma | React (file) |
|---|---|---|---|
| Button | Spec | `6:64` | `Button` (`primitives/Button.tsx`) |
| Icon Button | Spec | `6:89` | `IconButton` (`primitives/IconButton.tsx`) |
| Nav Item | Spec | `6:106` | `NavItem` (`primitives/Navigation.tsx`) |
| Tab | Spec | `6:113` | `Tab`, `Tabs` (`primitives/Toggles.tsx`) |
| Segment | Spec | `6:118` | `Segment`, `SegmentedControl` (`primitives/Toggles.tsx`) |
| Chip | Spec | `6:125` | `Chip` (`primitives/Chips.tsx`) |
| Badge | Spec | `6:136` | `Badge`, `Tag` (`primitives/Chips.tsx`) |
| Toggle | Spec | `6:141` | `Switch` (`primitives/Toggles.tsx`) |
| Input | Spec | `6:154` | `Input`, `Select`, `Field` (`primitives/Field.tsx`, `primitives/Select.tsx`) |
| Sidebar | Spec | `8:30` | `Sidebar` (`components/Sidebar.tsx`) |
| Logo/Lockup | Spec | `6:2` | `BrandLockup` (`components/BrandMark.tsx`) |
| Logo/Mark | Spec | `6:3` | `BrandLockupMark`, and `BrandMark` once it draws the new mark (`components/BrandMark.tsx`) |
| Icons | Spec | `3:2` | The local Solar set (`icons.md`) |
| Card | Spec, drawn in screens | Creator `10:2`, `12:378` | `Card` (`primitives/Containers.tsx`) |
| Page header and Breadcrumb | Spec, drawn in screens | Creator `10:2`, `12:378` | `PageHeader`, `Breadcrumb` (`primitives/PageHeader.tsx`) |
| Metric | Spec, drawn in screens | Creator `12:378` (Activity) | `Metric` (`primitives/Containers.tsx`) |
| Checkbox, Radio | Carried | ElevenLabs | `Checkbox`, `Radio` (`primitives/Toggles.tsx`) |
| Text Area, Upload, Search, Search Field | Carried | ElevenLabs | `TextArea` (`Field.tsx`), `Upload`, `Search`, `SearchField` |
| Menu, Tooltip, Toast | Carried | ElevenLabs | `Menu`, `Tooltip`, `Toast` |
| Modal, Progress Bar, Stat | Carried | ElevenLabs | `Modal`, `ProgressBar`, `Stat` (`primitives/Containers.tsx`) |
| Avatar, Alert, Empty State, Skeleton, Table Row, Option Tile, Stepper | Carried | ElevenLabs | Their files in `primitives/` |
| Send Button, Result Card, Variation Tile, Platform Chip | Carried | ElevenLabs | `primitives/Button.tsx`, `Previews.tsx`, `Chips.tsx` |
| Test results, family card, size and variation grid, link preview | Planned or Spec in patterns | Creator screens | `patterns.md` |

## 2. Spec components

### Button (`6:64`)

- **Purpose.** Every action that is not a link. One Primary per view.
- **Mapping.** Style=Primary is `kind="primary"`, Secondary is `kind="neutral"`, Ghost is `kind="ghost"`, Danger is `kind="destructive"`. Size=M is `size="md"` (36), S is `size="sm"` (28); `lg` (44) is for sign in only. Label is `children`. Show icon and Icon are `icon` (16, leading).
- **Tokens.** `action/primary` under `action/on-primary`; `action/neutral` with a `border/strong` hairline; ghost on `state/hover` only when hovered; `action/danger` under `action/on-danger`. `radius/sm`. Label/M.
- **States.** Rest, hover (`-hover`), pressed (`-pressed`, and a 0.97 shrink), focus ring, disabled (`action/disabled` under `text/disabled`), busy (a spinner after 400 ms, `aria-busy`).
- **Don't.** No Slime or brand-colored button (the Brand style is retired). Never two Primary buttons in a view. Never a button for navigation.

### Icon Button (`6:89`)

- **Mapping.** Style=Ghost is `variant="ghost"`, Secondary is `variant="filled"` (on `action/neutral` with `border/strong`). Size=M (36) is `size="md"`, S (28) is `size="sm"`. Icon is `icon`, and `label` is required: it is the accessible name and the tooltip.
- **Don't.** No icon button without a label. No icon that needs a sentence to explain it.

### Nav Item (`6:106`)

- **Mapping.** State=Selected is `selected`. Label is `children`, Icon is `icon`. The collapsed rail hides the label (`showLabel={false}`).
- **Tokens.** Rest is `text/item` for label and icon; hover is `state/hover`; selected is `state/selected` with `text/primary`. `radius/sm`, Label/M, icon 18.
- **Behavior.** The current page sets `aria-current="page"`. Icons do not change shape when selected.

### Tab (`6:113`) and Segment (`6:118`)

- **Tabs** switch between views of one object. The selected tab is `text/primary` with an ink underline; others are `text/secondary`. Tabs change at once.
- **Segmented Control** chooses one option among two to four. Track `control/track`, selected thumb `control/thumb` under `Elevation/Thumb`, `radius/sm`. The thumb travels with the liquid selection on a pointer click (`docs/design/elevenlabs/PROMPT.md` 7.1); the keyboard, reduced motion and first paint place it at once. Mapping: `options`, `selectedId`, `onSelect`, and `aria-label` or `aria-labelledby` for its name.
- Used for the editor's Design and Form modes (Test joins in its Roadmap phase), the link page's Visitor picks and Pinned, and Phone and Desktop.

### Chip (`6:125`)

- **Purpose.** A filter or a choice in a row of options.
- **Mapping.** State=Selected is `selected`. Label is `children`. Count and Show count render a count after the label in Label/XS on `text/secondary`; the code has no count prop yet, so pass it inside `children` until a phase adds one.
- **Tokens.** Rest `action/neutral` with `border/strong`; selected `state/selected` under `text/primary` with its edge in its own fill. `radius/chip` (8), 28 tall, Label/M.

### Badge (`6:136`)

- **Purpose.** Names a state in a few words: Published, 3 changes not live, Optional, Proposed.
- **Mapping.** Style=Neutral is `Badge tone="neutral"`, Warning is `tone="warning"`, Danger is `tone="error"`. Code also carries `tone="positive"` and `tone="active"` (`status/positive-*`, `status/active-*`), which the Figma component has no style for yet. Outline is `Tag kind="outline"`. Inverse has no code twin and is used only for status labels in the Figma file.
- **Tokens.** `status/neutral-surface`, `feedback/warning-surface` under `feedback/warning-text`, `feedback/error-surface` under `feedback/error-text`. `radius/tag`, Label/XS.

### Toggle (`6:141`)

- **Mapping.** `Switch` with `checked`, `onChange`, and `label` or `ariaLabel`.
- **Tokens.** On `control/on`; off `control/track` with a `border/control` edge; knob `control/thumb` under `Elevation/Thumb`. `radius/full`.

### Input (`6:154`)

- **Mapping.** Kind=Text is `Input`, Kind=Select is `Select` (with `options`, `value`, `ariaLabel`). State=Focus is the focus state, not a prop. Value is the value. Wrap either in `Field` for its label, error and help.
- **Tokens.** `surface/field` with `border/field`, `border/field-hover` on hover, `border/focus` when focused, `feedback/error` when invalid. 36 tall, `radius/sm`, Body/M.
- **Rules.** The label sits 12 above the control; fields are 16 apart in forms and 12 in the inspector. No helper text under fields. Errors are text in `feedback/error-text`.

### Sidebar (`8:30`)

- **Anatomy.** The lockup and Collapse; the workspace switcher (the mark on `plate/dark`, the workspace name and its domain); Search with its ⌘K shortcut (Roadmap, R5); Brand Templates and Generate; the Studio group with Creator, Brand Studio and Insights; the account row (avatar, name, role) with Settings.
- **Tokens.** `surface/shell`, a `border/subtle` hairline on the right, `layout/sidebar-width` (240), `radius/shell` (0). Group labels are Label/XS on `text/secondary`.
- **Behavior.** Collapses to a rail of icons with tooltips; becomes the mobile bar below 1024. Settings opens from the account row and is selected while Settings shows.

### Logo/Lockup (`6:2`) and Logo/Mark (`6:3`)

- The mark path reads `logo/mark` and the wordmark paths read `logo/ink`. `BrandLockup` takes `height` and an optional `scheme` for surfaces that keep one theme. `BrandLockupMark` draws the mark at 21.16. See `foundations.md` section 9.

### Card

- `surface/card`, a `border/raised` hairline, `radius/lg` (12), `space/16` to `space/24` padding, no shadow. A card's header is Label/L or Title/Group with its actions on the right. `Card` takes `title`, `description`, `action`, `loading` and `children`.

### Page header and Breadcrumb

- The Creator screens move the page title out of the 64 header row and into the content: an optional Breadcrumb (one level up, Body/S on `text/secondary` with a chevron), the title in Title/Page, a meta line in Body/S on `text/secondary` 8 below it, and the actions on the right. The area icon no longer leads the header (it stays in the sidebar). `PageHeader` changes to draw this in the Studio program's shell phase.

### Metric

- A number in Title/Metric with its unit, a label, and a delta in Body/S. Data marks beside it may use `accent/green`. The changed digits roll (`PROMPT.md` 7.7 in the ElevenLabs folder).

## 3. Rules for every component

- Use the primitive that exists before building anything new. A one-off component is a gap to flag.
- Every interactive component has a visible focus ring, a keyboard path and an accessible name.
- Every component works in Light and Dark through tokens alone.
- Lists and cards load as skeletons shaped like what they replace.
- Do not add variants, properties or states that the Figma component does not show. If a screen needs one, flag it.
