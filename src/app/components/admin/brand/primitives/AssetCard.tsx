import React from "react";

export type AssetKind = "color" | "logo" | "image";

interface AssetCardProps extends Omit<React.HTMLAttributes<HTMLElement>, "children"> {
  kind: AssetKind;
  /** A button opens the asset (colors and logos); a div holds its own
   * actions (an image's name and menu, a logo while it is edited). */
  as?: "button" | "div";
  /** What sits in the preview: the swatch, the logo's plates, the image. */
  preview: React.ReactNode;
  /** The preview's element, when a caller draws it (a skeleton, the edit
   * overlay). Defaults to a plain span. */
  renderPreview?(className: string, content: React.ReactNode): React.ReactNode;
  /** Name over detail, under the preview. Omit both for a card that shows
   * fields in their place (a logo being edited). */
  name?: React.ReactNode;
  detail?: React.ReactNode;
  /** After the text, on the name's row: an image's More menu. */
  trailing?: React.ReactNode;
  /** Under the meta (a refusal, the edit fields). */
  children?: React.ReactNode;
  "aria-expanded"?: boolean;
  type?: "button";
}

/** The Asset card (35:485): one color, logo or image in a Brand Studio
 * grid. A card on surface/card with Elevation/Card and its edge, 8 padding
 * at radius/card; the preview inside at radius/xl with no shadow (the
 * color, the logo on plate/light or plate/dark, the image on
 * surface/stage), then the name in Label/M over the detail in Caption/M,
 * 16 under it. A card that is a button lifts to Elevation/Card hover at
 * once (J54). */
export const AssetCard = React.forwardRef<HTMLElement, AssetCardProps>(function AssetCard(
  {
    kind,
    as = "div",
    preview,
    renderPreview,
    name,
    detail,
    trailing,
    children,
    className,
    ...rest
  },
  ref,
) {
  const previewClass = "sp-bs-asset__preview";
  const body = (
    <>
      {renderPreview ? (
        renderPreview(previewClass, preview)
      ) : (
        <span className={previewClass}>{preview}</span>
      )}
      {(name !== undefined || detail !== undefined || trailing) && (
        <span className="sp-bs-asset__meta">
          <span className="sp-bs-asset__text">
            {name}
            {detail}
          </span>
          {trailing}
        </span>
      )}
      {children}
    </>
  );
  const cls = ["sp-bs-asset", className].filter(Boolean).join(" ");
  if (as === "button") {
    return (
      <button
        ref={ref as React.Ref<HTMLButtonElement>}
        type="button"
        className={`ui-reset ui-ring ${cls}`}
        data-kind={kind}
        {...(rest as React.ButtonHTMLAttributes<HTMLButtonElement>)}
      >
        {body}
      </button>
    );
  }
  return (
    <div
      ref={ref as React.Ref<HTMLDivElement>}
      className={cls}
      data-kind={kind}
      {...(rest as React.HTMLAttributes<HTMLDivElement>)}
    >
      {body}
    </div>
  );
});
