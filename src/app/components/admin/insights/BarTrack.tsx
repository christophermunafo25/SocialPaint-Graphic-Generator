import React from "react";

/** Public links' track (6095:1179): 8 tall and round, the leader full width
 * (D6). The fill is a quiet grey and the leader's is the exports green, the
 * way the trend chart marks its peak day, so the bars stop outweighing the
 * numbers (spacing audit finding 3, CJ, 2026-12-12). Decoration: the number
 * beside it carries the value. */
export function BarTrack({ value, max }: { value: number; max: number }) {
  const width = max > 0 ? Math.max(value > 0 ? 2 : 0, (value / max) * 100) : 0;
  return (
    <span className="sp-in-track" data-lead={max > 0 && value === max ? "" : undefined} aria-hidden>
      <span style={{ width: `${width}%` }} />
    </span>
  );
}
