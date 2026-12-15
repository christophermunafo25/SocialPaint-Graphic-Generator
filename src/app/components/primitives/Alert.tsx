import React from "react";
import { CheckCircleIcon, CloseCircleIcon, InfoIcon, WarningIcon } from "@/app/components/icons";
import { cx, type IconComponent } from "./cx";

export type AlertTone = "neutral" | "positive" | "warning" | "error";

export interface AlertProps {
  /** Neutral is a notice, Positive something that went through, Warning
   * something to act on soon, and Error something that failed. */
  tone?: AlertTone;
  /** What happened, in Label/M. */
  title: React.ReactNode;
  /** What to do about it, in Body/S. */
  children?: React.ReactNode;
  className?: string;
}

const ICONS: Record<AlertTone, IconComponent> = {
  neutral: InfoIcon,
  positive: CheckCircleIcon,
  warning: WarningIcon,
  error: CloseCircleIcon,
};

/** Alert (9:303): a message set into the page at radius/lg, 12 around and
 * 12 after its 18 icon, the title in Label/M 8 over a line in Body/S. The
 * tone colors the ground, the icon and the title; the line stays on
 * text/primary. An error is announced as soon as it shows, and the other
 * tones when the reader gets to them. */
export function Alert({ tone = "neutral", title, children, className }: AlertProps) {
  const Icon = ICONS[tone];
  return (
    <div
      className={cx("ui-alert", className)}
      data-tone={tone}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon size={18} className="ui-icon ui-alert__icon" aria-hidden />
      <div className="ui-alert__text">
        <p className="t-label-m ui-alert__title">{title}</p>
        {children && <p className="t-body-s ui-alert__message">{children}</p>}
      </div>
    </div>
  );
}
