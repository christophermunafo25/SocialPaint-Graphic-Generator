import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { AccountProfile } from "../stores/interfaces";
import { stores } from "../stores";
import { LOCAL_DEV_USER_ID } from "../stores/local/localStores";
import { useAuth } from "../auth/AuthContext";
import { displayNameFor, personInitials } from "./names";

export type ProfileStatus = "idle" | "loading" | "ready" | "error";

export interface ProfileState {
  /** Whose profile: the signed-in person, or the dev backend's dev user.
   * Null when nobody is signed in. */
  userId: string | null;
  /** Null until it loads, and when it failed or nobody is signed in. */
  profile: AccountProfile | null;
  status: ProfileStatus;
  retry(): void;
  /** Each saves, then updates everyone reading the profile. They reject
   * with the store's error and leave the profile as it was. */
  setName(name: string): Promise<void>;
  setJobRole(role: string): Promise<void>;
  setAvatar(image: Blob): Promise<void>;
  removeAvatar(): Promise<void>;
}

const NOBODY = (): Promise<never> => Promise.reject(new Error("Nobody is signed in."));

const NO_PROFILE: ProfileState = {
  userId: null,
  profile: null,
  status: "idle",
  retry: () => {},
  setName: NOBODY,
  setJobRole: NOBODY,
  setAvatar: NOBODY,
  removeAvatar: NOBODY,
};

const ProfileContext = createContext<ProfileState>(NO_PROFILE);

/** The signed-in person's profile, loaded once and shared, so a change in
 * Settings, Account shows in the sidebar at once. Mounted inside the auth
 * provider. Outside it (tests that render one screen), useProfile() reads
 * as nobody signed in. */
export function ProfileProvider({ children }: { children: React.ReactNode }) {
  const { user, isDevAuth, backend } = useAuth();
  const userId = user?.id ?? (isDevAuth && backend === "local" ? LOCAL_DEV_USER_ID : null);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [status, setStatus] = useState<ProfileStatus>("idle");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setProfile(null);
    if (!userId) {
      setStatus("idle");
      return;
    }
    let cancelled = false;
    setStatus("loading");
    stores.account
      .getProfile(userId)
      .then((p) => {
        if (cancelled) return;
        setProfile(p);
        setStatus("ready");
      })
      .catch((e) => {
        console.error("Profile load failed", e);
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [userId, tick]);

  const retry = useCallback(() => setTick((t) => t + 1), []);

  const value = useMemo<ProfileState>(() => {
    if (!userId) return NO_PROFILE;
    const merge = (patch: Partial<AccountProfile>) =>
      setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
    return {
      userId,
      profile,
      status,
      retry,
      setName: async (name) => {
        await stores.account.setDisplayName(userId, name);
        merge({ name: name.trim() || null });
      },
      setJobRole: async (role) => {
        await stores.account.setJobRole(userId, role);
        merge({ jobRole: role });
      },
      setAvatar: async (image) => {
        const avatar = await stores.account.setAvatar(userId, image);
        merge({ avatar });
      },
      removeAvatar: async () => {
        await stores.account.removeAvatar(userId);
        merge({ avatar: null });
      },
    };
  }, [userId, profile, status, retry]);

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile(): ProfileState {
  return useContext(ProfileContext);
}

export interface Identity {
  name: string;
  initials: string;
  /** The photo to show, or undefined for initials. */
  avatar: string | undefined;
}

/** How the signed-in person appears in the shell: their name and photo
 * from the profile, or a name made from their email until it loads or when
 * they have none. The dev backend, with no email, falls back to the
 * workspace's name. */
export function useIdentity(): Identity {
  const { user, company } = useAuth();
  const { profile } = useProfile();
  const own = profile?.name?.trim() || null;
  if (user) {
    return {
      name: displayNameFor(own, user.email),
      initials: personInitials(own, user.email),
      avatar: profile?.avatar ?? undefined,
    };
  }
  const name = own ?? company?.name ?? "Workspace";
  return {
    name,
    initials: personInitials(name, ""),
    avatar: profile?.avatar ?? undefined,
  };
}
