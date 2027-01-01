import React from "react";
import { Skeleton } from "../primitives";

/** A page's facts, the first line of its content (J78): what a template is
 * and when it was edited, or how many there are. Each stands on its own, 16
 * apart, with nothing joining them. Empty ones are left out. */
export function PageFacts({
  facts,
  loading,
}: {
  facts?: (string | null | undefined)[];
  /** A bar holds the line's place, so nothing moves when the facts land. */
  loading?: boolean;
}) {
  if (loading) {
    return (
      <div className="sp-facts" aria-hidden>
        <Skeleton width={160} height={9} />
      </div>
    );
  }
  const shown = (facts ?? []).filter((fact): fact is string => !!fact);
  if (shown.length === 0) return null;
  return (
    <ul className="sp-facts">
      {shown.map((fact) => (
        <li key={fact} className="t-body-s">
          {fact}
        </li>
      ))}
    </ul>
  );
}
