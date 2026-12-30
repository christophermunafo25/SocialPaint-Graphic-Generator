// A password reset in progress. The recovery link signs the person in, so
// without this the app would open behind them and New password would never
// show (it never did before Phase 8b). App keeps the gate on New password
// while this is set; saving the password clears it and the app opens
// (PHASE-8B §9 D5).
//
// An invite link signs the person in the same way, and they have never had a
// password: without the gate they could not sign in again. Unlike a reset, it
// is remembered per account, so closing the tab does not skip it.

import { useSyncExternalStore } from "react";

let recovering =
  typeof window !== "undefined" && /(^|[#&?])type=recovery(&|$)/.test(window.location.hash);
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

/** Supabase fired PASSWORD_RECOVERY. */
export function beginRecovery(): void {
  if (recovering) return;
  recovering = true;
  emit();
}

const LS_INVITED = "sp-invite-needs-password";

const readInvited = (): string | null => {
  try {
    return localStorage.getItem(LS_INVITED);
  } catch {
    return null;
  }
};

/** The session token an invite link carries. Read once, as the page opens:
 * supabase-js clears the address when it takes the session. */
export function inviteTokenIn(hash: string): string | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  return params.get("type") === "invite" ? params.get("access_token") : null;
}
const inviteToken = typeof window !== "undefined" ? inviteTokenIn(window.location.hash) : null;

/** The account that came in by invite and has no password yet. */
let invited = typeof window !== "undefined" ? readInvited() : null;
let inviteTaken = false;

// Another tab took the invite, or saved the password.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== LS_INVITED) return;
    invited = e.newValue;
    emit();
  });
}

/** A session arrived. Only the one the invite link itself opened counts, so
 * an old link never asks someone already signed in for a password. */
export function noteInvite(
  session: { access_token: string; user: { id: string } } | null,
  token: string | null = inviteToken,
): void {
  if (inviteTaken || !token || session?.access_token !== token) return;
  inviteTaken = true;
  invited = session.user.id;
  try {
    localStorage.setItem(LS_INVITED, invited);
  } catch {
    // Storage is off: the gate still holds until this page is left.
  }
  emit();
}

/** The new password is saved (or the person left the flow). */
export function endRecovery(): void {
  if (invited) {
    invited = null;
    try {
      localStorage.removeItem(LS_INVITED);
    } catch {
      // Nothing was stored.
    }
    emit();
  }
  if (!recovering) return;
  recovering = false;
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useRecovering(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => recovering,
    () => false,
  );
}

/** Whether this account came in by invite and still has to choose one. */
export function useNeedsPassword(userId: string | null): boolean {
  return useSyncExternalStore(
    subscribe,
    () => userId !== null && invited === userId,
    () => false,
  );
}
