import React, { useId } from "react";
import type { TemplateSchema } from "@/lib/types";
import { editedAgo, exportsLine, templateMetaLine } from "@/lib/templates/builderMeta";
import { TemplateThumbnail } from "../TemplateThumbnail";
import { Badge, RowMenu, Skeleton, type RowMenuGroup } from "../primitives";

/** The variations' own background colors, for the card's dots (Studio
 * 01): at most three, the default first. A variation with no color of its
 * own (an image or a gradient) has no dot. */
export function variationDots(template: TemplateSchema): string[] {
  const variants = template.variants ?? [];
  if (variants.length < 2) return [];
  const ordered = [...variants].sort((a, b) => Number(!!b.isDefault) - Number(!!a.isDefault));
  return ordered
    .map((v) => v.backgroundColor ?? (v.isDefault ? template.backgroundColor : undefined))
    .filter((c): c is string => !!c)
    .slice(0, 3);
}

/** The template fitted at its own ratio inside its well, with 1px of
 * overscan: the renderer's contain rounds a hair short of the box. */
function Art({ template }: { template: TemplateSchema }) {
  return (
    <span
      className="sp-tbcard__art"
      aria-hidden
      style={{ "--fit-ratio": template.canvasWidth / template.canvasHeight } as React.CSSProperties}
    >
      <span className="sp-tbcard__overscan">
        <TemplateThumbnail template={template} />
      </span>
    </span>
  );
}

type CardProps = {
  template: TemplateSchema;
  /** Its exports, or null while usage loads or when it failed. */
  exports: number | null;
  /** How many sizes its family has; 1 or absent without a family. */
  sizes?: number;
  menu: RowMenuGroup[];
  onOpen(): void;
  view?: "grid" | "list";
};

/**
 * A template in the Create templates library. In the grid it is the
 * library's Template card for admins (21:45): a card on surface/card with
 * Elevation/Card and its edge, 8 around a square frame holding the graphic
 * whole at its own ratio and radius/xl, with no well (J50); 16 under it the name in
 * Label/M over its use case and size in Caption/M, and on the right the
 * variations' colors over its exports. Hover lifts the card to
 * Elevation/Card hover and shows a Secondary More on the graphic's
 * top-right corner, so nothing in the text moves. A draft says so with a
 * Badge.
 *
 * `view="list"` is the Template list row (36:672) instead.
 *
 * The name is the card's button, stretched over the whole card, so a
 * screen reader hears one named target; the menu sits above it.
 */
export function BuilderTemplateCard(props: CardProps) {
  return props.view === "list" ? <TemplateListRow {...props} /> : <GridCard {...props} />;
}

function GridCard({ template, exports, sizes, menu, onOpen }: CardProps) {
  const nameId = useId();
  const name = template.name.trim() || "Untitled template";
  const draft = template.status !== "published";
  const dots = variationDots(template);
  const meta = templateMetaLine(template, sizes);
  return (
    <article className="sp-tbcard" aria-labelledby={nameId}>
      <div className="sp-tbcard__meta">
        <div className="sp-tbcard__text">
          <h3 className="t-label-m sp-tbcard__name">
            <button
              id={nameId}
              type="button"
              className="ui-reset ui-ring sp-tbcard__open"
              title={name}
              onClick={onOpen}
            >
              {name}
            </button>
          </h3>
          <div className="sp-tbcard__status">
            {draft && <Badge tone="neutral">Draft</Badge>}
            {meta && (
              <span className="t-caption-m sp-tbcard__usage" title={meta}>
                {meta}
              </span>
            )}
          </div>
        </div>
        {(dots.length > 0 || (exports !== null && exports > 0)) && (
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
        )}
      </div>
      {/* Drawn first (CSS order) but read after the name, so the keyboard
          reaches the card's own action before More. More sits on the
          fitted graphic's top-right corner, whatever its shape. */}
      <span className="sp-tbcard__preview">
        <span
          className="sp-tbcard__fit"
          style={
            { "--fit-ratio": template.canvasWidth / template.canvasHeight } as React.CSSProperties
          }
        >
          <Art template={template} />
          <RowMenu
            groups={menu}
            label={`More actions for ${name}`}
            variant="filled"
            className="sp-tbcard__menu"
          />
        </span>
      </span>
    </article>
  );
}

/** The Template list row (36:672): a 44 thumbnail on surface/stage, the
 * name over its use case and size, then its size, exports and last edit in
 * Body/S, its status as a Badge and More. Hover is state/hover; the whole
 * row opens the template's page. */
function TemplateListRow({ template, exports, sizes, menu, onOpen }: CardProps) {
  const nameId = useId();
  const name = template.name.trim() || "Untitled template";
  const published = template.status === "published";
  const meta = templateMetaLine(template, sizes);
  const ago = editedAgo(template.updatedAt, new Date());
  const edited = ago ? `Edited ${ago}` : "";
  const dots = variationDots(template);
  return (
    <article className="sp-tbrow" aria-labelledby={nameId}>
      <span className="sp-tbrow__thumb" aria-hidden>
        <Art template={template} />
      </span>
      <span className="sp-tbrow__text">
        <h3 className="t-label-m sp-tbcard__name">
          <button
            id={nameId}
            type="button"
            className="ui-reset ui-ring sp-tbcard__open"
            title={name}
            onClick={onOpen}
          >
            {name}
          </button>
        </h3>
        {meta && (
          <span className="t-caption-m sp-tbcard__usage" title={meta}>
            {meta}
          </span>
        )}
      </span>
      {dots.length > 0 && (
        <span className="sp-tbcard__dots sp-tbrow__dots" aria-hidden>
          {dots.map((color, i) => (
            <span key={i} className="sp-tbcard__dot" style={{ background: color }} />
          ))}
        </span>
      )}
      <span className="t-body-s sp-tbrow__cell sp-tbrow__cell--size">
        {template.canvasWidth} × {template.canvasHeight}
      </span>
      <span className="t-body-s sp-tbrow__cell sp-tbrow__cell--exports">
        {exports !== null ? exportsLine(exports) : ""}
      </span>
      <span className="t-body-s sp-tbrow__cell sp-tbrow__cell--edited" title={edited || undefined}>
        {edited}
      </span>
      <span className="sp-tbrow__status">
        <Badge tone={published ? "positive" : "neutral"}>{published ? "Published" : "Draft"}</Badge>
      </span>
      <RowMenu groups={menu} label={`More actions for ${name}`} className="sp-tbrow__menu" />
    </article>
  );
}

/** A card or row while the library loads: the well and the text as
 * Skeletons in the card's own boxes, so nothing moves when the templates
 * land. Decoration; the grid says it is busy. */
export function BuilderTemplateCardSkeleton({ view = "grid" }: { view?: "grid" | "list" }) {
  if (view === "list")
    return (
      <div className="sp-tbrow" aria-hidden>
        <span className="sp-tbrow__thumb" data-loading />
        <span className="sp-tbrow__text">
          <Skeleton width={160} height={10} />
          <Skeleton width={96} height={8} />
        </span>
      </div>
    );
  return (
    <div className="sp-tbcard" aria-hidden>
      <span className="sp-tbcard__preview" data-loading />
      <div className="sp-tbcard__meta">
        <div className="sp-tbcard__text">
          <Skeleton width={128} height={10} />
          <div className="sp-tbcard__status">
            <Skeleton width={84} height={8} />
          </div>
        </div>
      </div>
    </div>
  );
}
