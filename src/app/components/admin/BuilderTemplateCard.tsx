import React, { useId } from "react";
import type { TemplateSchema, TemplateVariant } from "@/lib/types";
import { exportsLine, templateMetaLine } from "@/lib/templates/builderMeta";
import { TemplateThumbnail } from "../TemplateThumbnail";
import { Badge, RowMenu, Skeleton, type RowMenuGroup } from "../primitives";

/** A variation's background color: its own, or the template's for the
 * default. A variation drawn on an image or a gradient has none. */
export function variationColor(
  template: TemplateSchema,
  variant: TemplateVariant,
): string | undefined {
  return variant.backgroundColor ?? (variant.isDefault ? template.backgroundColor : undefined);
}

/** The variations' own background colors, for the card's dots (Studio
 * 01): at most three, the default first. A variation with no color of its
 * own (an image or a gradient) has no dot. */
export function variationDots(template: TemplateSchema): string[] {
  const variants = template.variants ?? [];
  if (variants.length < 2) return [];
  const ordered = [...variants].sort((a, b) => Number(!!b.isDefault) - Number(!!a.isDefault));
  return ordered
    .map((v) => variationColor(template, v))
    .filter((c): c is string => !!c)
    .slice(0, 3);
}

/**
 * A template in Creator's library (Studio 01 `10:2`, patterns.md section
 * 5): a flat card, 8 around a 252 by 236 well on surface/stage holding the
 * template at its true aspect under a border/raised hairline, then the
 * meta row: the name in Label/M over its category, size and variations in
 * Caption/M; on the right, the variations' colors over its exports. The
 * whole card opens the template's hub. Its More menu sits at the meta
 * row's end and shows on hover and focus. A draft says so with a Badge.
 *
 * `view="list"` lays the same parts out as a row.
 */
export function BuilderTemplateCard({
  template,
  exports,
  menu,
  onOpen,
  view = "grid",
}: {
  template: TemplateSchema;
  /** Its exports, or null while usage loads or when it failed. */
  exports: number | null;
  menu: RowMenuGroup[];
  onOpen(): void;
  view?: "grid" | "list";
}) {
  const nameId = useId();
  const name = template.name.trim() || "Untitled template";
  const draft = template.status !== "published";
  const dots = variationDots(template);
  const meta = templateMetaLine(template);
  return (
    <article className="sp-tbcard" data-view={view} aria-labelledby={nameId}>
      <span className="sp-tbcard__preview" aria-hidden>
        <span
          className="sp-tbcard__art"
          style={
            {
              "--fit-ratio": template.canvasWidth / template.canvasHeight,
            } as React.CSSProperties
          }
        >
          {/* 1px of overscan: the renderer's contain rounds a hair short of
              the box. */}
          <span className="sp-tbcard__overscan">
            <TemplateThumbnail template={template} />
          </span>
        </span>
      </span>
      <div className="sp-tbcard__meta">
        <div className="sp-tbcard__text">
          <h3 className="t-label-m sp-tbcard__name">
            <button
              id={nameId}
              type="button"
              className="ui-reset ui-ring sp-tbcard__open"
              onClick={onOpen}
            >
              {name}
            </button>
          </h3>
          <div className="sp-tbcard__status">
            {draft && <Badge tone="neutral">Draft</Badge>}
            {meta && <span className="t-caption-m sp-tbcard__usage">{meta}</span>}
          </div>
        </div>
        <div className="sp-tbcard__end">
          <div className="sp-tbcard__stats">
            {dots.length > 0 && (
              <span className="sp-tbcard__dots" aria-hidden>
                {dots.map((color, i) => (
                  <span key={i} className="sp-tbcard__dot" style={{ background: color }} />
                ))}
              </span>
            )}
            {exports !== null && exports > 0 && (
              <span className="t-caption-m sp-tbcard__usage">{exportsLine(exports)}</span>
            )}
          </div>
          <RowMenu groups={menu} label={`More actions for ${name}`} className="sp-tbcard__menu" />
        </div>
      </div>
    </article>
  );
}

/** A card while the library loads: the well and the meta row as
 * Skeletons in the card's own boxes, so nothing moves when the templates
 * land. Decoration; the grid says it is busy. */
export function BuilderTemplateCardSkeleton({ view = "grid" }: { view?: "grid" | "list" }) {
  return (
    <div className="sp-tbcard" data-view={view} aria-hidden>
      <span className="sp-tbcard__preview" data-loading />
      <div className="sp-tbcard__meta">
        <div className="sp-tbcard__text">
          <Skeleton width={128} height={10} />
          <div className="sp-tbcard__status">
            <Skeleton width={84} height={9} />
          </div>
        </div>
      </div>
    </div>
  );
}
