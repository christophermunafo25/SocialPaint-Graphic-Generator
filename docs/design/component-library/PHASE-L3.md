# Phase L3: Molecules, menus and overlays

Part of the component library program. Run it the way `IMPLEMENT.md` says: read section 1 there first, then this prompt, then build straight through.

## Goal

The shared molecules and organisms every area uses match the library: filled fields with their labels, raised segmented controls, dark Toasts, cards with `Elevation/Card` (J49), glass dialogs over a blurred backdrop (J48), and the shared feedback states.

## Build

| Component | Layer | Status | Figma | Code |
|---|---|---|---|---|
| [Field](../../design-system/components/molecules.md#field) | Molecule | Spec | `8:62` | `Field` |
| [Segmented control](../../design-system/components/molecules.md#segmented-control) | Molecule | Spec | `8:105` | `SegmentedControl` |
| [Tabs](../../design-system/components/molecules.md#tabs) | Molecule | Spec | `8:106` | `Tabs` |
| [Search field](../../design-system/components/molecules.md#search-field) | Molecule | Spec | `8:130` | `SearchField` |
| [Menu item](../../design-system/components/molecules.md#menu-item) | Molecule | Spec | `8:243` | `MenuItem` |
| [Menu row](../../design-system/components/molecules.md#menu-row) | Molecule | Spec | `36:807` | `AttachMenu` |
| [Menu label](../../design-system/components/molecules.md#menu-label) | Molecule | Spec | `36:808` | `MenuLabel` |
| [Breadcrumb](../../design-system/components/molecules.md#breadcrumb) | Molecule | Spec | `8:252` | `Breadcrumb` |
| [Alert](../../design-system/components/molecules.md#alert) | Molecule | Spec | `9:303` | `Alert` |
| [Toast](../../design-system/components/molecules.md#toast) | Molecule | Spec | `9:304` | `Toast` |
| [Option tile](../../design-system/components/molecules.md#option-tile) | Molecule | Spec | `9:328` | `OptionTile` |
| [Table row](../../design-system/components/molecules.md#table-row) | Molecule | Spec | `9:356` | `TableRow` |
| [Upload](../../design-system/components/molecules.md#upload) | Molecule | Spec | `9:369` | `Upload` |
| [Metric](../../design-system/components/molecules.md#metric) | Molecule | Spec | `9:370` | `Metric` |
| [Empty state](../../design-system/components/molecules.md#empty-state) | Molecule | Spec | `9:375` | `EmptyState` |
| [Platform chip](../../design-system/components/molecules.md#platform-chip) | Molecule | Spec | `18:208` | `PlatformChip` |
| [Section heading](../../design-system/components/molecules.md#section-heading) | Molecule | Spec | `18:238` | `PlatformShelf` |
| [Save status](../../design-system/components/molecules.md#save-status) | Molecule | Spec | `34:375` | `BrandDetailHeader` |
| [Error state](../../design-system/components/molecules.md#error-state) | Molecule | Spec | `34:408` | `ErrorState` |
| [Menu](../../design-system/components/organisms.md#menu) | Organism | Spec | `10:214` | `Menu` |
| [Dialog header](../../design-system/components/molecules.md#dialog-header) | Molecule | Spec | `2227:33603` | New: `ModalHeader` |
| [Modal](../../design-system/components/organisms.md#modal) | Organism | Spec | `10:290` | `Modal` |
| [Card](../../design-system/components/organisms.md#card) | Organism | Spec | `10:346` | `Card` |
| [Confirm dialog](../../design-system/components/organisms.md#confirm-dialog) | Organism | Spec | `2174:2268` | `ConfirmModal` |
| [Replace image dialog](../../design-system/components/organisms.md#replace-image-dialog) | Organism | Spec | `2174:2339` | `ImageSourceDialog` |
| [Image cropper](../../design-system/components/organisms.md#image-cropper) | Organism | Spec | `2174:2361` | `ImageCropper` |

- **Field**: Default (Label/S on `text/primary`, 12 above, fields 16 apart) and Compact (Compact/Field label on `text/field-label`, 8 above). No helper text; errors under the control in Caption/M.
- **Segmented control**: options, selectedId, onSelect, aria-label; the thumb slides on pointer and lands at once from the keyboard and under reduced motion; Default at `--size-control` (40) and Compact 30. Buttons, Selects, Inputs and search hug a 16 content line (`min-height: var(--size-control-line)` on the label or value) with `padding: var(--space-control-y) 16px`, so they land on 40 (30 in the editor) and match one another; Touch controls and Button L use `--space-control-y-touch` (14) and land on 44; Small buttons stay 28 (J55).
- **Menu, Menu item, Menu row, Menu label**: glass in both themes (the surface beneath at 65%, J40 and J48), `radius/lg`, 4 padding, `Elevation/Glass`, rows 28 tall, Danger last after a Divider. Add `MenuRow` to `Menu.tsx` and move `AttachMenu` onto it. Select's open list uses the Menu surface.
- **Toast**: dark, bottom center, one at a time, 5 seconds or until its action, waits while hovered or focused.
- **Modal**: glass (the surface beneath at 65%, `Elevation/Glass`, no border) over `surface/backdrop` with `backdrop-filter: var(--elevation-backdrop)` (J48), `radius/card`, close top right, focus trapped and returned.
- **Card**: `surface/card` with `box-shadow: var(--elevation-card)` and no border (J49), `box-shadow: var(--elevation-card-hover)` on hover when the card is a link, with no transition (J54), `radius/card`, padding 20, header in Title/Card.
- **Section heading**: a shared component (out of `PlatformShelf` and the other places that draw one), Label/L with an optional count and actions, content 16 below.
- **Alert, Empty state, Error state, Save status, Table row, Option tile, Upload, Metric, Search field, Breadcrumb, Tabs, Platform chip**: match the entries. Save status keeps Undo live after save only in L9 where its behavior changes.

## Leave out

Banner and Sub nav item (Roadmap, L9). Area patterns.

## Done when

Every menu, open Select, Tooltip and Toast is dark in both themes; every field is filled; every card is solid with `Elevation/Card`; every dialog and pop-up is glass over the page (J48); `fit` passes on every route that renders a changed component.
