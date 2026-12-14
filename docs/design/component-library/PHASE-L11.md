# Phase L11: Settings, sign in and onboarding

Part of the component library program. Run it the way `IMPLEMENT.md` says: read section 1 there first, then this prompt, then build straight through.

## Goal

Settings, sign in and onboarding match the library.

## Build

| Component | Layer | Status | Figma | Code |
|---|---|---|---|---|
| [Setting row](../../design-system/components/molecules.md#setting-row) | Molecule | Spec | `34:448` | `settingsShared` |
| [Workspace row](../../design-system/components/molecules.md#workspace-row) | Molecule | Spec | `35:585` | `WorkspacesCard` |
| [Member row](../../design-system/components/molecules.md#member-row) | Molecule | Spec | `35:654` | `PeopleSection` |
| [Invite bar](../../design-system/components/molecules.md#invite-bar) | Molecule | Spec | `35:697` | `PeopleSection` |
| [Settings nav](../../design-system/components/patterns.md#settings-nav) | Pattern | Spec | `43:2732` | `SettingsAdmin` |
| [Settings card](../../design-system/components/patterns.md#settings-card) | Pattern | Spec | `43:3178` | `SettingsCard` |
| [Pre-app shell](../../design-system/components/patterns.md#pre-app-shell) | Pattern | Spec | `2127:3234` | `PreAppShell` |
| [Auth art panel](../../design-system/components/organisms.md#auth-art-panel) | Organism | Spec | `2126:306` | `AuthPanel` |
| [Workspace preview](../../design-system/components/molecules.md#workspace-preview) | Molecule | Spec | `2126:177` | `WorkspacePreview` |
| [Progress segments](../../design-system/components/molecules.md#progress-segments) | Molecule | Spec | `2126:44` | `ProgressSegments` |
| [Figma connect form](../../design-system/components/molecules.md#figma-connect-form) | Molecule | Spec | `2174:7205` | `FigmaConnectForm` |

- **Settings nav** (216): Workspace, People, Sharing, Integrations, Plan and usage; then Account and Advanced apart. Members reach Account only.
- **Settings card** (760; Sharing's table card 1000): header with the title and at most one action; Setting rows with no description lines; Workspace rows (current with a dark initials mark and a Current badge); Member rows (You locked, Member, Invited with Resend; More with Remove and Transfer ownership); the Invite bar (several emails at once, disabled until valid); Link table rows from L10. Danger zone last, on a `feedback/error-surface` edge, destructive buttons on the right. Transfer is disabled while you are the only member, with its reason in a Tooltip.
- **Link table row** (Sharing): Copy and More only; Revoke moves into More as a Danger item after a Divider, keeping its confirm dialog (J53).
- **Figma connect form**: the field and Connect share one row, centered on the field; the error sits under that row, so Connect never moves when it appears. `.sp-st-token` aligns to the bottom today, which drops Connect below the field when an error shows.
- **Sign in and onboarding**: no library pattern (Q12). Today's layouts, rebuilt from library components at `size/control-lg` (40), the lockup at 24.

## Done when

`/settings/*`, sign in and `/onboarding` match in both themes with `fit` clean.
