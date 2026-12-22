import React, { useId } from "react";
import { cx } from "../primitives/cx";

/** Action bar (Figma 2052:194): the commit action on a phone, within thumb
 * reach. Floating glass (D39): the shell at 65% with Elevation/Glass at
 * radius/glass and 12 padding, 12 in from the screen's edges, over the
 * bottom safe area. Fixed to the viewport below 1024 and not drawn at 1024
 * and wider, where the page keeps its own actions. While it is on screen
 * the app shell pads its bottom by the bar (shell.css), so the last field
 * clears it at rest. */
export function ActionBar({
  children,
  label,
  className,
}: {
  children: React.ReactNode;
  /** Names the region ("Download", "Publish"). */
  label: string;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cx("sp-action-bar", className)} role="region" aria-labelledby={id}>
      <span id={id} className="sr-only">
        {label}
      </span>
      <div className="sp-action-bar__row">{children}</div>
    </div>
  );
}
