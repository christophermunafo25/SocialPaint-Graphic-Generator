# Component library: the plan

## Decisions this program carries out

D20 (Figma as inspiration, the whole app), D21, D33 and D35 (tracking by size, -2% at the smallest, never 0%), D22 (body 13, rail labels 8), D23 (the library is the source), D24 (Dark fields lighter), D25 (this hand-off), D26 (Create templates), D27 (numbered variations), D28 (Compact in rails only), D29 (the editor's inspector rules), D30 (Dark outlined controls keep their border), D31 (rail labels on `text/field-label`), D32 (components only, every area), D34 (text never clips), D37 (phones: the member side, the Tab bar, quick edits). They are in `docs/design-system/decisions.md` with what each reaches.

## Judgement calls for this program

| # | Call | Why |
|---|---|---|
| P1 | No plan mode and no recon gates, as in the Studio and ElevenLabs programs (J24). A phase stops only at the gates its prompt names | CJ ran the earlier programs this way, and each phase prompt already holds the plan |
| P2 | Tokens first, then atoms, molecules and the shell, then the areas | Every route reads them (`operating-model.md` section 10) |
| P3 | A phase restyles and rebuilds; it never adds a product feature. Roadmap components are left out entirely | D2 |
| P4 | Where the library and today's code disagree on a behavior (not a look), today's behavior stays unless the component's entry says otherwise, and the pull request lists the difference | The library draws looks and states; behavior lives in code |
| P5 | A component that code draws in several places becomes one shared component in the phase that owns it, and every place moves to it in that phase | One source per component (`design-code.md` section 3) |
| P6 | Sample content in the library is never built; screens show real data or their empty state | `content.md` section 5 |
| P7 | The `fit` glyph check (built in L1) must report zero clipped text on every route a phase touches, in both themes, before its pull request opens | D34 |

## Phases

| Phase | Name | Builds | Done when | Gate | Status |
|---|---|---|---|---|---|
| L0 | Hand-off | The library tokens and their scripts, `components.json` and its reference, the docs for all 20 areas, this program | CJ merges it | CJ reviews | Done (#266) |
| L1 | Tokens and the clip check | `src/styles/tokens.css` from the library; every removed name's readers moved; the `fit` glyph check; the readiness tests run (`PHASE-L1.md`) | `npm run tokens` reads the library JSON; no reader of a removed name; zero clipped text on every route; T1 to T20 recorded | Stop if a route changes layout beyond the token values (smaller type, 32 controls, crisper radii) | In review |
| L2 | Atoms and icons | The 29 atoms and the 13 library icon roles components use (`PHASE-L2.md`) | Every atom matches its entry in both themes | | Not started |
| L3 | Molecules, menus and overlays | 25 shared molecules and organisms: Field, Segmented control, Menu, Modal, Confirm dialog, the image dialogs, Card, Toast, Empty and Error states (`PHASE-L3.md`) | Every menu and Toast is dark; every field is filled | | Not started |
| L4 | Shell | The Sidebar, Page header, App shell and their molecules (`PHASE-L4.md`) | Every Sidebar route sits on the white shell with the new header | | Not started |
| L5 | Home | The member library, template page, fill panel, bulk fill and the public fill page (`PHASE-L5.md`) | `/templates`, `/templates/:id`, `/templates/:id/bulk`, `/l/:token` match their patterns | Fidelity checker passes | Not started |
| L6 | Generate | Generate home, chat, history and the template chat (`PHASE-L6.md`) | `/generate`, `/generate/c/:id`, `/generate/history`, `/templates/:id/chat` match | | Not started |
| L7 | Create templates | The library, New template, the template page and the public link page editor (`PHASE-L7.md`) | `/template-builder`, `/start`, `/:id/overview`, `/:id/links/:linkId` match | Fidelity checker passes | Not started |
| L8 | The editor | The editor's top bar, panels, stage controls, Inspector and Pop-ups, the dialogs it opens and the canvas chrome (43 Spec components, 7 Roadmap left out), with blend modes and constraints on template fields (J44) (`PHASE-L8.md`) | `/template-builder/:id` matches in Design and Form, both themes | Fidelity checker passes; stop for CJ if a render changes | Not started |
| L9 | Brand Studio | The overview and every manager (11 Spec components, 23 Roadmap or Exploration left out) (`PHASE-L9.md`) | Every `/brand-studio` route restyled, layout and function kept (D10) | | Not started |
| L10 | Insights | Filters, Stat row, Chart card, Ranked lists, Public links card (`PHASE-L10.md`) | `/insights` matches | | Not started |
| L11 | Settings, sign in and onboarding | Settings nav and cards, and the sign in and onboarding screens (`PHASE-L11.md`) | `/settings/*`, sign in and `/onboarding` match | | Not started |
| L13 | Phones and tablets | Touch density, the Tab bar, Phone header, Action bar, Sheet and Touch row, the member screens, Profile, Studio and quick edit below 1024. Runs after L11 and before the L12 sweep (`PHASE-L13.md`) | Every route at 390 and 768 has no horizontal scroll, nothing under a fixed bar, no clipped text and 44 targets; the member routes, More and quick edit match their Phone patterns | Fidelity checker passes; CJ reviews the 390 captures | Not started |
| L12 | Sweep | Dark mode, accessibility and clipping across every route; deprecated names removed; the readiness tests again; the release line (`PHASE-L12.md`) | No drift item open except planned ones; 20 of 20 tests | CJ reviews the sweep | Not started |

Each phase updates its Status here ("In review (#NNN)", then "Done (#NNN)") and the known drift table in `docs/design-system/design-code.md` section 4.

## Component map

Every component, the phase that builds it, its node in the library file and its code today. Roadmap and Exploration components are listed in their phase so nobody builds them by accident; they are left out.

### L2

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

### L3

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
| [Dialog header](../../design-system/components/molecules.md#dialog-header) | Molecule | Spec | `2227:33603` | None yet (`ModalHeader`) |
| [Modal](../../design-system/components/organisms.md#modal) | Organism | Spec | `10:290` | `Modal` |
| [Card](../../design-system/components/organisms.md#card) | Organism | Spec | `10:346` | `Card` |
| [Confirm dialog](../../design-system/components/organisms.md#confirm-dialog) | Organism | Spec | `2174:2268` | `ConfirmModal` |
| [Replace image dialog](../../design-system/components/organisms.md#replace-image-dialog) | Organism | Spec | `2174:2339` | `ImageSourceDialog` |
| [Image cropper](../../design-system/components/organisms.md#image-cropper) | Organism | Spec | `2174:2361` | `ImageCropper` |

### L4

| Component | Layer | Status | Figma | Code |
|---|---|---|---|---|
| [Nav item](../../design-system/components/molecules.md#nav-item) | Molecule | Spec | `8:164` | `NavItem` |
| [Nav group label](../../design-system/components/molecules.md#nav-group-label) | Molecule | Spec | `8:165` | `Sidebar` |
| [Account row](../../design-system/components/molecules.md#account-row) | Molecule | Spec | `8:256` | `Sidebar` |
| [Workspace switcher](../../design-system/components/molecules.md#workspace-switcher) | Molecule | Spec | `8:280` | `Sidebar` |
| [Page footer](../../design-system/components/molecules.md#page-footer) | Molecule | Spec | `34:409` | `FooterLinks` |
| [Sidebar](../../design-system/components/organisms.md#sidebar) | Organism | Spec | `10:189` | `Sidebar` |
| [Page header](../../design-system/components/organisms.md#page-header) | Organism | Spec | `10:190` | `PageHeader` |
| [App shell](../../design-system/components/patterns.md#app-shell) | Pattern | Spec | `24:1943` | `AppShell` |

### L5

| Component | Layer | Status | Figma | Code |
|---|---|---|---|---|
| [Caption box](../../design-system/components/molecules.md#caption-box) | Molecule | Spec | `2329:46529` | `DetailsPanel` |
| [Upload field](../../design-system/components/molecules.md#upload-field) | Molecule | Spec | `36:715` | `TemplateFill` |
| [Template card](../../design-system/components/patterns.md#template-card) | Pattern | Spec | `21:45` | `TemplateCard` |
| [Library filter bar](../../design-system/components/patterns.md#library-filter-bar) | Pattern | Spec | `2339:46535` | `Portal` |
| [Template shelf](../../design-system/components/patterns.md#template-shelf) | Pattern | Spec | `37:1825` | `PlatformShelf` |
| [Fill panel](../../design-system/components/patterns.md#fill-panel) | Pattern | Spec | `37:1904` | `TemplateFill` |
| [Fill layout](../../design-system/components/patterns.md#fill-layout) | Pattern | Spec | `37:1996` | `TemplateUsePage` |
| [Bulk fill drop zone](../../design-system/components/patterns.md#bulk-fill-drop-zone) | Pattern | Spec | `37:2112` | `BulkFillPage` |
| [Bulk export card](../../design-system/components/patterns.md#bulk-export-card) | Pattern | Spec | `2174:6230` | `BulkFillPage` |
| [Post preview](../../design-system/components/patterns.md#post-preview) | Pattern | Spec | `2212:7197` | `PublicFillView` |

### L6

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

### L7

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

### L8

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

### L9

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

### L10

| Component | Layer | Status | Figma | Code |
|---|---|---|---|---|
| [Stat card](../../design-system/components/molecules.md#stat-card) | Molecule | Spec | `34:323` | `Dashboard` |
| [Link table row](../../design-system/components/molecules.md#link-table-row) | Molecule | Spec | `36:567` | `SharingSection` |
| [Insights filters](../../design-system/components/patterns.md#insights-filters) | Pattern | Spec | `41:2657` | `FilterMenu` |
| [Stat row](../../design-system/components/patterns.md#stat-row) | Pattern | Spec | `41:2686` | `Dashboard` |
| [Chart card](../../design-system/components/patterns.md#chart-card) | Pattern | Spec | `2090:3030` | `TrendCard` |
| [Ranked list card](../../design-system/components/patterns.md#ranked-list-card) | Pattern | Spec | `41:2812` | `TopTemplatesCard` |
| [Public links card](../../design-system/components/patterns.md#public-links-card) | Pattern | Spec | `2309:46193` | `PublicLinksCard` |

### L11

| Component | Layer | Status | Figma | Code |
|---|---|---|---|---|
| [Setting row](../../design-system/components/molecules.md#setting-row) | Molecule | Spec | `34:448` | `settingsShared` |
| [Workspace row](../../design-system/components/molecules.md#workspace-row) | Molecule | Spec | `35:585` | `WorkspacesCard` |
| [Member row](../../design-system/components/molecules.md#member-row) | Molecule | Spec | `35:654` | `PeopleSection` |
| [Invite bar](../../design-system/components/molecules.md#invite-bar) | Molecule | Spec | `35:697` | `PeopleSection` |
| [Settings nav](../../design-system/components/patterns.md#settings-nav) | Pattern | Spec | `43:2732` | `SettingsAdmin` |
| [Settings card](../../design-system/components/patterns.md#settings-card) | Pattern | Spec | `43:3178` | `SettingsCard` |
| [Pre-app shell](../../design-system/components/patterns.md#pre-app-shell) | Pattern | Spec | `2127:3234` | `PreAppShell` |
| [Auth art panel](../../design-system/components/organisms.md#auth-art-panel) | Organism | Spec | `2126:306` | `AuthPanel` |
| [Workspace preview](../../design-system/components/molecules.md#workspace-preview) | Molecule | Spec | `2126:177` | `WorkspacePreview` |
| [Progress segments](../../design-system/components/molecules.md#progress-segments) | Molecule | Spec | `2126:44` | `ProgressSegments` |
| [Figma connect form](../../design-system/components/molecules.md#figma-connect-form) | Molecule | Spec | `2174:7205` | `FigmaConnectForm` |

### L13

| Component | Layer | Status | Figma | Code |
|---|---|---|---|---|
| [Touch row](../../design-system/components/molecules.md#touch-row) | Molecule | Spec | `2051:1838` | None yet |
| [Tab bar item](../../design-system/components/molecules.md#tab-bar-item) | Molecule | Spec | `2051:1855` | None yet |
| [Phone header](../../design-system/components/molecules.md#phone-header) | Molecule | Spec | `2052:155` | The mobile bar in `AppShell` |
| [Action bar](../../design-system/components/molecules.md#action-bar) | Molecule | Spec | `2052:194` | The sticky download bar in `brand-templates.css` |
| [Tab bar](../../design-system/components/organisms.md#tab-bar) | Organism | Spec | `2051:1964` | None yet |
| [Sheet](../../design-system/components/organisms.md#sheet) | Organism | Spec | `2053:197` | None yet |
| [Phone/Home](../../design-system/components/patterns.md#phone-home) | Pattern | Spec | `2054:161` | `PlatformShelf` at 390 |
| [Phone/Fill](../../design-system/components/patterns.md#phone-fill) | Pattern | Spec | `2054:544` | The fill page and public link at 390 |
| [Phone/Generate](../../design-system/components/patterns.md#phone-generate) | Pattern | Spec | `2055:382` | `GeneratePage` at 390 |
| [Phone/Generate thread](../../design-system/components/patterns.md#phone-generate-thread) | Pattern | Spec | `2055:550` | The chat thread at 390 |
| [Phone/Profile](../../design-system/components/patterns.md#phone-profile) | Pattern | Spec | `2056:527` | The menu drawer |
| [Phone/Studio](../../design-system/components/patterns.md#phone-studio) | Pattern | Spec | `2149:1859` | None yet |
| [Phone/Quick edit](../../design-system/components/patterns.md#phone-quick-edit) | Pattern | Spec | `2056:910` | "The builder needs a bigger screen" |
| [Phone shell](../../design-system/components/patterns.md#phone-shell) | Pattern | Spec | `2127:3301` | `AppShell` |

The Touch and Phone variants of Input, Select, Text area, Stepper, Field, Button, Preview well, Template card and Composer are built here too, after their phases (L2, L3, L5, L6) have built the components themselves.
