import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChecklistIcon,
  CreatorIcon,
  GridIcon,
  ListIcon,
  PlusIcon,
  SearchIcon,
  UndoIcon,
} from "@/app/components/icons";
import type { TemplateSchema, UsageSummary } from "@/lib/types";
import { stores } from "@/lib/stores";
import { useAsync } from "@/lib/useAsync";
import { useAuth } from "@/lib/auth/AuthContext";
import { useBrand } from "@/lib/brand/BrandContext";
import { seedStarterTemplates } from "@/lib/templates/starters/seed";
import { consumeSeedNotice } from "@/lib/templates/starters/seedNotice";
import { useRouter, type LibrarySort, type Route } from "../../router";
import { Page } from "../layout/Page";
import { ConfirmDialog } from "../ConfirmDialog";
import { LibrarySearch } from "../templates/LibrarySearch";
import { toCatalogTemplate } from "@/lib/templates/catalog";
import { editedAgo, sizeKey, sizeName } from "@/lib/templates/builderMeta";
import { buildSearchIndex, searchTemplates } from "@/lib/templates/searchIndex";
import { ErrorState } from "../ErrorState";
import { TemplateThumbnail } from "../TemplateThumbnail";
import { BUILDER_MIN_VIEWPORT_PX, useViewportAtLeast } from "../builder/useViewportAtLeast";
import { BuilderTemplateCard, BuilderTemplateCardSkeleton } from "./BuilderTemplateCard";
import { memberFields } from "./TemplateHubPage";
import { useTemplateActions } from "./useTemplateActions";
import { Button, Chip, EmptyState, PageHeader, SegmentedControl, Select } from "../primitives";

type LibraryRoute = Extract<Route, { name: "adminTemplates" }>;
type SortKey = "recent" | LibrarySort;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** How many drafts In progress shows (patterns.md section 6). */
const DRAFTS_SHOWN = 3;

/** Creator's library (Studio 01 `10:2` and `25:2488`, patterns.md
 * sections 2 to 6). The header: "Creator", a meta line counted from the
 * workspace's templates, and New template as the one primary. In
 * progress: the three most recently edited drafts, hidden when there are
 * none. Then every template under the filter bar (use case chips with
 * counts, size and sort, grid or list), each card opening the template's
 * hub (PLAN.md P1) with the row menu it always had. The filters live in
 * the URL.
 *
 * Left out as Roadmap (P5): Community, and a draft's status line, which
 * needs Test mode (R1). */
export function AdminTemplates() {
  const { company } = useAuth();
  const { route, navigate } = useRouter();
  const filters: LibraryRoute =
    route.name === "adminTemplates" ? route : { name: "adminTemplates" };
  const sort: SortKey = filters.sort ?? "recent";
  const view = filters.view ?? "grid";
  /** A filter change is a navigation that replaces the address. */
  const setFilters = (patch: Partial<Omit<LibraryRoute, "name">>) =>
    navigate({ ...filters, ...patch, name: "adminTemplates" }, { replace: true });

  /** Bumped after mutations so the list reloads through the same hook. */
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const templatesState = useAsync(
    () => (company ? stores.templates.listAll(company.id) : Promise.resolve([])),
    [company, version],
  );
  const templates = useMemo(
    () => (templatesState.status === "ready" ? templatesState.data : []),
    [templatesState],
  );

  // Exports ride along (P7: the usage store returns them). If usage is
  // slow or fails, cards render without the count.
  const usageState = useAsync<UsageSummary | null>(
    () => (company ? stores.usage.getUsageSummary(company.id) : Promise.resolve(null)),
    [company, version],
  );
  const exportsOf = useMemo(() => {
    if (usageState.status !== "ready") return () => null;
    const rows = new Map((usageState.data?.rows ?? []).map((r) => [r.templateId, r.downloads]));
    return (id: string): number | null => rows.get(id) ?? 0;
  }, [usageState]);

  const [query, setQuery] = useState("");

  const drafts = useMemo(
    () =>
      templates
        .filter((t) => t.status !== "published")
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)),
    [templates],
  );

  /** The sizes the workspace's templates come in, for the size Select. */
  const sizeOptions = useMemo(() => {
    const seen = new Map<string, { w: number; h: number }>();
    for (const t of templates)
      seen.set(sizeKey(t.canvasWidth, t.canvasHeight), { w: t.canvasWidth, h: t.canvasHeight });
    return [...seen.entries()]
      .sort((a, b) => a[1].w / a[1].h - b[1].w / b[1].h || a[1].w - b[1].w)
      .map(([key, { w, h }]) => ({ value: key, label: `${sizeName(w, h)} ${w} × ${h}` }));
  }, [templates]);
  // An address naming a size or use case the workspace no longer has
  // reads as no filter, rather than as an empty page.
  const size =
    filters.size && sizeOptions.some((o) => o.value === filters.size) ? filters.size : undefined;

  const status = filters.status;
  const bySize = useMemo(
    () =>
      templates.filter(
        (t) =>
          (!size || sizeKey(t.canvasWidth, t.canvasHeight) === size) &&
          (!status || (status === "published") === (t.status === "published")),
      ),
    [templates, size, status],
  );
  /** The use case chips: every category in use, most templates first,
   * each counting the templates the size filter leaves. */
  const useCases = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of templates) {
      const c = t.category.trim();
      if (c) counts.set(c, 0);
    }
    for (const t of bySize) {
      const c = t.category.trim();
      if (c) counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [templates, bySize]);
  const useCase =
    filters.useCase && useCases.some(([c]) => c === filters.useCase) ? filters.useCase : undefined;

  const visible = useMemo(() => {
    let list = useCase ? bySize.filter((t) => t.category.trim() === useCase) : bySize;
    if (query.trim()) {
      // Same index the member gallery uses, so "1200x627", "li" or "4:5"
      // all work here too.
      const ranked = searchTemplates(buildSearchIndex(list.map(toCatalogTemplate)), query);
      const order = new Map(ranked.map((r, i) => [r.id, i]));
      list = list
        .filter((t) => order.has(t.id))
        .sort((a, b) => order.get(a.id)! - order.get(b.id)!);
    }
    const sorted = [...list];
    if (sort === "name") sorted.sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === "exports")
      sorted.sort((a, b) => (exportsOf(b.id) ?? 0) - (exportsOf(a.id) ?? 0));
    // "recent" keeps the store order (updatedAt desc on both backends).
    return sorted;
  }, [bySize, useCase, query, sort, exportsOf]);

  const newButton = useRef<HTMLButtonElement>(null);
  const actions = useTemplateActions({
    names: templates.map((t) => t.name),
    onChanged: reload,
    onDeleted: reload,
    returnFocus: newButton,
  });
  const { notify } = actions;

  // Onboarding's seeding runs right before it navigates here; if any starter
  // failed to create, the notice it left behind surfaces as a toast.
  useEffect(() => {
    const notice = consumeSeedNotice();
    if (notice) notify(notice, 8000);
  }, [notify]);

  /** Restore starter templates: the same seeder onboarding ran. It skips
   * starterKeys that still exist, so it only recreates deleted ones and a
   * second click is a no-op. Re-coloring after a palette change is delete
   * then restore: the re-seed bakes the current palette. */
  const { kit, assets } = useBrand();
  const [confirmingRestore, setConfirmingRestore] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const restoreStarters = async () => {
    setConfirmingRestore(false);
    if (!company || !kit) return;
    setRestoring(true);
    try {
      const logoAsset =
        assets.find((a) => a.id === kit.primaryLogoAssetId) ??
        assets.find((a) => a.kind === "logo");
      const result = await seedStarterTemplates(stores, {
        company: { id: company.id, name: company.name, website: company.website },
        kit,
        logoAssetRef: logoAsset?.url,
      });
      if (result.failed.length) {
        console.error("Starter restore failed for:", result.failed);
        notify("Some starter templates could not be restored. Try again.", 6000);
      } else if (result.created.length) {
        notify(`${plural(result.created.length, "starter template")} restored.`, 6000);
      } else {
        notify("All starter templates are already in place.", 6000);
      }
      if (result.created.length) reload();
    } finally {
      setRestoring(false);
    }
  };

  // The editor works from 1024 wide; narrower, New template goes straight
  // to it, which says so, rather than to a page whose result it can't open.
  const viewportOk = useViewportAtLeast(BUILDER_MIN_VIEWPORT_PX);
  const openNewTemplate = () =>
    navigate(viewportOk ? { name: "newTemplate" } : { name: "builder", templateId: null });
  const openHub = (t: TemplateSchema) => navigate({ name: "templateHub", templateId: t.id });

  const ready = templatesState.status === "ready";
  const meta = ready
    ? [plural(templates.length, "template"), drafts.length ? `${drafts.length} in progress` : null]
        .filter(Boolean)
        .join(" · ")
    : undefined;

  const header = (
    <PageHeader
      title="Creator"
      meta={meta}
      actions={
        <>
          <Button
            kind="neutral"
            icon={UndoIcon}
            onClick={() => setConfirmingRestore(true)}
            disabled={restoring || !kit}
            title="Recreate deleted starter templates"
          >
            {restoring ? "Restoring…" : "Restore starters"}
          </Button>
          <Button ref={newButton} kind="primary" icon={PlusIcon} onClick={openNewTemplate}>
            New template
          </Button>
        </>
      }
    />
  );

  const filtered = !!(useCase || size || status || query.trim());
  const clearFilters = () => {
    setQuery("");
    setFilters({ useCase: undefined, size: undefined, status: undefined });
  };

  return (
    <Page header={header}>
      {actions.elements}
      <ConfirmDialog
        open={confirmingRestore}
        title="Restore starter templates?"
        description="Recreates any of the six starter templates that have been deleted, colored from the current brand kit. Templates that still exist are left untouched, so running this twice changes nothing. To recolor a starter after a palette change, delete it first, then restore."
        confirmLabel="Restore"
        tone="primary"
        onCancel={() => setConfirmingRestore(false)}
        onConfirm={() => void restoreStarters()}
      />

      {templatesState.status === "loading" ? (
        <div
          className="sp-tb-grid"
          data-view={view}
          role="status"
          aria-busy="true"
          aria-label="Loading templates"
        >
          {Array.from({ length: 8 }, (_, i) => (
            <BuilderTemplateCardSkeleton key={i} view={view} />
          ))}
        </div>
      ) : templatesState.status === "error" ? (
        <ErrorState
          title="We couldn't load your templates."
          detail="Check your connection and try again."
          onRetry={templatesState.retry}
        />
      ) : templates.length === 0 ? (
        <EmptyState
          icon={CreatorIcon}
          title="Create your first template"
          className="sp-tb-empty"
          action={
            <Button kind="neutral" icon={PlusIcon} onClick={openNewTemplate}>
              New template
            </Button>
          }
        />
      ) : (
        <>
          {drafts.length > 0 && (
            <section className="sp-tb-section" aria-labelledby="sp-tb-progress">
              <h2 id="sp-tb-progress" className="sp-tb-section__title">
                <span className="t-label-l">In progress</span>
                <span className="t-label-m sp-tb-section__count">{drafts.length}</span>
              </h2>
              <div className="sp-tb-drafts">
                {drafts.slice(0, DRAFTS_SHOWN).map((t) => (
                  <DraftCard key={t.id} template={t} onOpen={() => openHub(t)} />
                ))}
              </div>
            </section>
          )}

          <section className="sp-tb-section" aria-label="All templates">
            <div className="sp-tb-filterbar">
              <div className="sp-tb-chips" role="group" aria-label="Filter by use case">
                <Chip selected={!useCase} onClick={() => setFilters({ useCase: undefined })}>
                  All <span className="sp-tb-chip__count">{bySize.length}</span>
                </Chip>
                {useCases.map(([c, n]) => (
                  <Chip key={c} selected={useCase === c} onClick={() => setFilters({ useCase: c })}>
                    {c} <span className="sp-tb-chip__count">{n}</span>
                  </Chip>
                ))}
              </div>
              <div className="sp-tb-filterbar__end">
                <LibrarySearch
                  value={query}
                  onChange={setQuery}
                  label="Search templates"
                  placeholder="Search templates, platforms, or sizes"
                />
                <Select<"any" | "published" | "draft">
                  ariaLabel="Filter by status"
                  hug
                  value={status ?? "any"}
                  options={[
                    { value: "any", label: "Any status" },
                    { value: "published", label: "Published" },
                    { value: "draft", label: "Drafts" },
                  ]}
                  onSelect={(v) => setFilters({ status: v === "any" ? undefined : v })}
                />
                <Select<string>
                  ariaLabel="Filter by size"
                  hug
                  value={size ?? "all"}
                  options={[{ value: "all", label: "All sizes" }, ...sizeOptions]}
                  onSelect={(v) => setFilters({ size: v === "all" ? undefined : v })}
                />
                <Select<SortKey>
                  ariaLabel="Sort templates"
                  hug
                  value={sort}
                  options={[
                    { value: "recent", label: "Recently edited" },
                    { value: "name", label: "Name" },
                    { value: "exports", label: "Most exported" },
                  ]}
                  onSelect={(v) => setFilters({ sort: v === "recent" ? undefined : v })}
                />
                <SegmentedControl
                  aria-label="Layout"
                  options={[
                    { id: "grid", label: "Grid", icon: GridIcon },
                    { id: "list", label: "List", icon: ListIcon },
                  ]}
                  selectedId={view}
                  onSelect={(id) => setFilters({ view: id === "list" ? "list" : undefined })}
                />
              </div>
            </div>

            {visible.length === 0 ? (
              <EmptyState
                icon={query.trim() ? SearchIcon : CreatorIcon}
                title="No templates match these filters"
                className="sp-tb-empty"
                action={
                  filtered ? (
                    <Button kind="neutral" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="sp-tb-grid" data-view={view}>
                {visible.map((t) => (
                  <BuilderTemplateCard
                    key={t.id}
                    template={t}
                    view={view}
                    exports={exportsOf(t.id)}
                    menu={actions.menuFor(t)}
                    onOpen={() => openHub(t)}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </Page>
  );
}

/** A draft in In progress (patterns.md section 6): a flat card, an 88
 * well holding the template, then its name in Label/M over when it was
 * last edited in Caption/M, and a status line of what the app knows today
 * (P5): how many fields members fill. Readiness waits for Test mode (R1).
 * The whole card opens the hub. */
function DraftCard({ template, onOpen }: { template: TemplateSchema; onOpen(): void }) {
  const name = template.name.trim() || "Untitled template";
  const ago = editedAgo(template.updatedAt, new Date());
  const fills = memberFields(template).length;
  return (
    <button type="button" className="ui-reset ui-ring sp-tb-draft" onClick={onOpen}>
      <span className="sp-tb-draft__well" aria-hidden>
        <span
          className="sp-tbcard__art"
          style={
            { "--fit-ratio": template.canvasWidth / template.canvasHeight } as React.CSSProperties
          }
        >
          <span className="sp-tbcard__overscan">
            <TemplateThumbnail template={template} />
          </span>
        </span>
      </span>
      <span className="sp-tb-draft__text">
        <span className="t-label-m sp-tb-draft__name">{name}</span>
        {ago && <span className="t-caption-m sp-tb-draft__detail">Edited {ago}</span>}
        <span className="t-body-s sp-tb-draft__status">
          <ChecklistIcon size={16} className="ui-icon" aria-hidden />
          {fills === 0 ? "No member fields yet" : `${plural(fills, "field")} for members`}
        </span>
      </span>
    </button>
  );
}
