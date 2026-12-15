import React from "react";
import { CheckIcon, ChevronDownIcon, ChevronRightIcon } from "@/app/components/icons";
import { cx, type IconComponent } from "../primitives/cx";

export type TouchRowTrailing = "chevron" | "check" | "down" | "none";

export interface TouchRowProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "value"
> {
  label: React.ReactNode;
  /** The current value, in Body/L on text/secondary before the trailing mark. */
  value?: React.ReactNode;
  /** An 18 icon before the label. */
  icon?: IconComponent;
  /** A leading mark of the caller's own (an Avatar, a workspace mark). */
  lead?: React.ReactNode;
  /** Chevron for a destination, Check on the current choice in a Sheet. */
  trailing?: TouchRowTrailing;
}

/** Touch row (Figma 2051:1838): one choice or destination in a phone list
 * or Sheet. 52 tall, 12 padding and 12 gap at radius/xl, the label in
 * Body/L on text/primary and the value in Body/L on text/secondary. Pressed
 * fills state/pressed; there is no hover, it is touch only. Put it inside
 * a TouchList, which gives it its list item. */
export const TouchRow = React.forwardRef<HTMLButtonElement, TouchRowProps>(function TouchRow(
  { label, value, icon: Icon, lead, trailing = "chevron", className, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx("ui-reset ui-ring sp-touch-row", className)}
      {...rest}
    >
      {lead}
      {Icon && <Icon size={18} className="ui-icon sp-touch-row__icon" aria-hidden />}
      <span className="t-body-l sp-touch-row__label">{label}</span>
      {value !== undefined && value !== null && value !== "" && (
        <span className="t-body-l sp-touch-row__value">{value}</span>
      )}
      {trailing === "chevron" && (
        <ChevronRightIcon size={18} className="ui-icon sp-touch-row__trail" aria-hidden />
      )}
      {trailing === "down" && (
        <ChevronDownIcon size={18} className="ui-icon sp-touch-row__trail" aria-hidden />
      )}
      {trailing === "check" && (
        <CheckIcon size={18} className="ui-icon sp-touch-row__trail" aria-hidden />
      )}
    </button>
  );
});

/** A list of Touch rows. Framed, it is a group card: surface/card with
 * Elevation/Card at radius/card and 4 padding, so the rows' radius/xl
 * corners stay concentric (Phone/Profile 2056:527). */
export function TouchList({
  children,
  framed = false,
  className,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledby,
}: {
  children: React.ReactNode;
  framed?: boolean;
  className?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
}) {
  return (
    <ul
      className={cx("sp-touch-list", framed && "sp-touch-list--framed", className)}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledby}
    >
      {React.Children.toArray(children)
        .filter(Boolean)
        .map((child, i) => (
          <li key={React.isValidElement(child) && child.key != null ? child.key : i}>{child}</li>
        ))}
    </ul>
  );
}
