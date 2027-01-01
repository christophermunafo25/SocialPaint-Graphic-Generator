import React from "react";
import { cx, type DemoStateAttr, type IconComponent } from "./cx";

export interface NavItemProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconComponent;
  /** The page showing; sets aria-current="page". */
  selected?: boolean;
  /** Off in the closed sidebar (the component's Show label boolean): the
   * row is the icon alone, and the label becomes its accessible name. The
   * caller adds the tooltip. */
  showLabel?: boolean;
  "data-demo-state"?: DemoStateAttr;
}

/** The icon and label a nav item draws: an 18 icon at the navigation
 * stroke, then Body/L. */
function NavContent({
  icon: Icon,
  showLabel = true,
  children,
}: {
  icon: IconComponent;
  showLabel?: boolean;
  children: React.ReactNode;
}) {
  return (
    <>
      <Icon size={18} strokeWidth={1.5} className="ui-icon" aria-hidden />
      {showLabel && <span className="t-body-l">{children}</span>}
    </>
  );
}

/** Nav item (2:30 in the shell file, 2213:109 in the library): a 32 row with
 * an icon and a label on text/secondary. Hover lifts both to text/primary
 * over state/hover; Selected holds text/primary over state/selected. */
export const NavItem = React.forwardRef<HTMLButtonElement, NavItemProps>(function NavItem(
  { icon, selected = false, showLabel = true, className, children, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-current={selected ? "page" : undefined}
      aria-label={!showLabel && typeof children === "string" ? children : undefined}
      className={cx("ui-reset ui-fill ui-ring ui-nav-item", className)}
      data-selected={selected || undefined}
      data-icon-only={!showLabel || undefined}
      {...rest}
    >
      <NavContent icon={icon} showLabel={showLabel}>
        {children}
      </NavContent>
    </button>
  );
});

/** A Nav item in the Settings rail. It is the same component: with `href`
 * it is a real link, so cmd-click opens the section in a new tab. */
export interface SettingsRailItemProps extends Omit<NavItemProps, "onClick" | "showLabel"> {
  onClick?: React.MouseEventHandler<HTMLElement>;
  /** A real link (cmd-click opens the section in a new tab); the caller's
   * onClick handles the in-app click. Without it the item is a button. */
  href?: string;
}

export const SettingsRailItem = React.forwardRef<HTMLElement, SettingsRailItemProps>(
  function SettingsRailItem(
    { icon, selected = false, className, children, type = "button", href, ...rest },
    ref,
  ) {
    const shared = {
      "aria-current": selected ? ("page" as const) : undefined,
      className: cx("ui-reset ui-fill ui-ring ui-nav-item", className),
      "data-selected": selected || undefined,
    };
    const content = <NavContent icon={icon}>{children}</NavContent>;
    if (href !== undefined) {
      return (
        <a
          ref={ref as React.Ref<HTMLAnchorElement>}
          href={href}
          {...shared}
          {...(rest as unknown as React.AnchorHTMLAttributes<HTMLAnchorElement>)}
        >
          {content}
        </a>
      );
    }
    return (
      <button ref={ref as React.Ref<HTMLButtonElement>} type={type} {...shared} {...rest}>
        {content}
      </button>
    );
  },
);

export interface AvatarProps {
  /** One or two letters. They show until a photo loads, and instead of
   * one that fails. */
  initials: string;
  /** A fetchable photo URL (sign storage references first, as
   * PersonAvatar does). It fills the circle over the initials. */
  photo?: string | null;
  /** Small 24, Medium 30, Large 36, Extra large 64. The sidebar's person and
   * the member rows are Large, the photo in Settings, Account is Extra
   * large, and the rest are Medium. */
  size?: "sm" | "md" | "lg" | "xl";
  /** Square is the workspace tile. */
  shape?: "circle" | "square";
  /** The name it stands for, when nothing beside it says so. Without it the
   * avatar is decorative. */
  label?: string;
  className?: string;
}

const AVATAR_TEXT = {
  sm: "t-label-xs-caps",
  md: "t-label-xs-caps",
  lg: "t-label-xs-caps",
  xl: "t-title-section",
} as const;

/** Avatar (Figma 7:287): initials on surface/sunken with a hairline edge,
 * in Label/XS caps, and Title/Section at 64. A photo fills the circle inside
 * the edge; until it loads, or if it fails, the initials show. */
export function Avatar({
  initials,
  photo,
  size = "md",
  shape = "circle",
  label,
  className,
}: AvatarProps) {
  const [failed, setFailed] = React.useState<string | null>(null);
  const showPhoto = !!photo && failed !== photo;
  return (
    <span
      className={cx("ui-avatar", className)}
      data-size={size}
      data-shape={shape}
      data-photo={showPhoto ? "" : undefined}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <span className={AVATAR_TEXT[size]}>{initials}</span>
      {showPhoto && (
        <img
          className="ui-avatar__photo"
          src={photo}
          alt=""
          draggable={false}
          decoding="async"
          onError={() => setFailed(photo)}
        />
      )}
    </span>
  );
}
