import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LogOutIcon, UploadIcon } from "@/app/components/icons";
import type { NotificationPrefs } from "@/lib/types";
import { stores } from "@/lib/stores";
import { useAsync } from "@/lib/useAsync";
import { useAuth } from "@/lib/auth/AuthContext";
import { useColorScheme, type ColorScheme } from "@/lib/colorScheme";
import { useIdentity, useProfile } from "@/lib/account/ProfileContext";
import { avatarBlob } from "@/lib/account/avatarImage";
import { nameFromEmail } from "@/lib/account/names";
import { ROLE_LABEL as JOB_ROLE_LABEL, type JobRole } from "@/lib/onboarding/answers";
import { ImageCropper } from "../../ImageCropper";
import { PersonAvatar } from "../../PersonAvatar";
import { MAX_UPLOAD_BYTES, readAndDownscale, rejectionMessage } from "../../imageUpload";
import {
  Button,
  Field,
  Input,
  SegmentedControl,
  Select,
  SettingsCard,
  SkeletonLines,
  Stat,
} from "../../primitives";
import { DevBackendNotice, SettingRow, SwitchRow } from "./settingsShared";
import { ChangeEmailModal, ChangePasswordModal } from "./SignInChanges";
import { useSettingsToast } from "./settingsToast";

const SCHEMES: Array<{ id: ColorScheme; label: string }> = [
  { id: "system", label: "System" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

const ACCESS_LABEL = { admin: "Admin", member: "Member" } as const;

const JOB_ROLES = (Object.keys(JOB_ROLE_LABEL) as JobRole[]).map((value) => ({
  value,
  label: JOB_ROLE_LABEL[value],
}));

type Failed = (e: unknown, fallback: string) => void;

/** Settings › Account (13:15649), the one section every member reaches:
 * their profile (photo, name, role, then their access to this workspace),
 * their email and password, then Preferences: the theme (per browser,
 * PHASE-7 §9 D13) and the notification switches, then the way out. */
export function AccountSection() {
  const { company, role, user, backend, signOut } = useAuth();
  const { scheme, setScheme } = useColorScheme();
  const toast = useSettingsToast();
  const accountAvailable = stores.account.isAvailable() && user !== null;
  const failed: Failed = (e, fallback) =>
    toast(e instanceof Error && e.message ? e.message : fallback);
  // Profile saves go through Storage and PostgREST, whose messages are not
  // written for people ("Bucket not found"): show the plain fallback and
  // keep the detail in the console.
  const profileFailed: Failed = (e, fallback) => {
    console.error(fallback, e);
    toast(fallback);
  };

  return (
    <div className="sp-st-section">
      <SettingsCard title="Profile" layout="form">
        <ProfileFields onFailed={profileFailed} />
        <div className="sp-st-grid sp-st-grid--stats">
          <Stat label="Workspace" value={company?.name ?? "None"} />
          <Stat label="Workspace access" value={ACCESS_LABEL[role]} />
          {/* A dev aid, on the local backend only (D11). */}
          {backend !== "supabase" && <Stat label="Backend" value="Local dev (browser storage)" />}
        </div>
      </SettingsCard>

      <SettingsCard title="Email and password" layout="rows">
        {accountAvailable ? (
          <SignInRows email={user!.email} />
        ) : (
          <DevBackendNotice>
            Changing your email or password needs the Supabase backend with auth enabled. This dev
            backend has no accounts.
          </DevBackendNotice>
        )}
      </SettingsCard>

      {/* Preferences (43:3089): the theme, the one place it changes since
          #288, then the notification switches, each a Setting row. */}
      <SettingsCard title="Preferences" layout="rows">
        <SettingRow
          label="Theme"
          control={(labelId) => (
            <SegmentedControl
              aria-labelledby={labelId}
              className="sp-st-appearance"
              options={SCHEMES}
              selectedId={scheme}
              onSelect={(id) => setScheme(id as ColorScheme)}
            />
          )}
        />
        {accountAvailable ? (
          <NotificationRows userId={user!.id} isAdmin={role === "admin"} onFailed={failed} />
        ) : (
          <DevBackendNotice>
            Notification preferences need the Supabase backend with auth enabled. This dev backend
            has no account to store them on.
          </DevBackendNotice>
        )}
      </SettingsCard>

      {/* The way out, here since the sidebar lost its button (13:15828). */}
      {signOut && (
        <span>
          <Button kind="neutral" icon={LogOutIcon} onClick={() => void signOut()}>
            Sign out
          </Button>
        </span>
      )}
    </div>
  );
}

/** The person's own part of Profile: the photo, then Name and Role two a
 * row. Each saves as it changes, like Workspace details. */
function ProfileFields({ onFailed }: { onFailed: Failed }) {
  const { status, retry } = useProfile();
  if (status === "loading") return <SkeletonLines lines={3} label="Loading your profile" />;
  if (status === "error") {
    return (
      <p className="t-body-m sp-st-empty">
        Couldn't load your profile.{" "}
        <button type="button" onClick={retry} className="ui-reset ui-ring sp-st-show-all">
          Try again
        </button>
      </p>
    );
  }
  if (status !== "ready") return null;
  return (
    <>
      <PhotoRow onFailed={onFailed} />
      <div className="sp-st-grid">
        <NameField onFailed={onFailed} />
        <RoleField onFailed={onFailed} />
      </div>
    </>
  );
}

/** The photo at 64 with Upload photo (Change photo once there is one) and
 * Remove photo. A picked file is checked, downscaled and cropped round in the
 * Image cropper, then stored as a 512 square. */
function PhotoRow({ onFailed }: { onFailed: Failed }) {
  const { profile, setAvatar, removeAvatar } = useProfile();
  const { initials, name } = useIdentity();
  const toast = useSettingsToast();
  const input = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const hasPhoto = !!profile?.avatar;

  const pick = async (file: File | undefined) => {
    if (input.current) input.current.value = "";
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      toast(rejectionMessage("file-invalid-type"));
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      toast(rejectionMessage("file-too-large"));
      return;
    }
    try {
      setSource(await readAndDownscale(file));
    } catch {
      toast(rejectionMessage(undefined));
    }
  };

  const save = async (cropped: string) => {
    setSource(null);
    setBusy(true);
    try {
      await setAvatar(await avatarBlob(cropped));
    } catch (e) {
      onFailed(e, "Could not save your photo.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await removeAvatar();
    } catch (e) {
      onFailed(e, "Could not remove your photo.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sp-st-photo">
      <PersonAvatar avatar={profile?.avatar} initials={initials} size="xl" label={name} />
      <div className="sp-st-photo__actions">
        <Button kind="neutral" icon={UploadIcon} busy={busy} onClick={() => input.current?.click()}>
          {hasPhoto ? "Change photo" : "Upload photo"}
        </Button>
        {hasPhoto && (
          <Button kind="ghost" disabled={busy} onClick={() => void remove()}>
            Remove photo
          </Button>
        )}
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sp-st-photo__file"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => void pick(e.target.files?.[0])}
        />
      </div>
      {source &&
        createPortal(
          <ImageCropper
            imageSrc={source}
            aspect={1}
            round
            title="Crop your photo"
            confirmLabel="Save photo"
            onCancel={() => setSource(null)}
            onCropComplete={(cropped) => void save(cropped)}
          />,
          document.body,
        )}
    </div>
  );
}

/** Name: saves on blur or Enter, and Escape puts back the saved one. Empty
 * is allowed: the app then names you from your email, which the placeholder
 * shows. A sign-up copies the email's local part into the name, so that
 * shows as empty too, the same rule as displayNameFor. */
function NameField({ onFailed }: { onFailed: Failed }) {
  const { user } = useAuth();
  const { profile, setName } = useProfile();
  const stored = profile?.name?.trim() ?? "";
  const saved = user && stored === user.email.split("@")[0] ? "" : stored;
  const [value, setValue] = useState(saved);
  const [saving, setSaving] = useState(false);
  // Follow a name saved elsewhere, but only when it changes: syncing on
  // mount could undo what was typed before the effect ran.
  const lastSaved = useRef(saved);
  useEffect(() => {
    if (lastSaved.current === saved) return;
    lastSaved.current = saved;
    setValue(saved);
  }, [saved]);

  // Escape blurs too; this tells that blur to put the saved name back.
  const reverting = useRef(false);

  const save = async () => {
    const next = value.trim();
    if (reverting.current || next === saved) {
      reverting.current = false;
      setValue(saved);
      return;
    }
    setSaving(true);
    try {
      await setName(next);
    } catch (e) {
      setValue(saved);
      onFailed(e, "Could not save your name.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Field label="Name">
      <Input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => void save()}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            reverting.current = true;
            e.currentTarget.blur();
          }
        }}
        placeholder={user ? nameFromEmail(user.email) : undefined}
        maxLength={80}
        disabled={saving}
        autoComplete="name"
      />
    </Field>
  );
}

/** Role: onboarding's "What is your role?", saved when it changes. */
function RoleField({ onFailed }: { onFailed: Failed }) {
  const { profile, setJobRole } = useProfile();
  const [saving, setSaving] = useState(false);
  const current = JOB_ROLES.some((r) => r.value === profile?.jobRole)
    ? (profile!.jobRole as JobRole)
    : undefined;

  const save = async (next: JobRole) => {
    if (next === current) return;
    setSaving(true);
    try {
      await setJobRole(next);
    } catch (e) {
      onFailed(e, "Could not save your role.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Field label="Role">
      <Select
        ariaLabel="Role"
        value={current}
        options={JOB_ROLES}
        placeholder="Choose your role"
        disabled={saving}
        onSelect={(r) => void save(r)}
      />
    </Field>
  );
}

/** Email and password, each a Setting row whose button opens its dialog. */
function SignInRows({ email }: { email: string }) {
  const [open, setOpen] = useState<"email" | "password" | null>(null);
  return (
    <>
      <SettingRow
        label="Email"
        control={() => (
          <span className="sp-st-signin">
            <span className="t-body-m sp-st-signin__value" title={email}>
              {email}
            </span>
            <Button kind="neutral" size="sm" onClick={() => setOpen("email")}>
              Change email
            </Button>
          </span>
        )}
      />
      <SettingRow
        label="Password"
        control={() => (
          <Button kind="neutral" size="sm" onClick={() => setOpen("password")}>
            Change password
          </Button>
        )}
      />
      <ChangeEmailModal open={open === "email"} email={email} onClose={() => setOpen(null)} />
      <ChangePasswordModal open={open === "password"} email={email} onClose={() => setOpen(null)} />
    </>
  );
}

const PREF_ROWS: Array<{ key: keyof NotificationPrefs; title: string; adminOnly?: boolean }> = [
  // Only admins invite, so only they hear back (PHASE-7 §9 D10).
  { key: "inviteAccepted", title: "Invited members accepted", adminOnly: true },
  { key: "weeklyDigest", title: "Weekly usage digest" },
  { key: "linkExpiring", title: "Public link expiring soon" },
];

/** The three notification switches (13:15809). Preferences save and are
 * honoured once email delivery ships; nothing sends yet (D10). */
function NotificationRows({
  userId,
  isAdmin,
  onFailed,
}: {
  userId: string;
  isAdmin: boolean;
  onFailed: Failed;
}) {
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const state = useAsync<NotificationPrefs>(
    () => stores.account.getNotificationPrefs(userId),
    [userId, version],
  );
  if (state.status === "loading") {
    return <SkeletonLines lines={3} label="Loading preferences" />;
  }
  if (state.status === "error") {
    return (
      <p className="t-body-m sp-st-empty">
        We couldn't load your preferences.{" "}
        <button type="button" onClick={state.retry} className="ui-reset ui-ring sp-st-show-all">
          Try again
        </button>
      </p>
    );
  }
  const prefs = state.data;
  const save = (patch: Partial<NotificationPrefs>) => {
    setBusy(true);
    void stores.account
      .setNotificationPrefs(userId, { ...prefs, ...patch })
      .then(() => setVersion((v) => v + 1))
      .catch((e) => onFailed(e, "Could not save that preference."))
      .finally(() => setBusy(false));
  };
  return (
    <>
      {PREF_ROWS.filter((r) => isAdmin || !r.adminOnly).map(({ key, title }) => (
        <SwitchRow
          key={key}
          label={title}
          checked={prefs[key]}
          disabled={busy}
          onChange={(next) => save({ [key]: next })}
        />
      ))}
    </>
  );
}
