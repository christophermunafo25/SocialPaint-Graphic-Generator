import React from "react";
import { WarningIcon } from "@/app/components/icons";
import { Button } from "./primitives";

/** Error state (34:408): a load that failed. The title says what failed and
 * the detail what to do; Try again re-runs the request, and the caller keeps
 * the last good data on screen. Copy stays plain and non-technical; the
 * actual error is already in the console.
 *
 * Panel stands in for a page or a section's content, centered: the warning
 * on a 40 feedback/error-surface circle, the title in Label/M over the
 * detail in Body/S, 16 apart with 48 above and below. Inline sits inside a
 * card on feedback/error-surface at radius/xl: the warning on a 28
 * surface/card circle, the text beside it, and a Secondary Small Try again
 * on the right. */
export function ErrorState({
  title,
  detail,
  onRetry,
  layout = "panel",
}: {
  title: string;
  detail?: string;
  onRetry: () => void;
  layout?: "panel" | "inline";
}) {
  const inline = layout === "inline";
  return (
    <div className="ui-error-state" data-layout={layout} role="alert">
      <span className="ui-error-state__tile" aria-hidden>
        <WarningIcon size={inline ? 16 : 20} className="ui-icon" aria-hidden />
      </span>
      <div className="ui-error-state__body">
        <p className="t-label-m">{title}</p>
        {detail && <p className="t-body-s ui-error-state__detail">{detail}</p>}
      </div>
      <Button kind="neutral" size={inline ? "sm" : "md"} onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
