# Components

The rules every component follows, and the index into the reference. The reference itself is generated: one entry per main component in the library file, in `components/atoms.md`, `molecules.md`, `organisms.md` and `patterns.md`, built from `components.json` by `npm run ds:docs`. This file holds what is true of all of them, so each entry only adds what is specific to it.

## 1. Layers

| Layer | Holds | Built from | Count | Reference |
|---|---|---|---|---|
| Atom | Controls and display parts bound straight to tokens | Tokens and styles | 29 | [atoms.md](components/atoms.md) |
| Molecule | Rows, fields and items | Atoms | 82 (15 Roadmap) | [molecules.md](components/molecules.md) |
| Organism | Shared structures: the shell, menus, dialogs, cards, the editor rails | Molecules and atoms | 31 (2 Roadmap) | [organisms.md](components/organisms.md) |
| Pattern | Organisms composed for one product area, each tied to its route | Organisms, molecules and atoms | 73 (18 Roadmap, 1 Exploration) | [patterns.md](components/patterns.md) |

In the Figma file the components sit on pages by job and product area (D43), so the layer is a build rule, not a page. A component may only contain components from its own layer or below. A pattern is used only in its own area; a second area that needs it makes the case for an organism (`define.md` section 4, placement rules).

## 2. Naming and properties

- **Component names** are nouns in sentence case and match across Figma, `components.json` and the docs (`Icon button`, `Section heading`). Families share a slash prefix (`Inspector section/Fill`). The React name sits beside it in each entry.
- **Variant properties** read Property=Value with capitalized values. The library uses one vocabulary:

| Property | Values | Means |
|---|---|---|
| State | Default, Hover, Pressed, Focus, Selected, Disabled, Error, plus the component's own (Open, Loading, Empty, Filled, Dragging, Drag over, Saved, Saving, Unsaved, Failed, Ready, Generating) | One interaction or data state per variant |
| Size | M, S (Button); 32, 30, 28, 24 (Icon button); pixel sizes for Avatar, Swatch and Color dot | Height or diameter; `foundations.md` section 7 |
| Density | Default, Compact (Input, Select, Segment, Segmented control, Field) | 32 controls everywhere, 30 in the editor rails only |
| Style | Primary, Secondary, Ghost, Danger (Button); Ghost, Secondary (Icon button); Neutral, Positive, Active, Warning, Danger, Outline, Inverse (Badge) | Emphasis, or the state a Badge names |
| Tone | Info, Positive, Warning, Danger (Alert); Default, Danger (Menu item); Accent, Ink, Warning (Bar); Ready, Warning, Info (Status line) | The meaning of a message or mark |
| Kind | The variety of one component (Kind=Text, Kind=Workspaces) | Content shape, never emphasis |
| Layout | Expanded, Collapsed (Sidebar, Nav item); Sidebar, Sidebar and sub nav, Editor, Focused (App shell); Inline, Panel (Error state) | Arrangement |
| Status | Published, Draft; Learned, Proposed; Ready, Warning, Info | The data state a row or card shows |
| Action | Send, Stop (Send button); None, One, Two (Section header) | Which actions are present |

- **Text properties** carry the strings a designer changes in an instance (`Label`, `Name`, `Value`, `Title`, `Meta`, `Count`, `Detail`). **Boolean properties** show or hide an optional part (`Show icon`, `Show count`). **Instance swap properties** carry icons (`Icon`, `Leading icon`, `Type icon`); a component never has one variant per icon.

## 3. States

Every interactive component draws the states that apply to it, in both themes, with these meanings:

| State | Looks like | Notes |
|---|---|---|
| Default | Its tokens at rest | |
| Hover | `state/hover`, or the `-hover` sibling of its action token; icons `icon/active`; menus `menu/hover` | Color only. Nothing moves, scales or animates an arrow |
| Pressed | `state/pressed` or `-pressed`, and a 0.97 shrink in code for buttons and chips | |
| Focus | A 2px `focus/ring` 2px outside the control; fields add a 1px `focus/ring` edge inside | Keyboard focus only (`:focus-visible`) |
| Selected | `state/selected` under `text/primary` | Never a brand tint or a colored stripe. Icons keep their shape |
| Disabled | `action/disabled` under `text/disabled` (`menu/text-disabled` in menus) | Disabled controls that need a reason show it in a Tooltip |
| Error | A 1px `feedback/error` edge and the message under the control in Caption/M on `feedback/error-text` | Words always, never color alone |
| Loading | Skeletons shaped like the content for lists, cards and previews; a Spinner inside the button for a short action after 400 ms | Never a spinner in place of a list |
| Empty | The Empty state molecule where content would be | One action |

## 4. React API

- **Figma properties map to props one to one**, and each entry lists the mapping (`Style=Primary` is `kind="primary"`). A Figma property with no prop, or a prop with no Figma property, is drift (`design-code.md` section 4).
- **Strings are `children`** or a named prop (`label`, `title`); booleans that show a part become optional props (`icon`, `count`), not `show*` flags.
- **Icons are components** from `@/app/components/icons` passed as a prop (`icon={DuplicateIcon}`), sized by the component, never by the caller.
- **Every interactive primitive** forwards its ref, spreads the rest of its native props (so `aria-*`, `data-*`, `onKeyDown` reach the element), and accepts `className` for layout only. Color, type and spacing come from tokens inside the component, never from the caller.
- **Density** is a prop (`density="compact"`) on Input, Select, Field and Segmented control, and Icon button takes its rail sizes (30, 24) through `size`. The rails set them; pages never do.
- **Controlled by default.** Inputs take `value` and `onChange`; selection takes `selected` or `selectedId` and an `onSelect`. Components hold no product state.
- **No new prop, variant or component without a proposal** (`operating-model.md` section 4). When a phase needs one, it proposes the exact shape in the pull request with the closest existing option.
- **No hex literals, no off-scale spacing, no inline styles** for anything a token covers (`CLAUDE.md`).

## 5. Accessibility baseline

Every component meets these. Its entry adds the behavior of its role: button, icon button, link, textbox, combobox, checkbox, radio, switch, radio group, tab list, menu, dialog, status, alert, image, list, navigation, table, region or drop target.

- **Native first.** A `<button>` for actions, an `<a>` or router link for navigation, real `<input>`, `<select>`-like comboboxes with listbox semantics, real tables.
- **Names.** Every control has an accessible name. Icon-only controls take it from `label`, which is also their Tooltip. Fields are labelled by their visible label (Field), never by a placeholder.
- **Keyboard.** Tab reaches every action in reading order. Enter and Space activate. Arrow keys move inside groups (segmented controls, tabs, radios, menus, toolbars). Escape closes menus, pop-ups and dialogs and returns focus to the trigger.
- **Focus.** Visible on every interactive element (`:focus-visible`). Dialogs and menus move focus in on open, trap it while open (dialogs), and return it on close.
- **Announcements.** Toasts and Save status use `role="status"`; blocking errors use `role="alert"`. Busy controls set `aria-busy`. Invalid fields set `aria-invalid` and tie their error with `aria-describedby`. The current nav item sets `aria-current="page"`.
- **Targets.** At least 24 by 24; Default (40) and Compact (30) controls pass.
- **Contrast.** Text 4.5:1, large text and UI marks 3:1, measured on the tokens (`foundations.md` section 1).
- **Motion.** Every transition respects reduced motion.
- **Text never clips** (`foundations.md` section 2, D34): text wraps or truncates with an ellipsis and a Tooltip.

## 6. How each entry is written

Every entry in the reference has the same parts, in the same order, generated from the same fields of `components.json`:

| Part | Field | What it says |
|---|---|---|
| Status line | `status`, `figma.node`, `code` | Spec, Roadmap or Exploration; the main component's node id in the library file; the React component and its file |
| Purpose | `purpose` | One sentence: what it is for |
| Use | `use` | Where and how it is used, with real product examples |
| Avoid | `avoid` | The misuses that have happened or are likely, each with what to use instead |
| Properties | `api` | The Figma properties and their values |
| States and look | `states` | The states it draws and the tokens and styles each uses |
| Accessibility | `accessibility` | The role behavior on top of section 5 |
| Tokens | `tokens` | Every token and style it reads |
| Built from | `composedOf` | The components inside it, linked |
| Code notes | `code.notes` | Mapping details, gaps to close and the phase that closes them |
| Route | `route` (patterns) | The route the pattern serves |

The same text, shortened to purpose, use, avoid, states, React mapping and a link back to the entry, is the component's description in Figma, so the file and the docs never disagree.

## 7. Composition

- **Instances, never copies.** A pattern holds instances of the molecules and atoms it uses, never detached copies or redrawn look-alikes. Overrides are limited to text, instance swaps, booleans and variants.
- **Auto layout everywhere.** Every component and every frame inside it uses auto layout with padding and gaps bound to `space/*`. Absolute positioning is limited to overlays (badges on thumbnails, handles on the canvas).
- **Clip content is off** on every layout frame. Only Preview wells, image frames, avatars and Device previews clip, and no text sits at their edge. Text never uses Figma's Truncate text or max lines; the entry says whether long text wraps or truncates, and code does it (D34).
- **Fill, hug, fixed.** Text that wraps has a fixed or fill width and hugs its height; labels hug. Cards fill their grid column. Nothing is sized to a magic number when its parent can size it.
- **Roadmap parts stay out.** A Roadmap or Exploration component never appears inside a Spec component.

## 8. Index

Each name links to its entry. Roadmap and Exploration components are marked.

### Atoms (29)

| Group | Components |
|---|---|
| Controls | [Button](components/atoms.md#button), [Icon button](components/atoms.md#icon-button), [Input](components/atoms.md#input), [Select](components/atoms.md#select), [Text area](components/atoms.md#text-area), [Checkbox](components/atoms.md#checkbox), [Radio](components/atoms.md#radio), [Toggle](components/atoms.md#toggle), [Segment](components/atoms.md#segment), [Tab](components/atoms.md#tab), [Chip](components/atoms.md#chip), [Send button](components/atoms.md#send-button), [Stepper](components/atoms.md#stepper) |
| Display | [Badge](components/atoms.md#badge), [Avatar](components/atoms.md#avatar), [Kbd](components/atoms.md#kbd), [Divider](components/atoms.md#divider), [Swatch](components/atoms.md#swatch), [Tag](components/atoms.md#tag), [Color dot](components/atoms.md#color-dot), [Preview well](components/atoms.md#preview-well), [Bar](components/atoms.md#bar), [Delta pill](components/atoms.md#delta-pill) |
| Feedback | [Skeleton](components/atoms.md#skeleton), [Progress bar](components/atoms.md#progress-bar), [Tooltip](components/atoms.md#tooltip), [Spinner](components/atoms.md#spinner) |
| Brand | [Logo/Lockup](components/atoms.md#logo-lockup), [Logo/Mark](components/atoms.md#logo-mark) |

### Molecules (70)

| Group | Components |
|---|---|
| Forms | [Field](components/molecules.md#field), [Segmented control](components/molecules.md#segmented-control), [Search field](components/molecules.md#search-field), [Option tile](components/molecules.md#option-tile), [Upload](components/molecules.md#upload), [Detail tag](components/molecules.md#detail-tag), [Upload field](components/molecules.md#upload-field) |
| Navigation | [Tabs](components/molecules.md#tabs), [Nav item](components/molecules.md#nav-item), [Nav group label](components/molecules.md#nav-group-label), [Breadcrumb](components/molecules.md#breadcrumb), [Account row](components/molecules.md#account-row), [Workspace switcher](components/molecules.md#workspace-switcher), [Sub nav item](components/molecules.md#sub-nav-item) (Roadmap) |
| Menus | [Menu item](components/molecules.md#menu-item), [Menu row](components/molecules.md#menu-row), [Menu label](components/molecules.md#menu-label) |
| Rails | [Inspector header](components/molecules.md#inspector-header), [Section header](components/molecules.md#section-header), [Switch row](components/molecules.md#switch-row), [Applied style](components/molecules.md#applied-style), [Layer row](components/molecules.md#layer-row), [Fill row](components/molecules.md#fill-row) |
| Feedback | [Alert](components/molecules.md#alert), [Toast](components/molecules.md#toast), [Empty state](components/molecules.md#empty-state), [Status line](components/molecules.md#status-line), [Banner](components/molecules.md#banner) (Roadmap), [Save status](components/molecules.md#save-status), [Error state](components/molecules.md#error-state) |
| Content | [Table row](components/molecules.md#table-row), [Metric](components/molecules.md#metric), [Section heading](components/molecules.md#section-heading), [Member field row](components/molecules.md#member-field-row), [Link row](components/molecules.md#link-row), [Row link](components/molecules.md#row-link), [Caption box](components/molecules.md#caption-box), [Spec row](components/molecules.md#spec-row) (Roadmap) |
| Controls | [Platform chip](components/molecules.md#platform-chip) |
| Editor | [Variation item](components/molecules.md#variation-item), [Size item](components/molecules.md#size-item), [Check row](components/molecules.md#check-row) (Roadmap), [Issue callout](components/molecules.md#issue-callout) (Roadmap), [Sample row](components/molecules.md#sample-row) (Roadmap), [Fix option](components/molecules.md#fix-option) (Roadmap), [Element tile](components/molecules.md#element-tile), [Form field row](components/molecules.md#form-field-row) |
| Brand Studio | [Palette swatch](components/molecules.md#palette-swatch) (Roadmap), [Color role row](components/molecules.md#color-role-row) (Roadmap), [Pairing cell](components/molecules.md#pairing-cell) (Roadmap), [Type role row](components/molecules.md#type-role-row) (Roadmap), [Element item](components/molecules.md#element-item) (Roadmap), [Proposed rule row](components/molecules.md#proposed-rule-row) (Roadmap), [Measure row](components/molecules.md#measure-row) (Roadmap), [Asset card](components/molecules.md#asset-card), [Font row](components/molecules.md#font-row), [Type style row](components/molecules.md#type-style-row) |
| Insights | [Stat card](components/molecules.md#stat-card) |
| Shell | [Page footer](components/molecules.md#page-footer) |
| Settings | [Setting row](components/molecules.md#setting-row), [Workspace row](components/molecules.md#workspace-row), [Member row](components/molecules.md#member-row), [Invite bar](components/molecules.md#invite-bar), [Link table row](components/molecules.md#link-table-row) |
| Generate | [Chat card](components/molecules.md#chat-card) |
| Create templates | [Template list row](components/molecules.md#template-list-row) |
| Mobile | [Touch row](components/molecules.md#touch-row), [Tab bar item](components/molecules.md#tab-bar-item), [Phone header](components/molecules.md#phone-header), [Action bar](components/molecules.md#action-bar) |

### Organisms (15)

| Group | Components |
|---|---|
| Shell | [Sidebar](components/organisms.md#sidebar), [Page header](components/organisms.md#page-header) |
| Menus | [Menu](components/organisms.md#menu) |
| Rails | [Pop-up](components/organisms.md#pop-up), [Inspector section/Position](components/organisms.md#inspector-section-position), [Inspector section/Layout](components/organisms.md#inspector-section-layout), [Inspector section/Typography](components/organisms.md#inspector-section-typography), [Inspector section/Fill](components/organisms.md#inspector-section-fill), [Inspector section/Form](components/organisms.md#inspector-section-form), [Inspector](components/organisms.md#inspector), [Layers panel](components/organisms.md#layers-panel) |
| Feedback | [Modal](components/organisms.md#modal) |
| Content | [Card](components/organisms.md#card) |
| Mobile | [Tab bar](components/organisms.md#tab-bar), [Sheet](components/organisms.md#sheet) |

### Patterns (67)

| Group | Components |
|---|---|
| Shell | [App shell](components/patterns.md#app-shell) |
| Home | [Library filter bar](components/patterns.md#library-filter-bar), [Template card](components/patterns.md#template-card), [Template shelf](components/patterns.md#template-shelf), [Fill panel](components/patterns.md#fill-panel), [Fill layout](components/patterns.md#fill-layout), [Bulk fill drop zone](components/patterns.md#bulk-fill-drop-zone) |
| Generate | [Composer](components/patterns.md#composer), [Composer menu](components/patterns.md#composer-menu), [Generate home](components/patterns.md#generate-home), [Result card](components/patterns.md#result-card), [Variation tile](components/patterns.md#variation-tile) |
| Create templates | [Filter bar](components/patterns.md#filter-bar), [Draft card](components/patterns.md#draft-card) (Roadmap), [Sources row](components/patterns.md#sources-row), [Size tile](components/patterns.md#size-tile), [Hub card/Sizes and variations](components/patterns.md#hub-card-sizes-and-variations), [Hub card/What members fill](components/patterns.md#hub-card-what-members-fill), [Hub card/Public links](components/patterns.md#hub-card-public-links), [Hub card/Checks](components/patterns.md#hub-card-checks) (Roadmap), [Hub card/Activity](components/patterns.md#hub-card-activity) (Roadmap), [Editor top bar](components/patterns.md#editor-top-bar), [Tool strip](components/patterns.md#tool-strip), [Variation switcher](components/patterns.md#variation-switcher), [Size switcher](components/patterns.md#size-switcher), [Zoom control](components/patterns.md#zoom-control), [Add panel](components/patterns.md#add-panel), [Form panel](components/patterns.md#form-panel), [Selection toolbar](components/patterns.md#selection-toolbar), [Inspector section/Canvas](components/patterns.md#inspector-section-canvas), [Brand elements panel](components/patterns.md#brand-elements-panel) (Roadmap), [Test samples panel](components/patterns.md#test-samples-panel) (Roadmap), [Test issue panel](components/patterns.md#test-issue-panel) (Roadmap), [Focused top bar](components/patterns.md#focused-top-bar), [Device preview](components/patterns.md#device-preview), [Settings section](components/patterns.md#settings-section) |
| Brand Studio | [Studio section tile](components/patterns.md#studio-section-tile), [Setup banner](components/patterns.md#setup-banner), [Manager header](components/patterns.md#manager-header), [Asset grid](components/patterns.md#asset-grid), [Style list](components/patterns.md#style-list), [Import source card](components/patterns.md#import-source-card), [Brand Studio nav](components/patterns.md#brand-studio-nav) (Roadmap), [Palette family](components/patterns.md#palette-family) (Roadmap), [Color roles card](components/patterns.md#color-roles-card) (Roadmap), [Pairings grid](components/patterns.md#pairings-grid) (Roadmap), [Scheme card](components/patterns.md#scheme-card) (Roadmap), [Type specimen card](components/patterns.md#type-specimen-card) (Roadmap), [Type roles card](components/patterns.md#type-roles-card) (Roadmap), [Element list](components/patterns.md#element-list) (Roadmap), [Element rules](components/patterns.md#element-rules) (Roadmap), [Proposed rules card](components/patterns.md#proposed-rules-card) (Roadmap), [Learned card](components/patterns.md#learned-card) (Roadmap), [Coverage card](components/patterns.md#coverage-card) (Exploration), [Reference card](components/patterns.md#reference-card) (Roadmap) |
| Insights | [Insights filters](components/patterns.md#insights-filters), [Stat row](components/patterns.md#stat-row), [Chart card](components/patterns.md#chart-card), [Ranked list card](components/patterns.md#ranked-list-card), [Public links card](components/patterns.md#public-links-card) |
| Settings | [Settings nav](components/patterns.md#settings-nav), [Settings card](components/patterns.md#settings-card) |
| Mobile | [Phone/Home](components/patterns.md#phone-home), [Phone/Fill](components/patterns.md#phone-fill), [Phone/Generate](components/patterns.md#phone-generate), [Phone/Generate thread](components/patterns.md#phone-generate-thread), [Phone/Profile](components/patterns.md#phone-profile), [Phone/Studio](components/patterns.md#phone-studio), [Phone/Quick edit](components/patterns.md#phone-quick-edit) |

