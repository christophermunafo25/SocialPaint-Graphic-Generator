import React from "react";
import type { CatalogTemplate } from "@/lib/templates/catalog";
import type { TemplateGroup } from "@/lib/templates/groups";
import { Button } from "../primitives";
import { TemplateCard } from "./TemplateCard";
import { useEdgeFade } from "./useEdgeFade";

/**
 * One shelf of the library (6010:2084): its title and View all, over a
 * horizontally scrolling rail of 302 cards that fades out at the right
 * edge, the next card cut off.
 *
 * The rail itself is tabbable and carries the shelf's name, so a keyboard
 * user can reach it and scroll with the arrow keys; pointers swipe or
 * trackpad-scroll. The fade is the only overflow cue.
 */
export function PlatformShelf({
  group,
  onOpen,
  onViewAll,
}: {
  group: TemplateGroup;
  onOpen(template: CatalogTemplate): void;
  onViewAll(): void;
}) {
  const { templates } = group;
  const { ref, atStart, atEnd } = useEdgeFade<HTMLDivElement>([templates.length]);

  return (
    <section className="sp-lib-shelf" aria-labelledby={`shelf-${group.id}`}>
      <div className="sp-lib-shelf__header">
        {/* The shape as the title and its platforms in Caption under it, so
            a long platform list never wraps the title (spacing audit
            finding 6). The heading still names both for a screen reader. */}
        <div className="sp-lib-shelf__titles">
          <h2 className="t-title-group" id={`shelf-${group.id}`} aria-label={group.label}>
            {group.shapeLabel}
          </h2>
          <p className="t-caption-m sp-lib-shelf__platforms" aria-hidden>
            {group.platformsLabel}
          </p>
        </div>
        {/* View all: Ghost Small, its label on the content edge, as every
            View all is (premium polish D19; spacing audit finding 6). */}
        <Button kind="ghost" size="sm" data-flush="end" onClick={onViewAll}>
          View all
        </Button>
      </div>

      <div
        className="sp-lib-rail"
        data-at-start={atStart || undefined}
        data-at-end={atEnd || undefined}
      >
        <div
          ref={ref}
          className="ui-ring sp-lib-rail__track sp-lib-shelf__track"
          tabIndex={0}
          role="group"
          aria-label={`${group.label} templates`}
        >
          {templates.map((t) => (
            <div key={t.id} className="sp-lib-shelf__item">
              <TemplateCard template={t} frame={group.frame} onOpen={onOpen} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
