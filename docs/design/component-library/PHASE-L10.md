# Phase L10: Insights

Part of the component library program. Run it the way `IMPLEMENT.md` says: read section 1 there first, then this prompt, then build straight through.

## Goal

Insights matches the library.

## Build

| Component | Layer | Status | Figma | Code |
|---|---|---|---|---|
| [Stat card](../../design-system/components/molecules.md#stat-card) | Molecule | Spec | `34:323` | `Dashboard` |
| [Link table row](../../design-system/components/molecules.md#link-table-row) | Molecule | Spec | `36:567` | `SharingSection` |
| [Insights summary](../../design-system/components/patterns.md#insights-summary) | Pattern | Spec | `41:2646` | `Dashboard` |
| [Insights filters](../../design-system/components/patterns.md#insights-filters) | Pattern | Spec | `41:2657` | `FilterMenu` |
| [Stat row](../../design-system/components/patterns.md#stat-row) | Pattern | Spec | `41:2686` | `Dashboard` |
| [Chart card](../../design-system/components/patterns.md#chart-card) | Pattern | Spec | `2090:3030` | `TrendCard` |
| [Ranked list card](../../design-system/components/patterns.md#ranked-list-card) | Pattern | Spec | `41:2812` | `TopTemplatesCard` |

- **Insights filters**: period, template, member and platform, Export CSV at the end; every card changes at once; in the URL.
- **Insights summary**: three sentences built only from the numbers on the page, figures in Medium, on `wash/green` with a `tint/green` edge, kept in Light mode in Dark (J43).
- **Stat row**: four Stat cards (Exports, Opens, Posted to LinkedIn, Active members): Title/Metric value, 30-day sparkline in the series accent, Delta pill and comparison. Add `StatCard` and move the KPI cards in `Dashboard` onto it.
- **Chart card**: metric switch, range, Tooltip; hovered day `accent/green`, others `tint/green`, zero days a 2px `border/strong` tick; axes in Caption/S (on `text/secondary` until Q9 is answered).
- **Ranked list card**: Top templates and Top members, a name and count per row with no bars, stretched to the Chart card's height beside it.
- **Link table row**: the public links table (shared with Settings Sharing in L11).
- Keep the page title as it is today (Q3).

## Done when

`/insights` matches in both themes with `fit` clean.
