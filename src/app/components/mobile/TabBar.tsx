import React from "react";
import { UserIcon } from "@/app/components/icons";
import type { IconComponent } from "../primitives/cx";
import { routeToUrl, type Route } from "../../router";
import { AREA_ICON } from "../areas";
import type { PhoneTab } from "./phoneChrome";

interface TabDef {
  tab: PhoneTab;
  label: string;
  Icon: IconComponent;
  route: Route;
  adminOnly: boolean;
}

/** The tabs in their order (Tab bar 2051:1964): Home, Generate, Studio for
 * admins, then Profile. */
const TABS: TabDef[] = [
  {
    tab: "home",
    label: "Home",
    Icon: AREA_ICON.brandTemplates,
    route: { name: "portal" },
    adminOnly: false,
  },
  {
    tab: "generate",
    label: "Generate",
    Icon: AREA_ICON.generate,
    route: { name: "generate" },
    adminOnly: false,
  },
  {
    tab: "studio",
    label: "Studio",
    Icon: AREA_ICON.creator,
    route: { name: "studio" },
    adminOnly: true,
  },
  {
    tab: "profile",
    label: "Profile",
    Icon: UserIcon,
    route: { name: "profile" },
    adminOnly: false,
  },
];

export function tabsFor(role: "admin" | "member"): TabDef[] {
  return TABS.filter((t) => role === "admin" || !t.adminOnly);
}

/** Tab bar (Figma 2051:1964) with its Tab bar items (2051:1855): phone and
 * tablet navigation below 1024. Floating glass, the surface beneath at 65%
 * with Elevation/Glass at radius/full and 4 padding, 12 in from the
 * screen's edges over the bottom safe area. Each item is icon only, 24 on
 * icon/active in every state, in a 48 slot; the current one sits in a
 * state/selected pill. The label is the item's accessible name. */
export function TabBar({
  role,
  active,
  onNavigate,
}: {
  role: "admin" | "member";
  active: PhoneTab | null;
  onNavigate(route: Route): void;
}) {
  return (
    <nav className="sp-tab-bar" aria-label="Tabs">
      <ul className="sp-tab-bar__items">
        {tabsFor(role).map(({ tab, label, Icon, route }) => {
          const current = tab === active;
          return (
            <li key={tab} className="sp-tab-bar__slot">
              <a
                href={routeToUrl(route)}
                className="ui-reset ui-ring sp-tab-bar__item"
                aria-label={label}
                aria-current={current ? "page" : undefined}
                data-selected={current || undefined}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onNavigate(route);
                }}
              >
                <Icon size={24} className="ui-icon sp-tab-bar__icon" aria-hidden />
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
