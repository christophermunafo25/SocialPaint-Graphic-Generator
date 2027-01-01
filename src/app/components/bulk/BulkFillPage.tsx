import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DownloadIcon, UploadIcon } from "@/app/components/icons";
import type { FieldValues, TemplateSchema } from "@/lib/types";
import { isRequiredField } from "@/lib/templates/fieldRules";
import { stores } from "@/lib/stores";
import { useAsync } from "@/lib/useAsync";
import { useAuth } from "@/lib/auth/AuthContext";
import { useBrand } from "@/lib/brand/BrandContext";
import { useFileDrop } from "@/lib/useFileDrop";
import { createCanvasMeasurer } from "@/lib/render/autoFit";
import { parseCsv, type ParsedCsv } from "@/lib/bulk/csv";
import {
  VARIANT_COLUMN,
  autoMap,
  fillableFields,
  starterCsv,
  type ColumnMap,
} from "@/lib/bulk/mapping";
import { hasVariants } from "@/lib/templates/variants";
import { checkRows, type RowCheck } from "@/lib/bulk/validate";
import { MAX_BULK_ROWS, runBulk, slugify, type BulkRunResult } from "@/lib/bulk/run";
import { overCapLine, readyLine, rowStatus } from "@/lib/bulk/copy";
import { routeToUrl, useRouter, type Route } from "../../router";
import { ErrorState } from "../ErrorState";
import { Page } from "../layout/Page";
import {
  Button,
  Checkbox,
  PageHeader,
  ProgressBar,
  Select,
  Skeleton,
  SkeletonLines,
  Switch,
} from "../primitives";
import { TemplateThumbnail } from "../TemplateThumbnail";
import { BulkExportStage, type BulkExportStageHandle } from "./BulkExportStage";

// Bulk fill: one published template, one spreadsheet, one graphic per row.
//
// Four states in one column and nothing else: a person doing this has one
// file and wants one answer, so there is no wizard chrome. The page holds
// every piece of run state itself and drops it on unmount — there is no
// draft to persist, and nothing here writes to the schema or the store
// except the usage batch after a run.
//
// The two properties that make this safe live elsewhere and are only used
// here: rasterization goes through the one path every export takes
// (BulkExportStage → renderSchemaBlob), and a row whose text would overflow
// is refused by default (checkRows) rather than exported with text hanging
// off the canvas.

type Step = "upload" | "mapping" | "review" | "running" | "done";

/** A CSV bigger than this is not a spreadsheet of graphics. Parsing it
 * would freeze the tab before the row cap could refuse it. */
const MAX_CSV_BYTES = 5 * 1024 * 1024;

const IGNORE = "__ignore__";

/** Hand a Blob to the person as a download. Same anchor technique and the
 * same 60-second revoke as the single export, for the same iOS reason. */
function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.download = fileName;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

// Chrome text colours: secondary and muted copy, and the tables' cells.
const secondary: React.CSSProperties = { color: "var(--text-secondary)" };
const muted: React.CSSProperties = { color: "var(--text-secondary)" };
const strong: React.CSSProperties = { color: "var(--text-primary)" };
// A content card with a header (patterns.md section 9): the Card recipe at 20 in.
const card: React.CSSProperties = { padding: "var(--space-20)" };

export function BulkFillPage({ templateId }: { templateId: string }) {
  const { kit } = useBrand();
  const templateState = useAsync(() => stores.templates.get(templateId), [templateId]);
  const template = templateState.status === "ready" ? templateState.data : null;

  // Every state keeps the page's header, so nothing jumps as the template
  // loads. The trail goes one level up, to the template's fill page
  // (patterns.md section 2), with a bar for its name until it is known.
  const header = (
    <BulkHeader
      templateId={templateId}
      templateName={template?.name}
      loading={templateState.status === "loading"}
    />
  );
  if (templateState.status === "loading") {
    return (
      <Page header={header}>
        <div role="status" aria-busy="true" aria-label="Loading template">
          <Skeleton width={148} height={13} style={{ marginBottom: 20 }} />
          <div className="ui-card" style={card}>
            <SkeletonLines lines={4} label={null} />
          </div>
        </div>
      </Page>
    );
  }
  if (templateState.status === "error") {
    return (
      <Page header={header}>
        <ErrorState
          title="We couldn't load this template."
          detail="Check your connection and try again."
          onRetry={templateState.retry}
        />
      </Page>
    );
  }
  if (!template) {
    return (
      <Page header={header}>
        <p className="t-body-s text-center py-24" style={muted}>
          Template not found.
        </p>
      </Page>
    );
  }
  if (template.status !== "published") {
    return (
      <Page header={header}>
        <p className="t-body-s text-center py-24" style={muted}>
          Publish this template before filling it in bulk.
        </p>
      </Page>
    );
  }
  return <BulkFill template={template} kit={kit} />;
}

function BulkHeader({
  templateId,
  templateName,
  loading,
}: {
  templateId: string;
  templateName?: string;
  loading?: boolean;
}) {
  const { navigate } = useRouter();
  const fill: Route = { name: "template", templateId };
  return (
    <PageHeader
      crumbs={[
        {
          label: templateName ?? "Template",
          pending: loading,
          href: routeToUrl(fill),
          onClick: () => navigate(fill),
        },
        { label: "Bulk fill" },
      ]}
    />
  );
}

function BulkFill({
  template,
  kit,
}: {
  template: TemplateSchema;
  kit: ReturnType<typeof useBrand>["kit"];
}) {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const fields = useMemo(() => fillableFields(template), [template]);
  const multiLook = hasVariants(template);

  const [step, setStep] = useState<Step>("upload");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [csv, setCsv] = useState<ParsedCsv | null>(null);
  const [map, setMap] = useState<ColumnMap>([]);
  const [checks, setChecks] = useState<RowCheck[]>([]);
  const [includeProblems, setIncludeProblems] = useState(false);
  const [problemsOnly, setProblemsOnly] = useState(false);
  const [selectedRow, setSelectedRow] = useState(0);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [outcome, setOutcome] = useState<{
    result: BulkRunResult;
    attempted: number;
    skipped: number;
    canceled: boolean;
    zipName: string;
  } | null>(null);

  const stageRef = useRef<BulkExportStageHandle>(null);
  const abortRef = useRef<AbortController | null>(null);

  const reset = useCallback(() => {
    setStep("upload");
    setUploadError(null);
    setFileName("");
    setCsv(null);
    setMap([]);
    setChecks([]);
    setIncludeProblems(false);
    setProblemsOnly(false);
    setSelectedRow(0);
    setOutcome(null);
  }, []);

  // ── Upload ────────────────────────────────────────────────────────────
  const onFile = useCallback(
    async (file: File) => {
      setUploadError(null);
      if (file.size > MAX_CSV_BYTES) {
        setUploadError(
          "That file is over 5MB. A spreadsheet of graphics is far smaller than that.",
        );
        return;
      }
      try {
        const parsed = parseCsv(await file.text());
        setFileName(file.name);
        setCsv(parsed);
        setMap(autoMap(parsed.headers, fields, { variants: multiLook }));
        setStep("mapping");
      } catch (e) {
        setUploadError(e instanceof Error ? e.message : "We couldn't read that file.");
      }
    },
    [fields, multiLook],
  );

  const downloadStarter = useCallback(() => {
    downloadBlob(
      new Blob([starterCsv(template)], { type: "text/csv" }),
      `${slugify(template.name) || "template"}-starter.csv`,
    );
  }, [template]);

  // ── Mapping ───────────────────────────────────────────────────────────
  const requiredUnmapped = useMemo(
    () => fields.filter((f) => isRequiredField(f) && !map.includes(f.fieldKey)),
    [fields, map],
  );
  const mappedCount = map.filter((m) => m !== null).length;

  const setColumn = (column: number, fieldKey: string) => {
    setMap((prev) =>
      prev.map((current, i) => {
        if (i === column) return fieldKey === IGNORE ? null : fieldKey;
        // A field fills from one column: choosing it here releases it there.
        return current === fieldKey ? null : current;
      }),
    );
  };

  const review = useCallback(async () => {
    if (!csv) return;
    // Measure with the glyphs the stage will paint with, not the fallback
    // face a still-loading webfont leaves behind.
    await document.fonts?.ready;
    setChecks(checkRows(template, kit, csv.rows, map, createCanvasMeasurer()));
    setSelectedRow(0);
    setStep("review");
  }, [csv, map, template, kit]);

  // ── Review ────────────────────────────────────────────────────────────
  const readyCount = checks.filter((c) => c.ok).length;
  const overCap = checks.length > MAX_BULK_ROWS;
  const toRender = useMemo(
    () => (includeProblems ? checks : checks.filter((c) => c.ok)),
    [checks, includeProblems],
  );
  const visibleChecks = problemsOnly ? checks.filter((c) => !c.ok) : checks;
  const firstMappedColumn = map.findIndex((m) => m !== null);
  const identifierField = fields.find((f) => f.fieldKey === map[firstMappedColumn]);
  const previewValues: FieldValues | undefined = checks[selectedRow]?.values;
  const previewVariantId = checks[selectedRow]?.variantId;

  const run = useCallback(async () => {
    const stage = stageRef.current;
    if (!stage || toRender.length === 0) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setProgress({ done: 0, total: toRender.length });
    setStep("running");
    const result = await runBulk({
      schema: template,
      checks: toRender,
      render: (values, variantId) => stage.renderRow(values, variantId),
      onProgress: (done, total) => setProgress({ done, total }),
      signal: controller.signal,
    });
    const zipName = `${slugify(template.name) || "graphics"}-bulk.zip`;
    if (result.rendered > 0) {
      downloadBlob(result.zip, zipName);
      // One bulk_export event per graphic that actually rendered, in one
      // write per look. A stopped run records what it produced. Never a
      // download: see the note on UsageAction.
      const failed = new Set(result.failed.map((f) => f.index));
      const byLook = new Map<string | undefined, number>();
      for (const c of toRender.slice(0, result.rendered + result.failed.length)) {
        if (failed.has(c.index)) continue;
        byLook.set(c.variantId, (byLook.get(c.variantId) ?? 0) + 1);
      }
      for (const [variantId, count] of byLook) {
        void stores.usage.recordBulk(template.companyId, template.id, count, user?.id, variantId);
      }
    }
    setOutcome({
      result,
      attempted: toRender.length,
      skipped: checks.length - toRender.length,
      canceled: controller.signal.aborted,
      zipName,
    });
    abortRef.current = null;
    setStep("done");
  }, [toRender, template, checks.length, user?.id]);

  // Leaving the page mid-run stops the loop at the next row boundary.
  useEffect(() => () => abortRef.current?.abort(), []);

  return (
    <Page header={<BulkHeader templateId={template.id} templateName={template.name} />}>
      {/* The off-screen canvas is mounted for the whole visit, so the
          background and fonts are resolved once, before the first row. */}
      <BulkExportStage ref={stageRef} schema={template} brandKit={kit} />

      {step === "upload" && (
        <UploadStep
          fields={fields.map((f) => f.label)}
          hasImageSlots={template.fields.some((f) => f.type === "image" && !f.static)}
          error={uploadError}
          onFile={(f) => void onFile(f)}
          onStarter={downloadStarter}
        />
      )}

      {step === "mapping" && csv && (
        <div className="ui-card" style={card}>
          <div className="space-y-1">
            <h2 className="t-label-l" style={strong}>
              Match columns to fields
            </h2>
            <p className="t-body-s" style={muted}>
              Read {csv.rows.length} {csv.rows.length === 1 ? "row" : "rows"} and{" "}
              {csv.headers.length} {csv.headers.length === 1 ? "column" : "columns"} from {fileName}{" "}
              ({delimiterName(csv.delimiter)}-separated). Each column can fill one field; columns
              you do not need can be ignored.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="t-body-s w-full" style={{ minWidth: 560 }}>
              <thead>
                <tr
                  className="text-left"
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}
                >
                  {["Column", "First row", "Fills"].map((h) => (
                    <th key={h} className="t-label-eyebrow px-3 py-2" style={secondary}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {csv.headers.map((header, i) => (
                  <tr key={i} style={{ borderTop: "1px solid var(--border-subtle)" }}>
                    <td className="t-label-s px-3 py-2" style={strong}>
                      {header || (
                        <span className="t-body-s" style={muted}>
                          (no heading)
                        </span>
                      )}
                    </td>
                    <td className="t-caption-m tabular-nums px-3 py-2" style={secondary}>
                      {truncate(csv.rows[0]?.[i] ?? "", 48)}
                    </td>
                    <td className="px-3 py-2" style={{ width: 240 }}>
                      <Select
                        id={`bulk-map-${i}`}
                        ariaLabel={`Field for column ${header || i + 1}`}
                        value={map[i] ?? IGNORE}
                        options={[
                          { value: IGNORE, label: "Ignore" },
                          ...fields.map((f) => ({
                            value: f.fieldKey,
                            label: isRequiredField(f) ? `${f.label} (required)` : f.label,
                          })),
                          // Only when there is a choice of look: the column
                          // names a variation, not a field.
                          ...(multiLook ? [{ value: VARIANT_COLUMN, label: "Variation" }] : []),
                        ]}
                        onSelect={(v) => setColumn(i, v)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {requiredUnmapped.length > 0 && (
            <p role="status" className="t-body-s" style={secondary}>
              {requiredUnmapped.length === 1
                ? `${requiredUnmapped[0].label} is required and has no column yet. Map a column to it before continuing.`
                : `${requiredUnmapped.map((f) => f.label).join(", ")} are required and have no column yet. Map a column to each before continuing.`}
            </p>
          )}
          {requiredUnmapped.length === 0 && mappedCount === 0 && (
            <p role="status" className="t-body-s" style={secondary}>
              No column is mapped yet. Choose a field for at least one column.
            </p>
          )}

          <div className="flex items-center justify-between gap-3">
            <Button kind="neutral" onClick={reset}>
              Choose a different file
            </Button>
            <Button
              kind="primary"
              disabled={requiredUnmapped.length > 0 || mappedCount === 0}
              onClick={() => void review()}
            >
              Check rows
            </Button>
          </div>
        </div>
      )}

      {step === "review" && csv && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="ui-card lg:col-span-7" style={card}>
            <div className="space-y-1">
              <h2 className="t-label-l" style={strong}>
                {readyLine(readyCount, checks.length)}
              </h2>
              {overCap ? (
                <p role="status" className="t-body-s" style={secondary}>
                  {overCapLine(checks.length, MAX_BULK_ROWS)}
                </p>
              ) : (
                <p className="t-body-s" style={muted}>
                  {readyCount === checks.length
                    ? "Every row fits its template. Export when you are ready."
                    : "Rows with problems are left out of the export unless you include them below. Hover a row to preview it."}
                </p>
              )}
            </div>

            {readyCount < checks.length && (
              <div className="space-y-3">
                <Switch
                  checked={problemsOnly}
                  onChange={setProblemsOnly}
                  label={
                    <span className="t-body-s" style={secondary}>
                      Show only rows with problems
                    </span>
                  }
                />
                <div>
                  <Checkbox
                    checked={includeProblems}
                    onChange={setIncludeProblems}
                    label="Include rows with problems anyway"
                  />
                  <p className="t-body-s pl-6 mt-1" style={secondary}>
                    They export as they are: text that overflows runs past the edge of the graphic,
                    and an empty required field shows the field's placeholder.
                  </p>
                </div>
              </div>
            )}

            <div className="sp-bulk-rows">
              <table className="t-body-s w-full" style={{ minWidth: 480 }}>
                <thead>
                  <tr
                    className="text-left"
                    style={{ borderBottom: "1px solid var(--border-subtle)" }}
                  >
                    {["Row", identifierField?.label ?? "Value", "Status"].map((h) => (
                      <th key={h} className="t-label-eyebrow px-3 py-2" style={secondary}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleChecks.map((c) => {
                    const selected = c.index === selectedRow;
                    return (
                      <tr
                        key={c.index}
                        onMouseEnter={() => setSelectedRow(c.index)}
                        onFocus={() => setSelectedRow(c.index)}
                        onClick={() => setSelectedRow(c.index)}
                        tabIndex={0}
                        aria-selected={selected}
                        style={{
                          borderTop: "1px solid var(--border-subtle)",
                          background: selected ? "var(--surface-sunken)" : undefined,
                          cursor: "default",
                        }}
                      >
                        <td className="t-caption-m tabular-nums px-3 py-2" style={secondary}>
                          {c.index + 1}
                        </td>
                        <td className="t-label-s px-3 py-2" style={strong}>
                          {truncate(
                            identifierField ? (c.values[identifierField.fieldKey] ?? "") : "",
                            40,
                          )}
                        </td>
                        <td
                          className="px-3 py-2"
                          style={{ color: c.ok ? "var(--text-secondary)" : "var(--text-primary)" }}
                        >
                          {rowStatus(c.problems, c.notes)}
                        </td>
                      </tr>
                    );
                  })}
                  {visibleChecks.length === 0 && (
                    <tr>
                      <td className="px-3 py-3" colSpan={3} style={muted}>
                        No rows have problems.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between gap-3">
              <Button kind="neutral" onClick={() => setStep("mapping")}>
                Back to columns
              </Button>
              <Button
                kind="primary"
                icon={DownloadIcon}
                disabled={overCap || toRender.length === 0}
                onClick={() => void run()}
              >
                Export {toRender.length} {toRender.length === 1 ? "graphic" : "graphics"}
              </Button>
            </div>
          </div>

          <div className="lg:col-span-5 lg:sticky lg:top-8">
            <PreviewCard
              template={template}
              values={previewValues}
              variantId={previewVariantId}
              row={selectedRow}
            />
          </div>
        </div>
      )}

      {step === "running" && (
        <div className="ui-card" style={card}>
          <h2 className="t-label-l" style={strong}>
            Rendering {Math.min(progress.done + 1, progress.total)} of {progress.total}
          </h2>
          <ProgressBar
            value={progress.total ? progress.done / progress.total : 0}
            label="Bulk export progress"
          />
          <p className="t-body-s" style={muted}>
            Each graphic goes through the same export as a single download. Stopping keeps
            everything rendered so far.
          </p>
          <div>
            <Button kind="neutral" onClick={() => abortRef.current?.abort()}>
              Stop after this row
            </Button>
          </div>
        </div>
      )}

      {step === "done" && outcome && (
        <div className="ui-card" style={card}>
          <h2 className="t-label-l" style={strong}>
            {outcome.result.rendered === 0
              ? "Nothing rendered."
              : `${outcome.result.rendered} ${outcome.result.rendered === 1 ? "graphic" : "graphics"} rendered and downloaded as ${outcome.zipName}.`}
          </h2>
          <div className="t-body-s space-y-1" style={secondary}>
            {outcome.canceled && (
              <p>
                Stopped after {outcome.result.rendered + outcome.result.failed.length} of{" "}
                {outcome.attempted}. The rows that rendered are in the ZIP.
              </p>
            )}
            {outcome.skipped > 0 && (
              <p>
                {outcome.skipped} {outcome.skipped === 1 ? "row was" : "rows were"} skipped because
                of problems in the review step.
              </p>
            )}
            {outcome.result.rendered > 0 && (
              <p>captions.csv inside the ZIP lists the caption for every graphic by row.</p>
            )}
            {outcome.result.failed.map((f) => (
              <p key={f.index}>
                Row {f.index + 1} did not render: {f.message}
              </p>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Button kind="primary" onClick={reset}>
              Start over
            </Button>
            <Button
              kind="neutral"
              onClick={() => navigate({ name: "template", templateId: template.id })}
            >
              Back to the template
            </Button>
          </div>
        </div>
      )}
    </Page>
  );
}

function UploadStep({
  fields,
  hasImageSlots,
  error,
  onFile,
  onStarter,
}: {
  fields: string[];
  hasImageSlots: boolean;
  error: string | null;
  onFile(file: File): void;
  onStarter(): void;
}) {
  const drop = useFileDrop((files) => {
    if (files[0]) onFile(files[0]);
  });
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div className="sp-bulk-upload">
      {/* Bulk fill drop zone (37:2112): dashed on surface/card at
          radius/card, the upload icon in a 48 circle, the title in
          Title/Card, then Choose CSV and Download starter CSV. A file
          dragged over it turns it wash/green on an accent/green edge. */}
      {/* The wash is a brand colour that stays light in Dark, so the zone
          keeps its Light mode while a file is over it (J43). */}
      <div
        {...drop.bind}
        data-active={drop.active}
        data-theme={drop.active ? "light" : undefined}
        className="sp-bulk-drop"
        // A press anywhere on the zone opens the picker, as it did when the
        // zone was a label; Choose CSV is its keyboard way in.
        onClick={(e) => {
          if (!(e.target as HTMLElement).closest("button, input")) fileRef.current?.click();
        }}
      >
        <span className="sp-bulk-drop__icon" aria-hidden>
          <UploadIcon size={20} className="ui-icon" />
        </span>
        <p className="t-title-card sp-bulk-drop__title">
          {drop.active ? "Drop to fill one graphic per row" : "Drop a CSV with one row per graphic"}
        </p>
        <div className="sp-bulk-drop__actions">
          <Button kind="primary" onClick={() => fileRef.current?.click()}>
            Choose CSV
          </Button>
          <Button kind="neutral" icon={DownloadIcon} onClick={onStarter}>
            Download starter CSV
          </Button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,.tsv,text/csv,text/tab-separated-values"
          className="hidden"
          aria-label="Choose CSV"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onFile(f);
            e.target.value = "";
          }}
        />
      </div>

      {error && (
        <p role="alert" className="t-body-s" style={secondary}>
          {error}
        </p>
      )}

      {/* What the upload does, in one Caption line under the zone (spacing
          audit finding 9). */}
      <p className="t-caption-m" style={{ ...muted, margin: 0 }}>
        Comma, tab or semicolon separated, with the headings in the first row. Headings that match a
        field ({fields.join(", ")}) map automatically and you match the rest on the next step. Rows
        whose text doesn&apos;t fit are left out of the export unless you include them.
        {hasImageSlots &&
          " Image slots aren’t filled from a CSV: they keep the template’s artwork, or its placeholder where there is none."}
      </p>
    </div>
  );
}

function PreviewCard({
  template,
  values,
  variantId,
  row,
}: {
  template: TemplateSchema;
  values: FieldValues | undefined;
  variantId?: string;
  row: number;
}) {
  return (
    <div className="ui-card" style={card}>
      <div className="flex items-center justify-between">
        <h3 className="t-label-l" style={strong}>
          Row {row + 1}
        </h3>
        <span className="t-body-s" style={secondary}>
          {template.canvasWidth}×{template.canvasHeight} · live
        </span>
      </div>
      {/* The graphic fills the card's width, or stops at what the page's
          scroller (--frame-scroll-h, shell.css) leaves under the card's head
          and round it, 180 in all. The width is set, since the card lays out
          as a column and centring would shrink the box to nothing. */}
      <div
        className="overflow-hidden"
        style={{
          background: "var(--surface-sunken)",
          border: "1px solid var(--border-subtle)",
          borderRadius: "var(--radius-sm)",
          aspectRatio: `${template.canvasWidth} / ${template.canvasHeight}`,
          width: "100%",
          maxWidth: `calc((var(--frame-scroll-h, 100vh) - 180px) * ${template.canvasWidth / template.canvasHeight})`,
          marginInline: "auto",
        }}
      >
        <TemplateThumbnail
          template={template}
          values={values}
          variantId={variantId}
          emptyFields="hideOptional"
        />
      </div>
    </div>
  );
}

const delimiterName = (d: ParsedCsv["delimiter"]) =>
  d === "\t" ? "tab" : d === ";" ? "semicolon" : "comma";

const truncate = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text;
