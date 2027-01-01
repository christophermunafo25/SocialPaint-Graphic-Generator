import React from "react";
import { MinusIcon, PlusIcon } from "@/app/components/icons";
import { cx, type DemoStateAttr, type IconComponent } from "./cx";
import { IconSlot } from "./IconSlot";
import { useRoll } from "./useRoll";

/** A glyph for each theme: `light` shows in Light and `dark` in Dark. */
export interface ThemedIcon {
  light: IconComponent;
  dark: IconComponent;
}

export type IconButtonSize = "xs" | "sm" | "compact" | "md";

export interface IconButtonProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "children"
> {
  /** The accessible name. Icon-only controls have no visible label. */
  label: string;
  /** Every variant is a circle (J74), and a square at 7 in the template
   * editor. Filled is action/neutral with an edge. Outline is the same fill
   * and edge, with the glyph on text/secondary at rest (the shell's collapse
   * and settings). Ghost has no fill until it is hovered. */
  variant?: "filled" | "outline" | "ghost";
  /** Medium 32 beside default controls (an 18 glyph), Small 28 in page and
   * card headers, Compact 30 at the end of rail rows, XS 24 in rail and
   * pop-up section headers (6:403). */
  size?: IconButtonSize;
  /** The glyph, drawn at 18 at Medium and 16 below. A pair draws both and CSS shows the one for
   * the nearest [data-theme], so a button inside a nested theme shows that
   * theme's glyph (the theme toggle's sun and moon). */
  icon: IconComponent | ThemedIcon;
  /** The button stands for something showing (Settings while it is open).
   * The caller sets aria-pressed or aria-current to match. A button that
   * opens a menu needs no prop: it holds this look while aria-expanded is
   * true (a row's menu trigger). */
  selected?: boolean;
  /** Disabled, and still focusable: the button takes aria-disabled and
   * ignores clicks, so a control that turns itself off under the keyboard
   * (a stepper at the end of its range) never drops focus onto the page. */
  focusableWhenDisabled?: boolean;
  /** Work is under way: aria-busy and aria-disabled, clicks are ignored, and
   * past 400 ms the glyph gives way to a spinner. */
  busy?: boolean;
  "data-demo-state"?: DemoStateAttr;
}

const isThemed = (icon: IconComponent | ThemedIcon): icon is ThemedIcon =>
  typeof icon === "object" && icon !== null && "light" in icon && "dark" in icon;

/** Icon button (Figma 6:403): 32, 30, 28 or 24 across, the glyph on
 * icon/default at rest and icon/active on hover, press and focus. One
 * component covers the plain icon button, a row's menu trigger, the theme
 * toggle, a stepper's buttons and the composer's plus. */
export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  {
    variant = "filled",
    size = "md",
    icon,
    label,
    selected,
    focusableWhenDisabled = false,
    busy = false,
    disabled,
    onClick,
    className,
    type = "button",
    ...rest
  },
  ref,
) {
  const soft = (focusableWhenDisabled && disabled) || busy;
  const glyph = size === "md" ? 18 : 16;
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      disabled={focusableWhenDisabled ? undefined : disabled}
      aria-disabled={soft || undefined}
      aria-busy={busy || undefined}
      onClick={(e) => {
        if (soft) return;
        onClick?.(e);
      }}
      className={cx("ui-reset ui-fill ui-ring ui-iconbtn", className)}
      data-variant={variant}
      data-size={size}
      data-selected={selected || undefined}
      {...rest}
    >
      {isThemed(icon) ? (
        <>
          <icon.light size={glyph} className="ui-icon ui-iconbtn__light" aria-hidden />
          <icon.dark size={glyph} className="ui-icon ui-iconbtn__dark" aria-hidden />
        </>
      ) : (
        <IconSlot icon={icon} busy={busy} size={glyph} />
      )}
    </button>
  );
});

export interface StepperProps {
  /** Names the group ("Variations"). The file draws no word beside the
   * control, so this is its accessible name only. */
  label: string;
  value: number;
  min: number;
  max: number;
  onChange(next: number): void;
  disabled?: boolean;
  decreaseLabel?: string;
  increaseLabel?: string;
  /** Inline is 28 with 24 buttons and no ground, for a row of text (the
   * composer). Outlined is size/control on surface/field with a
   * border/field hairline and 32 buttons 4 from its edge. */
  kind?: "inline" | "outlined";
  /** Touch makes an Outlined stepper 44 with 44 buttons (the phone
   * composer). */
  density?: "default" | "touch";
  className?: string;
}

/** Stepper (Figma 32:252): Decrease, the value and Increase. The value is a
 * polite live region, so each step is read out, and it rolls to each new
 * value. At a limit the end button stays focusable (aria-disabled), so
 * focus never drops out of the group. */
export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
  disabled = false,
  decreaseLabel = "Decrease",
  increaseLabel = "Increase",
  kind = "inline",
  density = "default",
  className,
}: StepperProps) {
  // The number rolls to each new value (Variations' familiar roll).
  const roll = useRoll(value);
  const size: IconButtonSize = kind === "inline" ? "xs" : "md";
  return (
    <div
      role="group"
      aria-label={label}
      className={cx("ui-stepper", className)}
      data-kind={kind}
      data-density={kind === "outlined" && density === "touch" ? "touch" : undefined}
    >
      <IconButton
        variant="ghost"
        size={size}
        icon={MinusIcon}
        label={decreaseLabel}
        focusableWhenDisabled
        disabled={disabled || value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      />
      <span className="ui-stepper__value t-label-s">
        <span ref={roll.ref} className="ui-stepper__num" aria-live="polite">
          {roll.shown}
        </span>
      </span>
      <IconButton
        variant="ghost"
        size={size}
        icon={PlusIcon}
        label={increaseLabel}
        focusableWhenDisabled
        disabled={disabled || value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      />
    </div>
  );
}
