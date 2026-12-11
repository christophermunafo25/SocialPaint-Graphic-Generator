# Phase L4: Shell

Part of the component library program. Run it the way `IMPLEMENT.md` says: read section 1 there first, then this prompt, then build straight through.

## Goal

Every Sidebar route sits on the library's App shell: a white shell, the Sidebar with its groups and the Create templates label, the Page header, and the Page footer.

## Build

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

- **App shell**: main on `surface/shell` (was `surface/page`), `border/subtle` hairlines between regions, main padded 32 top and 40 sides, content 1120 at 1440. The four layouts: Sidebar, Sidebar and sub nav, Editor, Focused.
- **Sidebar**: 240 expanded and 68 collapsed; header (lockup at 18, theme toggle, collapse); Workspace switcher at the top with its dark menu; Content group (Brand Templates, Generate); Studio group (Create templates, Brand Studio, Insights); spacer; Account row. 12 padding, 24 between groups, nav items 32 tall. The label "Create templates" replaces "Creator" (D26) in the nav, and in every page title and breadcrumb this phase touches; routes keep their paths (J5). Search stays out until command search exists (R5). Below 1024 the mobile bar keeps today's behavior with the new tokens.
- **Page header**: breadcrumb one level up, Title/Page, meta in Body/S built from real counts, up to two actions with the Primary last, 12 between the breadcrumb, title and meta.
- **Page footer**: Terms of Service and Privacy Policy on every Sidebar page.

## Done when

Every Sidebar route renders in the new shell and header in both themes, expanded and collapsed (`shots capture --collapsed`), at 1440, 1024 and 390, with `fit` clean.
