import React, { useEffect, useState } from "react";
import {
  ChevronDownIcon,
  MoonIcon,
  SettingsIcon,
  SidebarIcon,
  SunIcon,
} from "@/app/components/icons";
import { useAuth } from "@/lib/auth/AuthContext";
import { useColorScheme } from "@/lib/colorScheme";
import { useRouter, type Route } from "../router";
import { useChrome } from "./layout/ChromeContext";
import { settingsSectionsFor } from "./admin/settings/settingsSections";
import { AREA_ICON } from "./areas";
import { BrandLockup, BrandLockupMark } from "./BrandMark";
import { Avatar, IconButton, Menu, MenuDivider, MenuItem, NavItem, Tooltip } from "./primitives";

interface NavDef {
  label: string;
  /** "Studio": the admin areas, under their group label (D9). */
  group?: "studio";
  route: Route;
  Icon: (typeof AREA_ICON)[keyof typeof AREA_ICON];
  adminOnly: boolean;
  /** Route names that keep this item selected. */
  matches: Route["name"][];
}

/** The nav items of the Sidebar (Studio 8:30), in its order: Brand
 * Templates and Generate, then the Studio group (Creator, Brand Studio,
 * Insights). Settings opens from the account row. A member sees the first
 * two, and no group label. */
const NAV: NavDef[] = [
  {
    label: "Brand Templates",
    route: { name: "portal" },
    Icon: AREA_ICON.brandTemplates,
    adminOnly: false,
    matches: ["portal", "template", "templateChat"],
  },
  {
    label: "Generate",
    route: { name: "generate" },
    Icon: AREA_ICON.generate,
    adminOnly: false,
    matches: ["generate", "generateHistory"],
  },
  {
    label: "Creator",
    group: "studio",
    route: { name: "adminTemplates" },
    Icon: AREA_ICON.creator,
    adminOnly: true,
    matches: ["adminTemplates", "builder"],
  },
  {
    label: "Brand Studio",
    group: "studio",
    route: { name: "brandStudio" },
    Icon: AREA_ICON.brandStudio,
    adminOnly: true,
    matches: ["brandStudio"],
  },
  {
    label: "Insights",
    group: "studio",
    route: { name: "dashboard" },
    Icon: AREA_ICON.insights,
    adminOnly: true,
    matches: ["dashboard"],
  },
];

/** The nav items a role sees. */
export function navFor(role: "admin" | "member"): NavDef[] {
  return NAV.filter((item) => role === "admin" || !item.adminOnly);
}

/** The sun in Light and the moon in Dark. The icon button shows the one
 * for the nearest theme. */
const THEME_GLYPHS = { light: SunIcon, dark: MoonIcon };

/** The light and dark quick toggle. It writes the same colour scheme
 * Settings' System / Light / Dark control does, so the two always agree.
 * The file draws no toggle; CJ kept it beside Collapse (2026-11-15), in the
 * Collapse button's look: Ghost Small in the sidebar and in the mobile bar
 * (CJ, 2026-11-25). The collapsed rail leaves it out. */
function SidebarThemeToggle() {
  const { resolved, setScheme } = useColorScheme();
  const next = resolved === "dark" ? "light" : "dark";
  return (
    <IconButton
      variant="ghost"
      size="sm"
      icon={THEME_GLYPHS}
      label={`Switch to ${next} mode`}
      onClick={() => setScheme(next)}
    />
  );
}

const ROLE_LABEL = { admin: "Admin", member: "Member" } as const;

function useAccount() {
  const { company, role, user } = useAuth();
  const source = user?.email ?? company?.name ?? "?";
  const initials = source
    .split(/[@\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]!.toUpperCase())
    .join("");
  const name = user
    ? user.email
        .split("@")[0]
        .replace(/[._-]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase())
    : (company?.name ?? "Workspace");
  return { initials, name, detail: ROLE_LABEL[role] };
}

/** The workspace switcher (Studio 8:30, Workspace): the mark on plate/dark
 * in a 30 tile, the workspace's name in Label/S over its domain in
 * Caption/M, and a chevron. It opens a Menu of the account's workspaces,
 * switching the way Settings › Workspaces does, then Workspace settings.
 * Collapsed, the tile alone opens the same menu. */
function WorkspaceSwitcher({
  collapsed,
  onOpenWorkspaceSettings,
}: {
  collapsed: boolean;
  onOpenWorkspaceSettings(): void;
}) {
  const { company, companies, setCompany, role, isDevAuth } = useAuth();
  // Workspace settings only where Settings would show that section: a
  // member who can't switch workspaces would land on Account instead.
  const canOpenWorkspace = settingsSectionsFor({
    role,
    canSwitchWorkspace: companies.length > 1 || isDevAuth,
  }).some((s) => s.key === "workspace");
  const name = company?.name ?? "Workspace";
  const domain = company?.website?.split("/")[0];
  const tile = (
    <span className="sp-shell-switcher__tile" aria-hidden>
      <BrandLockupMark size={17} />
    </span>
  );
  const trigger = collapsed ? (
    <button
      type="button"
      className="ui-reset ui-fill ui-ring sp-shell-switcher sp-shell-switcher--tile"
      aria-label={`Workspace: ${name}`}
    >
      {tile}
    </button>
  ) : (
    <button
      type="button"
      className="ui-reset ui-fill ui-ring sp-shell-switcher"
      aria-label={`Workspace: ${name}`}
    >
      {tile}
      <span className="sp-shell-switcher__text">
        <span className="t-label-s sp-shell-switcher__name" title={name}>
          {name}
        </span>
        {domain && (
          <span className="t-caption-m sp-shell-switcher__domain" title={domain}>
            {domain}
          </span>
        )}
      </span>
      <ChevronDownIcon size={16} className="ui-icon sp-shell-switcher__chevron" aria-hidden />
    </button>
  );
  return (
    <Menu trigger={trigger} align="start" minWidth={216} aria-label="Workspaces">
      {companies.map((c) => (
        <MenuItem
          key={c.id}
          selected={c.id === company?.id}
          meta={c.id === company?.id ? "Current" : undefined}
          onSelect={() => {
            if (c.id !== company?.id) void setCompany(c.id);
          }}
        >
          {c.name}
        </MenuItem>
      ))}
      {canOpenWorkspace && <MenuDivider />}
      {canOpenWorkspace && (
        <MenuItem icon={SettingsIcon} onSelect={onOpenWorkspaceSettings}>
          Workspace settings
        </MenuItem>
      )}
    </Menu>
  );
}

/** The account row (Studio 8:30, Account): the avatar, the name in Label/S
 * over the role in Caption/M, and Settings, 12 apart, selected while
 * Settings shows. The collapsed rail draws the avatar alone, so there the
 * avatar is the Settings button. */
function SidebarAccount({
  collapsed,
  onOpenSettings,
}: {
  collapsed: boolean;
  onOpenSettings(): void;
}) {
  const { route } = useRouter();
  const { initials, name, detail } = useAccount();
  const inSettings = route.name === "settings";
  if (collapsed) {
    return (
      <div className="sp-shell-account" data-collapsed>
        <Tooltip label="Settings" placement="right">
          <button
            type="button"
            className="ui-reset ui-ring sp-shell-account__settings"
            aria-label="Settings"
            aria-current={inSettings ? "page" : undefined}
            onClick={onOpenSettings}
          >
            <Avatar initials={initials} size="sm" />
          </button>
        </Tooltip>
      </div>
    );
  }
  return (
    <div className="sp-shell-account">
      <Avatar initials={initials} size="sm" />
      <div className="sp-shell-account__text">
        <span className="t-label-s sp-shell-account__name" title={name}>
          {name}
        </span>
        <span className="t-caption-m sp-shell-account__detail" title={detail}>
          {detail}
        </span>
      </div>
      <IconButton
        variant="ghost"
        size="sm"
        icon={SettingsIcon}
        label="Settings"
        selected={inSettings}
        aria-current={inSettings ? "page" : undefined}
        onClick={onOpenSettings}
      />
    </div>
  );
}

/** App-shell navigation. At 1024 and wider: the Sidebar (Studio 8:30),
 * flush on surface/shell with a border/subtle hairline on its right, open
 * at layout/sidebar-width (240) or collapsed to a rail of icons. Narrower: no
 * rail, a slim top bar with the lockup, the theme toggle and a menu button,
 * the nav dropping down over a scrim (no frame draws it; it keeps its
 * earlier behavior on the new tokens). SocialPaint product UI: tenant
 * brand kits never recolour it. */
export function Sidebar() {
  const { role } = useAuth();
  const { route, navigate } = useRouter();
  const [isNarrow, setIsNarrow] = useState(() => window.matchMedia("(max-width: 1023px)").matches);
  const [menuOpen, setMenuOpen] = useState(false);
  // Collapse state lives in ChromeContext: the Creator borrows the
  // rail for as long as it is open, and hands it back untouched.
  const { sidebarCollapsed, setSidebarCollapsed } = useChrome();
  // The rail runs open and shut once you have used the button; a page that
  // loads collapsed (or the Creator borrowing the rail) never
  // animates on first paint.
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const onChange = () => {
      setIsNarrow(mq.matches);
      setMenuOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Escape closes the mobile menu.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const go = (target: Route) => {
    navigate(target);
    setMenuOpen(false);
  };
  const home: Route = { name: role === "admin" ? "adminTemplates" : "portal" };
  const items = navFor(role);
  const openSettings = () => go({ name: "settings" });
  const openWorkspaceSettings = () => go({ name: "settings", section: "workspace" });
  /** The rows of the nav: each item, the Studio group's items inside a
   * group its label names (the label left out of the collapsed rail, which
   * shows icons; there the group takes the label's name). */
  const navRows = (collapsed: boolean, idPrefix: string) => {
    const row = ({ label, route: target, Icon, matches }: NavDef) => {
      const item = (
        <NavItem
          key={label}
          icon={Icon}
          selected={matches.includes(route.name)}
          showLabel={!collapsed}
          onClick={() => go(target)}
        >
          {label}
        </NavItem>
      );
      return collapsed ? (
        <Tooltip key={label} label={label} placement="right">
          {item}
        </Tooltip>
      ) : (
        item
      );
    };
    const studio = items.filter((def) => def.group === "studio");
    const labelId = `${idPrefix}-studio`;
    return (
      <>
        {items.filter((def) => !def.group).map(row)}
        {studio.length > 0 && (
          <div
            className="sp-shell-nav__groupbox"
            role="group"
            {...(collapsed ? { "aria-label": "Studio" } : { "aria-labelledby": labelId })}
          >
            {!collapsed && (
              <div id={labelId} className="t-label-xs sp-shell-nav__group">
                Studio
              </div>
            )}
            {studio.map(row)}
          </div>
        )}
      </>
    );
  };

  // ── Narrow: top bar + drop-down navigation ──────────────────────────────
  if (isNarrow) {
    return (
      <>
        {menuOpen && (
          <div className="sp-mobilebar__scrim" onClick={() => setMenuOpen(false)} aria-hidden />
        )}
        <header className="sp-mobilebar" data-menu-open={menuOpen || undefined}>
          <div className="sp-mobilebar__row">
            <button
              className="sp-shell-logo"
              onClick={() => go(home)}
              aria-label="SocialPaint home"
            >
              <BrandLockup height={18} />
            </button>
            <div className="sp-mobilebar__end">
              <SidebarThemeToggle />
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                aria-expanded={menuOpen}
                aria-label={menuOpen ? "Close navigation" : "Open navigation"}
                data-open={menuOpen}
                className="sp-nav-toggle sp-mobilebar__toggle"
              >
                <span aria-hidden className="sp-nav-toggle__bar sp-nav-toggle__bar--top" />
                <span aria-hidden className="sp-nav-toggle__bar sp-nav-toggle__bar--mid" />
                <span aria-hidden className="sp-nav-toggle__bar sp-nav-toggle__bar--bot" />
              </button>
            </div>
          </div>

          {/* The drop-down panel, sliding down from under the bar. Collapsed,
              the nav is clipped, not gone: without visibility its buttons
              would stay in the tab order and the accessibility tree. */}
          <div className="sp-mobilebar__drawer" data-open={menuOpen || undefined}>
            <div className="sp-mobilebar__clip">
              <nav aria-label="Primary" className="sp-mobilebar__nav">
                <WorkspaceSwitcher
                  collapsed={false}
                  onOpenWorkspaceSettings={openWorkspaceSettings}
                />
                <div className="sp-shell-nav">{navRows(false, "sp-nav-m")}</div>
                <div className="sp-mobilebar__account">
                  <SidebarAccount collapsed={false} onOpenSettings={openSettings} />
                </div>
              </nav>
            </div>
          </div>
        </header>
      </>
    );
  }

  // ── Desktop: the Sidebar ────────────────────────────────────────────────
  const collapsed = sidebarCollapsed;
  // Collapse and Expand are Ghost Small (CJ, 2026-11-25; the file draws
  // Collapse as Outline Small, 2218:582, and Expand as Ghost Medium,
  // 2218:635).
  const collapseButton = (
    <IconButton
      variant="ghost"
      size="sm"
      icon={SidebarIcon}
      label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      aria-expanded={!collapsed}
      onClick={() => {
        setAnimate(true);
        setSidebarCollapsed(!collapsed);
      }}
    />
  );
  return (
    <div
      className="sp-shell-sidebar"
      data-collapsed={collapsed || undefined}
      data-animate={animate || undefined}
    >
      <aside className="sp-shell-panel" aria-label="Sidebar">
        {/* Collapsed (2218:633), the lockup's mark is the home link, above
            Expand. */}
        {collapsed && (
          <Tooltip label="SocialPaint home" placement="right">
            <button
              className="sp-shell-logo sp-shell-logo--mark"
              onClick={() => go(home)}
              aria-label="SocialPaint home"
            >
              <BrandLockupMark />
            </button>
          </Tooltip>
        )}
        <div className="sp-shell-panel__header">
          {collapsed ? (
            collapseButton
          ) : (
            <>
              <button
                className="sp-shell-logo"
                onClick={() => go(home)}
                aria-label="SocialPaint home"
              >
                <BrandLockup height={18} />
              </button>
              <div className="sp-shell-panel__utility">
                <SidebarThemeToggle />
                {collapseButton}
              </div>
            </>
          )}
        </div>

        <WorkspaceSwitcher collapsed={collapsed} onOpenWorkspaceSettings={openWorkspaceSettings} />

        {/* Nav: scrolls on short viewports so the account stays reachable. */}
        <nav className="sp-shell-nav" aria-label="Primary">
          {navRows(collapsed, "sp-nav")}
        </nav>

        <SidebarAccount collapsed={collapsed} onOpenSettings={openSettings} />
      </aside>
    </div>
  );
}
