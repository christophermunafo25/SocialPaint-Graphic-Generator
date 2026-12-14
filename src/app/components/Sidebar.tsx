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
import { workspaceInitials } from "./admin/settings/WorkspacesCard";
import { AREA_ICON } from "./areas";
import { BrandLockup, BrandLockupMark } from "./BrandMark";
import { Avatar, IconButton, Menu, MenuDivider, MenuItem, NavItem, Tooltip } from "./primitives";

interface NavDef {
  label: string;
  /** Content (Home, Generate) or Studio (the admin areas), each under its
   * group label (10:189). */
  group: "content" | "studio";
  route: Route;
  Icon: (typeof AREA_ICON)[keyof typeof AREA_ICON];
  adminOnly: boolean;
  /** Route names that keep this item selected. */
  matches: Route["name"][];
}

/** The nav items of the Sidebar (10:189), in its order: the Content group
 * (Home, J45; Generate), then the Studio group (Create templates, D26;
 * Brand Studio, Insights). Routes keep their paths (J5). Settings opens
 * from the account row. A member sees the Content group alone, with no
 * label over it. */
const NAV: NavDef[] = [
  {
    label: "Home",
    group: "content",
    route: { name: "portal" },
    Icon: AREA_ICON.brandTemplates,
    adminOnly: false,
    matches: ["portal", "template", "templateChat"],
  },
  {
    label: "Generate",
    group: "content",
    route: { name: "generate" },
    Icon: AREA_ICON.generate,
    adminOnly: false,
    matches: ["generate", "generateHistory"],
  },
  {
    label: "Create templates",
    group: "studio",
    route: { name: "adminTemplates" },
    Icon: AREA_ICON.creator,
    adminOnly: true,
    matches: ["adminTemplates", "newTemplate", "templateHub", "builder"],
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
 * Ghost Small beside Collapse in the header (10:189), above Settings on the
 * collapsed rail, and in the mobile bar. */
function SidebarThemeToggle({ tooltip = false }: { tooltip?: boolean }) {
  const { resolved, setScheme } = useColorScheme();
  const next = resolved === "dark" ? "light" : "dark";
  const label = `Switch to ${next} mode`;
  const button = (
    <IconButton
      variant="ghost"
      size="sm"
      icon={THEME_GLYPHS}
      label={label}
      onClick={() => setScheme(next)}
    />
  );
  return tooltip ? (
    <Tooltip label={label} placement="right">
      {button}
    </Tooltip>
  ) : (
    button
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

/** The workspace switcher (8:280), at the top under the logo (D36): the
 * workspace's name in Body/S and a chevron, outlined like a Select. It
 * opens a Menu of the account's workspaces, switching the way Settings ›
 * Workspaces does, then Workspace settings. Collapsed, the workspace's
 * square 30 initials mark opens the same menu (never a round avatar, which
 * means a person). */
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
  const trigger = collapsed ? (
    <button
      type="button"
      className="ui-reset ui-ring sp-shell-switcher sp-shell-switcher--tile"
      aria-label={`Workspace: ${name}`}
    >
      <Avatar
        initials={workspaceInitials(name)}
        shape="square"
        className="sp-shell-switcher__mark"
      />
    </button>
  ) : (
    <button
      type="button"
      className="ui-reset ui-fill ui-ring sp-shell-switcher"
      aria-label={`Workspace: ${name}`}
    >
      <span className="sp-shell-switcher__text">
        <span className="t-body-s sp-shell-switcher__name" title={name}>
          {name}
        </span>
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

/** The account row (8:256): the 30 avatar, the name in Label/M over the role
 * in Caption/M, and Settings, 12 apart, selected while Settings shows. The
 * collapsed rail draws the theme toggle over Settings instead (10:189). */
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
          <IconButton
            variant="ghost"
            size="sm"
            icon={SettingsIcon}
            label="Settings"
            selected={inSettings}
            aria-current={inSettings ? "page" : undefined}
            onClick={onOpenSettings}
          />
        </Tooltip>
      </div>
    );
  }
  return (
    <div className="sp-shell-account">
      <Avatar initials={initials} />
      <div className="sp-shell-account__text">
        <span className="t-label-m sp-shell-account__name" title={name}>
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

/** App-shell navigation. At 1024 and wider: the Sidebar (10:189), flush on
 * surface/shell with a border/subtle hairline on its right, open at
 * layout/sidebar-width (240) or collapsed to the 68 rail of icons. Narrower: no
 * rail, a slim top bar with the lockup, the theme toggle and a menu button,
 * the nav dropping down over a scrim (no frame draws it; it keeps its
 * earlier behavior on the new tokens). SocialPaint product UI: tenant
 * brand kits never recolour it. */
export function Sidebar() {
  const { role } = useAuth();
  const { route, navigate } = useRouter();
  const [isNarrow, setIsNarrow] = useState(() => window.matchMedia("(max-width: 1023px)").matches);
  const [menuOpen, setMenuOpen] = useState(false);
  // Collapse state lives in ChromeContext: the template editor borrows the
  // rail for as long as it is open, and hands it back untouched.
  const { sidebarCollapsed, setSidebarCollapsed } = useChrome();
  // The rail runs open and shut once you have used the button; a page that
  // loads collapsed (or the editor borrowing the rail) never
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
  /** The rows of the nav: the Content and Studio groups, each named by its
   * label (left out of the collapsed rail, which shows icons, and when a
   * member sees only Content; there the group takes the name itself). */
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
    // Each group under its label; a member's lone Content group needs
    // none. Collapsed, the labels leave and the group takes its name.
    const groups = (["content", "studio"] as const)
      .map((key) => ({ key, defs: items.filter((def) => def.group === key) }))
      .filter((g) => g.defs.length > 0);
    const labelled = groups.length > 1;
    return (
      <>
        {groups.map(({ key, defs }) => {
          const name = key === "content" ? "Content" : "Studio";
          const labelId = `${idPrefix}-${key}`;
          return (
            <div
              key={key}
              className="sp-shell-nav__groupbox"
              role="group"
              {...(labelled && !collapsed
                ? { "aria-labelledby": labelId }
                : { "aria-label": name })}
            >
              {labelled && !collapsed && (
                <div id={labelId} className="t-label-xs sp-shell-nav__group">
                  {name}
                </div>
              )}
              {defs.map(row)}
            </div>
          );
        })}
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
  // Collapse and Expand are Ghost Small inside the header's outlined group
  // (10:189, Header actions).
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
        <div className="sp-shell-panel__header">
          {collapsed ? (
            <>
              {/* Collapsed, the lockup's mark is the home link, over Expand
                  (10:189). */}
              <Tooltip label="SocialPaint home" placement="right">
                <button
                  className="sp-shell-logo sp-shell-logo--mark"
                  onClick={() => go(home)}
                  aria-label="SocialPaint home"
                >
                  <BrandLockupMark />
                </button>
              </Tooltip>
              <div className="sp-shell-panel__utility">{collapseButton}</div>
            </>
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

        <div className="sp-shell-panel__foot">
          {collapsed && <SidebarThemeToggle tooltip />}
          <SidebarAccount collapsed={collapsed} onOpenSettings={openSettings} />
        </div>
      </aside>
    </div>
  );
}
