// The window's dates for the Insights chart: "Aug 17 to Sep 15".

import type { Insights, InsightsRange } from "./buildInsights";

/** "Aug 17 to Sep 15"; across a new year, "Dec 20, 2025 to Jan 18, 2026";
 * on 12 months, "Oct 2025 to Oct 2026". */
export function windowDates(window: Insights["window"], range: InsightsRange): string {
  const date = (key: string) => {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d));
  };
  const start = date(window.start);
  const end = date(window.end);
  const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) =>
    d.toLocaleDateString("en-US", { timeZone: "UTC", ...opts });
  if (range === "12m") {
    return `${fmt(start, { month: "short", year: "numeric" })} to ${fmt(end, { month: "short", year: "numeric" })}`;
  }
  if (start.getUTCFullYear() !== end.getUTCFullYear()) {
    const full = { month: "short", day: "numeric", year: "numeric" } as const;
    return `${fmt(start, full)} to ${fmt(end, full)}`;
  }
  const short = { month: "short", day: "numeric" } as const;
  return `${fmt(start, short)} to ${fmt(end, short)}`;
}
