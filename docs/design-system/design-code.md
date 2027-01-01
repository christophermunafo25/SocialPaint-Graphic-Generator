# Design and code alignment

How a Figma component maps to its React component, what must match between them, how the two stay in step, how drift is found, and the exceptions that are allowed.

## 1. Mapping

| Figma | Code | Where the link is written |
|---|---|---|
| A main component (node id) | A React component and its file | `components.json` (`figma.node`, `code.component`, `code.file`), each reference entry, each Figma description ("React:") |
| A variant property and its values | A prop and its values | The entry's Code notes and section 4 of `components.md` (`Style=Primary` is `kind="primary"`) |
| A text property | `children` or a named string prop | Code notes |
| An instance swap for an icon | An `icon` prop taking a component from `@/app/components/icons` | `icons.md` |
| A variable | A CSS custom property with the same name, slashes as dashes | The variable's Web code syntax |
| A text style | A `.t-*` class and `--type-*` properties | `foundations.md` section 2 |
| An effect style | An `--elevation-*` property | `foundations.md` section 5 |
| A Density property (Default, Compact, Touch) | Compact in the editor's rails (Inspector, Layers panel, Form panel, Pop-ups), Touch below 1024, Default everywhere else; a component's `density` prop where it has one | `foundations.md` section 7 |
| The Context collection's Editor mode | `data-context="editor"` on the template editor's root, which sets the editor's corners (`--radius-control`, `--radius-pill` and `--radius-area` 7, `--radius-menu` 12, `--radius-card` 9) and its controls' height (`--size-control` 30, `--space-control-y` 7) | `foundations.md` section 4, `tokens.md` section 1 |
| An icon component `Icon/<role>` | `<Role>Icon` from `solar.generated.tsx` or `local.tsx` | `icons.json` |

Where one Figma component maps to a helper inside a larger React component (Kbd inside `SearchField`, Spinner as `Button`'s busy state), the entry says so. Where code has no component yet, the entry says "None yet" or names the phase that adds it. Code Connect is not set up; `components.json` carries the same mapping in a form both the docs and Figma read.

## 2. Parity

**Must match** between the library and the code, in both themes:

- Every token value, read through its CSS name, never re-typed.
- Sizes, padding, gaps and radii of every component, from the tokens the Figma layers are bound to.
- Text styles, including tracking and trimming.
- Every state the component draws in Figma, and no state Figma does not draw (a state code needs that Figma lacks is a proposal).
- Strings the library shows as product copy (labels, button text, empty state titles), unless `content.md` section 4 keeps an existing string.
- Icon roles.

**May differ, by design:**

- Motion and interaction timing, which code defines (`foundations.md` section 8).
- Responsive behavior below the widths the library draws (1440 and the 1024 Sidebar breakpoint).
- Data: the library's sample content never reaches the product (`content.md` section 5).
- Behavior Figma cannot draw (keyboard paths, focus management, announcements), which follows `components.md` section 5.

## 3. Sync

| Change | Starts in | Reaches the other side by |
|---|---|---|
| A token, text style or effect style | The library file | `design/tokens/library/export.js`, `library.tokens.json`, `npm run ds:tokens` (and `npm run tokens` after L1). `tokens.md` section 5 |
| A component's look or structure | The library file | The phase that owns the component reads it through the Figma MCP server and builds it; the pull request names the node ids |
| A component's spec (purpose, use, avoid, states, mapping) | `components.json` | `npm run ds:docs` writes the reference; `node scripts/design-system/build-docs.mjs --figma` prints the Plugin API code that writes the same text into each Figma description, run through `use_figma` in chunks of about 55 components |
| A new component | A proposal in a pull request (`operating-model.md` section 4) | CJ draws or approves it in the library; it gets an entry in `components.json` with its node id; `npm run ds:docs` |
| An icon | `icons.json` | `npm run icons`; the same glyph added to the library as `Icon/<role>` |
| A behavior or API change in code | The React component | Its entry's Code notes in `components.json`, then `npm run ds:docs` and the Figma push |

Nothing is copied by hand from one side to the other. When the library and `components.json` disagree, the library wins on look and `components.json` on rules, and the pull request that finds the disagreement fixes the loser.

## 4. Known drift

What differs between the library and the code on 2026-12-13, and the phase that closes each item. Phase L1 closed the token source, the text styles, the effect names and the field, button and card corners (the editor root carries `data-context="editor"`, and the colour popover, which Radix portals to the page body, carries it itself through `UiContextProvider`). Phase L2 closed the control heights (J55), the filled fields and their densities, the icon button sizes, the chip count, the Color dot, the dark Tooltip, the Stepper's two styles and the 13 library icon roles; the Modal no longer carries the editor context, so editor dialogs round like every dialog (J51). Phase L3 closed the dark Toast, the glass Menu and Modal over the blurred backdrop, cards on `Elevation/Card` with no border, the ⌘K shortcut in the library search, and the Menu row, Section heading and Save status molecules. Phase L4 closed the white shell: Main on `surface/shell`, the Sidebar's Content and Studio groups with Home and Create templates in the nav, the outlined workspace switcher and the account row. Phase L5 closed Home's title and breadcrumbs, the member Template card (whole graphic, no well, four across at 1440), the Fill panel (no glass and Download in its flow, J64; variation dots; no drawn title), the Caption box's rest, hover and focus (J63), the Upload field and the Bulk fill drop zone. Phase L6 closed Generate home (Title/Display, Recent with four Chat cards), the glass Composer in two rows with the paperclip Attach, the Composer menu at 260 and `radius/glass`, the Chat card, the Result card on the card recipe with its dark stage and caption panel, the Message bubble, the Variation tile, the Attachment tiles, the Edit panel and Home's strings in Generate; `Elevation/Composer` is gone. Since then the chat thread scrolls with the page, with no fades, and the composer docks over it (CJ, 2026-12-14). Phase L7 closed the admin Template card (whole graphic in a square frame, no well, More on the graphic), the Template list row, the Hub cards on the card recipe with Edit form, Required and the Variation item swatch, the Size tile's well and the Settings section's spacing (J39). Phase L8 closed the editor: the 48 top bar, the Inspector header, Design and Form tabs and sections in the order D29 sets (Position, Layout, Typography with the Text styles menu and the applied style, then the Form section), the left panel's Add, Layers and Form heads with numbered Form rows, numbered variations with their colour (D27), the size and zoom bars, the tool strip, the canvas selection (7 handles, a 2 outline and the size pill), the Selection toolbar, the Shortcuts and Background reflow dialogs on the shared Modal, the solid edge on every editor pop-up (D45) and the Publish dialog's Home string. Phase L9 closed Brand Studio: the SocialPaint brand covers re-rendered from the library at 2x (J42) with the gray Empty tile and Not set up, the Setup banner's five segments on `accent/green` and its Done on `wash/green`, one Asset card for colors, logos and images in a five-across Asset grid, the Style list with Font rows and labeled Type style rows, the Import source cards and the filled Inline edit field; Save status already kept Undo live after a save. Since then the overview keeps the original SocialPaint covers and frames every section as Layout Card at every width (2376:27237): the cover inset at 336 by 188 on radius/xl with a border/raised hairline, the title, count and chevron inside the card (CJ, 2026-12-15). Phase L12, the sweep, ran `fit --fail` on every route in both themes at 1440, 1024 and 390 with zero failing findings after its fixes, `a11y` on every route at the same widths, and `figma-text-audit.js` on the library (14,831 text layers: no clipped, truncating, overflowing or stale text outside the Explorations page, which holds 10 clipped and 20 truncating; the tracking flags are the two rows below on Title tracking and unstyled text), and closed the dev sheet's Home, the saved line, the state screens and the last area cards, and gave every row still open a reason and an owner: CJ for a decision, Figma for the library to follow the code, Proposed for a component or token the system lacks, Later for work that waits on a screen or a Roadmap feature.

| Drift | Library | Code today | Closed in |
|---|---|---|---|
| Badge Inverse | A Style value | No tone for it; Figma only until a screen needs it | Later (when a screen needs it) |
| Home (J45) | The member library is Home: nav item, page title, phone tab and breadcrumbs. Its strings become Open Home (Insights empty), Back to Home (template chat), Saved to Home. (Edit panel) and “{name} is live on Home for your team.” (Publish dialog) | Home in the nav since L4, the page title and breadcrumbs since L5, the Publish dialog since L8 and Insights' empty state since L10; the phone tab since L13; the dev sheet since L12 | Closed (L12) |
| Template interview | A card on `surface/raised` with its own Field and Back, Skip and Fill in buttons (2171:108) | A chat: each question is an assistant turn, answered in the Composer, with Back, Skip and Build it as quick-reply chips; L6 kept it, since the card would change how the interview works, not only how it looks | Proposed (CJ) |
| Composer template Select | The Generate composer carries a template or size Select | Not built: Generate makes new designs from the brief, so nothing backs the choice and a control that does nothing is not allowed | Proposed (CJ) |
| Chat card Generating | State Generating shows progress in the preview | Not built: the chat list carries no running state, so a card cannot know a chat is still generating | Proposed |
| `shadow/composer-near`, `shadow/composer-far` | Gone with `Elevation/Composer` | Still in Figma and the tokens, unread; `operating-model.md` section 9 lists them for deletion | Figma (CJ) |
| Fill panel saved line | Show saved puts Saved on this device over Download | `SavedStatus` sits 8 over Download at the foot of the public link page's form, there and in its admin preview (the member fill page keeps no draft, so it draws none); below 1024 it stays with the form while Download is in the Action bar | Closed (L12) |
| Blend mode and Constraints (J44) | Blend mode and Constraints pop-ups backed by `TemplateField.blendMode` and `TemplateField.constraints`, with `blendMode` on variant overrides | Built (migration 0054): Blend is a Select of the six in the Layer section and a variation's own section, and Constraints are two Selects beside the pinned-edge widget in Position. Both are inline Inspector rows rather than pop-ups, and the Figma importer does not read either yet | CJ |
| Text sizing | Shrink, Wrap and Grow (D29) | Grows, Shrinks and Fills: `textSizing` is `free`, `shrink` or `fill`, so there is no Wrap to offer and Fills has no drawn place | CJ |
| Snap guides Spacing | Spacing shows the gap to a neighbour in a Caption/S pill | Align guides only; `canvasGesture` snaps to edges and centres and measures no gaps | Proposed |
| Loading, empty and error screens | Every page that loads data has all three on the Screens page, with the code's own titles (D44) | The same copy, per page (checked in L12: Crash, Home empty and Insights empty carry the code's strings), and a `shots.mjs` route for every loading, empty and error screen on the page; the Insights skeleton already matches. The System screens (Crash and the missing deployment config) have no route, since nothing in the dev backend can raise them on demand | Closed (L12) for the page states; Later for a System screens route |
| Icon `reorder` | The Form field row and Form panel draw Solar `reorder` | `grip`, the existing drag handle (L2, proposed to CJ) | CJ |
| Delta pill | Up on `wash/green`, Down on `feedback/error-surface`, Flat on `surface/sunken` | A Neutral Badge for every direction, the arrow carrying it (CJ, 2026-11-25: chrome colour comes from content) | CJ |
| Bar | Value over a `surface/soft` track; Accent, Ink and Warning tones | No Bar is drawn since L10: the Ranked list card shows its counts without share bars, and `BarTrack` went with them (the spacing audit's `surface/sunken` track and `accent/green` leader went too) | CJ (keep the atom for a future screen, or retire it in Figma) |
| Tab label | Default, Hover and Disabled in 13/20, Selected in Label/M | Label/M in every state, so a tab keeps its width when selected | CJ |
| Kbd | Shown in the Search field | `SearchField` draws it while the field is open, empty and unfocused; the library search closes an empty field on blur, so no route shows it yet. ⌘K works | CJ |
| Color dot callers | One atom for every colour circle | Onboarding's brand colours draw their own `ColorDot` in `onboarding/pieces`: the atom comes at 12 and 24 and onboarding draws 40 with a remove button, so L11 proposed a 40 size instead of changing the atom. L12 kept it: a new size is a component change, and the removable 40 dot is onboarding's alone | CJ (a 40 size on Color dot, proposed) |
| Status line | A molecule | None | Later (drafts are Roadmap and Test issues come with Test mode; L7 found no Spec place for it) |
| Page header rhythm | One title block (breadcrumb, title, meta 12 apart) with the actions aligned to its foot (`items-end`, 10:190) | The title is centred in the actions' 40 row, so the meta sits about 22 under the title's capitals when there are actions (12 without); the actions stay centred on the title | CJ (restructure `PageHeader` to the title block) |
| Sidebar drawing | The description puts the workspace switcher at the top and a theme toggle in the header; the drawing (10:189) shows the switcher under the account row and no toggle | Code follows the descriptions (D36) | Figma |
| Add slot looks | The Add slot entry (2175:1397) is a radius/lg slot with a `text/secondary` dashed edge and label; the Asset card's Add (35:485) is a radius/card tile with a 32 plus circle and a `border/control` edge; the Style list's Add row (40:2819) is 44 tall at radius/xl with a Label/S label | `AddSlot` draws all three (`variant` tile and row in the grids and lists, the entry's look otherwise); the entry's text needs to name the other two | Figma (CJ) |
| Manager header add | Breadcrumb, title, Save status and a Primary add action | No Primary add in the header: every collection ends in its Add slot, which the Add slot entry says to keep instead of a separate Add above it | CJ |
| Font row detail | Weights and format ("4 weights · WOFF2"), never the file name | The file's label, which Rename changes; the font record holds no weight count | CJ |
| Cards | Every card is solid with `Elevation/Card` and its edge, a `border/raised` border 0.5 at the top and bottom and 1 at the sides (J49; CJ, 2026-12-14); cards that show a graphic hold it inside their 8 padding with the copy under it, and the template graphic is the whole preview (J50) | The shared Card, Settings card and Metric match since L3, the member Template card since L5, the Chat card and Result card since L6, and the admin Template card and Hub cards since L7, and Brand Studio's Asset cards, Style lists and Import source cards since L9, and Insights' cards since L10, and Settings cards since L11, and Create templates' draft cards and New template's size tiles since L12. Three surfaces keep the even hairline on purpose: onboarding's colour and font cards are choices inside a step, drawn by the Onboarding patterns, and the template chat's Looks card is on a hidden route | Closed (L12) |
| Stat card sparkline | The Stat card's API lists Show sparkline, but neither the main component (34:323) nor the Insights screen (2130:9365) draws one | Built without it, as drawn | CJ |
| Top members | PHASE-L10 and the Ranked list card's Use name a Top members list beside Top templates | Not built: the Insights screen (2130:9365) draws one Ranked list card, Top templates, and `buildInsights` has no member ranking, so it would be a new feature (P3) | CJ |
| Link table row More | Copy and More on every row (36:567) | Insights' Public links card shows Copy only: More holds Revoke, which Insights never offered, and P3 adds no feature. Settings Sharing has used the shared Link table with Copy and More since L11. L12 kept it: since J66 Insights lists live links only, and Revoke there would be a new action on Insights (P3) | CJ |
| Title tracking (D41) | Titles track by size: -1.5% at 32, -1% at 28, -0.25% at 18 and 16, 0 at 14 (D56, which ended D41) | The same: the code follows the export, and `figma-text-audit.js` checks that scale | Closed (D56) |
| Unstyled text in the Home screens | Every text layer takes a text style | 24 layers on the Home page have no text style, though their face and letter spacing are on the scale, and two "View all" labels on the Screens page (in 2130:648 and 2130:689) still track at -2.3% (read 2026-12-31) | Figma |
| `text/tertiary` | Drawn on five components | Held at `text/secondary` in code (Q9) | When CJ answers Q9 |
| Floating glass | The phone Action bar and Tab bar, the Generate composer and every menu as the surface beneath at 65% with `Elevation/Glass` (J48); since J64 the fill and public link Download sits in the form's flow with no glass | The Tab bar and Action bar are glass since L13; the Generate composer since L6 | Closed (L13) |
| Glass dialogs and pop-ups | Modal, every dialog, Pop-up and the editor pop-ups, and the phone Sheet as glass at 65%, dialogs and Sheets over `surface/backdrop` with `Elevation/Backdrop` (J48) | Overlays are solid since D45 (CJ, 2026-12-14): `surface/raised`, `--elevation-overlay` and the `border/raised` edge, which every editor dialog and pop-up carries since L8, and the Sheet since L13 | Figma (D45) |
| Phone shell | Tab bar, Phone header, Action bar and Sheet on the Mobile page | Built in L13; since D46 (2026-12-15) the code has no Tab bar, Profile or Studio tab: the Phone header's menu opens the Sidebar's nav as a drawer | Open (D46, the library still draws the Tab bar) |
| Touch controls | Touch density at 44 with values at 16, Button L | Built in L13 below 1024 or on a coarse pointer | Closed (L13) |
| Phone member screens | Two-column grids, fill with a fixed Action bar, docked composer | Built in L13; the public link page is one column with the step's buttons in the Action bar (D53) | Closed (L13) |
| Phone editor | Quick edit | `QuickEdit` below 1024 | Closed (L13) |
| Public link page | The library's `/l/:token` screens and Device preview draw the Fill panel beside a Post preview; Upload field has one size, and every Input is filled | The two steps drawn in SocialPaint · Public Link Page (`IV0Ei0G7eO76SbISnMBT6S`, D53): the form's Card, then the caption's in its place, beside the graphic on its stage. Upload field gains Large, and this form's Inputs are outlined | Figma (D53) |

## 5. Checks

| Check | What it catches | When |
|---|---|---|
| `npm run ds:tokens:check` | Library token outputs out of step with the JSON | Every commit (`npm run verify`) |
| `npm run ds:docs:check` | The component reference out of step with `components.json` | Every commit |
| `npm run tokens:check` | `src/styles/tokens.css` out of step with its JSON, or a stylesheet that shadows a token | Every commit |
| `npm run icons:check` | Icons out of step with `icons.json` | Every commit |
| `scripts/design-system/figma-text-audit.js` through `use_figma` | Text in the library cut by a clipping frame (measured on its unclipped glyphs), text set to truncate, text past its parent, stale text boxes, tracking off the size scale, and text in any face but Inter Tight and Buvera | After any change to text styles or to a component that holds text; before each release |
| `scripts/design-system/figma-icon-audit.js` through `use_figma` | Icons whose vectors carry more than one color after an icon swap, such as a trash can left dark on a Danger button; `{ fix: true }` gives every vector the control's color | After swapping an icon in any control; before each release |
| The export counts (`tokens.md` section 5) | Tokens added or removed in Figma without a note | Every export |
| `node scripts/new-look/shots.mjs capture` and `compare` | Visual drift between a route and its components, both themes, 1440, 1024 and 390 | Every phase |
| `node scripts/new-look/shots.mjs fit`, with the glyph check L1 adds | Text truncated, spilling, squeezed or clipped by its own box, and (after L1) any glyph cut by an ancestor that clips: `overflow` hidden, clip, auto or scroll, `contain: paint`, `clip-path` or a line clamp, measured on the text's line boxes through a Range so descenders count. Ellipsis truncation passes only when the element carries its full text in a Tooltip or `title` | Every phase, both themes; zero clipped findings to merge |
| `shots.mjs a11y` | Focus order, names and contrast on every route | L12, and any phase that adds controls |
| `phase-reviewer` subagent | Rule breaks against this folder | Before every pull request |
| `fidelity-checker` subagent | Changes to how graphics render or export | When a phase touches rendering, export, import or template types |

## 6. Exceptions

An exception is a recorded difference that is allowed. Each one is a row in `decisions.md` with its reason, scope and review point; nothing else is an exception.

| Exception | Scope | Record |
|---|---|---|
| `editor/selection` below 3:1 on white and the stage | Selection outlines in the editor, always with handles and a label chip | J4 |
| `text/tertiary` held at `text/secondary` in code | The five components that draw it | Q9 |
| Template content uses tenant fonts and colors | Everything rendered by `SchemaRenderer` | `define.md` section 3 |
| Pop-ups that hold settings stay light | Color picker, Type settings and the other rail pop-ups, while menus are dark | J16 |
