import React from "react";
import type { Route } from "../../../router";
import { routeToUrl } from "../../../router";
import { useLinkClick } from "../brand/useLinkClick";
import { Button } from "../../primitives";

export interface RankedItem {
  id: string;
  name: string;
  count: number;
  /** Where the row goes (the template in the builder). */
  to: Route;
}

/** Ranked list card (41:2812): a title and View all, then each item's name
 * and count, highest first, between border/subtle hairlines with one above
 * the first row and one below the last. No share bars: the numbers carry
 * the comparison. Beside the Chart card it stretches to the chart's height
 * with its rows at the top. */
export function RankedListCard({
  id,
  title,
  items,
  viewAll,
  empty,
  error,
}: {
  /** Names the card's heading ("sp-in-top"). */
  id: string;
  title: string;
  items: RankedItem[];
  viewAll: Route;
  /** "No exports in this range." */
  empty: string;
  /** The load failed: the card shows its own retry. */
  error?: { retry(): void };
}) {
  const linkTo = useLinkClick();
  const titleId = `${id}-title`;
  return (
    <section className="sp-in-card sp-in-list" aria-labelledby={titleId}>
      <div className="sp-in-card__head">
        <h2 id={titleId} className="t-label-l">
          {title}
        </h2>
        <a
          className="ui-reset ui-fill ui-ring ui-btn"
          data-kind="neutral"
          data-size="sm"
          href={routeToUrl(viewAll)}
          onClick={linkTo(viewAll)}
        >
          <span className="t-label-s">View all</span>
        </a>
      </div>
      {error ? (
        <div className="sp-in-list__note">
          <p className="t-body-m sp-in-muted">We couldn't load this.</p>
          <Button kind="neutral" size="sm" onClick={error.retry}>
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <p className="t-body-m sp-in-muted sp-in-list__note">{empty}</p>
      ) : (
        <ul className="sp-in-list__rows">
          {items.map((item) => (
            <li key={item.id}>
              <a
                className="ui-ring sp-in-list__row"
                href={routeToUrl(item.to)}
                onClick={linkTo(item.to)}
              >
                <span className="t-body-s sp-in-list__name" title={item.name}>
                  {item.name}
                </span>
                <span className="t-label-s">{item.count.toLocaleString("en-US")}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
