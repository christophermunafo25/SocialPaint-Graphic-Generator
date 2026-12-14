import React from "react";
import { cx, type IconComponent } from "./cx";

export interface EmptyStateProps {
  /** Drawn at 24. */
  icon: IconComponent;
  /** What is missing, in Label/L. */
  title: React.ReactNode;
  /** What to do next, in Body/M on text/secondary. */
  children?: React.ReactNode;
  /** One action: a Primary Medium button. */
  action?: React.ReactNode;
  className?: string;
}

/** Empty state (9:375): what a list or a page shows before it holds
 * anything, centered in the area the content would fill. The 24 icon, the
 * title in Label/L, a line and one action, 12 apart with 32 above and below
 * and 24 at the sides. */
export function EmptyState({ icon: Icon, title, children, action, className }: EmptyStateProps) {
  return (
    <div className={cx("ui-empty", className)}>
      <Icon size={24} className="ui-icon ui-empty__icon" aria-hidden />
      <p className="t-label-l ui-empty__title">{title}</p>
      {children && <p className="t-body-m ui-empty__body">{children}</p>}
      {action}
    </div>
  );
}
