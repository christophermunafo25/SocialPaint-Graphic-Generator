import React from "react";
import { cx } from "./cx";

export interface SectionHeadingProps {
  /** The section's name: Label/L, or Title/Group on a long page. */
  title: React.ReactNode;
  /** The heading's id, for the section's aria-labelledby. */
  id?: string;
  /** What the heading says to a screen reader, where the visible title is
   * shorter (a shelf names its shape and its platforms). */
  "aria-label"?: string;
  /** How many the section holds, in Label/M on text/secondary, 8 after
   * the title. A number shows as it is; `countLabel` says it in words. */
  count?: number;
  countLabel?: string;
  /** A line under the title in Caption/M on text/secondary (a shelf's
   * platforms). */
  meta?: React.ReactNode;
  /** On the right: a Ghost Small button (View all). */
  actions?: React.ReactNode;
  size?: "default" | "group";
  as?: "h2" | "h3";
  className?: string;
}

/** Section heading (18:238): a section's name with an optional count and
 * actions; the content starts 16 below it (the section's gap). */
export function SectionHeading({
  title,
  id,
  "aria-label": ariaLabel,
  count,
  countLabel,
  meta,
  actions,
  size = "default",
  as: Heading = "h2",
  className,
}: SectionHeadingProps) {
  return (
    <div className={cx("ui-section-heading", className)}>
      <div className="ui-section-heading__lead">
        <div className="ui-section-heading__row">
          <Heading
            id={id}
            aria-label={ariaLabel}
            className={cx(
              size === "group" ? "t-title-group" : "t-label-l",
              "ui-section-heading__title",
            )}
          >
            {title}
          </Heading>
          {count !== undefined && (
            <span className="t-label-m ui-section-heading__count">
              <span aria-hidden>{count}</span>
              <span className="sr-only">{countLabel ?? String(count)}</span>
            </span>
          )}
        </div>
        {meta && (
          <p
            className="t-caption-m ui-section-heading__meta"
            aria-hidden={ariaLabel ? true : undefined}
          >
            {meta}
          </p>
        )}
      </div>
      {actions && <div className="ui-section-heading__actions">{actions}</div>}
    </div>
  );
}
