# Studio, Phase S2: Shell

Put every page in the Studio shell: the 240 flush sidebar with the workspace switcher and the Studio group, the page header pattern in the content, and "Creator" as the area's name. Page bodies keep their layouts until their own phases.

## 1. Read these first

- `IMPLEMENT.md` sections 1 to 4, and `PLAN.md` (P1 to P5).
- `docs/design-system/patterns.md` sections 1 and 2, `components.md` (Sidebar, Nav Item, Icon Button, Page header and Breadcrumb), `foundations.md` sections 3, 6 and 9.
- `docs/design-system/decisions.md`: D9, D11, D16, J3, J5, J8.
- The frames: the Sidebar component `8:30`, Nav Item `6:106`, the page headers on 01 `10:2`, 02 `11:254` and 03 `12:378`, and 01's Dark twin `25:2488`.
- Today's code: `AppShell.tsx`, `Sidebar.tsx`, `areas.ts`, `primitives/PageHeader.tsx`, `primitives/Navigation.tsx`, `shell.css`.

## 2. Invariants

- Routes keep their paths (J5). Collapse, the rail and the mobile bar keep their behavior and their remembered state.
- No page body changes layout in this phase, beyond moving its title into the new header.

## 3. Steps

Commit after each step with `npm run verify` green.

1. **Sidebar.** Build it from `8:30`: `--layout-sidebar-width` (240, replacing the 280 in `shell.css`), `surface/shell`, a `border/subtle` hairline on the right, square corners, `space/12` padding, rows `space/2` apart.
   - Top: the lockup at 18 and Collapse.
   - The workspace switcher: the mark on `plate/dark` in a 30 tile, the workspace name in Label/M, its domain in Caption/M on `text/secondary`, a chevron. It opens a Menu with the account's workspaces, switching the way Settings › Workspaces does today, and Workspace settings.
   - Brand Templates and Generate, then the group label "Studio" in Label/XS on `text/secondary`, then Creator, Brand Studio and Insights. Admin-only items stay admin-only, as today.
   - The account row at the bottom: avatar, name, role, and a Settings Icon Button that opens Settings and shows as selected while Settings is open. Settings leaves the nav list.
   - Leave out the Search row (P4).
   - Nav Items: `text/item` at rest, `state/hover`, `state/selected` under `text/primary` when current, with `aria-current="page"`. Icons keep their shape when selected.
2. **Rail and mobile bar.** The collapsed rail shows the mark alone, the switcher's tile, and the nav icons with tooltips. Below 1024 the mobile bar carries the same destinations. Both take the new tokens and icons.
3. **Page header.** Rebuild `PageHeader` to `patterns.md` section 2: an optional one-level breadcrumb, the title in Title/Page, an optional status badge, a meta line in Body/S, and actions on the right with the primary last. The area icon and the 64 header row go (J8); a page's title moves into its content, inside the main inset (`space/32` top, `space/40` sides and bottom, D16). Keep every page's actions and their order.
4. **Creator.** Every visible "Template Builder" or "Templates" that names the admin area becomes "Creator": the nav label, page titles, breadcrumbs, document titles, empty states ("Open Template Builder" in `Portal.tsx` becomes "Open Creator"), aria labels and tests. The member library stays "Brand Templates". Comments that describe the label follow.
5. **Dark.** The sidebar sits a step lighter than the page (`surface/shell` on `surface/page`); check 01's Dark twin.

## 4. Checks

- `npm run verify`, the `phase-reviewer`.
- `.shots/after` beside `.shots/before` and beside the frames: the sidebar matches `8:30` in both themes, every page's header follows the pattern, nothing in the page bodies moved.
- Keyboard: Tab reaches the switcher, every nav item, the account row and Settings in order; focus rings show; Esc closes the switcher's menu.

## 5. Out of scope

Page bodies (S3 onward), command search (R5), and anything Roadmap.
