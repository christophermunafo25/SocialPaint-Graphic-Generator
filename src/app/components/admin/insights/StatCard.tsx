import React, { useId } from "react";
import type { SegmentDot } from "../../primitives";
import { Skeleton } from "../../primitives";
import { RollDigits } from "../../primitives/RollDigits";

export interface StatCardProps {
  label: string;
  /** The chart series the number stands for: its dot's colour. */
  series?: SegmentDot;
  value: string;
  /** The Delta pill. */
  delta?: React.ReactNode;
  /** "vs previous 30 days". */
  comparison?: string;
  /** Roll the changed digits in (a filter or range change landed). */
  roll?: boolean;
  loading?: boolean;
}

/** Stat card (34:323): a headline number for Insights. The label in Body/S
 * after its series dot, 16, the value in Title/Metric, 16, then the footer:
 * the Delta pill and the comparison, 8 apart, the comparison dropping under
 * the pill when the card is narrow. A labelled region. */
export function StatCard({
  label,
  series,
  value,
  delta,
  comparison,
  roll,
  loading = false,
}: StatCardProps) {
  const id = useId();
  return (
    <section
      className="sp-in-stat"
      aria-labelledby={id}
      aria-busy={loading || undefined}
      data-series={series}
    >
      <span className="sp-in-stat__label">
        {series && <span className="sp-in-stat__dot" aria-hidden />}
        <h2 id={id} className="t-body-s">
          {label}
        </h2>
      </span>
      {loading ? (
        <>
          <Skeleton width={96} height={32} />
          <Skeleton width={160} height={20} radius="full" />
        </>
      ) : (
        <>
          <span className="t-title-metric">
            {roll !== undefined ? <RollDigits text={value} roll={roll} /> : value}
          </span>
          {(delta || comparison) && (
            <span className="sp-in-stat__footer">
              {delta}
              {comparison && <span className="t-caption-m sp-in-muted">{comparison}</span>}
            </span>
          )}
        </>
      )}
    </section>
  );
}
