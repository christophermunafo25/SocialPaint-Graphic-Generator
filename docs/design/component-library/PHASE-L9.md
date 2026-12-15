# Phase L9: Brand Studio

Part of the component library program. Run it the way `IMPLEMENT.md` says: read section 1 there first, then this prompt, then build straight through.

## Goal

Brand Studio takes the library's look with its layout and function kept (D10).

## Build

| Component | Layer | Status | Figma | Code |
|---|---|---|---|---|
| [Sub nav item](../../design-system/components/molecules.md#sub-nav-item) | Molecule | Roadmap | `20:259` | None yet |
| [Banner](../../design-system/components/molecules.md#banner) | Molecule | Roadmap | `20:260` | None yet |
| [Palette swatch](../../design-system/components/molecules.md#palette-swatch) | Molecule | Roadmap | `20:276` | None yet |
| [Color role row](../../design-system/components/molecules.md#color-role-row) | Molecule | Roadmap | `20:297` | None yet |
| [Pairing cell](../../design-system/components/molecules.md#pairing-cell) | Molecule | Roadmap | `20:319` | None yet |
| [Type role row](../../design-system/components/molecules.md#type-role-row) | Molecule | Roadmap | `20:320` | None yet |
| [Element item](../../design-system/components/molecules.md#element-item) | Molecule | Roadmap | `20:340` | None yet |
| [Spec row](../../design-system/components/molecules.md#spec-row) | Molecule | Roadmap | `20:351` | None yet |
| [Proposed rule row](../../design-system/components/molecules.md#proposed-rule-row) | Molecule | Roadmap | `20:352` | None yet |
| [Measure row](../../design-system/components/molecules.md#measure-row) | Molecule | Roadmap | `20:379` | None yet |
| [Asset card](../../design-system/components/molecules.md#asset-card) | Molecule | Spec | `35:485` | `ColorsDetail` |
| [Font row](../../design-system/components/molecules.md#font-row) | Molecule | Spec | `35:516` | `FontsDetail` |
| [Type style row](../../design-system/components/molecules.md#type-style-row) | Molecule | Spec | `35:563` | `TypeStylesDetail` |
| [Studio section tile](../../design-system/components/patterns.md#studio-section-tile) | Pattern | Spec | `40:2559` | `BrandOverview` |
| [Setup banner](../../design-system/components/patterns.md#setup-banner) | Pattern | Spec | `40:2601` | `BrandOverview` |
| [Manager header](../../design-system/components/patterns.md#manager-header) | Pattern | Spec | `40:2663` | `BrandDetailHeader` |
| [Asset grid](../../design-system/components/patterns.md#asset-grid) | Pattern | Spec | `40:2666` | `ColorsDetail` |
| [Style list](../../design-system/components/patterns.md#style-list) | Pattern | Spec | `40:2819` | `FontsDetail` |
| [Import source card](../../design-system/components/patterns.md#import-source-card) | Pattern | Spec | `40:2924` | `ImportDetail` |
| [Brand Studio nav](../../design-system/components/patterns.md#brand-studio-nav) | Pattern | Roadmap | `24:465` | None yet |
| [Palette family](../../design-system/components/patterns.md#palette-family) | Pattern | Roadmap | `24:509` | None yet |
| [Color roles card](../../design-system/components/patterns.md#color-roles-card) | Pattern | Roadmap | `24:524` | None yet |
| [Pairings grid](../../design-system/components/patterns.md#pairings-grid) | Pattern | Roadmap | `24:554` | None yet |
| [Scheme card](../../design-system/components/patterns.md#scheme-card) | Pattern | Roadmap | `24:612` | None yet |
| [Type specimen card](../../design-system/components/patterns.md#type-specimen-card) | Pattern | Roadmap | `24:620` | None yet |
| [Type roles card](../../design-system/components/patterns.md#type-roles-card) | Pattern | Roadmap | `24:627` | None yet |
| [Element list](../../design-system/components/patterns.md#element-list) | Pattern | Roadmap | `24:638` | None yet |
| [Element rules](../../design-system/components/patterns.md#element-rules) | Pattern | Roadmap | `24:659` | None yet |
| [Proposed rules card](../../design-system/components/patterns.md#proposed-rules-card) | Pattern | Roadmap | `24:675` | None yet |
| [Learned card](../../design-system/components/patterns.md#learned-card) | Pattern | Roadmap | `24:714` | None yet |
| [Coverage card](../../design-system/components/patterns.md#coverage-card) | Pattern | Exploration | `24:737` | None yet |
| [Reference card](../../design-system/components/patterns.md#reference-card) | Pattern | Roadmap | `24:781` | None yet |
| [Add slot](../../design-system/components/molecules.md#add-slot) | Molecule | Spec | `2175:1397` | `AddSlot` |
| [Inline edit](../../design-system/components/molecules.md#inline-edit) | Molecule | Spec | `2175:1426` | `InlineEdit` |

- **Overview** (`/brand-studio`): Page header, the Setup banner until every section is ready (five segments, the action jumps to the first missing section, Done dismissable for good), Studio section tiles three across (Layout Tile; on phones one per row as framed cards, Layout Card, J65) with the SocialPaint brand covers (J42, re-exported from the library at 2x over the current webp files) and Not set up in `feedback/warning-text` when empty.
- **Managers** (`/brand-studio/:category`): the Manager header with Save status; Save status keeps Undo live after a save (today it disables). Colors, Logos and Images use one Asset card (replacing the three drawings in `ColorsDetail`, `LogosDetail`, `ImagesDetail`), thumbnail first, Add as the last tile, logos on `plate/light` or `plate/dark`. Fonts and Type styles use the Style list with Font rows and Type style rows (labeled Size, Line and Tracking; specimens in the tenant's font). Import uses Import source cards.

## Leave out

Every Roadmap and Exploration component in the table: the Brand Studio nav, palette families, color roles, pairings, schemes, type roles and specimens, element lists and rules, proposed rules, learned and coverage cards, References.

## Done when

Every `/brand-studio` route matches in both themes with nothing moved and `fit` clean.
