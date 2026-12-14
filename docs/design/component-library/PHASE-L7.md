# Phase L7: Create templates

Part of the component library program. Run it the way `IMPLEMENT.md` says: read section 1 there first, then this prompt, then build straight through.

## Goal

The admin library, New template, the template page and the public link page editor match the library.

## Build

| Component | Layer | Status | Figma | Code |
|---|---|---|---|---|
| [Status line](../../design-system/components/molecules.md#status-line) | Molecule | Spec | `18:257` | None yet |
| [Member field row](../../design-system/components/molecules.md#member-field-row) | Molecule | Spec | `18:276` | `TemplateHubPage` |
| [Link row](../../design-system/components/molecules.md#link-row) | Molecule | Spec | `18:281` | `TemplateHubPage` |
| [Row link](../../design-system/components/molecules.md#row-link) | Molecule | Spec | `18:295` | `TemplateHubPage` |
| [Template list row](../../design-system/components/molecules.md#template-list-row) | Molecule | Spec | `36:672` | `AdminTemplates` |
| [Filter bar](../../design-system/components/patterns.md#filter-bar) | Pattern | Spec | `21:89` | `AdminTemplates` |
| [Draft card](../../design-system/components/patterns.md#draft-card) | Pattern | Roadmap | `2102:3084` | None yet |
| [Sources row](../../design-system/components/patterns.md#sources-row) | Pattern | Spec | `21:200` | `NewTemplatePage` |
| [Size tile](../../design-system/components/patterns.md#size-tile) | Pattern | Spec | `21:228` | `NewTemplatePage` |
| [Hub card/Sizes and variations](../../design-system/components/patterns.md#hub-card-sizes-and-variations) | Pattern | Spec | `23:165` | `TemplateHubPage` |
| [Hub card/What members fill](../../design-system/components/patterns.md#hub-card-what-members-fill) | Pattern | Spec | `23:219` | `TemplateHubPage` |
| [Hub card/Public links](../../design-system/components/patterns.md#hub-card-public-links) | Pattern | Spec | `23:299` | `TemplateHubPage` |
| [Hub card/Checks](../../design-system/components/patterns.md#hub-card-checks) | Pattern | Roadmap | `23:261` | None yet |
| [Hub card/Activity](../../design-system/components/patterns.md#hub-card-activity) | Pattern | Roadmap | `23:357` | None yet |
| [Focused top bar](../../design-system/components/patterns.md#focused-top-bar) | Pattern | Spec | `23:624` | `TemplateLinkPage` |
| [Device preview](../../design-system/components/patterns.md#device-preview) | Pattern | Spec | `23:703` | `DevicePreview` |
| [Settings section](../../design-system/components/patterns.md#settings-section) | Pattern | Spec | `24:782` | `LinkPageEditor` |
| [Public links dialog](../../design-system/components/patterns.md#public-links-dialog) | Pattern | Spec | `2174:5662` | `TemplateLinksDialog` |

- **Library** (`/template-builder`): Page header "Create templates" with New template as the Primary; the Filter bar (search icon that expands, status, size and sort Selects, grid or list, all in the URL); admin Template cards (use case and sizes, variation dots, exports, More on hover) or Template list rows. Keep every row-menu action `AdminTemplates` has today.
- **New template** (`/template-builder/start`): the Title/Display question, the Composer (Kind=New template, no shadow) as the paste target for a Figma link, the Sources row (Figma frame, Upload an image or PDF), Start blank with five Size tiles.
- **Template page** (`/template-builder/:id/overview`): Hub card/Sizes and variations (real renders through `SchemaRenderer`), Hub card/What members fill (Member field rows, Caption box, Edit form opens the editor in Form mode), Hub card/Public links (Link rows, Copy confirms with a Toast, Row link to Bulk fill).
- **Public link page editor** (`/template-builder/:id/links/:linkId`): the Focused layout, Focused top bar 48 tall, Settings sections in a 480 column, the Device preview (Phone 388, Desktop 880) updating as settings change; leaving with unsaved changes asks first.
- **Status line** is a Spec molecule whose only uses are Roadmap; build it only if a Spec place needs it.

## Leave out

Draft cards and the In progress section, Hub card/Checks and Hub card/Activity, describe-to-create, Canva links, the size Select on New template.

## Done when

The four routes match in both themes with `fit` clean, and the `fidelity-checker` passes.
