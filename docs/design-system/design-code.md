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
| The Context collection's Editor mode | `data-context="editor"` on the template editor's root, which sets `--radius-control` and `--radius-card` to 5 and 8 | `foundations.md` section 4, `tokens.md` section 1 |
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

What differs between the library and the code on 2026-12-13, and the phase that closes each item. Phase L1 closed the token source, the text styles, the effect names and the field, button and card corners (the editor root carries `data-context="editor"`, and the Modal and the colour popover, which Radix portals to the page body, carry it themselves through `UiContextProvider`).

| Drift | Library | Code today | Closed in |
|---|---|---|---|
| Fields | Filled, no border, Default and Compact densities | Outlined on `surface/field`, one density | L2 |
| Icon button sizes | 32, 30, 28, 24 | `md` (36) and `sm` (28) | L2 |
| Chip count | A Count text property | No count prop | L2 |
| Color dot | Its own atom | Drawn inside `VariationTile` | L2 |
| Badge Inverse | A Style value | No tone for it; Figma only until a screen needs it | Not planned |
| Library icon roles | 13 roles that components use, drawn in the library (`icons.md` section 5) | Not in `icons.json` | L2 |
| Tooltips, Toasts | Dark on `menu/*` in both themes | Light surfaces | L3 |
| Brand Studio covers | SocialPaint brand art per family, drawn in Figma on brand tokens, one family per cover (J42) | Gradient webp images in `src/assets/socialpaint/brand-studio/`, some mixing families | L9 |
| Dropdowns (Menu, Composer menu) | Floating glass on `text/*` and `state/hover` (J40) | Light surfaces with a shadow | L3 (Menu), L6 (Composer menu) |
| Home (J45) | The member library is Home: nav item, page title, phone tab and breadcrumbs. Its strings become Open Home (Insights empty), Back to Home (template chat), Saved to Home. (Edit panel) and “{name} is live on Home for your team.” (Publish dialog) | Brand Templates in `Sidebar`, `Portal`, `TemplateUsePage`, `GeneratePage`, `Dashboard`, `TemplateChatPage`, `EditorPanel`, `PublishDialog` and the dev sheet | L4 (nav), L5 (title, breadcrumbs), L6, L8, L10, L13 (tab) |
| Insights summary | None: the page opens on the filters (J60) | The digest card (`.sp-in-digest`) at the top of `Dashboard`, and its skeleton | L10 |
| Label/XS caps | Badges and nav group labels in capitals at 0% tracking (J61) | `Badge` (`Chips.tsx`) and the Sidebar group label (`.sp-shell-nav__group`) use `.t-label-xs` in sentence case; switch them to `.t-label-xs-caps` | L2 (Badge), L4 (Sidebar) |
| Public links card | No bars; Opens, Exports, Last used, Expires, the status Badge, Copy and More, as Link table rows; a stacked list on phones (J60) | `PublicLinksCard` draws an export bar and shows only Opens, Exports and Copy, with no status or More | L10 |
| Fill panel saved line | Show saved puts Saved on this device over Download | `SavedStatus` beside the public link's buttons | L5 |
| Caption box | Content at rest (no fill, a hairline, field words on text/primary, the template's on text/secondary), the field look on hover, a Text area on focus (J63) | `DetailsPanel` draws a TextArea in the field style at all times, in one color | L5 |
| Fill panel Download | The panel's last item, in the form's flow at radius/xl with no glass; Variation before Size (J64) | A pinned footer at the panel's foot; Size above Variation | L5 |
| Studio section tile | Desktop is a tile with no frame and the cover at radius/card (J17); phones are framed cards with Elevation/Card and the cover at radius/xl (J65) | `BrandOverview` draws a card with a `border/raised` hairline at every width, the cover at `radius/lg` | L9 |
| Figma connect form | The field and Connect on one row centered on the field, the error under that row | `.sp-st-token` aligns Connect to the bottom of the field, so an error pushes it down | L11 |
| Control heights | Buttons, dropdowns and fields hug a 16 content line with 16 sides and 12 above and below, landing on 40 (30 in the editor, 44 on phones); Small buttons 28 (J52, J55) | `--size-control-md` 32 for buttons and fields | L3 |
| Dialog header | One molecule on top of every dialog: Title/Section, an optional Primary action at 32 and the 32 close (J59) | No `ModalHeader`; each dialog draws its own title and close inside `ModalPanel` | L3 |
| Corners under 7 | Nothing rounds under 7; thin bars and grabbers are pills (J56). The scale tokens already carry it in `src/styles/tokens.css` | Five drawn corners under 7: the fill swatch in `SelectionToolbar` (3), the shape glyphs in `CanvasSizePicker` (2), `.sp-tchat-skeleton__bar` (6), `.sp-nav-toggle__bar` (2) | L4 (nav toggle), L6 (skeleton bar), L8 (editor) |
| Public link row | Copy and More; Revoke inside More as a Danger item (J53) | Copy and Revoke side by side in `SharingSection` | L11 |
| Editor dialogs and pop-ups | Publish, Import, Auto build, Background reflow, Size gallery, Shortcuts, Color picker, Effects, Canvas size and Icon picker drawn in the Editor context; Blend mode, Constraints and Snap guides are new in L8, with their field properties (J44) | Built per dialog with their own styles | L8 |
| Loading, empty and error screens | Every page that loads data has all three on the Screens page, with the code's own titles (D44) | The same copy, per page; the Insights skeleton already matches | L12 |
| Menu row | A molecule | Drawn inside `AttachMenu` | L3 |
| Section heading | A molecule | Drawn inside `PlatformShelf` and others | L3 |
| Status line | A molecule | None | L7 (drafts are Roadmap; Test issues later) |
| App shell | White shell (`surface/shell`) for Sidebar and main, hairlines between regions | Main on `surface/page` | L4 |
| Top bars | 48 tall | 56 | L7, L8 |
| Cards | Every card is solid with `Elevation/Card` and no border (J49); cards that show a graphic hold it inside their 8 padding with the copy under it, and the template graphic is the whole preview (J50) | A `border/raised` border and no shadow; template thumbnails inside a gray well | L3 (Card), L5, L6, L7, L9, L10, L11 |
| Stat card | A molecule with sparkline and Delta pill | KPI cards in `Dashboard` | L10 |
| Manager header | Save status and the add action centered vertically on the breadcrumb and title together | `PageHeader` puts the breadcrumb above its row and centers the actions on the title alone | L9 |
| Asset card | One molecule for colors, logos and images | Three separate card drawings | L9 |
| Save status | Undo stays live after save | Undo disabled after save | L9 |
| `text/tertiary` | Drawn on five components | Held at `text/secondary` in code (Q9) | When CJ answers Q9 |
| Floating glass | The phone Action bar and Tab bar, the Generate composer and every menu as the surface beneath at 65% with `Elevation/Glass` (J48) | Solid bars and a white composer with `--elevation-composer` | L6 (composer), L13 (phone bars) |
| Glass dialogs and pop-ups | Modal, every dialog, Pop-up and the editor pop-ups, and the phone Sheet as glass at 65%, dialogs and Sheets over `surface/backdrop` with `Elevation/Backdrop` (J48) | Dialogs on `surface/raised` with `--elevation-floating` over `--surface-scrim` (`ShortcutsPanel`, `BackgroundReflowDialog`, `primitives.css`); pop-ups on `surface/raised` with `--elevation-overlay` | L3 (Modal, Pop-up, Menu), L8 (editor dialogs and pop-ups), L13 (Sheet) |
| Phone shell | Tab bar (Home, Generate and Profile, with Studio for admins, J58), Phone header, Action bar and Sheet on the Mobile page; Terms, Privacy and Appearance live in Profile | A top bar with the logo, a theme toggle and a menu drawer; Terms and Privacy on every page | L13 |
| Touch controls | Touch density at 44 with values at 16, Button L | 32 controls with 13 values on phones | L13 |
| Phone member screens | Two-column grids, fill with a fixed Action bar, docked composer | Sideways shelves, a sticky bar over the form, a squeezed composer | L13 |
| Phone editor | Quick edit | "The builder needs a bigger screen" | L13 |

## 5. Checks

| Check | What it catches | When |
|---|---|---|
| `npm run ds:tokens:check` | Library token outputs out of step with the JSON | Every commit (`npm run verify`) |
| `npm run ds:docs:check` | The component reference out of step with `components.json` | Every commit |
| `npm run tokens:check` | `src/styles/tokens.css` out of step with its JSON, or a stylesheet that shadows a token | Every commit |
| `npm run icons:check` | Icons out of step with `icons.json` | Every commit |
| `scripts/design-system/figma-text-audit.js` through `use_figma` | Text in the library cut by a clipping frame (measured on its unclipped glyphs), text set to truncate, text past its parent, stale text boxes, tracking off the size scale | After any change to text styles or to a component that holds text; before each release |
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
| Pop-ups that hold settings are glass, like menus | Color picker, Type settings and the other rail pop-ups (J48, which ends this exception from J16) | J48 |
