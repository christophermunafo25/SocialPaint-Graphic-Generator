# Template schema

A template is **data, not code**: a background image plus an array of guarded
fields, rendered by the single `SchemaRenderer` component. No per-template JSX
exists anywhere. Source of truth: `src/lib/types.ts` (`TemplateSchema`,
`TemplateField`) ↔ `templates` / `template_fields` tables.

## TemplateSchema

| Field | Notes |
|---|---|
| `canvasWidth` / `canvasHeight` | Pixel size of the canvas. Chosen at creation — a `SIZE_CATALOG` preset (`src/lib/templates/platforms.ts`) or a custom size — and **every consumer reads from here** — renderer scale math, builder overlay, `toPng` export. New preset sizes = new catalogue entries, one file. |
| `backgroundUrl` | Storage URL of the uploaded/imported PNG. Converted to a data URL before render/export. |
| `fields` | Ordered `TemplateField[]`. **Array order is the member FORM order** (the sequence fields appear in the end-user's form — reordered by dragging in the builder's field list). Canvas paint order is the separate per-field `zIndex`. |
| `captionTemplate` | Merge string with `{field_key}` placeholders, e.g. `"{name} celebrated {years} years with us."`. Members see the merged result, can edit it, and copy it. Image fields have no caption value. A caption the model writes (auto build, and Generate's posts and new designs) carries no emoji, exclamation points or em dashes: each prompt asks for that, and `plainCaption` (`supabase/functions/_shared/captionCopy.ts`) holds it after the answer (CJ, 2026-11-16). |
| `backgroundColor` / `backgroundGradient` | Canvas base fill for blank-built templates: background image, then gradient, then color, then white. The gradient is the shared `TextGradient` shape (see **Gradients**). |
| `canvasEffects` | Optional `FieldEffect[]` on the whole canvas (migration 0048, `templates.canvas_effects`). `noise` paints over every field, as a Figma frame effect does; `innerShadow` insets the canvas edge; other types are ignored here. See **Effects**. |
| `layoutGroups` | Optional `LayoutGroup[]` (`templates.layout_groups`, migration 0020): elements that move together. See **Layout groups** below. Absent, every field paints at its own box. |
| `variants` | Optional `TemplateVariant[]` — the template's colourways, sharing these fields and this geometry. See **Variations** below. Absent or a single entry means single-variant: no picker, no filmstrip, the pre-feature path byte for byte. |
| `status` | `draft` \| `published`. Only published templates appear in the member portal. |

## TemplateField

Placement (canvas pixel space):

- `x`, `y`, `width`, `height` — the field box. `x/y` are the box's top-left,
  unless `anchor: "center"` (then they're the box center — for center-anchored
  text à la the original name banner).
- `rotation` — degrees about the box center.
- `zIndex` — canvas paint (layer) order, higher on top; controlled by the
  builder's "To front / To back". Deliberately decoupled from the fields
  array order (= form order). Never negative — layer moves renormalize all
  fields to 0..n-1 so nothing paints behind the background image.

Fixed elements:

- `static: true` + `staticValue` — the element exists on the graphic but is
  NOT member-editable: no form entry, no required check, no tag chip. The
  admin fixes the content (`staticValue` = the text, or an image URL uploaded
  from the inspector). Full canvas editing, styling, z-order, and clipboard
  behavior still apply. A leftover `{tag}` referencing a fixed text element
  merges to its `staticValue`. `select` fields can't be static.
- Text has one copy, and the builder's Team fills in switch (`fixedPatch` in
  `src/app/components/builder/fieldOps.ts`, shared with the bulk toggle)
  carries all of it across: turning the switch off makes the `placeholder`
  the `staticValue`, and turning it on makes the `staticValue` the
  `placeholder`. The canvas shows the same words either way and never falls
  back to the label. A joined line's copy is its entries' placeholders,
  joined; it becomes one value, because a fixed field gives up its entries.
  An import that opens a layer to members
  (`makeMemberField` in `supabase/functions/_shared/frameIntent.ts`) follows
  the same rule, so the designer's whole copy is the placeholder.

Types:

- `text` / `multiline` — single/multi-line text.
- `image` — member uploads a photo; cropped to `aspectRatio` (falls back to
  the box's own ratio); `objectFit` cover/contain; `cornerRadius`
  (`{tl, tr, br, bl}` px, uniform = all equal via the builder's link toggle)
  renders identically in the builder, member preview, and PNG export because
  all three go through `SchemaRenderer`.
- `select` — fixed `options` list.
- `shape` — decorative design element (`shape`: rect | ellipse | triangle |
  star; a "Line" is a thin rect). Fill reuses the text pipeline (`colorHex` /
  `textGradient`); rects honor `cornerRadius`; non-rects
  render as inline SVG so gradients survive the PNG export. Always
  `static: true` — shapes never appear in the member form. A rect's side under
  4px can hold a fraction, and it paints: a line of 1.5 draws and exports at
  1.5px, and the builder and a resize keep two decimals of it
  (`src/lib/render/thinRect.ts`). The fill of a thicker one paints on whole px,
  and so does a thin one's under grain, an inner shadow or an outline. The
  star is Figma's: its tips lie on the ellipse that fills the box, so only the
  top one touches an edge.

Brand binding (the rules engine — OPTIONAL, an opt-in reuse convenience;
admins style fields freely and directly by default):

- `typeStyleKey` — binds the field to a named brand type style ("role") from
  the brand kit. Every property the style defines (font, weight, case, color,
  letter spacing, line height, fixed size, max length, auto-fit) overrides the
  field-level values below and is locked: the builder disables those controls
  and shows the rule sentences; changing the style in Brand Studio restyles
  every bound field across every template. Properties the style leaves
  undefined stay field-editable. Resolution lives in
  `src/lib/brand/resolveStyle.ts`.

Locked styling (member can NEVER change these — used when no type style
defines the property):

- `fontFamily`, `fontSizePx`, `align`, `verticalAlign` (top/middle/bottom
  placement within the box, default middle), `uppercase`, `letterSpacingPx`,
  `lineHeight`.
- `colorHex` — any exact color via the full picker (brand colors copy their
  hex here at pick time; there is no field-level palette binding, only a
  bound type style's `colorKey` stays live); `textGradient` — an optional
  text-fill gradient (angle + stops). Precedence: type style → colorHex;
  gradient wins over solid when set. `fontWeight` is a free 100–900 value.
- `fontStyle` (`italic`) and `fontStretch` — the rest of the face, normal
  when absent. A width is a CSS keyword (`condensed`) or a percentage of the
  normal width (`82.25%`; CJ, 2026-12-30), which is how an import stores a
  width Figma drew that the font has no name for. A Google font is drawn at any
  percentage from its narrowest (`src/lib/render/googleWidths.ts`) to normal,
  and one with no width axis at its normal width.

Shape, plate and mask (migrations 0034 to 0036):

- `strokeColor` + `strokeWidthPx` — an outline: a shape's, or the one on the
  plate behind a text field. `#RRGGBB` or `#RRGGBBAA`, the last two digits its
  opacity; px, at least 1, and 1 when only the color is set. A fraction paints:
  1.5 draws and exports at 1.5px, not 1px, and the builder and a resize keep
  two decimals. With no fill in it, one with a fraction is painted exactly
  where it is; the browser starts any other box on the nearest whole px. On
  text it needs a `plateColor` and paints nothing without one, so taking the
  plate away takes the outline with it. It follows the plate's corners, and it
  takes no room: the box, the text in it and the gaps of a stack are the same
  with an outline and without.
- `strokeAlign` — where that outline sits (migration 0048): `inside`
  (default, the painted size never exceeds the box), `center` or `outside`
  (painted beyond the box without moving it, the radius growing with it).
- `plateColor` + `platePaddingX` / `platePaddingY` — text fields only: a
  plate behind the text, sized to the rendered text plus padding and sharing
  the field's `cornerRadius` (unset radius renders a pill). `#RRGGBB` or
  `#RRGGBBAA`: `#FFFFFF14` is a faint white plate, and an opacity of `00`
  paints no fill and leaves the outline. Absent, the text has no plate.
- `maskUrl` — image fields only: an alpha mask image stretched over the
  field's box.
- `imageRect` — image fields only (brand-system Phase 4, migration 0050):
  `{ x, y, width, height }` as fractions of the box, where the image sits
  inside it. The image is fitted into that rect with `objectFit` (cover by
  default) and clipped by the box, its corners and its mask; a member's
  replacement photo lands in the same rect. Fractions, so a resize keeps the
  crop. Absent, the rect is the box. Structural: a colourway never moves it.

Blend mode and constraints (component library J44, migration 0054):

- `blendMode` — how the element mixes with what is under it: `darken`,
  `multiply`, `lighten`, `screen` or `overlay`. Absent is Normal. Painted as
  CSS `mix-blend-mode` on the field's positioned box, so it mixes with every
  layer below it on the canvas (the canvas isolates itself). A colourway may
  set its own.
- `constraints` — `{ horizontal?, vertical? }`, Figma's set: horizontal
  `left`, `right`, `leftRight`, `center` or `scale`; vertical `top`,
  `bottom`, `topBottom`, `center` or `scale`. Read by `reflowTemplate`
  ("Create a version for another platform") when the aspect changes: an edge
  constraint keeps that margin (scaled, as the reflow scales everything), a
  centre keeps its fraction, `leftRight` / `topBottom` stretch between both
  margins and `scale` moves and sizes by the axis's own factor. An absent axis
  keeps the guess from which third of the canvas the element sits in. An
  aspect-locked image keeps its proportions and sits in the middle of the
  stretched span; stack children ignore constraints (the stack places them).
  Structural: a colourway never changes it. A same-aspect resize scales
  everything uniformly, where every constraint gives the same answer.
  Not yet read from Figma imports.

Figma import (brand-system Phase 4) maps onto these properties: Figma's DROP_SHADOW, INNER_SHADOW, LAYER_BLUR and MONOTONE NOISE land in `effects` (the frame's own in `canvasEffects`); a stroke keeps `strokeAlign` and its alpha; a box around one text lands as that text with a plate, the box's opacity and outline included, where that keeps its size (an outlined box has to hug its width, a filled one has to hug its width or come out at the size Figma drew: `pillContainer` in `supabase/functions/_shared/extract.ts`), and as a shape and its text where it doesn't (an outline with no fill stays with the background); a LINE lands as a thin rect on the side of its path that Figma paints, with no turn when it is level or upright, and an outline with no fill keeps the box, corners and weight Figma drew, both to two decimals (one that lands apart from its fill keeps to the edge of that fill, which is on whole px unless it is a photo); GRADIENT_RADIAL lands as `kind: "radial"`; GRADIENT_LINEAR lands with its stops moved to where Figma's line, which can start and end anywhere, lies on the renderer's edge-to-edge one, and cut at an edge it runs past with the color it has there (`movedGradient` in `src/lib/figma/linearGradient.ts`, twin in `_shared`; one that already runs from edge to edge keeps its stops); vector artwork lands as an `icon` field with `vector`; a masked or cropped photo lands with `imageRect`. A polygon with three sharp corners and a solid fill lands as a `triangle` the size of its outline, and a star with five sharp points and Figma's default depth as a `star`, unless it is mirrored and has a gradient. Both are read off the outline, because Figma sends no corner count (`polygonOf`). Anything else keeps a Figma render. A layer pasted alone that no field can hold lands as that render too. A rectangle, a frame or a group is the exception: it lands as a shape for each fill and border, an image for a photo fill, and a render of each layer in it, but only where those pieces look the same as one render of the whole (`decomposeUnclaimed` in `supabase/functions/_shared/figmaLayers.ts`).

An imported field's `rotation` is how far its layer is turned on the page: its own turn plus that of every frame and group around it, up to and including the imported frame or pasted layer (`transformOf` in `supabase/functions/_shared/extract.ts`). A layer pasted out of a turned frame comes without that frame, so it lands upright, as large as the box around it. Figma's REST API gives a layer's `relativeTransform` in the node directly around it, and a group counts as one, though Figma's plugin API skips groups. A turned layer lands at its own `size` with `anchor: "center"`, except a LINE that is level or upright on the page, which lands with no `rotation`. In a turned frame a layer's shadows keep the way they fall on the page. What only a Figma render can show lands there as that render, with no `rotation`, because the render is turned already. The import sets no flip. In a turned frame a mirrored layer's rounded corners, gradient and paths change sides instead (`mirrorIn` and `withMirror`). Its words stay the right way up, and `align` or `verticalAlign` changes so that they sit at the same end of their box as in Figma. A photo with layers on it lands unmirrored, and the import says so. A row or column that isn't level on the page keeps fixed positions.

Import intent (Phase 1, `docs/import-intent/PHASE-1.md`) adds no property. It decides what an imported field starts as, from the frame itself:

- **Keys in a layer's name** (`role · kind · key=value`): `edit` sets `static`, `max` sets `maxLength`, `fit` sets `objectFit`, `align` sets `align`, and the role gives the label.
- **The auto layout around a layer:** a hug-width pill's `align` is the edge its row holds, its `platePaddingY` comes from its container's height, and a member text box takes the height its fixed-height parent leaves it.
- **One model pass** for what the names leave open: `label`, `fieldKey`, `static` on unkeyed layers, `type: "select"` with `options` on a member's single line, `placeholder` where the layer has no copy of its own, and `typeStyleKey` only when the layer is drawn in that style exactly (limit included). It never sets geometry, color or a limit.
- **A keyed logo** (`variant=primary` with a `surface`) lands as an `image` with the kit's primary logo for that surface as its `staticValue`, `objectFit: "contain"`.
- **In the browser, as the import lands:** text in a Google font its designer narrowed takes the width it was drawn at as its `fontStretch`, found by setting the words beside Figma's drawing, because Figma's API doesn't send it (`src/lib/figma/drawnWidth.ts`); `maxLength` is measured from real glyphs at the field's shrink floor, or at three quarters of its set size when it has none (a pill never shrinks, so its limit is the most of its own copy that fits the room it has to grow into, `src/lib/render/plateRoom.ts`), and text on a cap-trimmed layer is re-placed from the loaded face's metrics (`src/lib/figma/importPrepare.ts`).

Auto layout (Phase 2, `docs/design/auto-layout/PROMPT.md`) adds no property either. An auto layout row or column that paints nothing and holds two or more layers that each land as one field lands as a `LayoutGroup` in mode `"stack"` in `layoutGroups`, with Figma's direction, gap, cross alignment, growth edge and frame settings (`wrap`, `lineGap`, `mainSize`, `hugCross`, `padding`, `clip`, and `fill` for a nested stack), kept only where the browser finds it moves nothing. Where text paints taller than Figma's box the numbers are fitted to it, and where no fit holds still a plain stack may (`docs/design/auto-layout/PANEL.md`). Auto width and auto height text in such a stack lands with `textSizing: "free"`. Every other frame lands as fixed positions, exactly as before. The import result carries the proposals as `suggestedGroups` (template) or `groups` (a pasted layer), children by Figma node id, with the box Figma drew as `frame`, which also says how thick its lines are where it wraps (`ImportedLayoutGroup` in `src/lib/types.ts`); they are never stored in that form.

Joined lines from Figma (2026-12-17, `supabase/functions/_shared/joinedLineImport.ts`) set `entries` and `joiner` and nothing else. A row of text lands as one `text` field when:

- **The row** is a horizontal auto layout that paints nothing, is upright, opaque and not space between, and places nothing by hand. Any such row inside it is read through, like a title and its comma.
- **Every layer** is one-line auto width text styled in one run, with no space at either end, neither turned nor mirrored, inside the row's content box, in one look and on one line.
- **The copy reads as a line:** two or more parts (text with a letter or digit), separators (text without one) never first, last or doubled, gaps of 1px or less reading as nothing and up to 60% of the font size as one space, and every join reading the same. That string is the `joiner`, up to five characters, left absent when it is ", ".

The field takes the row's name as its label and key, and a row still named as Figma named it ("Frame 427") is named for its entries ("Title and Organization"). It spans the row's content box and sits on its first part's line, with that part's cap trim. It aligns as the row packs its copy or, for a row as wide as its copy, to the edge its parent grows it from. Each part becomes an entry named for its layer (a keyed name gives its role), keyed from that name, with its copy as the placeholder. The line lands fixed like every import, painting the copy as designed. Keys in the row's name apply to the line, and a part whose name sets any key keeps its row importing as layers. The frame itself never reads as a line, but a pasted row does, and claims every layer under it. The model pass may rename the entries, all of them in order or none, each name (1 to 60 characters) and key checked (`renameLineEntries` and `joinedLineProblems` in `supabase/functions/_shared/autobuildValidate.ts`). In the browser an entry key the draft already holds takes a fresh one from the entry's name, and the caption's tags follow (`landedEntries` and `landedCaption` in `src/lib/figma/importLanding.ts`).

The fields array is the form's order, and `zIndex` keeps the frame's paint order.

Gradients: `textGradient` (and `backgroundGradient` on the canvas) is
`{ angle, stops[{ position 0..1, color }], kind?, center?, radius? }`.
Absent `kind` is linear along `angle`, from one edge of the box to the
other. A box and text turn that line in px, as CSS does. An ellipse, a
triangle, a star and an icon turn it in the box's own units, one unit long
at any angle, so on a box that isn't square the same angle and stops look
different there. A stop draws to a hundredth of a percent. `kind: "radial"`
ignores the angle and spreads from `center` (fractions of the box, default
0.5, 0.5) out to `radius` (fractions of the box's width and height, default
0.5, 0.5). No column is needed: the shape lives in the existing jsonb. On
text the box is the text's own, and letters that hang past it (tails and
accents on a tight line) are painted whole, in a gradient and in grain.

Effects (`effects`, migration 0048, `template_fields.effects`): depth,
painted in list order (Figma's order, bottom to top). Effects never change
layout; stacks still space by the box. Colors are `#RRGGBBAA`, lengths canvas
px. A malformed entry is skipped at render time (`src/lib/render/effects.ts`).

- `dropShadow` `{ x, y, blur, spread?, color }` — a glow is a drop shadow at
  0, 0 in a brand color. Painted as a CSS `drop-shadow()` filter on every
  field type, following the painted alpha (a rect's corners, a shape, the
  glyphs and plate, a masked photo's shape). `blur` is a blur radius, the
  number Figma shows and `box-shadow` takes. The filter takes half of it, so
  a stored 40 is written as 20px and fades out about 40px from the edge.
  `spread` is stored but not painted: filters have no spread, and
  `box-shadow`, which has one, is misplaced by WebKit when html-to-image
  exports through an SVG foreignObject.
- `innerShadow` `{ x, y, blur, spread?, color }` — rect shapes, images and
  the canvas only; ignored elsewhere. Painted as a frame inside the box's
  clip (a ring of the color around a hole the size of the box, moved by the
  offset and shrunk by the spread), blurred by half of `blur` as above. On a
  masked photo it follows the photo's box under the mask, not the mask's own
  edge.
- `layerBlur` `{ radius }` — blurs the element (CSS `blur()` at half the
  radius, as Figma exports it).
- `noise` `{ color, size, density, seed? }` — Figma's monotone grain: grains
  of `color` (its alpha is the strongest grain) covering `density` (0..1),
  each `size` px. Seeded, so every export of a template paints the same
  grain. Grain finer than 1 px is fainter on the same tone, as Figma exports
  it, because each px shows a mix of grains: 0.5 px is half as strong as
  1 px. A size under 0.5 paints as 0.5, and resizing a template down can
  store one. Every browser's export is about as crisp as the others, at every
  size and on every field type and the canvas (`src/lib/render/noise.ts`).
  The exception is fine grain on a field turned at an angle other than a
  quarter or a half turn. It is still a little soft on a shape or an icon in
  every browser, and on a large box, photo or text in Safari's export.

On an image the shadow and the blur are a filter on a wrapper around the box
that clips the photo, so they follow the mask's shape. That box is its own
stacking context: Safari before 26 draws a cropped photo whole under such a
filter otherwise. For the same reason a field's inner shadow overlay is a
stacking context when it holds a frame with no blur. And along an axis where
no offset moves a blurred inner shadow's hole and no spread shrinks it, the
hole's edges sit 0.02 px inside the box: Safari before 26 does not paint a
blurred ring whose hole contains everything it was asked to paint
(`test/fidelity/README.md`).

In the builder (brand-system Phase 2) every field has an Effects section and
the empty-selection rail has one for the canvas (grain and inner shadow).
Rows list the effects in paint order and drag to reorder. What the builder
writes goes through `normalizeEffects` (`src/app/components/builder/effectOps.ts`):
offsets within ±500, blur 0 to 200, spread ±200, grain size 0.5 to 16 and
coverage 0 to 1; kinds the target can't paint (an inner shadow on text or an
ellipse) are dropped, and an empty list is stored as no key. The stroke row's
Position control writes `strokeAlign` (Inside writes nothing). Colourways stay
optional: these controls always edit the template, and a template with
colourways can change a look's effects or stroke and plate colors on the
"This variation" tab, each with "Use base" to drop the change. The edit canvas
clips a field only where the export does (a photo to its box and corners, a
child of a stack that clips its content to that frame), so a shadow, a
stroke, or a letter hanging below a tight line paints whole. It paints the
canvas's inner shadow over the background and its grain over the fields, as
the export does; the grain also lies lightly over a selected element's own
handles, and the multi-selection box sits above it. A shadow or stroke cut
off at the canvas edge raises one non-blocking builder warning.

Icons (brand-system Phase 3, migration 0049):

- `type: "icon"` — a static, design-only field that draws vector artwork.
  Like a shape it is never member input and never required.
- `vector` `{ viewBox: [minX, minY, w, h], paths, stroke?, source? }` — the
  artwork, fitted inside the box with its aspect ratio kept (contain,
  centred). Each path is `{ d, paint?: "fill" | "stroke", fillRule?,
  colorHex? }`; a stroke path uses `stroke` `{ width, cap?, join? }`, whose
  width is in viewBox units, so the line scales with the icon. A path's own
  `colorHex` wins (multi-color art such as a logo); every other path paints
  in the field's `colorHex` or `textGradient`, and a gradient runs across
  the whole icon. `source` `{ set: "lucide", name }` records where the art
  came from so the builder can swap it or change its weight. The renderer
  reads it through `readVector` (`src/lib/render/vector.ts`), which drops
  path data outside the SVG path grammar.
- Icons take drop shadows, glows, layer blur and grain, but not inner
  shadows. `vector` is structural; a colourway can change the color,
  gradient, opacity, effects and visibility.
- In the builder the Icon tile opens a searchable picker of Lucide icons
  (loaded only when it opens). A new icon is 64 × 64 in the brand's text
  color with a weight of 2. The inspector shows the icon with Change, its
  Weight (0.5 to 4, line icons only), and Color in place of Fill; changing
  the icon keeps the size, color and weight.

Guardrails:

- `maxLength` — hard char limit enforced by the input. An import measures it at the field's shrink floor (three quarters of the set size when the field has none), and a designer's keyed `max` wins when it is lower.
- `textSizing` — how text responds to its content, always measured against
  real glyphs (`src/lib/render/autoFit.ts`):
  - `free` (or absent): the font size is fixed and the box grows taller as
    lines wrap.
  - `shrink`: the box is exactly as drawn; the font shrinks from the set size
    until the text fits, never below its floor. The set size also counts as
    fitting when the text is under a pixel too tall, or a single line under a
    pixel too wide: most boxes are whole pixels and lines of text are not.
  - `fill`: the box is exactly as drawn; the font is the largest size that
    fits, growing up from its floor.
- `minFontScale` — the floor for `shrink` and `fill`, as a fraction of the
  set size (0.25 to 1; the builder's "Min text" shows it as a percentage).
  New fields and imports set none (CJ, 2026-10-04), so their text shrinks to
  the 18px default. It wins over `minFontSizePx`.
- `minFontSizePx` — the older absolute floor in px. Templates saved before
  `minFontScale` keep it and render exactly as before; with neither set the
  floor is 18px. Both are read through `minFontSizeFor` only.
- `aspectRatio` — enforced by the crop dialog for image fields.
- `optional` — the admin marked this member field optional (text, multiline,
  select or image). An optional field never blocks download, and when it is
  empty it is left off the graphic wherever a member works: the fill page,
  public links, bulk fill and the chats (`src/lib/render/emptyFields.ts`).
  Inside a layout group the stack closes up around it. The builder and
  gallery thumbnails keep painting its placeholder. Turning Fixed on clears
  it. In the caption an empty optional tag merges to nothing.
- Requiredness is derived, never stored: a non-fixed field is required
  unless it is `optional`; shapes and icons never are (`isRequiredField` in
  `src/lib/templates/fieldRules.ts`, mirrored for the Edge Functions).
- `required` — legacy column, never read. It stays in the table so old rows
  load; nothing sets it.
- `placeholder` — ghost text in the form and on the canvas preview.

Joined lines (migration 0055, CJ 2026-12-16):

- `entries` — `{ key, label, placeholder?, optional? }[]`. Two or more on a
  text or multiline field that is not fixed make it a joined line: the
  member fills each entry in its own input, and the graphic paints the
  entries that hold text, in order, as one text with one fit. An empty
  entry drops out with its joiner, so "Founder" alone never trails a
  comma. Fewer than two entries, or a fixed field, keeps the field a single
  value. The logic lives in `src/lib/templates/joinedLine.ts`, mirrored
  byte for byte in `supabase/functions/_shared/joinedLine.ts`.
  - Values: each entry's value is stored under its `key`, never under the
    line's `fieldKey`. Entry keys share the field-key namespace (they are
    caption tags too), so `suggestFieldKey` and `keyTaken` count them, and
    copies get fresh ones.
  - Placeholder: the entries' placeholders (or labels) joined. The field's
    own `placeholder` is unused while it has entries.
  - Requiredness: required unless the field is `optional` or every entry
    is; it then asks for each entry not marked optional. An entry of
    spaces alone counts as empty (`filledIn`).
  - `maxLength` holds the joined text, joiners included, and the entries
    share it. No entry's input takes more than the line's limit, and every
    form checks the entries together (`lineLimitErrors`): past the limit,
    the last entry holding text says "Title and Organization are 52
    characters together and the limit is 40." and Download waits. Bulk
    fill words it the same way. The template chat's interview refuses an
    answer that takes the line past it and says how much room is left.
    Generate's server refuses member details past it, keeps the member's
    entries as typed, and holds the model's to the room they leave,
    dropping them when there is none.
  - Caption: `{fieldKey}` merges to the joined line, and each entry's
    `{key}` to that entry alone.
  - Forms, bulk fill, the chats and Generate see the entries as single-line
    text fields (`withEntryFields` in `src/lib/templates/entryFields.ts`;
    `candidateFromRows` on the server), so everything that asks for a value
    asks for each entry.
  - Import: a Figma row of text that reads as one line lands as one, fixed
    (see "Joined lines from Figma" above).
- `joiner` — what joins the entries. Absent is `", "`. The builder offers
  comma, middle dot, bar, slash and space.

Identity:

- `fieldKey` — stable human slug (`team_name`) used by caption merge tags.
  Unique per template; derived from the label (never an auto index), so a
  field named "Employee name" tags as `{employee_name}`. Renaming a field
  re-derives the key AND rewrites existing tags inside `captionTemplate`
  (`retagCaption` in `src/lib/caption.ts`). Copy/paste/duplicate always mints
  a fresh unique key. Field rows are replaced wholesale on each builder save,
  and `fieldKey` is what keeps captions valid across edits.

## Layout groups

A `LayoutGroup` names its members in `children`: a field's `fieldKey`, or
`group:<id>` for a nested group. Array order is the stack order, separate
from the form order and from `zIndex`. A field sits in one group at most.

- `mode: "free"` is a plain group. Its members keep their own boxes, and
  its frame is computed from them.
- `mode: "stack"`, or absent, is auto layout, placed by `computeLayout`
  (`src/lib/render/layout.ts`), the one layout pass every surface paints
  through. `direction` and `gap` set the main axis and the space along it.
  `anchor` is the point on the main axis that holds still as content grows
  (its start, center or end), and the stored `y` (vertical) or `x`
  (horizontal) is that point. `align` places children across, and the
  other coordinate and `crossSize` are the frame's start and length across.
  `shrinkToFit` shrinks text children toward their minimum sizes until the
  stack fits the canvas, or with `mainSize` its frame less padding, where
  that is shorter.

The Auto layout panel (2026-12-17, `docs/design/auto-layout/PANEL.md`) adds
seven optional keys for stacks. Absent, a stack paints exactly as before,
and a plain group has none of them.

- `mainSize`: a fixed length along the main axis (Fixed). The anchor is a
  point on that frame, and the content sits at it inside the frame. Absent,
  the main axis hugs its content.
- `hugCross`: the cross axis hugs its widest child, or its lines, plus
  padding (Hug). A top-level frame sits at the `align` point of its
  `crossSize` box, so turning it on or off moves no child.
- `padding`: `{ top, right, bottom, left }`, inside the frame.
- `wrap` and `lineGap`: children run onto a new line when the next would
  pass `mainSize` less padding, and lines sit `lineGap` apart (absent,
  `gap`). A child aligns in its line, and the block of lines in the frame.
  `shrinkToFit` is off while a stack wraps.
- `clip`: children paint only inside the frame. Each gets a clip box, every
  clipping frame around it intersected (`clipRects`), and `SchemaRenderer`
  draws it through a `clip-path` from that box (`src/lib/render/clip.ts`),
  shadows and strokes included.
- `fill`: the children, named as in `children`, whose length across this
  stack follows its inner width or height (Fill). Authoring only: the
  builder writes those lengths onto the children whenever the stack changes
  (`syncFills`, `src/lib/templates/stackSizing.ts`), and the renderer never
  reads the list. Only nested stacks take Fill so far.

A stack's frame (`groupRects`) is builder chrome and a measure, never
painted. It overflows when it leaves the canvas, except that along a fixed
length only the content counts, since the frame itself paints nothing. With
a fixed length or wrap, content past the canvas counts too unless the stack
clips it.
`rescaleTemplate` and `reflowTemplate` scale the frame's lengths with the
canvas (`scaleStackFrame`).

## Variations

A variation is an **appearance override layer**, never a copy of the
template. One field array, N override maps (`templates.variants`, one jsonb
blob, migration 0031). Because the field identity is shared, a filler's
entered values survive switching looks: they fill the form once and can
export it in every colourway.

`TemplateVariant`: `id` (client-minted, persisted verbatim), `name`,
`isDefault` (exactly one — what an old link, a bulk row with no look column,
or a pin to a deleted variation renders), canvas overrides
(`backgroundColor` / `backgroundGradient`, replaced as a pair when either is
set; `backgroundUrl`), and `overrides: Record<fieldKey, VariantFieldOverride>`.

`VariantFieldOverride` is a **closed** set and the whitelist is the product:
`colorHex`, `textGradient`, `typeStyleKey`, `opacity`, `blendMode`,
`plateColor`, `strokeColor`, `effects` (the field's whole list, replaced as a unit),
`staticValue` (fixed elements only), `hidden`. A variation may also replace
the canvas's `canvasEffects`. Everything else on a field — position, size,
rotation, z, font, size, tracking, alignment, guardrails, type, identity,
layout groups — is shared and cannot diverge. `plateColor` and `strokeColor`
carry their own opacity, so a variation can fade a pill's plate or outline, or
drop the outline at 0%. An outline's width and position are shared, and a
variation can't put one on a pill whose template has none. `src/lib/templates/variants.ts`
proves that at compile time and ignores any other key found in stored JSON.
If two looks need different geometry, that is a different template.

Overrides are keyed by `fieldKey` for the same reason layout groups are:
field rows are re-minted on every save. Renaming a field re-keys every
variation's overrides (`retagVariants`) beside the caption tags; deleting one
prunes them (`pruneVariants`); adding one creates no override anywhere — the
builder's Form list says "not styled in N" rather than guessing.

Rendering has exactly one insertion point: `SchemaRenderer` takes an optional
`variantId`, merges the schema once (`applyVariantToSchema`), and everything
downstream — `resolveFieldStyle`, `autoFit`, the layout pass, `exportPng` —
runs on the merged schema unaware. The builder paints the selected frame
through the same merge; the filmstrip above the canvas is every variation
rendering the same draft, which is why moving an element moves it in every
frame at once.

## Rendering contract

Brand enforcement: when the kit's `allowOffPalette` is false, every colour a
field paints (`colorHex`, `textGradient` stops, `strokeColor`, `plateColor`,
an icon's per-path `colorHex`) and the canvas's `backgroundColor` and
`backgroundGradient` render as the nearest palette colour, keeping any alpha
(brand-system Phase 5). Colours the brand system derives for the kit pass
untouched. The schema itself is never rewritten.

`SchemaRenderer` renders any schema into a live-scaled canvas
(`scale = min(containerW/canvasW, containerH/canvasH, 1)`), places each field
absolutely in canvas space, and exposes `exportPng()` (dimensions from the
schema). It records `open` on mount and `download` after successful export —
the single instrumentation point for the usage dashboard. Builder previews
pass `instrument={false}`.
