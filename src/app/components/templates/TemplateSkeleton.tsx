import React from "react";
import { Skeleton } from "../primitives";

/** The library's loading state: a shelf of Template cards in their Loading
 *  state (21:42), a full-width well and two skeleton lines, built from the
 *  card itself so nothing jumps when the data lands. */
export function LibraryShelfSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <section className="sp-lib-shelf" aria-busy="true" aria-label="Loading templates">
      <div className="sp-lib-shelf__header">
        <Skeleton width={240} height={20} />
      </div>
      <div className="sp-lib-rail">
        {/* A scrolling box is a tab stop in Chromium; the bones hold
            nothing to reach. */}
        <div className="sp-lib-rail__track sp-lib-shelf__track" tabIndex={-1}>
          {Array.from({ length: cards }, (_, i) => (
            <div key={i} className="sp-lib-shelf__item" aria-hidden>
              <div className="sp-tcard">
                <div className="sp-tcard__frame sp-tcard__frame--loading" />
                <span className="sp-tcard__meta">
                  <span className="sp-tcard__text">
                    <Skeleton width={128} height={10} />
                    <Skeleton width={88} height={8} />
                  </span>
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
