# Auto layout panel: Figma's auto layout in the builder

This builds on the two phases in `PROMPT.md`. Phase 1 made stacks lossless and measured them right, and Phase 2 brought Figma's auto layout in as stacks. The builder still showed a stack as a switch and three selects, and a click on the canvas went straight to a field. This piece gives the builder Figma's way of working with auto layout: its panel, its selection, and a block that holds its place as the copy grows.

It follows `CLAUDE.md` and `docs/brand-system/RULES.md` the way `PROMPT.md` does. `LayoutGroup` is frozen (rule 2), so the keys below were proposed at a gate and approved by CJ before the build started.

## What CJ asked for

CJ, 2026-12-17, verbatim:

> For autolayouts this is what I need to see and I also need to be able to select the entire group and then click into individual components the way you can in figma and also in the example I gave you I need to be able to have that entire Auto layout always in the middle of the screen.

On centering:

> Centered left to right for this but if there is a vertical stack I need to be able to center it vertically.

The example is the "I'm speaking" frame (`318:6721`) in Figma file `g9zVEfmcW6jSa1hjRtbo1f`, and its Person auto layout (`318:6820`).

## Decisions

The gate (recon, 2026-12-17) asked eight questions. CJ answered them in the importer session, which relayed his words verbatim:

- "Ok so in figma when I click a group or layout it selects the group first and then I can click inside the group to clicka. certain element. Our platform needs to work the same way"
- "Yes, double-click to go inside like Figma"
- "Approve the rest of the gate as proposed"

| #   | Decision                                                                                                                         | Status                       |
| --- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| P1  | Seven optional `LayoutGroup` keys, for stacks only: `wrap`, `lineGap`, `mainSize`, `hugCross`, `padding`, `clip`, `fill`        | Approved by CJ, 2026-12-17   |
| P2  | Cmd-click (Ctrl-click) selects at any depth. Shift-click keeps adding and removing                                               | Approved by CJ, 2026-12-17   |
| P3  | Esc clears the selection, as in Figma                                                                                            | Approved by CJ, 2026-12-17   |
| P4  | A double-click goes one level in. A second single click on a selected group keeps the group selected                            | Approved by CJ, 2026-12-17   |
| P5  | The panel copy in the gate's section 5                                                                                           | Approved by CJ, 2026-12-17   |
| P6  | Fill for nested stacks in this piece. Fill for a field (W or H Fill in the field's own panel) is a follow-up                     | Approved by CJ, 2026-12-17   |
| P7  | The long-copy golden comes from a duplicate of "I'm speaking" beside itself in CJ's file, with a longer name                     | Approved by CJ, 2026-12-17   |
| P8  | The alignment grid lives in code and `docs/design-system` only, not in the library Figma file                                    | Approved by CJ, 2026-12-17   |

## The keys

All optional, all on stacks (`mode` "stack" or absent). Plain groups ignore them, and turning a stack back into a plain group clears them. Absent means today: every stack saved before this paints exactly as it did. No migration: stacks are jsonb in `templates.layout_groups` (0020), and the stores, the public link payload and the local backend pass them through.

- `mainSize`: a fixed length along the main axis (Fixed). Absent, the main axis hugs its content, as it always has.
- `hugCross`: the cross axis hugs the widest child, or the lines when wrapping, plus padding (Hug). Absent, `crossSize` holds.
- `padding`: `{ top, right, bottom, left }`, inside the frame.
- `wrap`: children run onto a new line when the next one would pass `mainSize` less padding. Without `mainSize` nothing wraps.
- `lineGap`: with `wrap`, the space between lines. Absent, `gap`.
- `clip`: children paint only inside the frame (Clip content).
- `fill`: children, named as in `children`, whose length across this stack follows its inner width or height (Fill). Fill is held by the parent because `TemplateField` is frozen. Authoring only: the builder writes the lengths onto the children (`syncFills`), and the renderer never reads the list.

`ImportedLayoutGroup` leaves `fill` out, since a proposal names its children by Figma node and `fill` names them by field key. A proposal marks the child instead, and the landing writes the list.

## How a stack lays out

`computeLayout` (`src/lib/render/layout.ts`) is still the one layout pass, and `SchemaRenderer` the one paint path.

- `x` and `y` keep their meaning: the frame's start across, and its anchor point along. With `mainSize` the anchor is a point on that frame, and the content sits at the anchor inside it.
- Wrapped lines are as thick as their thickest child. A child aligns in its line, and the block of lines aligns in the frame.
- A top-level frame that hugs across sits at the `align` point of its `crossSize` box, so turning Hug on or off moves no child.
- A stack that clips hands each child a clip box (`clipRects`: every clipping frame around it, intersected). The renderer, the export and the builder's boxes draw the child with a `clip-path` from it (`src/lib/render/clip.ts`), shadows and strokes included, as Figma clips them.
- The frame overflows when it leaves the canvas, except that along a fixed length only the content counts, since the frame paints nothing. With a fixed length or wrap, content past the canvas counts too, unless the stack clips it.

One difference from Figma, on purpose: in Figma a frame that hugs its content keeps its top left corner as it grows, whatever its alignment says. Here the alignment also says which point holds still. That is what keeps a block in the middle when a member types a long name.

## Centering

The Person block is a vertical stack 936 wide at x 72, its children aligned to the center. Stored that way it already stays centered left to right as the copy grows. Picking the middle row of the grid sets the anchor to center, so the block grows up and down from its middle and stays centered vertically too. No new property was needed.

## The panel

A stack's inspector (`GroupInspector.tsx`), top to bottom:

- **Position:** X and Y, the frame's top left. Inside a stack they are disabled, since the parent places the frame. A plain group keeps its note, "From what it holds."
- **Auto layout**
  - **Flow:** Freeform, Vertical, Horizontal, and the Wrap toggle. Freeform turns the stack into a plain group, except for a stack inside a stack, which its parent places; Vertical or Horizontal on a plain group turns it into a stack, asking first if anything would move, as ⇧A does.
  - **Resizing:** W and H, each a number with a menu: Fixed width (Fixed height), Hug contents, Fill container. The field reads Hug or Fill when set. Fill appears only across the stack that holds this one. The menu buttons are named Horizontal resizing and Vertical resizing.
  - **Alignment:** a 3x3 grid, Top left to Bottom right with Center in the middle. A vertical stack's rows set its anchor and its columns its alignment; a horizontal one swaps them.
  - **Gap:** Gap between items, and Gap between lines while wrapping. Either can be negative, as in Figma.
  - **Padding:** Horizontal padding and Vertical padding, or with Padding on each side, Left, Right, Top and Bottom padding.
  - **Clip content**
- **Overflow:** Shrink text to fit the canvas, or Shrink text to fit the frame with a fixed length (hidden while wrapping), and This stack runs past the canvas.

Every change holds the frame where the layout last drew it (`holdStill` in `src/lib/templates/stackSizing.ts`): switching between Fixed and Hug, turning Wrap on or changing the flow leaves a top-level frame where it was. What moves is what has to. Picking a cell moves the content inside a fixed frame, since that is what the cell is for. A nested stack that changes size moves its siblings, as in Figma. Text that Shrink text to fit was shrinking grows back when Wrap turns on, since a wrapping stack doesn't shrink. Wrap needs a fixed length, so turning it on while the main axis hugs fixes it where it is, and Hug along the main axis turns Wrap off. Fill inside a stack that hugs that way makes that stack Fixed, as Figma does, and changing a stack's direction clears its Fill list.

The alignment grid is a new molecule on existing tokens, in `docs/design-system/components.json` (P8). The new icons go through `icons.json`: Wrap, the vertical gap and the three padding toggles from the Solar set, and the horizontal gap and the four single sides drawn in `src/app/components/icons/local.tsx`, where Solar has no match. None of them is in the library Figma file yet.

## Selecting on the canvas

As in Figma (P2 to P4). The rules are in `src/app/components/builder/selectDepth.ts`, with tests.

| You                                   | The builder                                                                                                          |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Click anything inside a group         | Selects the outermost group                                                                                          |
| Click it again                        | Keeps the group selected; dragging moves it                                                                          |
| Double-click                          | Selects one level in, toward what is under the pointer. On a field: edits fixed text in place, or names a member field |
| Click a sibling, once inside a group  | Selects it at that depth. A click outside the group goes back to the top                                             |
| Enter                                 | Selects the children of the selected groups; on one field, what its double-click does                                |
| Shift+Enter                           | Selects the parent group                                                                                             |
| Cmd-click (Ctrl-click off a Mac) or Alt-click | Selects the element under the pointer at any depth; again digs to the one beneath. On a Mac, Ctrl-click is the context menu |
| Shift-click                           | Adds or removes, at the depth a click would select                                                                   |
| Esc                                   | Leaves a tool, else deselects                                                                                        |
| Hover                                 | Outlines what a click would select                                                                                   |
| Right-click                           | Inside the selection keeps it; elsewhere selects what a click would                                                  |
| A part a stack clips away             | Takes no click or hover: the pointer goes to what is beneath it, as in Figma                                         |
| Drag something a stack places         | Re-slots it in the stack, across lines in one that wraps                                                             |

Something a stack places never moves on its own: the arrow keys and align skip it, and it gets no toolbar, as stack fields never did. A group inside a plain group moves, transforms, nudges and aligns on its own. Enter leaves locked or hidden fixed text alone, as the canvas does. The Layers panel and the marquee are unchanged, and Tab stays with keyboard focus.

## What keeps in step

- **Fill.** Every change to a stack runs `syncFills`. Deletes, ungroups and renames keep each Fill list to the children it names.
- **Ungroup.** A group inside another hands its children to that group, in its place, as Figma does. Inside a stack they then take the places the stack gives them.
- **Rescale and reflow** scale padding, the line gap and a fixed length with the rest of the stack (`scaleStackFrame` in `src/lib/templates/rescale.ts`), then write the Fill lengths again so rounding never leaves a Fill child a pixel off.
- **Measuring.** Copy is too long when what a stack paints runs off the canvas, or when a clipping stack cuts off text, fixed or not, further than the template as designed does (`measureProposal`). Photos, shapes and icons it cuts are what Clip content is for, and text the design itself runs past the frame is the design's. Generate's budgets, Publish's limit check and the limits a new stack raises (`stackLimits.ts`) all go through it.

## Left out

- Grid flow, and Figma's Auto gap (space between)
- Fill along the parent's own direction (Figma's grow), and Fill for a field (P6, the follow-up)
- Resize handles on the canvas for a stack frame: the panel sets its size
- A fill or a stroke on the stack frame
- Tab and Shift+Tab for siblings
- The Figma importer (`src/lib/figma/`, `supabase/functions/_shared/`), which another session owned. Built on 2026-12-28, see below.

## Fixtures

- `auto-layout-person` (figma kind): the Person column of the "I'm speaking" frame, built as the panel builds it: a vertical stack 936 wide holding two wrapping rows that Fill it. It compares with `joined-line-import`'s golden, Figma's render of the column on the ground's colour, since the logo and the photo stay out of the public repo.
- `auto-layout-person-long`: the same template with the name "Evangeline Wolstenholme-Barrington", which runs past one line. Its golden comes from a copy of the frame with that name beside the section in CJ's file (`381:7930`, P7). As in Figma, the column holds its top and grows down, and each line stays centered.
- Synthetic, golden blessed from Chromium: `auto-layout-padding` (padding with a fixed main length in all nine alignments), `auto-layout-hug` (Hug across, nested and wrapping), `auto-layout-wrap` (wrap in both directions with a line gap, from the start, the center and the end) and `auto-layout-clip` (clip content with rotated children and shadows, one clipping stack inside another, and a row that cuts a rotated photo, a shape with an inner shadow, a see-through shape and a blur).
- `outlined-pills` (synthetic too): a pill's outline in its three positions, at 1.5 and 5 px, solid, faint and with no fill, on round, square and mixed corners, turned, flipped and under a shadow and a blur, with two wrapping stacks of outlined pills. In the export a browser draws a border at whole pixels only, which this fixture would show.

Figma trims CJ's text layers to cap height, and a field has no such trim, so a pill is its full line box. The Person fixtures keep every baseline where Figma's is by taking the difference out of the gaps: Figma's 25 between the rows is 6.6, the name's line gap of 16 is -1 and the role's of 10 is -13. The importer also re-places cap-trimmed text from the face's own metrics. Someone typing Figma's numbers into the panel by hand gets more room between the lines than Figma shows.

Baselines are recorded only on CJ's word. CJ approved the first six on 2026-12-28, and `outlined-pills` with its golden on 2026-12-29. Three more import the same column (see "What the importer carries").

## What the importer carries

Built on 2026-12-28, on CJ's "Build it". `proposeStacks` (`supabase/functions/_shared/autoLayout.ts`) reads the settings, and the browser lands them.

| In Figma                                      | On the stack                                                                                                                                                     |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wrap, on a frame with a fixed length          | `wrap`, with the space between lines as `lineGap`. Figma keeps that equal to the gap until it has a number of its own, so a missing one reads as the gap         |
| Fixed or Fill along the frame's own direction | `mainSize`                                                                                                                                                       |
| Hug across it                                 | `hugCross`                                                                                                                                                       |
| Padding                                       | `padding`                                                                                                                                                        |
| Clip content                                  | `clip`                                                                                                                                                           |
| Fill across, on a nested stack                | the parent's `fill`. The child keeps its drawn length where the parent hugs across or wraps, or where a minimum or maximum size holds it off the parent's length |

A frame that wraps and hugs along its own direction comes in as a plain row: it has one line, unless a maximum size breaks it, and then its layers keep fixed positions.

**Landing.** Figma's numbers describe the boxes Figma drew, and text trimmed to its cap height paints taller here. So `settleImportedGroups` (`src/lib/figma/importGroups.ts`) tries three readings of each stack, with the stacks inside it, and keeps the first in which no corner of a layer moves more than `STACK_ASK_PX`:

1. Figma's settings and numbers, as they are.
2. Figma's settings, with the numbers fitted to what paints (`src/lib/figma/fitStack.ts`). The gaps close by what the text paints past its box. A row drawn on one line has no space between lines to read, so its line gap closes by what that line paints past Figma's (the function sends how thick Figma's is), and the first reading takes that gap too, since nothing at rest would show it wrong. A side that hugs keeps its padding, and its edges follow. A fixed side keeps its edges and takes the difference from its padding, moving an edge only once that is spent, so a frame that clips cuts no more than it did in Figma.
3. A plain stack around the painted boxes, with none of the seven keys. Phase 2 made every imported stack that way.

A reading that leaves the canvas waits for one that doesn't. When none holds still the layers keep their fixed positions, with the same info line as before. Functions that don't send the frame's box skip the second reading.

**Limits.** The pills and Free lines of an imported stack are measured in it with the stacks around it in place, so a frame that clips has its say (`limitsInStacks` in `src/lib/figma/importPrepare.ts`). Where a stack's limits don't all fit at once and text would be cut off or leave the canvas, the import brings them down, never under the design's own copy. It measures no text shorter than that copy either, since a limit that backs off a tenth can be. A layer keyed with a `max` that doesn't fit is reported at the number that lands here. Making a stack in the editor still only raises limits. Stacks nested side by side are measured one after another, each beside the others' own copy, so two of them filled to their limits at once can still outgrow the frame around them.

**Fixtures.** `auto-layout-person-long-import` imports the long-name copy of "I'm speaking" and compares with Figma's render of it. `auto-layout-person-reflow-import` imports the same copy, fills in the short name and compares with Figma's render of the short design, so the wrap, the gaps and the centering have to work, not only hold still. On the code before this change the second differed from Figma in 8.3% of its pixels in every engine. It is 2.5 to 2.8% now. `auto-layout-person-wrap-import` goes the other way, as a member would: it imports the short design, whose name row has one line, fills in the long name and compares with Figma's render of the long design. It is the only fixture that sees the line gap of a row drawn on one line. It differed in 10.3% of its pixels before, and draws the same picture as the first fixture now (3.6 to 4.4%, which is how far that first fixture is from Figma).

**Outlined pills.** Since 2026-12-29 a plate draws an outline and has an opacity (`docs/TEMPLATE_SCHEMA.md`), so an outlined pill imports as one element and a row of them as a stack, wrapping ones included. It used to be a shape with its text on top, which is two elements, and the row kept fixed positions.

**Filled boxes.** A filled box around one text used to import as a pill whatever its size, and a pill is as wide as its words, so a box 408 px wide landed at 312. Since 2026-12-29 it is a pill only where that keeps its size: it hugs its width, or a plate around its words, padded on both sides by the gap on their left, comes within 2 px of the box both ways and breaks its lines where Figma did. Any other imports as a box and a text, each where Figma drew it.

The import can't measure words, so it goes by the text layer, and a box of a set size splits wherever that layer doesn't tell:

- **How long a line is.** A layer that hugs its line says so. One stretched across its button doesn't, so that button splits even where a plate would have fit. Nor does one held at its minimum width.
- **How many lines there are.** A layer as tall as its lines says so. One of a set height doesn't, and neither does one stretched down its box or held at its minimum height. One that has reached its limit, of lines or of height, doesn't either, since Figma may have cut the rest off.
- **Whether a text field sets them the same way.** It sets its words in one style and breaks a line only at the end of a paragraph or of its own width. So words that mix sizes, weights, faces, spacing or case split their box too, and so do small capitals, lists, indents, room between paragraphs and a line break inside one (Shift and Enter).

CJ chose this ("Box and text") on numbers from 489 graphics in four Figma files, which hold 530 filled boxes:

| Choice                              | Boxes that become two elements | Within 2 px of the drawn size | Auto layouts kept |
| ----------------------------------- | ------------------------------ | ----------------------------- | ----------------- |
| Before                              | 0                              | 496                           | 792               |
| Box and text, where a pill is wrong | 21, none of them right before  | 517                           | 792               |
| One element that holds its width    | 0                              | 517                           | 792               |
| The outlined rule for every box     | 319, 285 of them right before  | 530                           | 774               |

Holding a width needs a new property on the field.

**Where it still differs from Figma:**

- An outlined pill is one element only where a plate around its text draws the same box: it hugs its width, its line is even and in one color, and its label hugs its words, sits in the middle and has no turn or effect of its own. Any other, such as a form field, a button of a set width or a border around a headline, comes in as it did before, with its text as its own element, and a row that holds one keeps fixed positions.
- A filled box of a set size with one line in its middle is still a pill, so its width follows the words once they change, where Figma's stays. 259 of the 530 are like this.
- A pill's words sit in its middle, wherever Figma had them in the box. 27 of the 530 have a line that Figma draws 8 px higher, and 2 have lines set to the left that come in centered.
- A row or column that holds a box and its text keeps fixed positions, as with any layer that imports as two elements. The import's report says so when nothing else kept the row or column from being a stack, in one line however many of its boxes split. The text has the room of its own layer, not the box's, so a member's limit can be lower than a pill's. In a font the workspace doesn't have, Figma's picture of the words shows under the live ones, as it does on any card.
- A filled box that is faded stays a pill at any size, because text that lands on its own doesn't take its box's opacity. One whose label is mirrored left to right stays a pill as well, since on its own, in a box that isn't turned, the label would land upside down. A turned box did too until 2026-12-30. Its text now turns with it, so it follows the rule upright boxes do, by its own size and not by the larger box round it.
- A filled box that hugs its width stays a pill as before, even where a plate comes out at another size. That takes a left and a right padding that differ, words a text field sets another way (above), lines cut off at a limit, or a height set below its lines. One line in a box padded 60 px and 20 px comes out 39 px too wide, and two lines in one padded 28 px and 24 px can break into three.
- 6 of the 530 still land at another size. They hug their width with paddings of 58 px and 54 px, and a plate pads both sides the same, so they are 3 px too wide. Until 2026-12-30 it was 13. The other seven are set in a variable font narrowed on its width axis, which Figma's API doesn't report, and the import now reads that width off the drawing (`src/lib/figma/drawnWidth.ts`).
- Text trimmed to its cap height in some layers of a stack and not in others leaves gaps no single number describes. Such a stack keeps fixed positions too, unless one number happens to hold it still as drawn. Then longer copy lands a little off where Figma would put it.
- The alignment says which point holds still as a stack grows ("How a stack lays out"), where Figma holds the top left corner. So a wrapping row that centers its pills, in no other stack, takes a new line half above and half below.
