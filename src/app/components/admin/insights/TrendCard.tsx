import React, { useId, useMemo, useRef, useState } from "react";
import type { InsightsMetric, InsightsRange, TrendPoint } from "@/lib/insights/buildInsights";
import { SegmentedControl, Tooltip } from "../../primitives";

const METRIC_TAB: Record<InsightsMetric, string> = {
  exports: "Exports",
  opens: "Opens",
  posted: "Posted",
};

/** Each metric's series colour (D6): the dot beside its headline number and
 * the chart's line when it is the metric shown, so a number and its chart
 * share one colour. */
export const METRIC_DOT = { exports: "green", opens: "blue", posted: "purple" } as const;

/** "56 exports" / "1 open" / "2 posts": the tooltip's and live region's
 * value words. */
export const metricPhrase = (metric: InsightsMetric, n: number): string => {
  const noun = metric === "exports" ? "export" : metric === "opens" ? "open" : "post";
  return `${n.toLocaleString("en-US")} ${noun}${n === 1 ? "" : "s"}`;
};

const utc = (key: string) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d || 1));
};
const fmt = (key: string, opts: Intl.DateTimeFormatOptions) =>
  utc(key).toLocaleDateString("en-US", { timeZone: "UTC", ...opts });

/** The tooltip's point: "Tue, Sep 8"; on 12 months, "Sep 2026". */
export const pointLabel = (key: string, range: InsightsRange): string =>
  range === "12m"
    ? fmt(key, { month: "short", year: "numeric" })
    : fmt(key, { weekday: "short", month: "short", day: "numeric" });

/** An axis label: "Aug 17", or "Sep" on 12 months. */
const axisLabel = (key: string, range: InsightsRange): string =>
  range === "12m" ? fmt(key, { month: "short" }) : fmt(key, { month: "short", day: "numeric" });

/** A round axis top in two steps of 1, 2 or 5 x 10^n (0, 1, 2 for a peak of
 * 2; 0, 50, 100 for 72): the axis comes from the data (D9), three gridlines
 * as drawn (41:2768). */
export function axisTop(max: number): { top: number; step: number } {
  if (max <= 0) return { top: 2, step: 1 };
  const rough = max / 2;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s * 2 >= max) ?? 10 * pow;
  return { top: Math.max(step, 1) * 2, step: Math.max(step, 1) };
}

/** Every how many buckets an x label sits. */
const LABEL_EVERY: Record<InsightsRange, number> = { "7d": 1, "30d": 7, "90d": 14, "12m": 1 };

/** The busiest bucket: the most, the latest on a tie. */
const busiestOf = (series: TrendPoint[]): number =>
  series.reduce((best, p, i) => (p.current >= series[best].current ? i : best), 0);

/** The plot's drawing box: x in 0..100 (stretched to the plot's width),
 * y in 0..H, 0 at the top gridline. */
const H = 100;

/** A monotone cubic (Fritsch and Carlson) through the points, so the line
 * never overshoots a day's value and never dips below zero. */
export function monotonePath(points: [number, number][]): string {
  const n = points.length;
  if (n === 0) return "";
  if (n === 1) return `M${points[0][0]},${points[0][1]}`;
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(points[i + 1][0] - points[i][0]);
    slope.push((points[i + 1][1] - points[i][1]) / dx[i]);
  }
  const m: number[] = [slope[0]];
  for (let i = 1; i < n - 1; i++) {
    m.push(slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2);
  }
  m.push(slope[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / slope[i];
    const b = m[i + 1] / slope[i];
    const h = a * a + b * b;
    if (h > 9) {
      const t = 3 / Math.sqrt(h);
      m[i] = t * a * slope[i];
      m[i + 1] = t * b * slope[i];
    }
  }
  const r = (v: number) => Math.round(v * 1000) / 1000;
  let d = `M${r(points[0][0])},${r(points[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const h = dx[i] / 3;
    d += `C${r(x0 + h)},${r(y0 + m[i] * h)} ${r(x1 - h)},${r(y1 - m[i + 1] * h)} ${r(x1)},${r(y1)}`;
  }
  return d;
}

/** Chart card (41:2758, Phone 2090:2975): the metric switch and the range,
 * then the window's days as a line over a fading area. At rest the busiest
 * day is highlighted with its Guide, Marker and Tooltip (D9); the pointer,
 * a tap and the arrow keys move the highlight, and leaving the chart puts
 * it back. On a phone the highlighted day is read out on one line above
 * the plot instead of a floating Tooltip. The value is announced in a
 * polite live region, and a hidden table carries every day. */
export function TrendCard({
  metric,
  onMetricChange,
  series,
  range,
  rangeNote,
  summary,
}: {
  metric: InsightsMetric;
  onMetricChange(metric: InsightsMetric): void;
  series: TrendPoint[];
  range: InsightsRange;
  /** "Aug 17 to Sep 15". */
  rangeNote: string;
  /** "Exports over the last 30 days: 1,128, up 18%": the chart's name. */
  summary: string;
}) {
  const gradientId = `sp-in-area-${useId().replace(/[^\w-]/g, "")}`;
  const plotRef = useRef<HTMLDivElement>(null);
  const busiest = useMemo(() => busiestOf(series), [series]);
  const [active, setActive] = useState<number | null>(null);
  const shown = Math.min(active ?? busiest, Math.max(0, series.length - 1));
  const point = series[shown];
  const { top, step } = axisTop(Math.max(0, ...series.map((p) => p.current)));
  const n = series.length;
  const xOf = (i: number) => (n > 1 ? (i / (n - 1)) * 100 : 50);
  const yOf = (v: number) => H - (v / top) * H;
  const points = series.map((p, i) => [xOf(i), yOf(p.current)] as [number, number]);
  const line = monotonePath(points);
  const area = n > 1 ? `${line}L100,${H}L0,${H}Z` : "";
  const every = LABEL_EVERY[range];

  const onKeyDown = (e: React.KeyboardEvent) => {
    const last = n - 1;
    let next: number | null = null;
    if (e.key === "ArrowRight") next = Math.min(last, shown + 1);
    else if (e.key === "ArrowLeft") next = Math.max(0, shown - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    if (next === null) return;
    e.preventDefault();
    setActive(next);
  };

  /** The pointer or a tap moves the highlight to the nearest day. */
  const onPointer = (e: React.PointerEvent) => {
    const box = plotRef.current?.getBoundingClientRect();
    if (!box || box.width === 0 || n === 0) return;
    const t = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
    setActive(n > 1 ? Math.round(t * (n - 1)) : 0);
  };

  const x = point ? xOf(shown) : 50;
  const yPct = point ? (point.current / top) * 100 : 0;
  const pointText = point ? pointLabel(point.date, range) : "";
  const valueText = point ? metricPhrase(metric, point.current) : "";

  return (
    <section
      className="sp-in-card sp-in-trend"
      aria-labelledby="sp-in-trend-title"
      data-metric={metric}
    >
      <h2 id="sp-in-trend-title" className="sr-only">
        Activity
      </h2>
      <div className="sp-in-trend__head">
        <SegmentedControl
          className="sp-in-trend__switch"
          aria-label="Chart metric"
          stretch
          options={(["exports", "opens", "posted"] as const).map((m) => ({
            id: m,
            label: METRIC_TAB[m],
          }))}
          selectedId={metric}
          onSelect={(id) => {
            setActive(null);
            onMetricChange(id as InsightsMetric);
          }}
        />
        <p className="t-caption-m sp-in-muted sp-in-trend__range">{rangeNote}</p>
      </div>

      <div className="sp-in-trend__body">
        {point && (
          <p className="sp-in-trend__readout" aria-hidden>
            <span className="t-body-s sp-in-muted">{pointText}</span>
            <span className="t-label-m">{valueText}</span>
            <span className="t-caption-m sp-in-muted sp-in-trend__readout-range">{rangeNote}</span>
          </p>
        )}

        <div
          className="sp-in-chart"
          role="group"
          aria-label={summary}
          aria-roledescription="chart"
          tabIndex={0}
          onKeyDown={onKeyDown}
          onBlur={() => setActive(null)}
        >
          <div
            ref={plotRef}
            className="sp-in-chart__plot"
            aria-hidden
            onPointerMove={(e) => e.pointerType === "mouse" && onPointer(e)}
            onPointerDown={onPointer}
            onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
          >
            {[0, 1, 2].map((i) => (
              <React.Fragment key={i}>
                <span className="sp-in-chart__grid" style={{ bottom: `${i * 50}%` }} />
                <span className="t-caption-s sp-in-chart__ylabel" style={{ bottom: `${i * 50}%` }}>
                  {(step * i).toLocaleString("en-US")}
                </span>
              </React.Fragment>
            ))}
            <svg
              className="sp-in-chart__svg"
              viewBox={`0 0 100 ${H}`}
              preserveAspectRatio="none"
              focusable="false"
            >
              <defs>
                <linearGradient
                  id={gradientId}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2={H}
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0" className="sp-in-chart__stop" data-at="top" />
                  <stop offset="1" className="sp-in-chart__stop" data-at="base" />
                </linearGradient>
              </defs>
              {area && <path d={area} fill={`url(#${gradientId})`} />}
              <path className="sp-in-chart__line" d={line} vectorEffect="non-scaling-stroke" />
            </svg>
            {point && (
              <>
                <span className="sp-in-chart__guide" style={{ left: `${x}%` }} />
                <span
                  className="sp-in-chart__marker"
                  style={{ left: `${x}%`, bottom: `${yPct}%` }}
                />
                <div
                  className="sp-in-chart__tooltip"
                  data-side={x > 200 / 3 ? "start" : "end"}
                  style={
                    {
                      "--sp-in-x": `${x}%`,
                      "--sp-in-y": `${100 - yPct}%`,
                    } as React.CSSProperties
                  }
                >
                  <Tooltip label={`${pointText} · ${valueText}`} />
                </div>
              </>
            )}
          </div>
          <div className="sp-in-chart__xlabels" aria-hidden>
            {series.map((p, i) =>
              i % every === 0 ? (
                <span
                  key={p.date}
                  className="t-caption-s sp-in-chart__xlabel"
                  data-edge={i === 0 ? "start" : xOf(i) > 94 ? "end" : undefined}
                  data-minor={range === "12m" && i % 2 === 1 ? "" : undefined}
                  style={{ left: `${xOf(i)}%` }}
                >
                  {axisLabel(p.date, range)}
                </span>
              ) : null,
            )}
          </div>
        </div>
      </div>

      {/* The box is what hides: a table keeps its rows' height, which would
          stretch the page under the cards. */}
      <div className="sr-only">
        <table>
          <caption>{`${METRIC_TAB[metric]} by ${range === "12m" ? "month" : "day"}`}</caption>
          <thead>
            <tr>
              <th scope="col">{range === "12m" ? "Month" : "Day"}</th>
              <th scope="col">{METRIC_TAB[metric]}</th>
            </tr>
          </thead>
          <tbody>
            {series.map((p) => (
              <tr key={p.date}>
                <th scope="row">{pointLabel(p.date, range)}</th>
                <td>{p.current.toLocaleString("en-US")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="sr-only" aria-live="polite">
        {active !== null && point ? `${pointText}: ${valueText}` : ""}
      </p>
    </section>
  );
}
