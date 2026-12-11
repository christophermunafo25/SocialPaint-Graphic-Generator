# Phase L2: Atoms and icons

Part of the component library program. Run it the way `IMPLEMENT.md` says: read section 1 there first, then this prompt, then build straight through.

## Goal

Every atom in code matches its library entry in both themes, with the props its entry maps, and the icon roles the library's components use exist in code.

## Build

| Component | Layer | Status | Figma | Code |
|---|---|---|---|---|
| [Button](../../design-system/components/atoms.md#button) | Atom | Spec | `6:202` | `Button` |
| [Icon button](../../design-system/components/atoms.md#icon-button) | Atom | Spec | `6:403` | `IconButton` |
| [Input](../../design-system/components/atoms.md#input) | Atom | Spec | `6:474` | `Input` |
| [Select](../../design-system/components/atoms.md#select) | Atom | Spec | `6:515` | `Select` |
| [Text area](../../design-system/components/atoms.md#text-area) | Atom | Spec | `6:526` | `TextArea` |
| [Checkbox](../../design-system/components/atoms.md#checkbox) | Atom | Spec | `7:160` | `Checkbox` |
| [Radio](../../design-system/components/atoms.md#radio) | Atom | Spec | `7:173` | `Radio` |
| [Toggle](../../design-system/components/atoms.md#toggle) | Atom | Spec | `7:190` | `Switch` |
| [Segment](../../design-system/components/atoms.md#segment) | Atom | Spec | `7:239` | `Segment` |
| [Tab](../../design-system/components/atoms.md#tab) | Atom | Spec | `7:252` | `Tab` |
| [Chip](../../design-system/components/atoms.md#chip) | Atom | Spec | `7:265` | `Chip` |
| [Badge](../../design-system/components/atoms.md#badge) | Atom | Spec | `7:280` | `Badge` |
| [Avatar](../../design-system/components/atoms.md#avatar) | Atom | Spec | `7:287` | `Avatar` |
| [Kbd](../../design-system/components/atoms.md#kbd) | Atom | Spec | `7:288` | `SearchField` |
| [Skeleton](../../design-system/components/atoms.md#skeleton) | Atom | Spec | `7:293` | `Skeleton` |
| [Divider](../../design-system/components/atoms.md#divider) | Atom | Spec | `7:296` | `MenuDivider` |
| [Progress bar](../../design-system/components/atoms.md#progress-bar) | Atom | Spec | `7:297` | `ProgressBar` |
| [Tooltip](../../design-system/components/atoms.md#tooltip) | Atom | Spec | `7:299` | `Tooltip` |
| [Swatch](../../design-system/components/atoms.md#swatch) | Atom | Spec | `7:303` | `FillPicker` |
| [Spinner](../../design-system/components/atoms.md#spinner) | Atom | Spec | `7:304` | `Button` |
| [Tag](../../design-system/components/atoms.md#tag) | Atom | Spec | `16:174` | `Tag` |
| [Send button](../../design-system/components/atoms.md#send-button) | Atom | Spec | `16:187` | `SendButton` |
| [Color dot](../../design-system/components/atoms.md#color-dot) | Atom | Spec | `16:196` | `VariationTile` |
| [Preview well](../../design-system/components/atoms.md#preview-well) | Atom | Spec | `16:205` | `TemplateThumbnail` |
| [Bar](../../design-system/components/atoms.md#bar) | Atom | Spec | `16:212` | `BarTrack` |
| [Stepper](../../design-system/components/atoms.md#stepper) | Atom | Spec | `32:252` | `Stepper` |
| [Delta pill](../../design-system/components/atoms.md#delta-pill) | Atom | Spec | `32:265` | `ChangeBadge` |
| [Logo/Lockup](../../design-system/components/atoms.md#logo-lockup) | Atom | Spec | `3:17` | `BrandLockup` |
| [Logo/Mark](../../design-system/components/atoms.md#logo-mark) | Atom | Spec | `3:20` | `BrandMark` |

- **Button**: M 32 and S 28; the 0.97 press; busy keeps its width and shows the Spinner after 400 ms.
- **Icon button**: add the 30 and 24 sizes to `size` (today `md` 36 and `sm` 28 become 32 and 28; 30 and 24 are for the rails and rail headers). Icons 18 at 32, 16 below; `icon/default` at rest, `icon/active` on hover, press and focus.
- **Input, Text area**: filled with `field/fill`, no border at rest, `field/fill-hover`, a 1px `focus/ring` edge on focus, a 1px `feedback/error` edge when invalid. Add `density` (`default` 32, `compact` 30). Prefix and Suffix slots for the rail axis letters and units.
- **Select**: outlined (`select/fill`, `select/border`, `select/border-hover`), transparent in Dark (D30). The open list moves to the dark Menu surface in L3; until then keep it working.
- **Segment**: the raised thumb (`segment/thumb`, `segment/thumb-border`, `Elevation/Thumb`) on `segment/track`, 28 in 32 and 26 in 30.
- **Chip**: add `count`. **Badge**: map its Styles to `tone` (Inverse stays Figma only). **Tag**: Default, Overlay, Outline.
- **Color dot**: its own component out of `VariationTile`, 12 and 24, Selected ring.
- **Tooltip**: dark on `menu/surface` in both themes (J16), after 500 ms.
- **Checkbox, Radio, Toggle, Tab, Send button, Stepper, Avatar, Kbd, Divider, Swatch, Skeleton, Progress bar, Spinner, Preview well, Bar, Delta pill, Logo**: match the entries; most change only through tokens.
- **Icons**: for each of the 13 roles in `docs/design-system/icons.md` section 5, map to an existing `icons.json` role that does the same job, or add the role with the Solar Linear glyph that matches the library's drawing (read its vector with `get_design_context`). Run `npm run icons`. List every choice under Proposed for CJ (Q11).
- Update `/dev/ui` (the primitives sheet) so every atom shows every state in both themes.

## Leave out

Molecules and screens, beyond moving callers to the new props. Icon roles no component uses.

## Done when

Every atom matches its entry in both themes on `/dev/ui`; every caller of a changed prop is updated; `fit` passes on `/dev/ui` and every route that renders a changed atom.
