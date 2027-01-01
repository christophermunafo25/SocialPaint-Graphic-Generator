import React, { useEffect, useMemo, useRef, useState } from "react";
import { DownloadIcon } from "@/app/components/icons";
import type {
  CompanyTemplateLink,
  InsightEvent,
  PublicLinkUsageRow,
  TemplateSchema,
} from "@/lib/types";
import type { Member } from "@/lib/stores/interfaces";
import { stores } from "@/lib/stores";
import { useAsync } from "@/lib/useAsync";
import { useAuth } from "@/lib/auth/AuthContext";
import {
  buildInsights,
  hasFilters,
  insightWindowStartIso,
  INSIGHTS_RANGES,
  platformsInUse,
  PUBLIC_MEMBER,
  RANGE_LABEL,
  type InsightsFilters,
  type InsightsMetric,
  type InsightsRange,
} from "@/lib/insights/buildInsights";
import { windowDates } from "@/lib/insights/digest";
import { PLATFORMS, type PlatformId } from "@/lib/templates/platforms";
import { useNarrowViewport } from "@/lib/viewport";
import { routeToUrl, useRouter, type Route } from "../../router";
import { Page } from "../layout/Page";
import { ErrorState } from "../ErrorState";
import { Button, IconButton, PageHeader, Skeleton } from "../primitives";
import { revealFocused } from "../primitives/revealFocused";
import { usePhoneHeader } from "../mobile/phoneChrome";
import { useLinkClick } from "./brand/useLinkClick";
import { isLinkLive } from "./LinkTable";
import { ChangeBadge, changeCopy } from "./insights/ChangeBadge";
import { StatCard } from "./insights/StatCard";
import { KPIS } from "./insights/kpis";
import { TrendCard } from "./insights/TrendCard";
import { RankedListCard } from "./insights/RankedListCard";
import { PublicLinksCard } from "./insights/PublicLinksCard";
import { FilterMenu, type FilterOption } from "./insights/FilterMenu";
import { downloadInsightsCsv } from "./insights/exportCsv";

const RANGE_OPTION: Record<InsightsRange, string> = {
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  "90d": "Last 90 days",
  "12m": "Last 12 months",
};

const METRIC_NAME: Record<InsightsMetric, string> = {
  exports: "Exports",
  opens: "Opens",
  posted: "Posts to LinkedIn",
};

/** As its nav row says (J77). */
const TITLE = "Insights";

type DashboardRoute = Extract<Route, { name: "dashboard" }>;

/** Insights (library screen 2130:9365; PHASE-L10.md): Export CSV in the top
 * bar, the filters, the Stat row, the Chart card beside Top templates, and
 * Public links. The 30-day summary is gone (CJ,
 * 2026-12-15). The range and the filters live in the URL; every number
 * compares with the previous window of the same length. Events are
 * recorded in SchemaRenderer and the public link functions; this page
 * only reads. */
export function Dashboard(route: Omit<DashboardRoute, "name">) {
  const { company } = useAuth();
  const { navigate } = useRouter();
  const linkTo = useLinkClick();
  const narrow = useNarrowViewport();
  const activeRange = route.range ?? "30d";
  const activeMetric = route.metric ?? "exports";

  // Four independent loads (one failed card never blanks the page). The
  // events cover the previous window too, so the comparisons come from the
  // same read.
  const eventsState = useAsync<InsightEvent[] | null>(
    () =>
      company
        ? stores.usage.getInsightEvents(
            company.id,
            insightWindowStartIso(activeRange, company.timezone),
          )
        : Promise.resolve(null),
    [company, activeRange],
  );
  const templatesState = useAsync<TemplateSchema[]>(
    () => (company ? stores.templates.listAll(company.id) : Promise.resolve([])),
    [company],
  );
  const peopleState = useAsync<Member[]>(
    () => (company ? stores.people.list(company.id) : Promise.resolve([])),
    [company],
  );
  const linkUsageState = useAsync<PublicLinkUsageRow[]>(
    () => (company ? stores.usage.getPublicLinkUsage(company.id) : Promise.resolve([])),
    [company],
  );

  // Each live link's expiry, for the Public links card's Expires column and
  // its Expiring badge. A failed read leaves the expiries unknown.
  const linkListState = useAsync<CompanyTemplateLink[]>(
    () => (company ? stores.publicLinks.listAll(company.id) : Promise.resolve([])),
    [company],
  );

  // A range change keeps the current numbers visible (dimmed) until the new
  // window lands: the page never blanks after its first load. The events
  // are kept with the range that fetched them, so a stale render stays
  // consistent.
  const [loaded, setLoaded] = useState<{ events: InsightEvent[]; range: InsightsRange } | null>(
    null,
  );
  // Stored only when the read itself changes: on the render where the range
  // changes, eventsState still holds the old window's events, and pairing
  // them with the new range would draw (and roll to) numbers that are
  // neither. The ref gives the range the settled read was made for.
  const rangeRef = useRef(activeRange);
  rangeRef.current = activeRange;
  useEffect(() => {
    if (eventsState.status === "ready" && eventsState.data) {
      setLoaded({ events: eventsState.data, range: rangeRef.current });
    }
  }, [eventsState]);
  const refreshing = eventsState.status === "loading" && loaded !== null;

  // The headline numbers roll only when new numbers land after the member
  // changed the range or a filter (PROMPT.md section 7.7). A change arms
  // it; the render that lands the new numbers plays it and disarms it, so
  // a first load or a background refresh swaps at once.
  const [roll, setRoll] = useState(false);

  const templates = useMemo(
    () => (templatesState.status === "ready" ? templatesState.data : []),
    [templatesState],
  );
  const members = useMemo(
    () => (peopleState.status === "ready" ? peopleState.data : []),
    [peopleState],
  );

  // An id the workspace doesn't have reads as "all" (the route keeps it
  // until the next choice).
  const filters: InsightsFilters = {
    templateId: templates.some((t) => t.id === route.template) ? route.template : null,
    member:
      route.member === PUBLIC_MEMBER || members.some((m) => m.userId === route.member)
        ? route.member
        : null,
    platform: route.platform ?? null,
  };

  const insights = useMemo(
    () =>
      loaded && company
        ? buildInsights({
            events: loaded.events,
            templates,
            range: loaded.range,
            timeZone: company.timezone,
            filters,
          })
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loaded, templates, company, filters.templateId, filters.member, filters.platform],
  );

  useEffect(() => {
    if (roll && !refreshing) setRoll(false);
    // Disarm once the numbers this change asked for have landed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [insights]);

  const go = (patch: Partial<Omit<DashboardRoute, "name">>) => {
    // Arm only for a choice that changes something: re-picking the current
    // option lands no new numbers, and an armed roll would wait for the
    // next change the member did not make.
    const keys = ["range", "template", "member", "platform"] as const;
    if (keys.some((k) => k in patch && patch[k] !== route[k])) setRoll(true);
    // A filter is a view of the page, not a place: changes replace the
    // history entry, so Back leaves Insights. Defaults stay off the URL.
    navigate(
      {
        name: "dashboard",
        range: route.range,
        metric: route.metric,
        template: route.template,
        member: route.member,
        platform: route.platform,
        ...patch,
      },
      { replace: true },
    );
  };

  const templateOptions: FilterOption[] = [
    { value: null, label: "All templates" },
    ...[...templates]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((t) => ({ value: t.id, label: t.name })),
  ];
  const memberOptions: FilterOption[] = [
    { value: null, label: "All members" },
    ...[...members]
      .sort((a, b) => (a.name ?? a.email).localeCompare(b.name ?? b.email))
      .map((m) => ({ value: m.userId, label: m.name ?? m.email })),
    { value: PUBLIC_MEMBER, label: "Public links" },
  ];
  const platformOptions: FilterOption[] = [
    { value: null, label: "All platforms" },
    ...platformsInUse(templates).map((id) => ({
      value: id,
      label: PLATFORMS.find((p) => p.id === id)?.label ?? id,
    })),
  ];
  const labelOf = (options: FilterOption[], value: string | null | undefined) =>
    options.find((o) => o.value === value)?.label;

  const runExport = () => {
    if (!insights || !loaded || !company) return;
    const active = [
      labelOf(templateOptions, filters.templateId),
      filters.member ? labelOf(memberOptions, filters.member) : undefined,
      filters.platform ? labelOf(platformOptions, filters.platform) : undefined,
    ].filter((x): x is string => !!x && !x.startsWith("All "));
    downloadInsightsCsv(insights.templateRows, loaded.range, company.timezone, active);
  };
  // Nothing recorded at all in the fetched span: the whole-page empty state
  // (D12), unless a filter is narrowing it (then the cards read zero).
  const unused = loaded?.events.length === 0 && !refreshing && !hasFilters(filters);
  // Export CSV keeps its place in the bar in every state, and works while
  // the numbers it saves are on the page. Below 1024 it is the Phone
  // header's action (L13).
  const header = (
    <PageHeader
      title={TITLE}
      actions={
        !narrow && (
          <Button
            kind="neutral"
            icon={DownloadIcon}
            disabled={!insights || unused || eventsState.status === "error"}
            onClick={runExport}
          >
            Export CSV
          </Button>
        )
      }
    />
  );
  usePhoneHeader({
    actions: (
      <IconButton
        variant="ghost"
        icon={DownloadIcon}
        label="Export CSV"
        disabled={!insights}
        onClick={runExport}
      />
    ),
  });

  // Insights filters (41:2657): four Selects 160 wide, 8 apart.
  const filterRow = (
    <div className="sp-bar sp-in-filters" onFocus={revealFocused} role="group" aria-label="Filters">
      <FilterMenu
        name="Date range"
        value={activeRange}
        options={INSIGHTS_RANGES.map((r) => ({ value: r, label: RANGE_OPTION[r] }))}
        onChange={(v) => go({ range: v === "30d" || !v ? undefined : (v as InsightsRange) })}
      />
      <FilterMenu
        name="Template"
        value={filters.templateId ?? null}
        options={templateOptions}
        onChange={(v) => go({ template: v ?? undefined })}
      />
      <FilterMenu
        name="Member"
        value={filters.member ?? null}
        options={memberOptions}
        onChange={(v) => go({ member: v ?? undefined })}
      />
      <FilterMenu
        name="Platform"
        value={filters.platform ?? null}
        options={platformOptions}
        onChange={(v) => go({ platform: (v as PlatformId | null) ?? undefined })}
      />
    </div>
  );

  if (eventsState.status === "error") {
    return (
      <Page layout={{ className: "sp-in-page" }} header={header}>
        <ErrorState
          title="We couldn't load your usage data."
          detail="Check your connection and try again."
          onRetry={eventsState.retry}
        />
      </Page>
    );
  }

  if (!loaded) return <InsightsSkeleton header={header} />;

  if (unused) {
    return (
      <Page layout={{ className: "sp-in-page" }} header={header}>
        <section className="sp-in-card sp-in-empty" aria-labelledby="sp-in-empty-title">
          <h2 id="sp-in-empty-title" className="t-title-card">
            No usage yet
          </h2>
          <a
            className="ui-reset ui-fill ui-ring ui-btn"
            data-kind="primary"
            data-size="md"
            href={routeToUrl({ name: "portal" })}
            onClick={linkTo({ name: "portal" })}
          >
            <span className="t-label-m">Open Library</span>
          </a>
        </section>
      </Page>
    );
  }

  const rangeLabel = RANGE_LABEL[loaded.range];
  const filtered = hasFilters(filters);
  const scopedTemplateIds = new Set(insights?.templateRows.map((r) => r.templateId));
  const linkList = linkListState.status === "ready" ? linkListState.data : null;
  const linkById = new Map(linkList?.map((l) => [l.id, l]));
  const now = Date.now();
  // Live links only: not revoked, and (when the link list says so) not past
  // their expiry or open limit.
  const activeLinks =
    linkUsageState.status === "ready"
      ? linkUsageState.data.filter((l) => {
          if (l.revokedAt) return false;
          if (filtered && !scopedTemplateIds.has(l.templateId)) return false;
          const link = linkById.get(l.linkId);
          return !link || isLinkLive(link, now);
        })
      : [];
  const expiries = linkList ? new Map(linkList.map((l) => [l.id, l.expiresAt])) : null;

  return (
    <Page layout={{ className: "sp-in-page" }} header={header}>
      {insights && (
        <div className="sp-in-content" aria-busy={refreshing || undefined}>
          {filterRow}

          <div className="sp-in-results">
            <div className="sp-in-stats">
              {KPIS.map(({ key, label, series }) => (
                <StatCard
                  key={key}
                  label={label}
                  series={series}
                  value={insights.kpis[key].current.toLocaleString("en-US")}
                  roll={roll && !refreshing}
                  delta={<ChangeBadge change={insights.kpis[key].change} />}
                  comparison={`vs previous ${rangeLabel}`}
                />
              ))}
            </div>

            <div className="sp-in-row">
              <TrendCard
                metric={activeMetric}
                onMetricChange={(m) => go({ metric: m === "exports" ? undefined : m })}
                series={insights.series[activeMetric]}
                range={loaded.range}
                rangeNote={windowDates(insights.window, loaded.range)}
                summary={`${METRIC_NAME[activeMetric]} over the last ${rangeLabel}: ${insights.kpis[activeMetric].current.toLocaleString("en-US")}, ${changeCopy(insights.kpis[activeMetric].change).toLowerCase()}`}
              />
              <RankedListCard
                id="sp-in-top"
                title="Top templates"
                items={insights.topTemplates.map((t) => ({
                  id: t.templateId,
                  name: t.name,
                  count: t.exports,
                  to: { name: "builder", templateId: t.templateId },
                }))}
                viewAll={{ name: "adminTemplates" }}
                empty="No exports in this range."
                error={
                  templatesState.status === "error" ? { retry: templatesState.retry } : undefined
                }
              />
            </div>
          </div>

          {activeLinks.length > 0 && (
            <PublicLinksCard links={activeLinks} counts={insights.linkCounts} expiries={expiries} />
          )}
        </div>
      )}
    </Page>
  );
}

/** The first load (2178:12377): each part's shape, so nothing jumps when
 * data lands. */
function InsightsSkeleton({ header }: { header: React.ReactNode }) {
  return (
    <Page layout={{ className: "sp-in-page" }} header={header}>
      <div className="sp-in-content" role="status" aria-busy="true" aria-label="Loading Insights">
        <div className="sp-bar sp-in-filters">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="sp-in-filter" height="var(--size-control)" radius="pill" />
          ))}
        </div>
        <div className="sp-in-results">
          <div className="sp-in-stats">
            {KPIS.map(({ key, label, series }) => (
              <StatCard key={key} label={label} series={series} value="" loading />
            ))}
          </div>
          <div className="sp-in-row">
            <div className="sp-in-card sp-in-trend">
              <Skeleton width="100%" height={273} />
            </div>
            <div className="sp-in-card sp-in-list">
              <Skeleton width="100%" height={155} />
            </div>
          </div>
        </div>
      </div>
    </Page>
  );
}
