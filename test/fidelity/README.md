# Fidelity fixtures

The render fidelity harness (`docs/brand-system/PHASE-0.md`) renders each fixture through the real export path in Chromium, Firefox, WebKit and an older WebKit (`webkit18`, below) and compares it with a golden. `src/app/dev/fidelity.ts` holds the type, `FidelityFixture`.

## Layout

```
test/fidelity/
  fixtures/<name>/
    fixture.json     the fixture
    golden.png       what the render should look like
    figma-node.json  figma fixtures: the raw node, for offline import replay
    *.png, *.woff2   images and fonts the fixture uses
  fonts-private/     gitignored: fonts whose license forbids redistribution
  google-fonts/      Google's recorded answers to the fixtures' font requests
  out/               gitignored: renders, heatmaps and report.json
```

## fixture.json

| Key            | Meaning                                                                                                                                                                                                                                                                     |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`         | The folder name                                                                                                                                                                                                                                                             |
| `kind`         | `"figma"` (golden exported from Figma), `"starter"` (golden blessed from today's Chromium render) or `"synthetic"` (a schema built in code, golden blessed from Chromium, for export parity), or `"import"` (a saved Figma tree replayed through the real importer offline) |
| `source`       | figma: `{ fileKey, nodeId }`, the node the golden comes from                                                                                                                                                                                                                |
| `schema`       | figma: the `TemplateSchema`, built by hand from exact Figma values with the properties that exist today                                                                                                                                                                     |
| `figmaNode`    | import: root-relative URL of the saved node tree the replay walks                                                                                                                                                                                                           |
| `assets`       | import: each Figma render (by node id) and image fill (by image ref) the replay needs, as a file beside the fixture                                                                                                                                                         |
| `values`       | Field values (default none)                                                                                                                                                                                                                                                 |
| `brandKit`     | The kit the schema renders with (default none)                                                                                                                                                                                                                              |
| `fonts`        | `[{ family, file, weight, style }]`; `file` is a name beside the fixture or a root-relative URL                                                                                                                                                                             |
| `variantId`    | The colourway to render                                                                                                                                                                                                                                                     |
| `emptyFields`  | `"placeholder"` (default), `"hideOptional"` or `"chat"`                                                                                                                                                                                                                     |
| `unsupported`  | Ingredients the schema can't express today, each with its reason                                                                                                                                                                                                            |
| `baseline`     | `{ chromium?, firefox?, webkit?, webkit18? }`: changed share in percent, recorded only with CJ's approval                                                                                                                                                                   |
| `blurBaseline` | The same for the blurred share (after a 4px blur of both images), recorded only with CJ's approval                                                                                                                                                                          |
| `goldenFrom`   | Compare with another fixture's `golden.png`: the same Figma frame rebuilt a second way                                                                                                                                                                                      |
| `tolerance`    | Points a run may exceed its baseline by (default 0.25)                                                                                                                                                                                                                      |

A starter fixture carries no schema. Its name is `starter-<starterKey>`, or `starter-<starterKey>-dark` with `variantId: "dark"`, and the dev render page materializes that blueprint against the sample workspace in `scripts/new-look/fixtures/dev-workspace.json`. A starter fixture can instead take a name that does not begin with `starter-` and give its blueprint with `starter: "<starterKey>"`; it then renders with its own `values` and `variantId` (the `line-breaks-launch` fixtures fill `launch-01` with member text).

Images and fonts are referenced by root-relative URLs (`/test/fidelity/fixtures/<name>/grain.png`), which Vite serves in dev. Commit a font only when its license allows redistribution; otherwise put it in `fonts-private/`, and the runner reports the fixture as skipped, never as passed.

## Goldens

- figma: `node scripts/fidelity/goldens.mjs fetch <name>` (needs `FIGMA_TOKEN`). `goldens.mjs asset <name> <nodeId> <file.png>` exports another node of the same file beside the fixture.
- starter: `node scripts/fidelity/fidelity.mjs bless <name>`.
- import: none of its own when a figma fixture draws the same frame, which `goldenFrom` names. Otherwise the golden is Figma's: `portrait-plate-import`'s is the export of its frame, and `joined-line-import`'s and `auto-layout-person-reflow-import`'s are made from a render (below). `turned-card-import` and `lines-and-outlines-import` have no frame in Figma: their goldens are drawn from their made-up trees, the first from its numbers and the second by the rules Figma draws by (below). A replay that lacks a render or fill fails and names each one; fetch them with `goldens.mjs asset <name> <nodeId> <file.png>` and `goldens.mjs fill <name> <imageRef> <file>`, and list them under `assets`.

Only CJ approves a new golden or baseline.

## The two shares

The changed share counts pixels where any channel differs by more than 6. The blurred share does the same after a 4px blur of both images, which keeps tone and shadow and drops grain speckle: two grain patterns never match pixel for pixel, so a perfect grain still scores high on the changed share. A fixture with a `blurBaseline` fails when either share gets worse than its baseline.

## What the compare can't see

The compare is the shots.mjs one: RGB only, a channel off by more than 6. It ignores alpha, so a transparent pixel and an opaque black one compare equal. `gtm-composer`'s transparent corners are therefore not measured; a render that painted them black would score the same.

## `joined-line-import` and `auto-layout-person` are one column of a frame

The fixture replays the Person column of the "I'm speaking" frame (`g9zVEfmcW6jSa1hjRtbo1f`, `318:6721`), the frame the joined lines import was built from. The rest of the frame holds a logo and a speaker photo that stay out of this public repo, and a ground with noise whose speckle would swamp the text in the changed share. So the saved tree keeps the column alone, on a 1080 by 200 frame filled with the colour the ground has behind it (`#031025`). Its golden is Figma's own render of the column (`goldens.mjs asset joined-line-import 318:6820 <file>`) laid over that colour at the column's render offset, 72 across and 50 down. The frame's top is set so that offset falls on whole pixels.

Its words sit up to 2px from where Figma puts them. Each row reads as one line, which paints its parts as one run of text with a space between them, and Figma spaces the row's layers by an auto layout gap instead (15px between the names, 8px after the comma). The same tree imported as separate layers puts every word within a pixel of Figma's.

`auto-layout-person` draws the same column as the Auto layout panel builds it (`docs/design/auto-layout/PANEL.md`) and compares with this golden (`goldenFrom`). `auto-layout-person-long` is the same template with a name that runs past one line. Its golden is made the same way from a copy of the frame with that name (`381:7930`, beside the section in the same file): Figma's render of its column (`381:7965`) laid over `#031025` at 72 across and 50 down, on a frame 260 tall.

`auto-layout-person-long-import` and `auto-layout-person-reflow-import` import that copy, whose name row wraps onto two lines, and share one saved tree: the column alone on a 1080 by 260 frame, as above, with the two name layers keyed (`first-name · text · edit=member`) so that a fixture can fill them in. The first fills in the long name and compares with `auto-layout-person-long`'s golden. The second fills in "First Name" and "Last Name", so the imported stacks have to bring the name back to one line and the role up under it, and compares with Figma's render of the short design: `joined-line-import`'s golden with 60px more of the ground below it. The role is one joined line in both, which is most of what the second differs by. The first differs most along the edges of its long last name, which sits up to 1px left of where Figma puts it.

`auto-layout-person-wrap-import` goes the other way, as a member filling in the design would. It imports the short design (`joined-line-import`'s tree with the two name layers keyed, on a frame 260 tall), whose name row has one line, fills in the long name and compares with `auto-layout-person-long`'s golden. One line shows no space between lines, so the import works out the line gap instead of reading it, and only this fixture sees it: left at Figma's 16, everything after the first line lands 17px low.

## `turned-card-import` holds what lies in a turned frame

The import of a made-up post, so no client's file is in it. A card turned 11 degrees to the left holds a photo, a panel, a column with a title, a line and a button, a strip with words, an arrow, a star, and a sticker turned 26 degrees to the right inside it. Beside the card, a group turned 8 degrees holds a label and a hexagon. The panel and the arrow are mirrored too.

Figma gives a layer's place and turn inside the frame or group that holds it, so the import adds them up. It does that in two places, and the post has layers for both. The sticker's and the label's boxes have two fills each, which no element holds, so `figmaLayers.ts` paints them, one over the card and one into the background. The hexagon is Figma's own picture, which shows its turn already and must not be turned again.

Its golden is `golden.svg` as Chromium draws it. That file is not our render: it draws each layer of `figma-node.json` at its own `size`, in its own `relativeTransform`, inside the layer that holds it, so the browser adds up the turns and none of our code does. The photo is a drawing, and `hexagon.png` is that layer drawn alone at twice its size, as Figma sends one.

What the render still differs by is under a pixel. A box lands on whole pixels before it is turned: the browser rounds an element's, and the import rounds a painted one's. So a layer sits up to 0.6px from the golden, and its words, which each engine rounds again, up to 0.9px. The card's box falls on whole pixels, and the card sits where the golden has it. The star's inner points are about 1px low, as `STAR_POINTS` rounds them to whole percents.

Changed and blurred share against the golden, measured on 2026-12-30:

| The import                                     | Chromium     | Firefox      | WebKit       | `webkit18`   |
| ---------------------------------------------- | ------------ | ------------ | ------------ | ------------ |
| as it is                                       | 1.85, 5.11   | 2.08, 5.10   | 2.04, 5.39   | 2.13, 5.24   |
| before it added up the turns                   | 14.12, 22.99 | 14.30, 22.96 | 14.29, 23.07 | 14.30, 23.11 |
| with only a painted box's own turn             | 3.69, 7.67   | 3.90, 7.65   | 3.86, 7.96   | 3.95, 7.81   |
| with the mirrored panel's corners as they were | 2.15, 5.61   | 2.38, 5.60   | 2.35, 5.88   | 2.44, 5.74   |
| with the arrow not mirrored                    | 2.02, 5.54   | 2.25, 5.54   | 2.21, 5.82   | 2.30, 5.68   |
| with only the star's own turn                  | 1.96, 5.46   | 2.19, 5.45   | 2.16, 5.74   | 2.25, 5.59   |

The import in the second row also asked Figma for a picture of the photo. The fixture lists none, so a replay of it stops there with an error, and the row was measured with one made for it. The arrow and the star are too small for the changed share, so the blurred one is what fails on them.

One fault is too small for both: a button whose padding is measured on the boxes around it comes out 6px wider. `extract.test.ts` holds that.

## `text-fill-tight` holds letters that hang past their line

A gradient or grain on text is a background clipped to the letters, and a browser paints a background only inside its element's box. On a tight line, tails and accents reach past that box, so `TextFieldBox` (`src/app/components/SchemaRenderer.tsx`) gives the paragraph padding for them and takes it back with an equal margin. The fixture holds that and two things that go wrong only in WebKit's export, never on screen:

- WebKit smooths a grain tile it has to both scale and repeat, and with the padding every tile repeats. So the tile is stored at the size it is drawn (`exactTile` in `src/lib/render/noise.ts`). On text turned at an angle WebKit still softens the grain a little.
- WebKit 26 gives a `background-origin` that several layers share to the first of them only, which moves the gradient under the grain. So each layer names its own.

Changed share against the golden, measured on 2026-12-29:

| Without              | Chromium | Firefox | WebKit | `webkit18` |
| -------------------- | -------- | ------- | ------ | ---------- |
| nothing (as it is)   | 0.00     | 3.02    | 4.05   | 3.34       |
| the padding          | 3.08     | 5.37    | 6.14   | 5.74       |
| the exact tile       | 0.00     | 3.02    | 7.80   | 7.13       |
| an origin each layer | 0.00     | 3.02    | 6.77   | 3.34       |

Its colors sit close to the ground on purpose. On white, the letters' edges alone put 14 to 19% of the picture over the blurred share's threshold outside Chromium.

## `outlined-shapes` holds a line's fraction of a pixel

Browsers round a CSS border or outline down to whole pixels, so a 1.5px line drawn as one exports at 1px. A pill's outline, and a rect shape's when its width has a fraction, are drawn as SVG instead (`OutlinedBox`, `src/app/components/SchemaRenderer.tsx`). `outlined-pills` covers the first. `outlined-shapes` covers the second, on 42 rects: the three positions, square, round and mixed corners, gradients and fades, inner shadows, noise, a drop shadow, a blur, rects turned, flipped and blended, and rects that sit off whole pixels. Drawn with CSS lines it reads 2.7 to 2.9 changed on the four engines, against 0.6 at most (2026-12-30).

A rect outlined in whole pixels keeps its CSS line. `builder-roundtrip`, `effects-matrix`, `feature-highlight-depth` and `gtm-composer-depth` hold those.

One fault is too small for either fixture to fail on. WebKit rounds a clip path that is one plain rectangle to whole pixels, so a stroke clipped to a square box painted a 1.5px line between 1 and 2px wide on one side, by the fraction in the box's size. `OutlinedBox` draws a square box's line, when it has a fraction, as the ring between two of its edges, with no clip, which `SchemaRenderer.outline.test.tsx` holds.

## `grain-wide` holds grain wider than its tile, and finer than 1px

Grain is one small tile, repeated. WebKit smooths a tile it has to both scale and repeat, and only in the export, so people saw crisp grain and downloaded soft grain. The tile is therefore stored at the size it is drawn (`exactTile` in `src/lib/render/noise.ts`). Grain finer than 1px has a tile of its own, as faint as Figma's (`fineTile`, below). The fixture holds boxes and photos 400px wide with grain of 0.05, 0.5, 1, 2 and 3px, and an ellipse and an icon with 0.5px. The canvas's own 0.5px grain lies over all of them. A small copy of a large template can store 0.05px.

Changed share against the golden, measured on 2026-12-29:

| Tile                                                  | Chromium | Firefox | WebKit | `webkit18` |
| ----------------------------------------------------- | -------- | ------- | ------ | ---------- |
| as it is                                              | 0.00     | 0.01    | 0.02   | 0.02       |
| scaled by the browser from 1px up                     | 1.32     | 1.33    | 15.10  | 15.10      |
| scaled at every size, one grain a px at 1px and under | 78.98    | 78.99   | 68.31  | 68.31      |

The hundredths in the first row are the outlines of the ellipse and the icon, which each engine smooths its own way. The grain is within 2 levels of the golden everywhere.

The second row is WebKit's smoothing. Chromium and Firefox scale a tile without smoothing it, and their 1.3 is the last 52px of the 3px row, whose tile now repeats after 348px instead of 384. The third row is how it all was, with fine grain at full strength as well.

Outside text, only `grain-coarse` and `grain-shapes` (below) also show WebKit's smoothing. Most of the others hold grain where nothing is both scaled and repeated: on a box or a photo that fits in one tile, or at 1px on the canvas.

On a box that is turned at an angle and larger than its tile, WebKit still softens grain of up to 3px. No fixture holds that.

### Fine grain is about as faint as Figma's

An export has no px smaller than 1 to draw finer grain with. Figma's comes out fainter than its 1px grain, as if each px mixed about four grains, however fine they are. The renderer used to show one grain a px, as strong at 0.05px as at 1px. It now mixes four grains in each px, weighted by the grain's size.

How far the opacity of 10% white grain spreads, in points (one standard deviation):

| Grain size           | 0.05px | 0.25px | 0.5px | 0.6px | 0.7px | 0.8px | 0.9px | 0.98px | 1px |
| -------------------- | ------ | ------ | ----- | ----- | ----- | ----- | ----- | ------ | --- |
| Figma                | 1.4    | 1.2    | 1.4   | 1.5   | 1.7   | 1.8   | 2.2   | 2.2    | 2.5 |
| the renderer         | 1.5    | 1.5    | 1.5   | 1.5   | 1.7   | 2.0   | 2.4   | 2.8    | 2.9 |
| one grain a px (was) | 2.9    | 2.9    | 2.9   | 2.9   | 2.9   | 2.9   | 2.9   | 2.9    | 2.9 |

Figma's row was measured on 2026-12-29 from its exports of the `gtm-composer` frame at 0.1 to 2 times its size, which draw the frame's 0.5px grain at these sizes. The panel's own picture is taken out. From 0.96 to 0.99px Figma's reads lower than at 0.95px, and the renderer's is up to 30% stronger there.

Two fixtures hold this grain at 0.5px on the canvas, with Figma's own export as the golden. In Chromium, `gtm-composer-depth` went from 11.28 to 6.86 with it and `gtm-composer-import` from 8.84 to 3.18. In Firefox they went from 11.21 to 6.12 and from 10.32 to 4.90. WebKit reads 6.16 and 2.80, where it read 6.18 and 2.80 before: it was smoothing the stronger grain down to about the same strength. Those are the numbers with the grain alone. Both frames also have a shadow, and since shadows are as soft as Figma's they are recorded a little lower.

## `grain-coarse` holds grain over 3px

Over 3px, a tile stored at the size it is drawn and small enough for the export's first draw holds so few grains that its repeat shows across a flat area. So on a box, a photo or the canvas this grain is one image instead, a px a grain and as large as the area needs (`noiseImage` in `src/lib/render/noise.ts`). WebKit keeps an image sharp when it only has to scale it.

The fixture holds boxes and photos 1,032px wide with grain of 3.3 to 8px. One is under a drop shadow, one under an inner shadow, and one has 1px grain over the coarse. The canvas's own 4px grain lies over all of them. The shadows have no blur, here and in `grain-shapes`, so neither picture depends on how a soft shadow is painted.

Changed share against the golden, measured on 2026-12-29:

| Grain over 3px                                   | Chromium | Firefox | WebKit | `webkit18` |
| ------------------------------------------------ | -------- | ------- | ------ | ---------- |
| as it is                                         | 0.00     | 0.01    | 0.02   | 0.03       |
| a tile the browser scales and repeats, as before | 0.15     | 0.84    | 54.16  | 59.55      |
| with no stacking context around the image        | 0.00     | 0.01    | 0.02   | 0.70       |

The last row is the box under the drop shadow, and it reads 1.95 in the blurred share. The image is positioned, and Safari before 26 paints it past the box's edges there (bug 219520, below).

No row has grain of a size that ends in a half, such as 5.5px. Half of its edges fall in the middle of a px, and each engine gives that px to the grain on its own side. The grain is as crisp, but up to 12% of such a row differs.

## `grain-shapes` holds grain on shapes and icons

Ellipses, triangles, stars and icons are SVG, and so is their grain: a `<pattern>` that repeats a tile. A browser draws a pattern's tile once, in whole px, and scales that back to the size the pattern was given. At 1.1px the 128 grains of a tile come to 140.8px, so each came out blended with the next, worst in Chromium and Firefox. An icon's pattern was laid out in the units of its own artwork, so it could start between two px as well, which blended the edge of every grain with the next.

The pattern now repeats a box's own tile, a whole number of px a side, from a whole px (`noisePatternTile` in `src/lib/render/noise.ts`). Over 2.7px, where that tile no longer holds all 128 grains, the grain is one image cut to the shape. On a shape or an icon turned at an angle, every engine still blends the pattern's grain a little. Flipped, or turned a quarter or a half, it is crisp, but for a trace of blending in Firefox: its strength from 1 to 2.7px is 61 to 64 there, and 64 to 65 in the others. No fixture holds a turned or flipped one.

The fixture holds eight shapes and four icons with grain of 0.3 to 8px. One has an outline inside it, one a shadow, one two layers of grain, and two of the icons start half a px in. The ground is close to the shapes in color, so that their outlines, which each engine smooths its own way, weigh little. In Chromium and Firefox they are all that is left in the first row. In both WebKits half of what is left is single lines of px in the 3.3px grain. The edge between two grains falls in the middle of a px there, and WebKit gives it to the other one.

Changed share against the golden, measured on 2026-12-29. The last column is Safari 18.6's own engine on one Mac, which is not part of the harness:

| Grain on shapes and icons                      | Chromium | Firefox | WebKit | `webkit18` | Safari 18.6 |
| ---------------------------------------------- | -------- | ------- | ------ | ---------- | ----------- |
| as it is                                       | 0.00     | 0.08    | 0.20   | 0.20       | 0.20        |
| a pattern the browser scales, as before        | 14.83    | 12.84   | 7.87   | 7.87       | 33.34       |
| on icons, starting between two px              | 2.68     | 3.97    | 3.71   | 4.07       | 4.07        |
| over 2.7px, an SVG image instead of an `<img>` | 0.00     | 0.08    | 0.20   | 0.20       | 12.61       |

No engine here shows the last row's fault. Safari 18.6 smooths an SVG image at any size but its own, and `webkit18` does not. The tests in `src/app/components/SchemaRenderer.effects.test.tsx` hold that markup.

## `lines-and-outlines-import` holds where Figma draws a thin line

A made-up frame, so no client's file is in it: 53 lines and 14 outlines with no fill, imported. The lines are level, upright and in a burst, at whole and fractional places and weights, one see-through, one with a shadow, one flipped. The outlines come twice, once painted into the background and once as shapes over a box: inside, center and outside, 1 to 3px, round, square and mixed corners, one turned.

Its golden is `golden.svg` as Chromium draws it. That file is not our render: it draws each layer from the numbers in `figma-node.json` by two rules, read from Figma's own exports. A line's weight is all on one side of its path, above it as the layer is turned or flipped, though Figma calls it centered. An outline is the ring between the box, moved out by what lies outside it, and that edge moved in by the weight.

What it still differs by is how each engine smooths a curve or a turned edge, Chromium's smoothing in the golden included. The level and upright ones are where the golden has them in all four engines, but for the one 1.2px line, which Chromium and Firefox paint 1px thick: they place an edge to a quarter of a pixel.

The importer and the drawing as they were read 6.6 to 7.0 changed on the four engines, against 0.63 at most now (2026-12-30). One fault is too small for it to fail on: an outline held to its box by a clip loses part of its outer edge in Chromium and Firefox when it starts on a fraction of a pixel, which `SchemaRenderer.outline.test.tsx` holds.

## Firefox's one changed setting

The harness launches Firefox with `nglayout.initialpaint.delay` set to 40 (stock is 5), so the Firefox numbers come from a Firefox that is not on stock settings. Chromium and WebKit run as shipped. The pref does not change what a correct export renders: the baselines recorded before it was set still hold.

Firefox suppresses painting for that many milliseconds at the start of every document's life, the export snapshot's own document included. A snapshot drawn inside the window comes out without anything clipped to text (a text gradient, grain on glyphs), and Firefox keeps that raster, so a later draw cannot repair it. At 5 ms an export that draws too early loses the race only on a slow machine, which showed as an occasional `builder-roundtrip` failure on CI. At 40 ms, longer than a frame, it loses on every run.

The export waits `SNAPSHOT_SETTLE_MS` (50 ms, `src/lib/render/exportPng.ts`) before its first draw. The harness value (`FIREFOX_PAINT_DELAY_MS` in `scripts/fidelity/fidelity.mjs`) must stay below that wait, or every Firefox run loses its text-clipped fills.

## WebKit's photo rows need the decode in the draw

The export sets `decoding="sync"` on every `<img>` in its snapshot (`withSyncDecodedImages`, `src/lib/render/snapshotDecoding.ts`), so WebKit decodes a photo whole inside the draw and scales it as it paints. Without the attribute WebKit decodes a large photo off the main thread at the size it is drawn, and the pixels differ wherever a photo is drawn smaller than it is. Chromium and Firefox render the same pixels either way.

Three WebKit baselines were recorded with the attribute in place (approved by CJ on 2026-11-17), and each row fails without it:

| Fixture                    | With it (changed / blurred) | Without it   |
| -------------------------- | --------------------------- | ------------ |
| `crop-matrix`              | 2.01 / 0.00                 | 11.58 / 0.09 |
| `gtm-composer-import`      | 2.52 / 0.49                 | 5.85 / 0.51  |
| `feature-highlight-import` | 5.04 / 10.74                | 6.04 / 10.74 |

The `gtm-composer-import` row was recorded again on 2026-12-30 with CJ's approval, after its fine grain and its shadow changed. Before that it read 2.80 / 0.53, and 6.19 / 0.54 without the attribute.

When all three read the right-hand numbers, the attribute no longer reaches the snapshot. Either the export stopped setting it, or the edited snapshot failed to load and the export fell back to the one html-to-image made, which it logs as an error.

The rows do not cover an image field's alpha mask. A mask is a CSS image, which has no such attribute, so WebKit still decodes it after the first draw, and the export still depends on its 150 ms pause (`WARM_UP_PAUSE_MS`) for it. A WebKit row whose masked photo is missing from the render has lost that race, not the attribute.

## The WebKit rows are not Safari before 26

The harness's WebKit is the build Playwright ships, 26.6 today. Safari 18 and older paint some things differently, on screen and in the export, and no `webkit` row can catch that. The `webkit18` rows, below, are an older WebKit's, and can.

Two differences are handled in the renderer. Both come from how Safari before 26 clips what it paints under a filter. Safari 26 has neither, and WebKit bug 219520 is the change that removed them.

The first is a clip that never arrives. Safari before 26 stops clipping the layers it paints straight from an element whose filter moves pixels (a drop shadow or a blur). On an image field that was a cropped photo, drawn whole over its frame and its corners, and an inner shadow with no blur, whose ring was drawn outside the photo. On a rect shape, which carries its filter itself, it was the same unblurred inner shadow. So an image field's clipping box is its own stacking context whenever an effects wrapper holds it (`WRAPPED_IMAGE_BOX`, `src/app/components/SchemaRenderer.tsx`), and so is a field's inner shadow overlay when it holds an unblurred frame (`BoxOverlay`, the same file). That puts those layers back inside one that clips.

The second is a ring that is never painted. An inner shadow is a blurred ring whose hole is the box, moved by the offset and shrunk by the spread. Safari before 26 hands a filtered layer a paint rectangle already cut by its ancestors' clip, and skips a border whose inner edge contains that rectangle. Along an axis where no offset moves the hole and no spread shrinks it, the hole's two edges sat exactly on the box's. With both axes like that the hole contained the whole of a square-cornered box, so the shadow never showed: every canvas inner shadow without an offset. With one axis like that, the same happened to a box the canvas cuts off on the side the offset moves the hole away from, by at least the offset. On such an axis the hole's edges now sit 0.02 px inside the box, whatever its corners (`FLUSH_EDGE_INSET_PX`, `src/lib/render/effects.ts`).

`SchemaRenderer.effects.test.tsx` and `effects.test.ts` hold that markup. They cannot show that Safari draws it right.

| On Safari 18.6's engine, changed / blurred | Before        | With the fix | WebKit 26, the row's baseline |
| ------------------------------------------ | ------------- | ------------ | ----------------------------- |
| `crop-matrix`, the crop under a shadow     | 12.78 / 12.81 | 1.87 / 0.00  | 2.01 / 0.00                   |
| `effects-matrix`, a canvas inner shadow    | 15.11 / 14.66 | 1.46 / 1.13  | 2.12 / 2.05                   |
| `builder-roundtrip`, a canvas inner shadow | 13.62 / 15.39 | 0.49 / 2.27  | 0.73 / 1.99                   |

Those numbers are this harness's compare on exports made by the system WebKit of a Mac on Safari 18.6 (2026-11-17 and 18), driven by a helper kept outside the repo. Two of the baselines have moved since. Shadows got tighter on 2026-12-29 and their goldens were drawn again, which put `effects-matrix` at 2.73 / 2.73 and `builder-roundtrip` at 0.64 / 1.95 in WebKit 26. No committed fixture has a crop under a layer blur, an unblurred inner shadow under a drop shadow or a blur, or an inner shadow on a box the canvas cuts off. Those were seen in temporary fixtures, wrong before and right with the fix. A change to how a field is clipped, filtered or given effects gets that check from the `webkit18` rows for what the fixtures hold, and needs a Safari before 26 for the rest.

Measured on 18.6 and not handled:

- An inner shadow is still not drawn on a box that bleeds off all four edges of the canvas (measured with a shadow that has no offset). By the same mechanism that should hold for any box cut off along both axes with its hole reaching past what is left on every side. Only the first was measured.
- A flipped field's drop shadow falls on the side it would without the flip.
- A field with opacity under 100 and a drop shadow is darker inside its box.
- The lower lines of a multiline paragraph sit about a pixel off.
- A turned field's drop shadow falls where it would without the turn, and is cut off where the turned one would have ended (measured 2026-12-29). The flipped field's above is cut the same way. The cut shows as a straight edge on a half turn or a flip once the offset is about half the blur, and on a quarter turn once the two are about equal. `auto-layout-clip` holds three turned fields, at 10 to 20 degrees, so its `webkit18` row shows the wrong side and not the cut.

### webkit18, a WebKit from before the change

The harness's fourth engine is the WebKit that Playwright 1.53.0 shipped: build 2182, which calls itself 18.5 and is dated 3 June 2025, four weeks before bug 219520 was fixed. It has both differences above. `scripts/fidelity/webkit18.mjs` says how it is driven, and installs it, once on each machine:

```bash
node scripts/fidelity/webkit18.mjs install
```

A run that cannot find it stops before it renders anything and names that command. The install has a checksum for one archive, which Apple silicon on macOS 15 and later takes. Anywhere else it refuses, and `--engines chromium,firefox,webkit` runs the other three.

It is not Safari, and it draws like it. On 2026-11-18, 21 of the 24 fixtures came out of it pixel for pixel as they came out of Safari 18.6's own engine. The other three differed in the grain on an ellipse (`effects-matrix`, 0.62% of the picture), in the grain on an icon (`icons-matrix`, 0.01%), and by one level in 123 pixels of one of `crop-matrix`'s photos. The first two were one difference: Safari's own engine smooths an SVG image it has to scale, and neither of Playwright's builds does. Grain no longer asks it to (`grain-shapes`, above). On 2026-12-29 both fixtures and the three `grain-` ones came out of the two the same, pixel for pixel. Three renders of each fixture, and a fourth under `taskpolicy -b`, were byte for byte the same.

Five temporary fixtures (crops, masks, flips, opacity, grain on a photo, unblurred inner shadows, boxes the canvas cuts off or that bleed off every edge) came out of it identical to Safari 18.6's engine in every pixel. That includes the first three things on the list above, which it draws wrong exactly as Safari 18.6 does.

One fault of its own is known. An inner shadow in an opaque colour on a box with rounded corners comes out weaker in it than in Safari 18.6 and WebKit 26.6, which draw it alike: about an eighth of a 140 px box with 40 px corners is over the compare's threshold. With a semi-transparent colour all three agree to the pixel, and with square corners to within one level in six pixels. Every inner shadow in the fixtures is semi-transparent, so no row shows it.

Before the two fixes it read three rows 11 to 14 points worse, and the other 21 as it reads them now:

| In webkit18, changed / blurred | Before the fixes | With them   |
| ------------------------------ | ---------------- | ----------- |
| `crop-matrix`                  | 12.78 / 12.81    | 1.87 / 0.00 |
| `effects-matrix`               | 14.50 / 14.66    | 0.85 / 1.13 |
| `builder-roundtrip`            | 13.62 / 15.39    | 0.49 / 2.27 |

Those are the numbers of the Mac they were measured on (macOS 15.6). On CI's runner (macOS 26) `builder-roundtrip` has read 0.48 / 2.27. `effects-matrix` read 0.81 / 1.10 in two runs and its baseline in a third. The other 22 rows have read the same there as here, to two decimals.

Its 24 baselines were recorded on 2026-11-18 with CJ's approval, on the commit that has both fixes. Several fixtures got new goldens and baselines on 2026-12-29, again with CJ's approval, when shadows got tighter: `effects-matrix` is at 1.03 / 1.27 in it since. A baseline records what this engine draws, not what is right: a fixture that held one of the first three things on the list above would hold the wrong picture as its `webkit18` baseline. A new fixture needs a `webkit18` baseline like any other.

It is given WebKit's recorded fonts: its page asks Google for the same stylesheets, and with WebKit's answers it drew every fixture's text as Safari 18.6 drew it from Google itself. `fonts` leaves it out, and refuses it when it is named. A request only it made would fail its row and could not be recorded this way, which would be the day to give it a recording of its own.

## Google's fonts are recorded

The harness never asks Google for a font. Every request a fixture's page makes to `fonts.googleapis.com` or `fonts.gstatic.com` is answered from `google-fonts/`: `recording.json` maps each engine's requests to the bodies in `files/`, which are named by their content. `scripts/fidelity/fontRecording.mjs` does the answering, for `run`, `bless` and `baseline` alike.

The export fetches a family's stylesheet again at export time and embeds the files it names, and Google does not answer every request alike. A few percent of the time it names a second build of the same font version, whose letters land up to a pixel apart. Asked live, that moved `feature-highlight-import` on WebKit by 0.15 points with no code change. On the recording every row reads its baseline.

A request the recording lacks is failed. Its row reports `error`, and the run and `report.json` name the request. That happens when a fixture asks for a family, or a set of faces of one, that no fixture asked for before, and when a change alters which stylesheets the app asks Google for: the css2 query in `src/lib/render/fonts.ts`, or the Google `@import` in `src/styles/socialpaint.css` (a test in `npm run verify` catches that one). Then run

```bash
node scripts/fidelity/fidelity.mjs fonts
```

and commit `google-fonts/`. It renders the fixtures into `out/fonts/`, fetches the answers the recording lacks, and never fetches one it already has. It keeps only a stylesheet, a font file, or Google's 400 for a family it does not serve. Anything else, such as an outage or a rate limit, is reported and the command exits non-zero, so run it again. When it has rendered every fixture in each of the three engines it records for, it also drops the answers none of them asked for. A run narrowed with `--only`, or to fewer than those three, drops nothing.

A fixture skipped for a missing font file is left out of both: what its page asks Google for is neither reported nor recorded.

To move a family to Google's current build, delete that family's `css2` answers from `recording.json` (or the whole file, for every family) and run `fonts`. That can move rows, so it needs the baselines re-measured with CJ's approval.

Each recorded family is under the SIL Open Font License, and `google-fonts/licenses/` has a copy for each. When `fonts` records a family for the first time, check that its license allows redistribution and add its copy there.
