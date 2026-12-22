import React from "react";
import { ArrowLeftIcon } from "@/app/components/icons";
import { IconButton } from "../primitives/IconButton";

export interface PhoneHeaderProps {
  /** Root on a tab root (Title/Page); Pushed on a screen opened from a tab
   * (Back, then Title/Group). */
  kind: "root" | "pushed";
  title: React.ReactNode;
  /** Pushed only: where Back goes. */
  onBack?(): void;
  backLabel?: string;
  /** At most two Icon buttons, 12 apart. */
  actions?: React.ReactNode;
  /** A mark before the title instead of Back (the public link's workspace). */
  lead?: React.ReactNode;
  /** The title is the screen's h1 unless the page names itself. */
  titleIsHeading?: boolean;
  /** The menu button and the drawer it opens (AppShell), at the row's end. */
  menu?: { open: boolean; onToggle(): void; drawer: React.ReactNode };
}

/** Phone header (Figma 2052:155): the top of a phone screen, 56 tall on
 * surface/shell under the top safe area. Root pads 16 at the left and
 * sets the area's name in Title/Page; Pushed pads 8 so Back lines up on the
 * 44 grid, then the screen's name in Title/Group. The menu button ends the
 * row and drops the nav drawer down from under it (the mobile menu as it
 * was before L13; CJ, 2026-12-15). */
export function PhoneHeader({
  kind,
  title,
  onBack,
  backLabel = "Back",
  actions,
  lead,
  titleIsHeading = true,
  menu,
}: PhoneHeaderProps) {
  const Title = titleIsHeading ? "h1" : "p";
  return (
    <header className="sp-phone-header" data-kind={kind} data-menu-open={menu?.open || undefined}>
      <div className="sp-phone-header__row">
        {kind === "pushed" && onBack && (
          <IconButton
            variant="ghost"
            size="md"
            icon={ArrowLeftIcon}
            label={backLabel}
            onClick={onBack}
          />
        )}
        {lead}
        <Title
          className={
            kind === "root"
              ? "t-title-page sp-phone-header__title"
              : "t-title-group sp-phone-header__title"
          }
          title={typeof title === "string" ? title : undefined}
        >
          {title}
        </Title>
        {(actions || menu) && (
          <div className="sp-phone-header__actions">
            {actions}
            {menu && (
              <button
                type="button"
                onClick={menu.onToggle}
                aria-expanded={menu.open}
                aria-controls="sp-nav-drawer"
                aria-label={menu.open ? "Close navigation" : "Open navigation"}
                data-open={menu.open}
                className="ui-ring sp-nav-toggle sp-mobilebar__toggle"
              >
                <span aria-hidden className="sp-nav-toggle__bar sp-nav-toggle__bar--top" />
                <span aria-hidden className="sp-nav-toggle__bar sp-nav-toggle__bar--mid" />
                <span aria-hidden className="sp-nav-toggle__bar sp-nav-toggle__bar--bot" />
              </button>
            )}
          </div>
        )}
      </div>
      {menu?.drawer}
    </header>
  );
}
