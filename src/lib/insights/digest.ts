// The Insights digest (PHASE-8.md §9 D5): a heading, the window's dates and
// one sentence, built from the numbers buildInsights already returns, under
// the findings' rule: numbers only, no adjectives. The window comes from
// RANGE_LABEL, so the copy holds for every range, not only a month.

import type { DayPart, Insights, InsightsFilters, InsightsRange } from "./buildInsights";
import { hasFilters, PUBLIC_MEMBER, RANGE_LABEL } from "./buildInsights";

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const PART_PLURAL: Record<DayPart, string> = {
  morning: "mornings",
  afternoon: "afternoons",
  evening: "evenings",
  night: "nights",
};

const count = (n: number): string => n.toLocaleString("en-US");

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

/** "Your last 30 days in brief". */
export const digestHeading = (range: InsightsRange): string =>
  `Your last ${RANGE_LABEL[range]} in brief`;

/** A run of summary text; a figure is drawn in Medium. */
export interface DigestPart {
  text: string;
  figure?: boolean;
}

/**
 * Up to three sentences, each only when its numbers exist, every figure
 * from the window's own numbers:
 *  - the exports and how they moved against the previous window;
 *  - the template behind 20% or more of them (templateShare, the head of
 *    Top templates);
 *  - the weekday and part of day with the most exports.
 * When the share or the slot is missing and anything was opened, the opens
 * and posts (two of the Stat cards) close the summary.
 * "Your team exported 1,128 graphics, 18% more than the previous 30 days.
 * Product launch drove 22% of them. Tuesday mornings were the busiest."
 * The subject follows the member filter ("Jordan Lee", "Public link
 * visitors"), and a template filter drops the share: one template is all
 * of them.
 */
export function digestSentences(
  insights: Insights,
  range: InsightsRange,
  filters: InsightsFilters = {},
  /** The filtered member's name, when the filter is one member. */
  memberName?: string,
): DigestPart[][] {
  const filtered = hasFilters(filters);
  const exports = insights.kpis.exports;
  const window = RANGE_LABEL[range];
  if (exports.current === 0) {
    return [
      [
        {
          text: filtered ? "No exports match these filters." : `No exports in the last ${window}.`,
        },
      ],
    ];
  }
  const graphics = `${count(exports.current)} ${exports.current === 1 ? "graphic" : "graphics"}`;
  const { change } = exports;
  const movement: DigestPart[] =
    change.direction === "new"
      ? [{ text: `, none in the previous ${window}.` }]
      : change.direction === "flat"
        ? [{ text: `, the same as the previous ${window}.` }]
        : [
            { text: ", " },
            {
              text: `${change.percent}% ${change.direction === "up" ? "more" : "fewer"}`,
              figure: true,
            },
            { text: ` than the previous ${window}.` },
          ];
  const subject =
    filters.member === PUBLIC_MEMBER
      ? "Public link visitors"
      : filters.member && memberName
        ? memberName
        : "Your team";
  const sentences: DigestPart[][] = [
    [{ text: `${subject} exported ` }, { text: graphics, figure: true }, ...movement],
  ];

  const share = filters.templateId ? null : insights.templateShare;
  if (share) {
    sentences.push([
      { text: `${share.name} drove ` },
      { text: `${share.percent}%`, figure: true },
      { text: " of them." },
    ]);
  }
  const slot = insights.busiestSlot;
  if (slot) {
    sentences.push([
      { text: `${WEEKDAYS[slot.weekday]} ${PART_PLURAL[slot.part]}`, figure: true },
      { text: " were the busiest." },
    ]);
  }
  const opens = insights.kpis.opens.current;
  if (sentences.length < 3 && opens > 0) {
    const posted = insights.kpis.posted.current;
    sentences.push([
      { text: "Templates were opened " },
      { text: `${count(opens)} ${opens === 1 ? "time" : "times"}`, figure: true },
      { text: ", and " },
      { text: `${count(posted)} ${posted === 1 ? "export went" : "exports went"}`, figure: true },
      { text: " to LinkedIn." },
    ]);
  }
  return sentences.slice(0, 3);
}

/** The summary as plain text, one sentence after another. */
export function digestSentence(
  insights: Insights,
  range: InsightsRange,
  filters: InsightsFilters = {},
  memberName?: string,
): string {
  return digestSentences(insights, range, filters, memberName)
    .map((parts) => parts.map((p) => p.text).join(""))
    .join(" ");
}
