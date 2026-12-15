# Phase L8: The editor

Part of the component library program. Run it the way `IMPLEMENT.md` says: read section 1 there first, then this prompt, then build straight through.

## Goal

The template editor matches the library in Design and Form, with the inspector rules CJ set (D29) and Compact density in the rails (D28).

## Build

| Component | Layer | Status | Figma | Code |
|---|---|---|---|---|
| [Inspector header](../../design-system/components/molecules.md#inspector-header) | Molecule | Spec | `9:110` | `InspectorHeader` |
| [Section header](../../design-system/components/molecules.md#section-header) | Molecule | Spec | `9:150` | `InspectorControls` |
| [Switch row](../../design-system/components/molecules.md#switch-row) | Molecule | Spec | `9:159` | `FieldInspector` |
| [Applied style](../../design-system/components/molecules.md#applied-style) | Molecule | Spec | `9:180` | `InspectorControls` |
| [Layer row](../../design-system/components/molecules.md#layer-row) | Molecule | Spec | `9:253` | `LayersPanel` |
| [Fill row](../../design-system/components/molecules.md#fill-row) | Molecule | Spec | `9:254` | `FillPicker` |
| [Variation item](../../design-system/components/molecules.md#variation-item) | Molecule | Spec | `18:340` | `VariationSwitch` |
| [Size item](../../design-system/components/molecules.md#size-item) | Molecule | Spec | `18:351` | `SizeGallery` |
| [Check row](../../design-system/components/molecules.md#check-row) | Molecule | Roadmap | `18:309` | None yet |
| [Issue callout](../../design-system/components/molecules.md#issue-callout) | Molecule | Roadmap | `18:314` | `StageChecks` |
| [Sample row](../../design-system/components/molecules.md#sample-row) | Molecule | Roadmap | `18:376` | None yet |
| [Fix option](../../design-system/components/molecules.md#fix-option) | Molecule | Roadmap | `18:384` | None yet |
| [Element tile](../../design-system/components/molecules.md#element-tile) | Molecule | Spec | `34:464` | `ElementPalette` |
| [Form field row](../../design-system/components/molecules.md#form-field-row) | Molecule | Spec | `36:780` | `FieldListPanel` |
| [Pop-up](../../design-system/components/organisms.md#pop-up) | Organism | Spec | `10:260` | `FillPicker` |
| [Inspector section/Position](../../design-system/components/organisms.md#inspector-section-position) | Organism | Spec | `11:208` | `AlignControls` |
| [Inspector section/Layout](../../design-system/components/organisms.md#inspector-section-layout) | Organism | Spec | `11:315` | `InspectorControls` |
| [Inspector section/Typography](../../design-system/components/organisms.md#inspector-section-typography) | Organism | Spec | `11:362` | `InspectorControls` |
| [Inspector section/Fill](../../design-system/components/organisms.md#inspector-section-fill) | Organism | Spec | `11:457` | `FillPicker` |
| [Inspector section/Form](../../design-system/components/organisms.md#inspector-section-form) | Organism | Spec | `11:481` | `FieldInspector` |
| [Inspector](../../design-system/components/organisms.md#inspector) | Organism | Spec | `11:794` | `InspectorControls` |
| [Layers panel](../../design-system/components/organisms.md#layers-panel) | Organism | Spec | `11:795` | `LayersPanel` |
| [Editor top bar](../../design-system/components/patterns.md#editor-top-bar) | Pattern | Spec | `23:391` | `TemplateBuilder` |
| [Tool strip](../../design-system/components/patterns.md#tool-strip) | Pattern | Spec | `23:441` | `TemplateBuilder` |
| [Variation switcher](../../design-system/components/patterns.md#variation-switcher) | Pattern | Spec | `23:482` | `VariationSwitch` |
| [Size switcher](../../design-system/components/patterns.md#size-switcher) | Pattern | Spec | `23:503` | `CanvasSizePicker` |
| [Zoom control](../../design-system/components/patterns.md#zoom-control) | Pattern | Spec | `23:533` | `TemplateBuilder` |
| [Add panel](../../design-system/components/patterns.md#add-panel) | Pattern | Spec | `39:2147` | `ElementPalette` |
| [Form panel](../../design-system/components/patterns.md#form-panel) | Pattern | Spec | `39:2267` | `FieldListPanel` |
| [Selection toolbar](../../design-system/components/patterns.md#selection-toolbar) | Pattern | Spec | `39:2432` | `SelectionToolbar` |
| [Inspector section/Canvas](../../design-system/components/patterns.md#inspector-section-canvas) | Pattern | Spec | `39:2435` | `InspectorControls` |
| [Brand elements panel](../../design-system/components/patterns.md#brand-elements-panel) | Pattern | Roadmap | `23:537` | None yet |
| [Test samples panel](../../design-system/components/patterns.md#test-samples-panel) | Pattern | Roadmap | `23:558` | None yet |
| [Test issue panel](../../design-system/components/patterns.md#test-issue-panel) | Pattern | Roadmap | `23:595` | None yet |
| [Publish dialog](../../design-system/components/organisms.md#publish-dialog) | Organism | Spec | `2169:2035` | `PublishDialog` |
| [Import dialog](../../design-system/components/organisms.md#import-dialog) | Organism | Spec | `2169:2264` | `FigmaImportDialog` |
| [Auto build dialog](../../design-system/components/organisms.md#auto-build-dialog) | Organism | Spec | `2169:2344` | `AutoBuildDialog` |
| [Background reflow dialog](../../design-system/components/organisms.md#background-reflow-dialog) | Organism | Spec | `2169:2429` | `BackgroundReflowDialog` |
| [Size gallery](../../design-system/components/organisms.md#size-gallery) | Organism | Spec | `2169:2529` | `SizeGallery` |
| [Shortcuts panel](../../design-system/components/organisms.md#shortcuts-panel) | Organism | Spec | `2169:2587` | `ShortcutsPanel` |
| [Color picker](../../design-system/components/organisms.md#color-picker) | Organism | Spec | `2170:143` | `FillPicker` |
| [Effects pop-up](../../design-system/components/organisms.md#effects-pop-up) | Organism | Spec | `2170:199` | `EffectsEditor` |
| [Canvas size pop-up](../../design-system/components/organisms.md#canvas-size-pop-up) | Organism | Spec | `2170:338` | `CanvasSizePicker` |
| [Icon picker](../../design-system/components/organisms.md#icon-picker) | Organism | Spec | `2170:501` | `IconPicker` |
| [Crumb rename](../../design-system/components/molecules.md#crumb-rename) | Molecule | Spec | `2170:527` | `CrumbRename` |
| [Canvas selection](../../design-system/components/molecules.md#canvas-selection) | Molecule | Spec | `2170:560` | `FieldOverlayEditor` |
| [Field crash fallback](../../design-system/components/molecules.md#field-crash-fallback) | Molecule | Spec | `2175:1663` | `FieldCrashFallback` |
| [Constraints pop-up](../../design-system/components/organisms.md#constraints-pop-up) | Organism | Spec | `2170:227` | None yet |
| [Blend mode pop-up](../../design-system/components/organisms.md#blend-mode-pop-up) | Organism | Spec | `2170:291` | None yet |
| [Snap guides](../../design-system/components/molecules.md#snap-guides) | Molecule | Spec | `2170:574` | None yet |

- **Editor top bar**: 48 tall on `surface/raised`; back, template name, change status Badge; Design and Form at the center (a Segmented control); undo, redo, Preview, Publish changes.
- **Left panel** (264): the Add panel (twelve Element tiles in three columns: Text, Paragraph, Dropdown, Image, Logo, Pill, Rectangle, Ellipse, Line, Triangle, Star, Icon; then Import: Figma, Auto build; click inserts at the center of the view, drag drops where released; it collapses to give Layers room once a template is built) and the Layers panel (Layer rows 30 tall, 16 indent, hide and lock on hover) in Design; the Form panel (Form field rows in fill order, drag to reorder) in Form.
- **Stage**: Tool strip and Selection toolbar on `Elevation/Floating`; Variation switcher (numbered, D27) top center; Size switcher bottom center; Zoom control bottom right.
- **Inspector** (300, Compact density, pinned header): Inspector header (type tile, field name, More); Design and Form tabs only for member-editable elements; Position, Layout (W and H, Shrink, Wrap, Grow, minimum text size), Typography (Applied style, line height, letter spacing, alignment), Fill (and the same list for Stroke and Effects), Canvas when nothing is selected; Form (Members fill this in, Required, Field name, Answer type, Placeholder, type settings). Sections padded 12 top and bottom and 16 at the sides, rows 12 apart.
- **Pop-ups** (256, glass at 65% of the surface beneath with `Elevation/Glass`, J48; the editor's dialogs are glass over `surface/backdrop`): Color picker, Gradient editor, Effect settings, Blend mode, Constraints, Type settings, Text styles. They never repeat a rail control.
- **D29 in full**: form settings never on Design; the placeholder never changes when Members fill this in flips; Fit and Fill and Shrink, Wrap and Grow are Design controls; a member's logo is an Image field named Logo; a shape's type is chosen at insertion, never in the rail.
- **Blend modes, constraints and snap guides (J44).** Add `blendMode` to `TemplateField` and `VariantFieldOverride` and `constraints` to `TemplateField`, in the shapes J44 records, with the `field-property` skill's checklist: types, the additive migration, stores, `SchemaRenderer` (`mix-blend-mode` on the field, the canvas isolated), the builder, variations, import, the `_shared` mirror, docs and fixtures. `reflowTemplate` and the canvas size change read `constraints` before the inferred thirds; Left and right, Top and bottom, and Scale may stretch an element. Draw the snap guides from `canvasGesture.ts` while a drag is live. Run the fidelity checker with a fixture for each blend mode in every engine.
- **Corners (D38).** The editor's root element carries `data-context="editor"`, so its fields and buttons resolve `--radius-control` to 5 and its panels and pop-ups resolve `--radius-card` to 8, as the library's Editor mode does. Dialogs portal outside that root, so they keep 20 and 9 like every dialog (J51).
- `canvasGesture.ts` stays the only gesture core and `SchemaRenderer` the only render path. Color stays free (D14).

## Leave out

Test mode (Test samples panel, Test issue panel, Check row, Issue callout, Sample row, Fix option), the Brand elements panel.

## Done when

`/template-builder/:id` matches in Design and Form, both themes, with `fit` clean on the chrome; the `fidelity-checker` passes.

## Gate

Stop for CJ if any template renders or exports differently.
