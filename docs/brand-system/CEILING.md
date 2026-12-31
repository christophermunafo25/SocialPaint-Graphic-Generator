# The ceiling today

Written by brand-system Phase 0 on 2026-10-25, against `main` at 4094a0b (PR 169) plus the Phase 0 branch. It measures what the renderer and the Figma importer can express today for two real designs, with numbers from the fidelity harness (`node scripts/fidelity/fidelity.mjs run`). Changed share is the percentage of pixels where any channel differs from the Figma golden by more than 6. Baselines are the numbers below, approved by CJ on 2026-10-25.

Support levels: **live** means a field property draws it, **workaround** means an admin can approximate it with today's fields, and **missing** means it can't be drawn.

## Since import intent

Import intent, Phase 1 (2026-11-15) made the Figma importer read how a frame is made before it builds anything (`docs/import-intent/PHASE-1.md`): the keys a designer writes into layer names (`role · kind · key=value`), the auto layout around each element, and one model pass for what the names leave open. Import from Figma, auto build with a Figma link and a pasted layer now run one pipeline (`supabase/functions/_shared/figmaImportRun.ts`) and land the same result, with the member form filled in. No property was added: everything lands in fields as they already were, and every fixture recorded before is unchanged.

| Fixture                 | Chromium (exact / blurred) | Firefox     | WebKit      |
| ----------------------- | -------------------------- | ----------- | ----------- |
| `portrait-plate-import` | 0.72 / 0.69                | 0.87 / 1.46 | 0.86 / 1.78 |

These are the fixture's baseline, approved by CJ on 2026-11-16. They include pull request 184, which requests the optical size axis for the Google families that have one, so the Newsreader headline is drawn in the display cut Figma draws; before it the fixture measured 2.23, 2.25 and 2.27. What is left: the golden's first row is a darker band from Figma's export (about 0.07 points in every engine), the headline is about 0.3% lighter than Figma's with one-pixel differences in line placement between engines, and the browsers measure the call to action's label about 2px narrower than Figma, so the pill ends 2px short.

What an import now carries:

- **What members fill in.** A layer keyed `edit=member` lands as a member field by the rules the builder's Fixed switch follows: text gives up its fixed copy, keeps it as the sample and shrinks to stay in its box, and an image keeps its artwork, crop and mask as the sample. `max` becomes the character limit, `fit` the image fit and `align` the text alignment. A mask group reads the keys of the photo inside it. A pill reads its role from its container and its member keys from its text.
- **Labels from roles.** `photo-fill` reads "Photo", and a role used several times is numbered in reading order. The text of a filled box that lands in two reads from the box's corner, so a row of boxes and pills keeps its order. Where the two carry the same role, it names the text, and the box is its plate ("Call to action" and "Call to action plate").
- **Growth anchors.** A hug-width pill holds the edge its row holds, so a longer call to action grows away from the headline's left edge instead of off it. A two-child space-between row lands as fixed positions with those anchors, not as a stack. Its measured limit stops it a padding short of its neighbour, and a centred pill may grow both ways to the margin the frame's other text and images keep.
- **A pill at its designed height.** Its vertical padding comes from the container's height, so a cap-trimmed label no longer makes the pill taller than it was drawn. Since 2026-12-29 a filled box that a pill would draw at another size lands as a box and its text instead (`docs/design/auto-layout/PANEL.md`).
- **Member text takes its band.** Inside a fixed-height auto layout parent, a member text box takes the height the layout leaves it, anchored as drawn, so `shrink` has the room the design gives it.
- **Cap trim from the face's own metrics.** When the import lands in the browser, text on a cap-trimmed layer is re-placed from the loaded face's ascent and descent and the cap height Figma trimmed to (`src/lib/figma/importPrepare.ts`). The fixture's Newsreader headline moves 8.6 px. A face whose rise above its capitals equals its descent, as Inter's does, stays where it was.
- **A narrowed font's width** (2026-12-30). A designer can turn a variable font's width axis down, and Figma's API doesn't say so, so that text came in 7 to 28% wider than drawn. The browser now looks for the width at which it sets the same words as wide as Figma drew them (`src/lib/figma/drawnWidth.ts`) and stores it as the field's `fontStretch`, to a quarter of a percent. Four files with 489 graphics hold 508 narrowed texts. The 116 that hug their words land within 1% of Figma's width in every engine, where none did, and of the 392 with a set width one breaks its lines elsewhere, where 219 did. Text at its normal width is left alone: none of 3,893 wrapped texts made up over the 92 families below, each on its own, came in narrowed in any engine. Those are every Google family whose width axis goes below normal (`src/lib/render/googleWidths.ts`) but Google Sans Flex, which Figma and the app draw apart at its normal width already.
- **Measured limits.** Each member text field's `maxLength` is measured in the browser from the designer's own copy at the field's shrink floor, inside `lines` when the layer names them. A field with no floor of its own shrinks to the 18px default, so its limit is measured at three quarters of its set size instead; the field still shrinks as far as before. A pill hugs its copy at its designed size, so its limit is the most of its own copy that fits the room the measurement gives it (`plateRoom`): to the next element in its way or the margin it keeps, the same room bulk fill, Edit details and Publish hold a value to. A keyed `max` that is lower wins, and one that can't fit is lowered. Canva and image imports are measured the same way, in place of the estimate of 0.55 of the font size per character.
- **The model pass.** One forced tool call per import, in `template-autobuild`, validated before use: labels, Fixed on unkeyed layers, a select, a type style only when the layer is drawn in it exactly, and the template's name, description, category, tags and caption. It never moves, resizes or recolors anything, and a declared `edit` or `max` is never overturned. If the call fails, times out, is declined or is cut off, the import lands on its keys.
- **The kit's logo.** A logo keyed `variant=primary` with a `surface` takes the kit's primary logo for that surface, contained in the Figma logo's box. A logo drawn as vectors becomes a picture of the kit's.
- **Form order apart from paint order.** The fields array is the order the form reads in; paint order stays the frame's, in `zIndex`.

- **Auto layout as stacks** (auto layout, Phase 2, 2026-12-16). An unpainted auto layout row or column whose layers each land as one field imports as a stack that pushes its neighbours as copy grows, with auto width and auto height text in it Free, and its pills' limits measured together in it. The browser keeps a stack only when it moves nothing. None of the five trees saved by then held such a frame (the composer's candidates hold backdrops whose labels lift on their own, or a fixed-width wrapper), so no fixture moved. `joined-line-import`'s tree holds one, its column, and the trees the `auto-layout-person` imports replay hold two, the column and the name row in it. Since 2026-12-28 the stack keeps its frame's settings too: wrapping, the space between lines, a fixed length, hug, padding, clip content and fill for a nested stack. Since 2026-12-29 an outlined pill is one field, a see-through fill included, so a row of them is a stack as well. Space between, frames that paint, children that fill along the stack and rotation stay fixed positions.

What it took to publish, counted as edits (Fixed the wrong way round on a field, a member field still carrying its layer's default name, or a caption to write) by `scripts/import-intent/eval.mjs` without the model pass:

| Frames                                    | Before, at least | Keyed | Renamed to Figma's defaults |
| ----------------------------------------- | ---------------- | ----- | --------------------------- |
| 28 keyed frames from one client's library | 401              | 28    | 290                         |
| Feature Highlight and the GTM composer    | 14               | n/a   | 12                          |

A keyed frame needs one edit without the model: its caption. "Before" is a floor: Fixed off, a label and any limit per member field, then a name and a caption, with the repairs to a pill's height and anchor left out.

What is still approximated or open:

- **The model pass is unmeasured.** The eval's model half was not run (CJ, 2026-11-15). Edits on unkeyed frames with the model, and calls, tokens and seconds per import, are still to be read from live imports. Every import's response carries them in `intent`.
- **Font widths a drawing can't settle.** Text drawn less than 2% narrower than at the normal width stays normal, because Figma's copy of a font and Google's need not be exactly as wide. In the four files 97% of 2,001 texts at normal width are, to the pixel, over nine fonts. With a copy up to 1% off, at most 2 of about 3,900 wrapped texts made up at the normal width come in narrowed. With one 1.5% wider, 14% do. A wrapped text can fit two widths, one on either side of a line break, and takes the wider. Other text in its font and size mostly settles it. Pasted one at a time, 451 of the 508 land within a point of the width they take in their graphic and 38 stay normal, and of 3,756 wrapped texts made up over the 92 families, each on its own, 69% land within a point and 15% stay normal. A narrow width only counts when every word fits its layer at it, because that is what a designer narrows a font for. So narrowed text with a word that Figma broke in two even so stays normal, or about one time in twelve comes in too narrow. Where Figma breaks such a word isn't known: if that is a letter sooner than in a browser, about 3% of texts at the normal width that hold one come in narrowed. The four files have no such word in their 4,134 texts in a Google font and a layer of a set width. A text pasted without the frame that cuts it off can come in too narrow, because Figma's API doesn't say it was cut. It doesn't say when a designer set a font's optical size by hand either, so such a text can come in narrowed to the width it was drawn at. Nor does it say more than the color of one word that a designer narrowed by hand and gave a color of its own, and then the whole text can come in 5 to 11 points too narrow. When one of an import's fonts takes Google more than 10 seconds, all of its text stays normal. No text in the four files is wider than normal, so that isn't read. The same text can land a quarter of a point apart from one import to the next: the file Google sends for one weight of a font and the one it sends for two differ by 0.04%, and the page keeps the ones it has.
- **Layers that say nothing sure about their font's width** stay normal, unless other text in their font and size is narrowed. A text that mixes two styles, has a word in a condensed cut, raises or lowers some of its letters, picks other figures or letters of its font, or holds a character the font lacks is one. So is one in capitals that make two letters of a sharp s, and one with letter spacing whose accents are typed apart from their letters. So is one with quotes that hang outside its layer, or may: a turn, an outline, a shadow or an underline hides it, and so does a letter that leans out as far, such as the J of Open Sans. And so is a layer with a width of its own when it is turned, justified, underlined, outlined or shadowed, when Figma may have cut it short, when one of its paragraphs starts with a space, when its script isn't Latin, Greek or Cyrillic, or when a line may break at a mark in it, such as a dash or a slash, because browsers and Figma don't all break there.
- **Lines Figma evened out** (its Wrap set to Balance or Pretty). Its API doesn't say so. Text whose drawing would fit the normal width with its lines evened out stays normal, unless other text in its font and size is narrowed and that width fits it. In the four files that holds back one narrowed text of the 508. Of 3,757 narrowed texts made up with their lines balanced, each on its own, 64% stay normal, 25% land within a point, and the rest are further off, half of them by over 6 points. Balanced text at its normal width can still come in narrowed when a line breaks at a mark in it: 11 of 4,008 with such marks did, and none of 3,890 without.
- **Two widths in one font and size on one graphic.** Narrowed text stays normal when about 43% or more of the text in its font and size, measured by its width, is at its normal width. A font, weight and size gets one width on a graphic, so of two different narrow ones one at most comes in right. A wrapped text at its normal width that fits the narrow one as well comes in narrowed with the rest, as 18 to 31 of 1,435 made up ones did, by browser. The four files hold none of the three.
- **Stacks and containers that hug.** A plate doesn't grow with its headline, and a row is not a stack. Both need new properties.
- **Colour roles** (`fill=accent`, `text=on-card`) are parsed and reported, not stored. That waits for Phase 6.
- **A swapped logo** is contained and centred in the Figma logo's box, so one narrower than the Figma logo doesn't sit on the edge its row holds.
- **Character limits** aren't scored by the eval, which runs without a browser.

## Since Phase 5

Phase 5 (2026-10-28) added the brand system's model and resolvers (`docs/brand-system/PHASE-5.md`): colour roles, five schemes with contrast fixes and a per-canvas type scale, all pure and not yet read by the builder or Generate (Phases 6, 7 and 13). The one visible change is enforcement: with off-palette colours off, shapes, strokes, plates, icon paths and the canvas background now clamp to the palette, as text and gradients already did. Every fixture rendered before is unchanged.

| Fixture               | Chromium (exact / blurred) | Firefox     | WebKit      |
| --------------------- | -------------------------- | ----------- | ----------- |
| `palette-enforcement` | 0.00 / 0.00                | 0.25 / 0.17 | 0.45 / 0.52 |

Effect colours (shadows, glows, grain) are not clamped: they are almost always black or white at low alpha. A field or canvas that sets no colour is held too: the default ink and the white ground clamp like any other colour.

Left for later phases:

- **Public links.** They don't enforce. `public-template` doesn't send `allow_off_palette`, so a public link renders as if off-palette colours were allowed; text was unclamped there before this phase too. Closing it needs a function change and a deploy.
- **Contrast-fixed colours (Phase 6).** Only the derived role colours pass enforcement untouched. A scheme's contrast-fixed colours (a walked accent, muted ink, dark and tonal mixes) don't yet, so Phase 6's colourways must widen that set or a strict kit will snap their fixes back.
- **Monochrome brands.** A strict brand with no chromatic colour lets the ramp's fallback accent through, since it is a derived role colour.
- **Builder contrast warnings** (`variantContrast.ts`) judge the authored colours, not the clamped ones a strict kit paints.

## Since Phase 4

Phase 4 (2026-10-27) carried the renderer's depth through the Figma importer (`docs/brand-system/PHASE-4.md`), and the harness now measures imports: an `import` fixture replays a saved node tree through the real importer offline (`src/app/dev/importReplay.ts`), the same code `figma-import`, `figma-layers` and the builder run, with Figma's renders and fills served from files.

| Fixture                    | Chromium (exact / blurred) | Firefox       | WebKit        |
| -------------------------- | -------------------------- | ------------- | ------------- |
| `gtm-composer-import`      | 2.69 / 0.49                | 4.51 / 0.40   | 2.52 / 0.49   |
| `feature-highlight-import` | 4.70 / 9.74                | 4.58 / 9.86   | 5.04 / 10.74  |
| `crop-matrix`              | 0.00 / 0.00                | 7.50 / 0.00   | 2.01 / 0.00   |

The WebKit column was re-recorded on 2026-11-17 with CJ's approval. Since pull request 202 the export has WebKit decode a snapshot's photos whole, inside the draw, where it used to decode each at the size it was drawn (`test/fidelity/README.md`). Before it the three rows read 6.19 / 0.54, 6.04 / 10.74 and 11.58 / 0.09.

The `gtm-composer-import` row was re-recorded on 2026-12-30 with CJ's approval, after grain finer than 1px became about as faint as Figma's (`test/fidelity/README.md`) and shadows as soft as Figma's. Before both it read 8.84 / 0.58, 10.32 / 0.45 and 2.80 / 0.53, and with the grain alone 3.18 / 0.56, 4.90 / 0.44 and 2.80 / 0.53.

Before the phase the GTM import scored 27.39 / 27.55 on Chromium and Feature Highlight 4.29 / 10.75. What an import now carries:

- **Effects as properties:** drop and inner shadows, layer blur and grain on lifted layers, and the root frame's effects as canvas effects. A container with one solid stroke and drawable effects lifts as a shape.
- **Strokes keep their alignment and alpha** (`strokeAlign`, 8-digit hex) instead of growing the box.
- **Radial gradients** land radial on fields and overlay units, and draw elliptically in the plate.
- **Linear gradients** start and end where Figma's line does, with their bands of color slanted as Figma slants them, on fields, overlay units and the plate (2026-12-30). Before, fields and overlay units ran every one from edge to edge, and nothing read the slant.
- **Vectors as icon fields:** a pure vector subtree is rebuilt from its fill and stroke geometry in the root's space, one colour per path. Masks, clipping, inner opacity, translucent or image paints, blend modes and mixed gradients keep the raster lift.
- **Photos with their position:** a mask group whose top image covers the mask lands as that image's fill with `imageRect` and the mask render; a cropped fill lands as its fill with `imageRect`. Members can replace both.
- **Placement and type:** positions keep two decimals, cap-trimmed text grows back to whole lines, and fixed text keeps its designed size (it shrinks once Fixed is turned off).

What is still approximated:

- **Photo resampling.** A live photo is scaled by the browser, not pre-cut by Figma, so Firefox and WebKit differ on fine texture. WebKit's 6.04 on Feature Highlight was 1.1 points above the hand-built fixture, all in the photo, with the blurred share unchanged. It reads 5.04, 0.1 points above, now that the export has WebKit decode the photo whole and scale it in the draw.
- **Cap trim** assumes a face's ascent above the cap height equals its descent; for other faces the line sits a pixel or two off.
- **A linear gradient at an angle on a star or an icon.** Its line in the SVG is one unit of the box long at any angle. A star's tips can lie up to 9% of that past an end, and an icon's corners up to 21%, and the color out there stays what it is at the end.
- **A gradient on turned text, or on text with an effect, in a layer wider or taller than its words.** Figma doesn't send where in the layer the words are. What they paint says it for plain text, but a turn or an effect spreads that, so the import takes the words to fill the layer and the gradient comes in squeezed onto them.
- **The condensed headline width** of Bricolage Grotesque Heading, which Google doesn't serve (the widths of a font it does serve come in since 2026-12-30), background blur, a drop shadow's spread, duo and multi noise, angular and diamond gradients, and a rotated radial's tilt.

## Since Phase 3

Phase 3 (2026-10-27) added the icon field (`docs/brand-system/PHASE-3.md`): vector artwork drawn from path data that recolors like any field and per colourway. The GTM composer's five icons and the Feature Highlight logo are now icon fields in their -depth fixtures, built from their own SVG paths, and score exactly as the SVG images did. `icons-matrix` checks sizes, weights, both gradient kinds, shadow, glow, grain, flips, rotation, blur, a two-color mark and a colourway recolor.

| Fixture        | Chromium (exact / blurred) | Firefox     | WebKit      |
| -------------- | -------------------------- | ----------- | ----------- |
| `icons-matrix` | 0.00 / 0.00                | 0.04 / 0.00 | 0.71 / 0.04 |

The importer still lifts vectors as raster images; carrying them in as icon fields is Phase 4. Uploading an SVG set as recolorable icons comes later.

## Since Phase 2

Phase 2 (2026-10-26) gave the builder controls for everything Phase 1 can paint (`docs/brand-system/PHASE-2.md`), so an admin can now add depth without the importer. The six starters carry subtle depth: soft shadows on photo panels, logo cards and calls to action, a 4% grain on Feature and Stat, and a glow on Stat's rule; Dark keeps the grain and drops the shadows. All 12 were re-blessed with CJ's approval: 8 goldens moved, and the Dark Launch, Milestone, Partnership and Event render exactly as before, since Dark drops the shadows. `builder-roundtrip` holds every property the builder writes and renders its per-look effects.

| Fixture | Chromium (exact / blurred) | Firefox     | WebKit      |
| ------------------- | -------------------------- | ----------- | ----------- |
| `builder-roundtrip` | 0.00 / 0.00                | 0.17 / 0.00 | 0.64 / 1.95 |

WebKit's share sits in the outer tail of the badge's glow, the pattern `effects-matrix` shows. The list below is unchanged by Phase 2.

## Since Phase 1

Phase 1 (2026-10-25) added grain, drop shadows and glows, inner shadows, layer blur, center and outside strokes, and radial gradients (`docs/brand-system/PHASE-1.md`, `docs/TEMPLATE_SCHEMA.md`). The Phase 0 sections below are kept as measured, and these are the same frames rebuilt with depth. Each comparison now also reports a **blurred share**: the same threshold after a 4px blur of both images, which keeps tone and shadow and drops grain speckle. Two grain patterns never match pixel for pixel, so even a perfect grain scores high on the exact share.

| Fixture                   | Chromium (exact / blurred) | Firefox       | WebKit        |
| ------------------------- | -------------------------- | ------------- | ------------- |
| `gtm-composer` (Phase 0)  | 22.67 / 18.97              | 26.23 / 23.70 | 26.23 / 23.70 |
| `gtm-composer-depth`      | 6.56 / 0.33                | 5.86 / 0.65   | 5.84 / 0.65   |
| `feature-highlight-depth` | 4.49 / 9.74                | 4.37 / 9.86   | 4.94 / 10.74  |
| `effects-matrix`          | 0.00 / 0.00                | 0.41 / 0.40   | 2.73 / 2.73   |

The `gtm-composer-depth` row was re-recorded on 2026-12-30 with CJ's approval, after the same two changes to fine grain and shadows. Before both it read 11.28 / 0.45, 11.21 / 0.69 and 6.18 / 0.69, and with the grain alone 6.86 / 0.34, 6.12 / 0.68 and 6.16 / 0.69.

`gtm-composer-depth` maps Figma's values directly:

- **Grain:** the frame's noise (white at 10%, density 1, size 0.5) as canvas grain.
- **Shadow:** the card's drop shadow (8, 8, blur 32, black at 10%). Figma's blur is the number `box-shadow` takes, twice what `drop-shadow()` does. The filter was given all of it until 2026-12-29, so the card's shadow was about twice as soft as Figma's.
- **Halo:** a 5px outside stroke in place of the halo shape.

The blurred share fell from about 19 to 24% to under 0.7% on every engine, so the panel's tone now matches Figma, and since 2026-12-29 its shadow does too. What is left is grain speckle and the ingredients below. `feature-highlight-depth` replaces the white backing rect with a 12px outside stroke and scores identically on both shares. Its blurred share is higher than its exact one because the headline's condensed-width drift spreads under the blur. `effects-matrix` is the parity check: every effect on every field type, blessed from Chromium. WebKit's 2.73% sits in the soft outer tails of drop shadows and glows, whose blur falls off slightly differently.

Found while building: **WebKit misplaces `box-shadow` in html-to-image exports.** html-to-image rasterizes through an SVG foreignObject. A plain div with a 20, 30 box-shadow is drawn correctly on WebKit's live page, but in the exported image the shadow is not where it should be, and an inset box-shadow does not show either. Chromium and Firefox are exact. So no effect paints as box-shadow. Drop shadows are `filter: drop-shadow()`, which exports the same in all three engines, and inner shadows are blurred frames. The cost is that a drop shadow's `spread` is stored but not painted. The same bug would affect any future use of box-shadow in exported graphics.

Still not expressible after Phase 1, in the order they now cost:

- **The condensed headline width:** about 2 points on `feature-highlight`, whose Bricolage Grotesque Heading Google doesn't serve. The widths of a font it does serve come in since 2026-12-30.
- **Image placement inside the box:** the photo is pre-cropped.
- **Icons that recolor and vector paths:** done in Phase 3.
- **The importer carrying effects:** Phase 4.
- **A drop shadow's spread.**
- **Inner shadows on text and SVG shapes.**
- **Background blur:** `backdrop-filter` doesn't survive the export.
- **Duo and multi noise, and mesh gradients.**

## gtm-composer

Master UX-UI (`mEJRslarcQDkgPeY6AObi5`), node `200:208` ("sp-auth-panel", Sign in · Light, on page `194:2`), 688 × 1021.

### Ingredients

| Ingredient                  | Figma value                                                                             | Today      | Limited by                                                                                                                                                 |
| --------------------------- | --------------------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Panel ground                | IMAGE fill (gradient and fluted stripes), scale FILL, radius 20                          | live       | An image field with a radius; the raster can't be recoloured or regenerated, since the gradient isn't a gradient in Figma either                          |
| Grain                       | NOISE on the frame: MONOTONE, white at 10%, density 1, size 0.5                          | missing    | No effect property on fields or the canvas (`src/lib/types.ts:199`, `:434`); `contentBaseStyle` paints opacity only (`SchemaRenderer.tsx:369`)            |
| Composer card               | White, 560 × 110, radius 20                                                               | live       | Rect shape                                                                                                                                                 |
| Composer halo               | 5px OUTSIDE stroke, white at 25%                                                          | workaround | Strokes paint inside the box (`SchemaRenderer.tsx:494-499`); a 570 × 120 shape at radius 25 sits behind the card                                         |
| Composer shadow             | DROP_SHADOW 8, 8, blur 32, black at 10%                                                   | missing    | No shadow property (`types.ts:199`, `SchemaRenderer.tsx:369`)                                                                                              |
| Composer bevels             | Two INNER_SHADOWs, both at 0 alpha in Light                                               | missing    | No inner shadow; invisible in this colourway                                                                                                               |
| Chips and stepper           | `#ECECEC`, radius 7, 28 tall                                                              | live       | Rect shapes plus text                                                                                                                                      |
| Text                        | Inter Tight 400 at 16 (line height 1.5) and 500 at 12 (1.3), cap-trimmed                  | live       | Google family; cap trim reproduced by placing the line box, since Inter Tight's ascent minus cap height equals its descent                                |
| Send button                 | `#17FF7E` circle, 36                                                                      | live       | Ellipse shape                                                                                                                                              |
| Icons                       | Lucide plus, chevron, minus, arrow-up; 1.33 stroke; arrow in Deep Moss `#082A23`          | workaround | No icon element (`FieldType`, `types.ts:184`); SVG images with baked stroke colours                                                                        |
| Decrease button             | 32% opacity                                                                                | live       | `opacity` (0 to 100, `types.ts:230`)                                                                                                                       |
| Rounded panel corners       | Radius 20 on the frame, transparent outside                                               | workaround | The canvas has no radius; the panel image carries it over a transparent `#00000000` ground. Not measured: the compare ignores alpha, so opaque black corners would score the same |

### Changed share

| Engine   | Changed | Heatmap                                              |
| -------- | ------- | ---------------------------------------------------- |
| Chromium | 22.67%  | `test/fidelity/out/chromium/gtm-composer.heatmap.png` |
| Firefox  | 26.23%  | `test/fidelity/out/firefox/gtm-composer.heatmap.png`  |
| WebKit   | 26.23%  | `test/fidelity/out/webkit/gtm-composer.heatmap.png`   |

Where it concentrates (Chromium; Firefox and WebKit follow the same pattern):

- **The panel, about 19.5 points: the grain.** The changed pixels fill the saturated green lower left and thin out toward the pale upper right. After a 4px blur of both images, 16.3 points still differ, so most of it is a smooth shift rather than speckle: the golden runs +4.1 red, +0.6 green and +2.0 blue on average. That matches the noise effect's average, a white lift of about 0.1 × 0.5 × (255 − channel). The lift is largest on red over green and smallest on green, which is near 255. The noise sits on the frame, so it also lightens the attach tile (20 against 11) and the send button, while white stays 255.
- **The shadow band, about 1.7 points:** to the right of and below the composer.
- **The rest, under 1 point:** text edges in the composer, the halo's edge, and the composer children lifted by the grain.

## feature-highlight

GTM Graphics dogfood file (`g9mjhQHoPVgYbBIPKR1VsT`), node `62:1210` ("Feature Highlight Post / Light / Green"), 1080 × 1350.

### Ingredients

| Ingredient     | Figma value                                                                                         | Today      | Limited by                                                                                                                                                                                                    |
| -------------- | --------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ground         | White                                                                                                | live       | `backgroundColor`                                                                                                                                                                                             |
| Headline       | Bricolage Grotesque Heading SemiBold Condensed, 130, line height 0.9, −1.3 tracking, `#232323`       | workaround | The font catalog has no axes for Bricolage, so a Google request drops the width (`src/lib/render/fonts.ts:125-127`, `fontCatalog.ts:314-318`); the fixture uploads the closest static cut (wdth 79, wght 586) |
| Photo stack    | Three image layers in a mask group; only `image 9` is visible                                        | workaround | `maskUrl` stretches the mask over the field's own box (`SchemaRenderer.tsx:703-711`) and an image can't be offset inside its box (`objectFit` only, `types.ts:298`, `SchemaRenderer.tsx:733`), so the photo is pre-cropped to the mask box |
| Mask shape     | Alpha mask, 826 × 787 at 254, 482                                                                    | live       | `maskUrl` is a true alpha mask                                                                                                                                                                                |
| Logo           | Two vectors (mark and wordmark), 267 × 46.9                                                          | workaround | No vector or icon element (`types.ts:184`); one SVG image                                                                                                                                                     |
| Card           | `#17FF7E`, radius 25, 534 × 371                                                                      | live       | Rect shape                                                                                                                                                                                                    |
| Card stroke    | 12px white OUTSIDE stroke                                                                            | workaround | Inside strokes only (`SchemaRenderer.tsx:494-499`); a white 558 × 395 rect at radius 37 sits behind the card                                                                                                  |
| Subheading     | Plus Jakarta Sans 700, 40, line height 1.15, −1.6 tracking, Deep Moss                                | live       | Google family                                                                                                                                                                                                 |
| Subcopy        | Plus Jakarta Sans 500, 33.513, line height 1.3, `#272727` at 80%                                     | live       | 8-digit hex                                                                                                                                                                                                   |
| Website line   | Plus Jakarta Sans 500, 35, line height 1.1, −1.4 tracking                                            | live       | Google family                                                                                                                                                                                                 |

### Changed share

| Engine   | Changed | Heatmap                                                   |
| -------- | ------- | --------------------------------------------------------- |
| Chromium | 4.49%   | `test/fidelity/out/chromium/feature-highlight.heatmap.png` |
| Firefox  | 4.37%   | `test/fidelity/out/firefox/feature-highlight.heatmap.png`  |
| WebKit   | 4.94%   | `test/fidelity/out/webkit/feature-highlight.heatmap.png`   |

Where it concentrates (Chromium):

- **Headline, 2.10 points.** The cut is wdth 79 against Figma's condensed width, so the glyphs drift right along each line.
- **Subcopy, 1.34 points.** The lines break in different places ("for" lands on line two here). The subcopy has no tracking in Figma, so the difference is Plus Jakarta Sans as Figma ships it against Google's current build, or text layout itself. No schema property would fix it.
- **Photo, 0.59 points.** Resampling of the pre-cropped photo, plus the mask edge.
- **Subheading, website line and logo, under 0.5 points together:** glyph edges.

Firefox and WebKit concentrate in the same places, and differ only in how they draw the condensed headline: Firefox 1.93 points on the headline, WebKit 2.32. The subcopy (1.34 to 1.35), the photo (0.57 to 0.70) and the subheading (0.36 to 0.37) barely move between engines.

## The importer against these frames

From running `walk` (`supabase/functions/_shared/extract.ts`) and `decomposeFrame` (`supabase/functions/_shared/figmaLayers.ts`) offline against each `figma-node.json`, and reading `src/lib/figma/composeLayers.ts`. `figma-import` walks the root's children, renders image and mask nodes, and ships a flat frame PNG; the builder then recomposes the background from `decomposeFrame` units, and that plate replaces the flat render. Items marked inferred depend on Figma's render API or the browser and were not executed.

### gtm-composer

- **Fields (11, all static):**
  - **Text:** the four text layers (Inter Tight, weight, size, line height, `textSizing: "shrink"`).
  - **Lifted as image fields:** five whole-object vector lifts, made from Figma node renders with no radius, fill or path data. These are the attach button, chevron, decrease (opacity 32), increase and send button.
  - **Shapes:** two rect shapes for the platform select and the stepper (`#ECECEC`, radius 7).
  - **The Composer** is not a field: its stroke and effects fail `shapeContainerFill` (`extract.ts:303-304`), so the walk descends into it.
- **Baked into the background:**
  - The panel's image fill (root fills always go to the plate, `figmaLayers.ts:454`).
  - The composer's white fill and its outside stroke (`figmaLayers.ts:313-335`, `:413-419`).
  - The empty Tags frame.
- **Warnings:** `"Composer": effects on this container can't be reproduced exactly.` (`figmaLayers.ts:416-418`). Inferred: the empty Tags frame may add `this layer could not be rendered — it was skipped.` (`supabase/functions/figma-layers/index.ts:124-129`).
- **Dropped silently:**
  - **The noise.** `decomposeFrame` never reads the root's effects (`figmaLayers.ts:454-455`). The flat first background has the grain, but the recomposed plate replaces it.
  - **Shadows:** the drop and inner shadows, beyond the one container warning.
  - **Vector paths:** they are only set on unlifted VECTOR units (`figmaLayers.ts:395-400`), and `pruneTree` strips `fillGeometry` (`:485`).
  - **The panel image:** it can never become a replaceable field.
- **Outside stroke:** shifted 2.5px out, but rounded to whole pixels (61.5 to 62) and kept at radius 20 where it needs 22.5 (`figmaLayers.ts:318-333`).
- **Inferred:** a Figma node render may already include the layer's opacity, so the decrease button could draw at about 10% instead of 32%.

### feature-highlight

- **Fields (7):**
  - **Text:** the three Plus Jakarta Sans layers (the subcopy's 80% fill folds to opacity 80, `extract.ts:609`), and the headline as `Bricolage Grotesque Heading` 600 at 130.
  - **The mask group** becomes one image field at the mask's box (254, 482, 826 × 787) with a **true alpha mask** in `maskUrl` (`extract.ts:873-907`; `figma-import` renders the mask node alone, `:172-195`). Its three image layers bake into that one render. Inferred: edge alpha may be applied twice (render alpha times mask alpha).
  - **The logo** becomes a raster image field.
  - **Rectangle 129** becomes a shape with a 12px inside stroke on a box grown 12px per side.
- **Baked into the background:**
  - The white root fill.
  - The headline as well, at its render bounds, when its family is missing. "Bricolage Grotesque Heading" isn't a Google family name, so it counts as missing unless a brand font with exactly that family is uploaded. The field then draws on top in a fallback face, and the builder says `Fonts not available here: Bricolage Grotesque Heading. That text shows its Figma render until you upload them in Brand Studio.`
- **Warnings:** `"Rectangle 129": outside-aligned stroke imported as an inside stroke on a box grown 12px per side.` (info, `extract.ts:719-722`).
- **Dropped silently:**
  - The logo's paths.
  - The separate photo layers and their crops.
  - The root's clip.
- **Outside stroke:** it keeps radius 25, where Figma's outer edge is 37.

### Across both

- Root-frame effects (noise, shadows) never reach the recomposed background, and nothing warns about it.
- Container shadows get one generic warning; fields have no shadow property to carry them.
- No vector path survives into a template.
- Outside strokes are approximated without growing the radius.
- One correction to `strategy/BRAND-SYSTEM.md`, which says masks clip to the mask's bounding box. The template walk already imports an alpha mask as a true alpha mask. Only the background recompose approximates masks with a rectangle (`figmaLayers.ts:428-433`), and neither fixture hits that path.

## What Phase 1 should add

Ordered by visual impact on these fixtures. Every shape is a proposal: `TemplateField` and `TemplateSchema` are frozen, and CJ decides at Phase 1's recon gate. Each property is optional, and absent renders exactly as today.

1. **Grain (about 20 points on gtm-composer).** A noise effect on a field and on the canvas, matching Figma's NOISE parameters so the importer can carry them across unchanged:

   ```ts
   interface NoiseEffect {
     type: "noise";
     mode: "mono" | "duo" | "multi"; // Figma noiseType
     color: string; // #RRGGBBAA; mono uses one color
     secondaryColor?: string; // duo
     size: number; // grain size in px (Figma noiseSize)
     density: number; // 0..1 share of pixels covered
     seed?: number; // fixed pattern, so exports are deterministic
   }
   ```

   It goes in the effects list proposed under item 2, on `TemplateField.effects` and on a new `TemplateSchema.canvasEffects?: FieldEffect[]`. Figma puts this one on a frame, and a canvas-level slot is where it lands when the frame is the graphic. The renderer would draw a seeded noise tile as a data-URL layer, so html-to-image embeds it on every engine.

2. **Shadows (about 1.7 points on gtm-composer).** One effects list on fields, so effects compose in Figma's order:

   ```ts
   type FieldEffect =
     | {
         type: "dropShadow" | "innerShadow";
         x: number;
         y: number;
         blur: number;
         spread?: number;
         color: string; // #RRGGBBAA
       }
     | { type: "layerBlur"; radius: number }
     | { type: "backgroundBlur"; radius: number }
     | NoiseEffect;

   // TemplateField
   effects?: FieldEffect[];
   ```

   Drop shadows paint as CSS `box-shadow` on rects and `filter: drop-shadow()` on SVG shapes and images. Glow is a drop shadow at 0, 0 with the brand colour, so it needs no separate type. Each one needs the export check on Firefox and WebKit, since html-to-image rasterizes filters in an isolated SVG context.

3. **Condensed and expanded Google cuts (about 2 points on feature-highlight).** This needs no type change: `fontStretch` already exists. The catalog needs width axes for the families brands use (Bricolage Grotesque at least) in `GOOGLE_FAMILY_AXES`, so `requestableStyles` stops dropping the width (`fonts.ts:125-127`). The importer also has to map Figma's "Bricolage Grotesque Heading" onto the Google family plus its width and optical size.

   Done for the widths an import finds (2026-12-30): the field stores a percentage, and a family needs no row in `GOOGLE_FAMILY_AXES` to be drawn at one. Still open: widths above normal, named widths in the font picker for families without a row, and "Bricolage Grotesque Heading".

4. **Image placement inside the box (about 0.6 points on feature-highlight).** The pre-crop workaround bakes the crop, so a member can't swap the photo:

   ```ts
   // TemplateField, image fields
   imageTransform?: { scale: number; x: number; y: number }; // image size and offset relative to the box, 1 = cover
   maskRect?: { x: number; y: number; width: number; height: number }; // the mask's box inside the field, canvas px
   ```

   One of the two is enough for this fixture. `imageTransform` matches Figma's crop and fills more cases (a re-cropped photo), while `maskRect` matches the importer's mask group geometry directly.

5. **Stroke alignment (workaround today, both fixtures).**

   ```ts
   // TemplateField
   strokeAlign?: "inside" | "center" | "outside"; // absent = inside, today's behaviour
   ```

   An outside stroke paints beyond the box with the radius grown by the stroke width. It replaces the extra shape both fixtures use, and the importer can stop growing the box (`extract.ts:719-722`).

6. **Radial gradients (no impact on these two fixtures; D7 lists them).** The strategy's ground for the GTM panel is a gradient with a corner glow. Here it arrived as a raster image fill, so it scores nothing in this measurement, but a brand gradient can't be expressed without it:

   ```ts
   // TextGradient
   kind?: "linear" | "radial"; // absent = linear
   center?: { x: number; y: number }; // 0..1 of the box, radial
   radius?: { x: number; y: number }; // 0..1 of the box, radial
   ```

Not for Phase 1, recorded so later phases start from it: icons that recolour by role and vector paths (Phase 3, about 0.1 points here), carrying root effects and vector paths through the importer (Phase 4), and the subcopy's line breaks, which look like a font build or layout difference rather than a schema gap.
