import React, { useRef, useState } from "react";
import { SettingsIcon, SunIcon } from "@/app/components/icons";
import { useAuth } from "@/lib/auth/AuthContext";
import { useColorScheme, type ColorScheme } from "@/lib/colorScheme";
import { useRouter } from "../../router";
import { settingsSectionsFor } from "../admin/settings/settingsSections";
import { workspaceInitials } from "../admin/settings/WorkspacesCard";
import { Avatar, FooterLinks } from "../primitives";
import { useAccount } from "../Sidebar";
import { Sheet } from "./Sheet";
import { TouchList, TouchRow } from "./TouchRow";

const SCHEMES: Array<{ id: ColorScheme; label: string }> = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

/** Phone/Profile (Figma 2056:527), the Profile tab: you first, then the
 * workspace (its Sheet switches workspaces as the Sidebar's switcher
 * does), Settings and Appearance, then Terms of Service and Privacy
 * Policy. The same for members and admins. Appearance is the one theme
 * choice Settings › Account holds (since #288): both read and write the
 * same stored scheme, so they never disagree. */
export function ProfileScreen() {
  const { company, companies, setCompany, role, isDevAuth } = useAuth();
  const { scheme, setScheme } = useColorScheme();
  const { navigate } = useRouter();
  const { initials, name, detail } = useAccount();
  const [sheet, setSheet] = useState<"workspace" | "appearance" | null>(null);
  const workspaceRef = useRef<HTMLButtonElement>(null);
  const appearanceRef = useRef<HTMLButtonElement>(null);
  const workspaceName = company?.name ?? "Workspace";
  const canOpenWorkspace = settingsSectionsFor({
    role,
    canSwitchWorkspace: companies.length > 1 || isDevAuth,
  }).some((s) => s.key === "workspace");

  return (
    <div className="sp-phone-screen sp-profile">
      <TouchList framed className="sp-profile__card" aria-label="Account">
        <TouchRow
          className="sp-profile__card-row"
          lead={<Avatar initials={initials} size="lg" />}
          label={
            <span className="sp-profile__who">
              <span className="t-label-l sp-profile__name" title={name}>
                {name}
              </span>
              <span className="t-caption-m sp-profile__detail">{detail}</span>
            </span>
          }
          aria-label={`${name}, ${detail}`}
          onClick={() => navigate({ name: "settings", section: "account" })}
        />
      </TouchList>

      <TouchList framed className="sp-profile__card" aria-label="Workspace">
        <TouchRow
          ref={workspaceRef}
          className="sp-profile__card-row"
          lead={
            <Avatar
              initials={workspaceInitials(workspaceName)}
              shape="square"
              size="lg"
              className="sp-profile__mark"
            />
          }
          label={
            <span className="sp-profile__who">
              <span className="t-label-l sp-profile__name" title={workspaceName}>
                {workspaceName}
              </span>
              <span className="t-caption-m sp-profile__detail">Workspace</span>
            </span>
          }
          trailing="down"
          aria-label={`Workspace: ${workspaceName}`}
          aria-haspopup="dialog"
          onClick={() => setSheet("workspace")}
        />
      </TouchList>

      <TouchList framed aria-label="Preferences">
        <TouchRow
          icon={SettingsIcon}
          label="Settings"
          onClick={() => navigate({ name: "settings" })}
        />
        <TouchRow
          ref={appearanceRef}
          icon={SunIcon}
          label="Appearance"
          value={SCHEMES.find((s) => s.id === scheme)?.label}
          aria-haspopup="dialog"
          onClick={() => setSheet("appearance")}
        />
      </TouchList>

      <FooterLinks className="sp-profile__legal" />

      <Sheet
        open={sheet === "workspace"}
        onOpenChange={(open) => !open && setSheet(null)}
        title="Workspaces"
        returnFocus={workspaceRef}
      >
        <TouchList aria-label="Workspaces">
          {companies.map((c) => (
            <TouchRow
              key={c.id}
              label={c.name}
              trailing={c.id === company?.id ? "check" : "none"}
              aria-current={c.id === company?.id ? "true" : undefined}
              onClick={() => {
                setSheet(null);
                if (c.id !== company?.id) void setCompany(c.id);
              }}
            />
          ))}
          {canOpenWorkspace && (
            <TouchRow
              key="settings"
              icon={SettingsIcon}
              label="Workspace settings"
              onClick={() => {
                setSheet(null);
                navigate({ name: "settings", section: "workspace" });
              }}
            />
          )}
        </TouchList>
      </Sheet>

      <Sheet
        open={sheet === "appearance"}
        onOpenChange={(open) => !open && setSheet(null)}
        title="Appearance"
        returnFocus={appearanceRef}
      >
        <TouchList aria-label="Appearance">
          {SCHEMES.map((s) => (
            <TouchRow
              key={s.id}
              label={s.label}
              trailing={s.id === scheme ? "check" : "none"}
              aria-current={s.id === scheme ? "true" : undefined}
              onClick={() => {
                setScheme(s.id);
                setSheet(null);
              }}
            />
          ))}
        </TouchList>
      </Sheet>
    </div>
  );
}
