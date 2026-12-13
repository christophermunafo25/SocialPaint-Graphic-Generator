# Icons

One set, Solar in its Linear style, replaces Lucide everywhere (CJ, 2026-12-10). This file says how icons look, how they reach code, and which glyph each role draws. `icons.json` holds the same map as data, and the build script reads it.

## 1. Rules

- **Style.** Solar Linear: a 24 grid, 1.5 stroke, round caps and joins, drawn on `currentColor`. Never mix in another set, a filled style or a duotone.
- **Sizes.** 18 (`size/icon-md`) by default, 16 (`size/icon-sm`) in chips, tags, layer rows and compact controls, 14 only for the lock and chevron marks inside a row. The stroke stays 1.5 at every size.
- **Color.** `text/secondary` at rest, `text/item` inside nav, menu and layer rows, `text/primary` when hovered or selected, the control's own `on-` token on a filled button. A nav icon keeps its shape when selected.
- **Meaning.** An icon names a thing the label also names, or sits in an icon button whose `label` is its accessible name and tooltip. Icons are decorative to assistive tech (`aria-hidden`); the control carries the name.
- **Never.** No sparkle or magic-wand glyphs, no emoji, no Lucide, no icon drawn from rotated primitives, no icon that needs a sentence to explain it. A glyph Solar does not have is drawn locally (section 4), never borrowed from another set.

## 2. Source, license and the path into code

- **Source.** `@iconify-json/solar` 1.2.18, which packages Solar by 480 Design (Figma community file 1166831539721848736). It is a devDependency only: the app bundles the few glyphs it uses, never the set.
- **License.** Solar is CC BY 4.0, which asks for credit. The program adds the line "Icons: Solar by 480 Design, CC BY 4.0" to `THIRD-PARTY-NOTICES.md` at the repo root. Where the credit also shows in the product is CJ's call (`decisions.md`, judgement call 6).
- **Build.** `scripts/build-icons.mjs` reads `docs/design-system/icons.json` and writes `src/app/components/icons/solar.generated.tsx`, one component per role, named in PascalCase with an `Icon` suffix (`chevron-down` is `ChevronDownIcon`). `src/app/components/icons/local.tsx` draws the local glyphs, and `src/app/components/icons/index.ts` exports both and the `IconComponent` type. `npm run icons` regenerates the file; `npm run icons:check` fails when it is out of step, and `npm run verify` runs it.
- **API.** Every icon takes `size` (default 18), `strokeWidth` (default 1.5), `className`, `style` and `aria-hidden` (default true), so props written for Lucide keep working. `IconComponent` replaces `LucideIcon` in every prop type (`Button`, `IconButton`, `NavItem`, `Chip`, `Tag`, `Menu` items, `EmptyState`, `InspectorHeader`, `OptionTile` and the rest).
- **Imports.** Import from `@/app/components/icons`, never from a package. Once the swap lands, `lucide-react` leaves `package.json`, and an ESLint `no-restricted-imports` rule keeps it out.
- **New glyph.** Add the role to `icons.json`, run `npm run icons`, add the same glyph to the Figma Icons frame as `Icon/<role>`, and list it in the pull request.

## 3. Roles

A role is the job an icon does, and its name is the same in code (`ChevronDownIcon`) and Figma (`Icon/chevron-down`). Where one Lucide glyph did several jobs, it splits by use (Paintbrush, PencilRuler and Frame). The Replaces column lists every `lucide-react` import in `src` on 2026-12-10.

### Areas and shell

| Role | Solar Linear | Replaces |
|---|---|---|
| `search` | `minimalistic-magnifier` | `Search` |
| `brand-templates` | `gallery-wide` | `Paintbrush` (areas.ts brandTemplates and its pages) |
| `generate` | `pen-new-square` | `SquarePen`, `Sparkles` |
| `creator` | `layers-minimalistic` | `Frame` (areas.ts templateBuilder and Creator empty states) |
| `brand-studio` | `palette` | `PencilRuler` (areas.ts brandStudio and its pages) |
| `insights` | `chart-2` | `ChartColumn`, `BarChart3` |
| `settings` | `settings` | `Settings` |
| `sidebar` | `panel-left` | `PanelLeft` |
| `log-out` | `logout-2` | `LogOut` |

### Actions

| Role | Solar Linear | Replaces |
|---|---|---|
| `plus` | `add` | `Plus` |
| `minus` | `minus` | `Minus` |
| `check` | `check` | `Check` |
| `close` | `close` | `X` |
| `pen` | `pen` | `Pencil` |
| `copy` | `copy` | `Copy` |
| `duplicate` | `copy-plus` | `CopyPlus` |
| `trash` | `trash-bin-minimalistic` | `Trash2` |
| `link` | `link-minimalistic-2` | `Link`, `Link2` |
| `unlink` | `unlink-minimalistic` | `Unlink`, `Link2Off` |
| `download` | `download-minimalistic` | `Download` |
| `upload` | `upload-minimalistic` | `Upload` |
| `undo` | `undo-left` | `Undo2` |
| `redo` | `undo-right` | `Redo2` |
| `restart` | `restart` | `RotateCw` |
| `refresh` | `refresh` | `RefreshCw` |
| `more` | `menu-dots` | `Ellipsis` |
| `eye` | `eye` | `Eye` |
| `eye-closed` | `eye-closed` | `EyeOff` |
| `lock` | `lock-keyhole-minimalistic` | `Lock` |
| `pin` | `pin` | `Pin` |
| `star` | `star` | `Star` |
| `print` | `printer-minimalistic` | `Printer` |
| `swap` | `transfer-horizontal` | `ArrowLeftRight` |
| `zoom-in` | `minimalistic-magnifier-zoom-in` | `ZoomIn` |
| `bring-to-front` | `layers-arrow-up` | `BringToFront` |
| `send-to-back` | `layers-arrow-down` | `SendToBack` |
| `flip-horizontal` | `flip-horizontal` | `FlipHorizontal2` |
| `flip-vertical` | `flip-vertical` | `FlipVertical2` |
| `grip` | `grip-vertical` | `GripVertical` |
| `loader` | `loader` | `Loader2` |
| `external` | `arrow-right-up` | New: used by the Studio screens |
| `test` | `test-tube-minimalistic` | New: used by the Studio screens |

### Direction

| Role | Solar Linear | Replaces |
|---|---|---|
| `chevron-down` | `alt-arrow-down` | `ChevronDown` |
| `chevron-right` | `alt-arrow-right` | `ChevronRight` |
| `chevron-left` | `alt-arrow-left` | `ChevronLeft` |
| `arrow-up` | `arrow-up` | `ArrowUp` |
| `arrow-left` | `arrow-left` | `ArrowLeft` |

### Content, views and status

| Role | Solar Linear | Replaces |
|---|---|---|
| `image` | `gallery` | `Image` |
| `images` | `gallery-minimalistic` | `Images` |
| `image-off` | `gallery-remove` | `ImageOff` |
| `globe` | `globe` | `Globe` |
| `doc` | `document-text` | `FileText` |
| `spreadsheet` | `file-spreadsheet` | `FileSpreadsheet` |
| `history` | `history` | `History` |
| `grid` | `widget` | `LayoutTemplate`, `LayoutGrid` |
| `list` | `list` | `List` |
| `checklist` | `checklist` | New: used by the Studio screens |
| `columns` | `columns-3` | `Columns3` |
| `rows` | `rows-3` | `Rows3` |
| `tuning` | `tuning-2` | `Settings2` |
| `sun` | `sun-2` | `Sun` |
| `moon` | `moon` | `Moon` |
| `warning` | `danger-triangle` | `TriangleAlert` |
| `check-circle` | `check-circle` | New: used by the Studio screens |
| `figma` | `figma` | `Frame` (Import from Figma), `Figma` |
| `brush` | `paint-brush` | `Paintbrush` (Import from Canva) |
| `ruler-pen` | `ruler-pen` | `PencilRuler` (Auto build) |
| `frame` | `frame` | `Frame` (Make another size) |
| `selection` | `selection` | `SquareDashed` |
| `monitor` | `monitor` | `Monitor` |
| `cursor` | `cursor` | `MousePointer2` |
| `blend` | `blend` | `Blend` |

### Elements in the editor

| Role | Solar Linear | Replaces |
|---|---|---|
| `text` | `text-field` | `Type` |
| `paragraph` | `paragraph` | `Text` |
| `pill` | `rectangle` | `RectangleHorizontal` |
| `rect` | `stop` | `Square` |
| `circle` | `circle` | `Circle` |
| `triangle` | Local `triangle` | `Triangle` |
| `sticker` | `sticker-square` | `Badge` |
| `smile` | `smile-circle` | `Smile` |

### Text and object controls

| Role | Solar Linear | Replaces |
|---|---|---|
| `align-left` | `text-align-left` | `AlignLeft` |
| `align-center` | `text-align-center` | `AlignCenter` |
| `align-right` | `text-align-right` | `AlignRight` |
| `align-top` | `align-top` | `AlignVerticalJustifyStart`, `AlignStartHorizontal` |
| `align-middle` | `align-vertical-center` | `AlignVerticalJustifyCenter`, `AlignCenterHorizontal` |
| `align-bottom` | `align-bottom` | `AlignVerticalJustifyEnd`, `AlignEndHorizontal` |
| `align-objects-left` | `align-left` | `AlignStartVertical` |
| `align-objects-center` | `align-horizontal-center` | `AlignCenterVertical` |
| `align-objects-right` | `align-right` | `AlignEndVertical` |
| `distribute-horizontal` | `align-horizontal-spacing` | `AlignHorizontalSpaceAround` |
| `distribute-vertical` | `align-vertical-spacing` | `AlignVerticalSpaceAround` |
| `case-upper` | Local `case-upper` | `CaseUpper` |
| `corner-radius` | Local `corner-radius` | `SquareRoundCorner` |
| `group` | Local `group` | `Group` |
| `ungroup` | Local `ungroup` | `Ungroup` |

### Categories

| Role | Solar Linear | Replaces |
|---|---|---|
| `users` | `users-group-rounded` | `Users` |
| `user` | `user` | `User` |
| `building` | `buildings` | `Building` |
| `megaphone` | `megaphone` | `Megaphone` |
| `calendar` | `calendar` | `Calendar` |
| `letter` | `letter` | `Mail` |
| `map-point` | `map-point` | `MapPin` |
| `card` | `card` | `CreditCard` |
| `plug` | `plug` | `Plug` |
| `book` | `book-minimalistic` | `Book` |
| `box` | `box` | `Box` |

## 4. Local glyphs

Solar has no glyph for these five, so `local.tsx` draws them on the Solar grid: a 24 viewBox, 1.5 stroke, round caps and joins, no fill, `currentColor`, with the same 2 unit margin Solar keeps around its outlines. Each is a path, never rotated primitives. Check them beside their Solar neighbours at 16 and 18 before the pull request.

| Role | Draw | Sits beside |
|---|---|---|
| `triangle` | An equilateral triangle with rounded corners (radius about 2), base on y 19.5 | `rect`, `circle`, `star` in the element palette |
| `case-upper` | Two capital letters, "A" and "B" as strokes, side by side, cap height 10 | The alignment controls in the type section |
| `corner-radius` | A rounded corner: a quarter arc of radius 8 from the top edge to the left edge, with short straight runs | The radius field in the inspector |
| `group` | Two overlapping rounded squares inside a dashed rounded frame | `ungroup` in the selection toolbar and layer menus |
| `ungroup` | The same two rounded squares without the frame, pulled apart by 2 | `group` |

## 5. In Figma

The library file holds 127 icons as `Icon/<role>` components on its Icons & logo page, each 18 by default (16 in compact controls) with the Solar vector on `icon/default` and a rendered stroke of about 1.1 (`stroke/icon`, the 24-grid 1.5 drawn at 16 and 18). Code keeps drawing at `strokeWidth` 1.5 on the 24 viewBox, which renders the same. Components carry icons through instance swap properties (`Icon`, `Leading icon`, `Type icon`), never a variant per icon and never a detached vector. Code carries more roles than the library (the flip controls, the categories); when a component needs one, it is added to the library first. On 2026-12-13 the library took 39 code roles its screens and dialogs use, drawn from the same Solar glyphs: `log-out`, `duplicate`, `unlink`, `restart`, `pin`, `print`, `swap`, `zoom-in`, `bring-to-front`, `send-to-back`, `grip`, `loader`, `images`, `image-off`, `spreadsheet`, `columns`, `rows`, `brush`, `ruler-pen`, `selection`, `paragraph`, `pill`, `triangle`, `smile`, `align-middle`, the three `align-objects-*`, both `distribute-*`, `case-upper`, `group`, `ungroup`, `building`, `megaphone`, `map-point`, `card`, `plug` and `box`. The area icons keep the code roles: `Icon/brand-templates`, `Icon/generate`, `Icon/creator` (the Create templates nav item), `Icon/brand-studio`, `Icon/insights`.

**Library roles not yet in `icons.json`.** The library draws 29 roles that code does not have (checked 2026-12-11). Phase L2 handles the ones a component uses: for each, it first looks for an `icons.json` role that does the same job and maps to it, and only otherwise adds the role with the Solar Linear glyph that matches its Figma drawing (read the vector through the Figma MCP server; J23, Q11). It lists every choice for CJ.

| Library role | Used in |
|---|---|
| `bolt` | Add panel |
| `carousel` | Option tile |
| `close-circle` | Alert, Pairing cell, Pairings grid |
| `database` | Studio section tile, Import source card |
| `graph-up` | Insights summary, Settings nav |
| `hashtag` | Add panel |
| `info` | Alert |
| `layers` | Menu, Selection toolbar |
| `paperclip` | Composer, Composer menu, Generate home |
| `reorder` | Form field row, Form panel |
| `ruler` | Add panel |
| `share` | Settings nav |
| `tag` | Add panel |

The other 16 (`add-circle`, `bell`, `bold`, `clock`, `command`, `crop`, `dropper`, `filter`, `maximize`, `phone`, `pipette`, `play`, `question`, `sort`, `text-square`, `unlock`) sit in the Icons frame but no component uses them yet. They stay out of code until a component does.
