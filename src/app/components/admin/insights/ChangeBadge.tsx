import React from "react";
import type { InsightChange } from "@/lib/insights/buildInsights";
import { ArrowUpIcon } from "@/app/components/icons";

/** "Up 18%", "Down 4%", "Up 5" (members carry an absolute delta), "No
 * change", "New this period": the change in words, for assistive tech and
 * the trend's summary. Direction always has words, never colour alone. */
export function changeCopy(change: InsightChange): string {
  switch (change.direction) {
    case "flat":
      return "No change";
    case "new":
      return "New this period";
    case "up":
      return change.delta !== undefined ? `Up ${change.delta}` : `Up ${change.percent ?? 0}%`;
    case "down":
      return change.delta !== undefined ? `Down ${change.delta}` : `Down ${change.percent ?? 0}%`;
  }
}

/** What the pill shows, with no sign: "18%", "4%", "5", "0%", "New". */
export function pillText(change: InsightChange): string {
  switch (change.direction) {
    case "new":
      return "New";
    case "flat":
      return change.delta !== undefined ? "0" : "0%";
    default:
      return change.delta !== undefined ? String(change.delta) : `${change.percent ?? 0}%`;
  }
}

/** The Delta pill's Direction (32:265). A new series has nothing to compare
 * with, so it reads as Flat: no arrow, no colour. */
const DIRECTION: Record<InsightChange["direction"], "up" | "down" | "flat"> = {
  up: "up",
  down: "down",
  flat: "flat",
  new: "flat",
};

/** Delta pill (32:265): a headline number's change against the previous
 * window. Up and Down carry a 12 arrow, Flat none; the arrow is decoration
 * and the words are read out. */
export function ChangeBadge({ change }: { change: InsightChange }) {
  const direction = DIRECTION[change.direction];
  return (
    <span className="sp-in-delta" data-direction={direction}>
      {direction !== "flat" && (
        <ArrowUpIcon size={12} className="ui-icon sp-in-delta__arrow" aria-hidden />
      )}
      <span className="t-label-xs-caps" aria-hidden>
        {pillText(change)}
      </span>
      <span className="sr-only">{changeCopy(change)}</span>
    </span>
  );
}
