# Phase L6: Generate

Part of the component library program. Run it the way `IMPLEMENT.md` says: read section 1 there first, then this prompt, then build straight through.

## Goal

Generate and the template chat match the library.

## Build

| Component | Layer | Status | Figma | Code |
|---|---|---|---|---|
| [Detail tag](../../design-system/components/molecules.md#detail-tag) | Molecule | Spec | `18:209` | `DetailTag` |
| [Chat card](../../design-system/components/molecules.md#chat-card) | Molecule | Spec | `36:591` | `RecentCard` |
| [Composer](../../design-system/components/patterns.md#composer) | Pattern | Spec | `21:199` | `ChatComposer` |
| [Composer menu](../../design-system/components/patterns.md#composer-menu) | Pattern | Spec | `38:2015` | `AttachMenu` |
| [Generate home](../../design-system/components/patterns.md#generate-home) | Pattern | Spec | `38:2131` | `GeneratePage` |
| [Result card](../../design-system/components/patterns.md#result-card) | Pattern | Spec | `21:311` | `ResultCard` |
| [Variation tile](../../design-system/components/patterns.md#variation-tile) | Pattern | Spec | `21:327` | `VariationTile` |
| [Message](../../design-system/components/molecules.md#message) | Molecule | Spec | `2171:39` | `MessageBubble` |
| [Template interview](../../design-system/components/molecules.md#template-interview) | Molecule | Spec | `2171:108` | `TemplateInterviewLive` |
| [Attachment tile](../../design-system/components/molecules.md#attachment-tile) | Molecule | Spec | `2171:137` | `PhotoTile` |
| [Edit panel](../../design-system/components/patterns.md#edit-panel) | Pattern | Spec | `2171:138` | `EditorPanel` |
| [Chat state](../../design-system/components/patterns.md#chat-state) | Pattern | Spec | `2171:237` | `ChatLoading` |

- **Generate home**: one Title/Display question, the Composer about a third down the viewport (96 above the question), Recent with the last four Chat cards, hidden when empty.
- **Composer**: `surface/field`, `border/field`, `radius/composer` (12), `Elevation/Composer` on Generate only; Detail tags, the template Select, the inline Stepper (1 to 4, default 2) and the Send button (Stop while running). Enter sends; Shift Enter adds a line.
- **Composer menu**: dark, Output (Platform), Upload (Photo, File), Details (Headline, Date and time, Location) as Menu rows showing their values; a set detail becomes a Detail tag; scrolls past its max height.
- **Result card**: size switcher, pixel meta, Edit and Download; the render; the caption; Copy caption and Download all; icons swap to a check for 2 seconds.
- **Chat card**: a framed card with the preview inside its 8 padding and the title under it (J50); Generating shows progress in the tile; no empty gray preview (the image glyph instead).
- **Variation tile**: the template drawn in that variation and its number.
- History (`/generate/history`) uses Chat cards, the Search field and Platform chips.
- Chat messages have no library pattern; restyle today's layout with library text styles, Tags and Avatar.
- **Floating glass (D39).** The Generate composer floats as glass on home and docked over a thread: `background: color-mix(in srgb, var(--surface-shell) 65%, transparent)` (the surface it floats over at 65%, J48, J40), `box-shadow: var(--elevation-glass)`, `backdrop-filter: var(--elevation-glass-backdrop)`, `--radius-glass`. The Composer menu is glass the same way, on `text/*` and `state/hover`, no border. Remove `--elevation-composer` once nothing reads it. `foundations.md` section 5 has the fallbacks.

## Done when

`/generate`, `/generate/c/:id`, `/generate/history` and `/templates/:id/chat` match in both themes with `fit` clean.
