import React, { useRef } from "react";
import { ChevronDownIcon, SettingsIcon, SidebarIcon } from "@/app/components/icons";
import { useAuth } from "@/lib/auth/AuthContext";
import { useIdentity } from "@/lib/account/ProfileContext";
import { useRouter, type Route } from "../router";
import { useChrome, useSidebarToggleFocus } from "./layout/ChromeContext";
import { settingsSectionsFor } from "./admin/settings/settingsSections";
import { workspaceInitials } from "./admin/settings/WorkspacesCard";
import { AREA_ICON } from "./areas";
import { BrandLockup, BrandLockupMark } from "./BrandMark";
import { PersonAvatar } from "./PersonAvatar";
import { IconButton, Menu, MenuDivider, MenuItem, NavItem, Tooltip } from "./primitives";

interface NavDef {
  label: string;
  /** Content (Library, Generate) or Studio (the admin areas). */
  group: "content" | "studio";
  route: Route;
  Icon: (typeof AREA_ICON)[keyof typeof AREA_ICON];
  adminOnly: boolean;
  /** Route names that keep this item selected. */
  matches: Route["name"][];
}

/** The nav items of the Sidebar (3:108), in its order: the Content group
 * (Library, D55; Generate), then the Studio group (Create templates, D26;
 * Brand Studio, Insights). Routes keep their paths (J5). Settings opens
 * from the profile row (D60). A member sees the Content group alone. */
const NAV: NavDef[] = [
  {
    label: "Library",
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

const ROLE_LABEL = { admin: "Admin", member: "Member" } as const;

/** The profile row's person: their name and photo from the profile (named
 * from their email until it loads), over their access to this workspace. */
function useAccount() {
  const { role } = useAuth();
  const { name, initials, avatar } = useIdentity();
  return { initials, name, avatar, detail: ROLE_LABEL[role] };
}

/** The account dropdown, at the top under the logo (D36, D60; 2:38): the
 * workspace's name and a chevron on surface/field. It opens a Menu of the
 * account's workspaces, switching the way Settings › Workspaces does, then
 * Workspace settings. Closed, the same button is a tile with the
 * workspace's initials (never a round avatar, which means a person). */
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
  const trigger = (
    <button
      type="button"
      className="ui-reset ui-fill ui-ring sp-shell-switcher"
      data-collapsed={collapsed || undefined}
      aria-label={`Workspace: ${name}`}
    >
      {collapsed ? (
        <span className="t-label-xs-caps">{workspaceInitials(name)}</span>
      ) : (
        <>
          <span className="t-body-l sp-shell-switcher__name" title={name}>
            {name}
          </span>
          <ChevronDownIcon size={16} className="ui-icon sp-shell-switcher__chevron" aria-hidden />
        </>
      )}
    </button>
  );
  return (
    <Menu trigger={trigger} align="start" minWidth={220} aria-label="Workspaces">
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

/** The profile row (D60; 2:48), one button that opens Settings: the 36
 * picture, the name over the role, and the gear at the end, selected while
 * Settings shows. Closed, the picture alone. The button stays the same one
 * as the sidebar opens and shuts, so the picture never blinks. */
function ProfileRow({ collapsed, onOpenSettings }: { collapsed: boolean; onOpenSettings(): void }) {
  const { route } = useRouter();
  const { initials, name, avatar, detail } = useAccount();
  const inSettings = route.name === "settings";
  return (
    <div className="sp-shell-account" data-collapsed={collapsed || undefined}>
      <Tooltip label="Settings" placement="right" suppressed={!collapsed}>
        <button
          type="button"
          className="ui-reset ui-fill ui-ring sp-shell-account__open"
          data-selected={inSettings || undefined}
          aria-current={inSettings ? "page" : undefined}
          aria-label={`${name}, ${detail}, Settings`}
          onClick={onOpenSettings}
        >
          <PersonAvatar avatar={avatar} initials={initials} size="lg" />
          {!collapsed && (
            <>
              <span className="sp-shell-account__text">
                <span className="t-label-m sp-shell-account__name" title={name}>
                  {name}
                </span>
                <span className="t-body-s sp-shell-account__detail">{detail}</span>
              </span>
              <SettingsIcon
                size={18}
                strokeWidth={1.5}
                className="ui-icon sp-shell-account__gear"
                aria-hidden
              />
            </>
          )}
        </button>
      </Tooltip>
    </div>
  );
}

/** The rows of the nav: the Content and Studio groups. Library and Generate
 * need no label to be read, so only Studio has one; a group without one on
 * screen takes its name itself. Closed, each row is its icon and a
 * Tooltip. */
function NavGroups({
  collapsed,
  idPrefix,
  onGo,
}: {
  collapsed: boolean;
  idPrefix: string;
  onGo(target: Route): void;
}) {
  const { role } = useAuth();
  const { route } = useRouter();
  const items = navFor(role);
  return (
    <>
      {(["content", "studio"] as const).map((key) => {
        const defs = items.filter((def) => def.group === key);
        if (defs.length === 0) return null;
        const name = key === "content" ? "Content" : "Studio";
        const labelId = key === "studio" && !collapsed ? `${idPrefix}-studio` : undefined;
        return (
          <div
            key={key}
            className="sp-shell-nav__groupbox"
            role="group"
            {...(labelId ? { "aria-labelledby": labelId } : { "aria-label": name })}
          >
            {labelId && (
              <div id={labelId} className="t-label-eyebrow sp-shell-nav__group">
                {name}
              </div>
            )}
            {defs.map(({ label, route: target, Icon, matches }) => (
              <Tooltip key={label} label={label} placement="right" suppressed={!collapsed}>
                <NavItem
                  icon={Icon}
                  selected={matches.includes(route.name)}
                  showLabel={!collapsed}
                  onClick={() => onGo(target)}
                >
                  {label}
                </NavItem>
              </Tooltip>
            ))}
          </div>
        );
      })}
    </>
  );
}

/** The menu drawer below 1024: the Sidebar's account dropdown, nav and
 * profile row, dropping down from under the Phone header over a scrim
 * when its menu button opens it (the mobile menu as it was before L13).
 * Shut, the nav is clipped, not gone: without visibility its buttons would
 * stay in the tab order and the accessibility tree. */
export function NavDrawer({ open, onGo }: { open: boolean; onGo(target: Route): void }) {
  return (
    <div id="sp-nav-drawer" className="sp-mobilebar__drawer" data-open={open || undefined}>
      <div className="sp-mobilebar__clip">
        <nav aria-label="Primary" className="sp-mobilebar__nav">
          <WorkspaceSwitcher
            collapsed={false}
            onOpenWorkspaceSettings={() => onGo({ name: "settings", section: "workspace" })}
          />
          <div className="sp-shell-nav">
            <NavGroups collapsed={false} idPrefix="sp-nav-m" onGo={onGo} />
          </div>
          <div className="sp-mobilebar__account">
            <ProfileRow collapsed={false} onOpenSettings={() => onGo({ name: "settings" })} />
          </div>
        </nav>
      </div>
    </div>
  );
}

/** Collapse, at the end of the open sidebar's header. Closing takes it away
 * and brings Expand, at the start of the top bar, which takes the focus. */
function CollapseSidebar() {
  const { setSidebarCollapsed, toggleFocus } = useChrome();
  const ref = useRef<HTMLButtonElement>(null);
  useSidebarToggleFocus(ref, toggleFocus);
  return (
    <IconButton
      ref={ref}
      variant="ghost"
      icon={SidebarIcon}
      label="Collapse sidebar"
      aria-expanded
      onClick={() => setSidebarCollapsed(true)}
    />
  );
}

/** The Sidebar (D54, D60; 3:108), at 1024 and wider: straight on the
 * gray canvas beside the page's panel, with no fill or edge of its own, open
 * at layout/sidebar-width (252) or closed to its icons at 72. The logo and
 * Collapse, the account dropdown, the nav, and the person's row, which opens
 * Settings. Below 1024 the Phone header's menu button opens the same parts
 * as a drawer (NavDrawer, AppShell). SocialPaint product UI: tenant brand
 * kits never recolour it. */
export function Sidebar() {
  const { role } = useAuth();
  const { navigate } = useRouter();
  // Open or closed lives in ChromeContext: Expand sits in the top bar, and
  // the template editor borrows the sidebar for as long as it is open.
  const { sidebarCollapsed: collapsed, sidebarAnimates } = useChrome();
  const home: Route = { name: role === "admin" ? "adminTemplates" : "portal" };
  return (
    <div
      className="sp-shell-sidebar"
      data-collapsed={collapsed || undefined}
      data-animate={sidebarAnimates || undefined}
    >
      <aside className="sp-shell-panel" aria-label="Sidebar">
        <div className="sp-shell-panel__header">
          <Tooltip label="SocialPaint home" placement="right" suppressed={!collapsed}>
            <button
              className="sp-shell-logo"
              onClick={() => navigate(home)}
              aria-label="SocialPaint home"
            >
              {/* 122 by 22 (3:25): the artwork is 132 by 24, which makes 122
                  wide 22.18 tall. Closed, the mark alone. */}
              {collapsed ? <BrandLockupMark size={20} /> : <BrandLockup height={22.18} />}
            </button>
          </Tooltip>
          {!collapsed && <CollapseSidebar />}
        </div>

        <WorkspaceSwitcher
          collapsed={collapsed}
          onOpenWorkspaceSettings={() => navigate({ name: "settings", section: "workspace" })}
        />

        {/* The nav scrolls in a short window, so the person's row stays. */}
        <nav className="sp-shell-nav" aria-label="Primary">
          <NavGroups collapsed={collapsed} idPrefix="sp-nav" onGo={navigate} />
        </nav>

        <ProfileRow collapsed={collapsed} onOpenSettings={() => navigate({ name: "settings" })} />
      </aside>
    </div>
  );
}
