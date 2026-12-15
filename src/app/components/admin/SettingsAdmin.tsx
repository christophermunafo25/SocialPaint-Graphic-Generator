import React, { useEffect } from "react";
import {
  FrameIcon,
  GraphUpIcon,
  LinkIcon,
  ShareIcon,
  TuningIcon,
  UserIcon,
  UsersIcon,
} from "@/app/components/icons";
import type { IconComponent } from "@/app/components/icons";
import { useAuth } from "@/lib/auth/AuthContext";
import { routeToUrl, useRouter, type SettingsSection } from "../../router";
import { Page } from "../layout/Page";
import { PageHeader, SettingsRailItem } from "../primitives";
import { AccountSection } from "./settings/AccountSection";
import { AdvancedSection } from "./settings/AdvancedSection";
import { IntegrationsSection } from "./settings/IntegrationsSection";
import { SharingSection } from "./settings/SharingSection";
import { PeopleSection } from "./settings/PeopleSection";
import { resolveSettingsSection, settingsSectionsFor } from "./settings/settingsSections";
import { UsageSection } from "./settings/UsageSection";
import { WorkspaceSection } from "./settings/WorkspaceSection";
import { useLinkClick } from "./brand/useLinkClick";
import { SettingsToastProvider } from "./settings/settingsToast";

/** The nav's icons, as Settings nav draws them (43:2732). */
const ICONS: Record<SettingsSection, IconComponent> = {
  workspace: FrameIcon,
  people: UsersIcon,
  integrations: LinkIcon,
  usage: GraphUpIcon,
  sharing: ShareIcon,
  account: UserIcon,
  advanced: TuningIcon,
};

const RENDER: Record<SettingsSection, () => React.ReactNode> = {
  workspace: () => <WorkspaceSection />,
  people: () => <PeopleSection />,
  integrations: () => <IntegrationsSection />,
  usage: () => <UsageSection />,
  sharing: () => <SharingSection />,
  account: () => <AccountSection />,
  advanced: () => <AdvancedSection />,
};

/** Settings & Admin: a two-column settings surface — persistent section rail
 * left, one section right, each section URL-addressable
 * (/settings/integrations is a shareable link). Role gating happens HERE,
 * not at the route: a member lands on Account with the admin sections
 * hidden, never shown-and-disabled. */
export function SettingsAdmin({ section }: { section?: SettingsSection }) {
  const { role, companies, isDevAuth } = useAuth();
  const { navigate } = useRouter();
  const linkClick = useLinkClick();

  const viewer = { role, canSwitchWorkspace: companies.length > 1 || isDevAuth };
  const visible = settingsSectionsFor(viewer);
  // Unknown or absent section → workspace for admins; anything a member
  // cannot see → account.
  const active = visible.find((s) => s.key === resolveSettingsSection(section, viewer))!;

  // Keep the URL honest when the request was corrected (a member deep-linked
  // to an admin section, or no section was given) — without a history entry.
  useEffect(() => {
    if (section !== active.key) {
      navigate({ name: "settings", section: active.key }, { replace: true });
    }
  }, [section, active.key, navigate]);

  return (
    <Page layout={{ className: "sp-st-page" }} header={<PageHeader title="Settings" />}>
      <SettingsToastProvider>
        <div className="sp-shell-settings">
          <nav className="sp-shell-settings__rail" aria-label="Settings sections">
            {visible.map(({ key, label, group }, i) => (
              // Real links: cmd-click opens a section in a new tab (D11).
              <SettingsRailItem
                key={key}
                data-group-start={(i > 0 && group !== visible[i - 1].group) || undefined}
                icon={ICONS[key]}
                selected={key === active.key}
                href={routeToUrl({ name: "settings", section: key })}
                onClick={(e) =>
                  linkClick({ name: "settings", section: key })(
                    e as React.MouseEvent<HTMLAnchorElement>,
                  )
                }
              >
                {label}
              </SettingsRailItem>
            ))}
          </nav>
          <div className="sp-shell-settings__section">{RENDER[active.key]()}</div>
        </div>
      </SettingsToastProvider>
    </Page>
  );
}
