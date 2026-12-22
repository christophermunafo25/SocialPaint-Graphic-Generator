import { forwardRef, type ReactNode, type SVGProps } from "react";

/** What every icon takes: the props Lucide took, so call sites keep working.
 * docs/design-system/icons.md section 2. */
export type IconProps = Omit<SVGProps<SVGSVGElement>, "ref" | "strokeWidth"> & {
  /** The box, in px. 18 by default (size/icon-md), 16 in chips, tags and compact controls. */
  size?: number | string;
  /** 1.5 at every size (the Solar Linear stroke). */
  strokeWidth?: number | string;
};

/** Anything an icon slot takes: every icon here, or a component with the same props. */
export type IconComponent = React.ComponentType<IconProps>;

/** One icon: a 24 viewBox drawn on currentColor, decorative to assistive
 * tech unless the caller says otherwise (the control carries the name).
 * `data-icon` names the role, so tests and stylesheets can find it. */
export function solarIcon(
  role: string,
  draw: (strokeWidth: number | string) => ReactNode,
): React.ForwardRefExoticComponent<IconProps & React.RefAttributes<SVGSVGElement>> {
  const Icon = forwardRef<SVGSVGElement, IconProps>(function Icon(
    { size = 18, strokeWidth = 1.5, "aria-hidden": ariaHidden = true, ...rest },
    ref,
  ) {
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden={ariaHidden}
        data-icon={role}
        {...rest}
      >
        {draw(strokeWidth)}
      </svg>
    );
  });
  Icon.displayName = role
    .split("-")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join("")
    .concat("Icon");
  return Icon;
}
