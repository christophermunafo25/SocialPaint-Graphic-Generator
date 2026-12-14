# Phase L5: Home

Part of the component library program. Run it the way `IMPLEMENT.md` says: read section 1 there first, then this prompt, then build straight through.

## Goal

The member side matches the library: the library of templates, the template page with its fill panel, bulk fill, and the public fill page.

## Build

| Component | Layer | Status | Figma | Code |
|---|---|---|---|---|
| [Caption box](../../design-system/components/molecules.md#caption-box) | Molecule | Spec | `2329:46529` | `DetailsPanel` |
| [Upload field](../../design-system/components/molecules.md#upload-field) | Molecule | Spec | `36:715` | `TemplateFill` |
| [Template card](../../design-system/components/patterns.md#template-card) | Pattern | Spec | `21:45` | `TemplateCard` |
| [Template shelf](../../design-system/components/patterns.md#template-shelf) | Pattern | Spec | `37:1825` | `PlatformShelf` |
| [Fill panel](../../design-system/components/patterns.md#fill-panel) | Pattern | Spec | `37:1904` | `TemplateFill` |
| [Fill layout](../../design-system/components/patterns.md#fill-layout) | Pattern | Spec | `37:1996` | `TemplateUsePage` |
| [Bulk fill drop zone](../../design-system/components/patterns.md#bulk-fill-drop-zone) | Pattern | Spec | `37:2112` | `BulkFillPage` |
| [Bulk export card](../../design-system/components/patterns.md#bulk-export-card) | Pattern | Spec | `2174:6230` | `BulkFillPage` |
| [Post preview](../../design-system/components/patterns.md#post-preview) | Pattern | Spec | `2212:7197` | `PublicFillView` |

- **Template card** (member): a framed card (`surface/card`, `Elevation/Card`, 8 padding) with the whole graphic inside at its own aspect at `radius/xl` and no gray well, and the card lifting to `--elevation-card-hover` on hover with no transition (J50, J54); name in Label/M and details (pixel size, variation count) in Caption/M under it inside the card. Four across at 1440, three under 1280. Loading as skeletons of the same shape.
- **Template shelf**: one per size group with a Section heading, count and View all, up to four cards, sideways past four.
- **Fill layout and Fill panel**: preview on `surface/stage` filling the width, panel 380 on the right; size and variation first (Variation 1, Variation 2, D27), then fields in Form order, then the caption with Copy on its label row; Download in glass under the panel (J62). Every label is Label/S on text/primary, the Upload field's and the caption's too. Switching size or variation keeps everything typed. No helper text; placeholders come from the template.
- **Caption box (J63)**: at rest the caption reads as content (no fill, a hairline, field words on text/primary and the template's words on text/secondary); hover gives it the field look and focus turns it into a Text area. Render it as text that becomes a textarea on focus, so the two colors can show at rest.
- **Upload field, Bulk fill drop zone**: match their entries.
- **The public fill page** (`/l/:token`): no library pattern (Q10). Rebuild today's layout from library atoms and molecules, keep its behavior, and list it in the pull request for CJ.
- **Download under the panel, in glass (J62, D39).** On the template page and the public link page, Download is a Primary L Button in a floating glass container 16 under the panel card, the panel's full width: `background: color-mix(in srgb, var(--surface-card) 65%, transparent)` (J48), `box-shadow: var(--elevation-glass)`, `backdrop-filter: var(--elevation-glass-backdrop)`, at `--radius-glass`, 12 padding, with the saved line over the button when shown. The card takes the rest of the column's height and its form scrolls inside it, padded 20 at the bottom. `foundations.md` section 5 has the fallbacks.

## Leave out

Community starters. Any change to how templates render or export.

## Done when

`/templates`, `/templates/:id`, `/templates/:id/bulk` and `/l/:token` match in both themes with `fit` clean, and the `fidelity-checker` passes.
