import React from "react";
import type { DigestPart } from "@/lib/insights/digest";

/** Insights summary (patterns.md, Insights summary): the period in up to
 * three sentences built only from the numbers on the page, the figures in
 * Medium, on wash/green with the card's elevation and edge. wash/green is a
 * brand color that stays the same in Dark, so the summary keeps its Light
 * mode there and its ink stays readable (J43). A labelled region. */
export function InsightsSummary({
  heading,
  dates,
  sentences,
}: {
  /** "Your last 30 days in brief". */
  heading: string;
  /** "Aug 17 to Sep 15". */
  dates: string;
  sentences: DigestPart[][];
}) {
  return (
    <section className="sp-in-summary" data-theme="light" aria-labelledby="sp-in-summary-title">
      <div className="sp-in-summary__head">
        <h2 id="sp-in-summary-title" className="t-label-l">
          {heading}
        </h2>
        <span className="t-body-s sp-in-muted">{dates}</span>
      </div>
      <p className="t-body-l sp-in-summary__text">
        {sentences.map((parts, i) => (
          <React.Fragment key={i}>
            {i > 0 && " "}
            {parts.map((part, j) =>
              part.figure ? (
                <span key={j} className="sp-in-summary__figure">
                  {part.text}
                </span>
              ) : (
                <React.Fragment key={j}>{part.text}</React.Fragment>
              ),
            )}
          </React.Fragment>
        ))}
      </p>
    </section>
  );
}
