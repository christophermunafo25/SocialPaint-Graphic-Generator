# Phase L10: Insights

Part of the component library program. Run it the way `IMPLEMENT.md` says: read section 1 there first, then this prompt, then build straight through.

## Goal

Insights matches the library.

## Build

| Component | Layer | Status | Figma | Code |
|---|---|---|---|---|
| [Stat card](../../design-system/components/molecules.md#stat-card) | Molecule | Spec | `34:323` | `Dashboard` |
| [Link table row](../../design-system/components/molecules.md#link-table-row) | Molecule | Spec | `36:567` | `SharingSection` |
| [Insights filters](../../design-system/components/patterns.md#insights-filters) | Pattern | Spec | `41:2657` | `FilterMenu` |
| [Stat row](../../design-system/components/patterns.md#stat-row) | Pattern | Spec | `41:2686` | `Dashboard` |
| [Chart card](../../design-system/components/patterns.md#chart-card) | Pattern | Spec | `2090:3030` | `TrendCard` |
| [Ranked list card](../../design-system/components/patterns.md#ranked-list-card) | Pattern | Spec | `41:2812` | `TopTemplatesCard` |
| [Public links card](../../design-system/components/patterns.md#public-links-card) | Pattern | Spec | `2309:46193` | `PublicLinksCard` |

- **Insights filters**: period, template, member and platform, Export CSV at the end; every card changes at once; in the URL.
- **No summary** (J60): remove the digest card (`.sp-in-digest`) and its skeleton from `Dashboard`; the page opens on the filters.
- **Stat row**: four Stat cards (Exports, Opens, Posted to LinkedIn, Active members): Title/Metric value, 30-day sparkline in the series accent, Delta pill and comparison. Add `StatCard` and move the KPI cards in `Dashboard` onto it.
- **Chart card**: metric switch, range, Tooltip; hovered day `accent/green`, others `tint/green`, zero days a 2px `border/strong` tick; axes in Caption/S (on `text/secondary` until Q9 is answered).
- **Ranked list card**: Top templates and Top members, a name and count per row with no bars, stretched to the Chart card's height beside it.
- **Public links card**: the last card, the Link table row header and one Active or Expiring row per live link, most exports first, five at most, no bars; on phones a stacked list with a Copy Icon button (J60).
- **Link table row**: the public links table (shared with Settings Sharing in L11).
- Keep the page title as it is today (Q3).

## Done when

`/insights` matches in both themes with `fit` clean.
