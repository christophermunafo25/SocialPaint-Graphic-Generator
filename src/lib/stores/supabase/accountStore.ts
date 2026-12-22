import type { NotificationPrefs } from "../../types";
import type { AccountProfile, AccountStore } from "../interfaces";
import { formatStorageRef, parseStorageRef } from "../storageRef";
import { BUCKETS, isSupabaseConfigured, supabase } from "./client";

const DEFAULT_PREFS: NotificationPrefs = {
  inviteAccepted: true,
  weeklyDigest: true,
  linkExpiring: true,
};

/** Where an email confirmation link lands: back on Settings, Account. */
export const EMAIL_CHANGE_REDIRECT = "/settings/account";

/** The signed-in user's own row in users, plus user_notification_prefs and
 * their folder in the avatars bucket. All self-scoped by RLS
 * (self_update_users, self_*_notification_prefs, avatar_* in 0056), so no
 * Edge Function is needed. Email and password go through Supabase Auth. */
export class SupabaseAccountStore implements AccountStore {
  isAvailable(): boolean {
    return isSupabaseConfigured;
  }

  async getProfile(userId: string): Promise<AccountProfile> {
    const { data, error } = await supabase()
      .from("users")
      .select("name, job_role, avatar_path")
      .eq("id", userId)
      .maybeSingle();
    if (error) throw error;
    const row = data as {
      name: string | null;
      job_role: string | null;
      avatar_path: string | null;
    } | null;
    return {
      name: row?.name ?? null,
      jobRole: row?.job_role ?? null,
      avatar: row?.avatar_path ?? null,
    };
  }

  async setDisplayName(userId: string, name: string): Promise<void> {
    const { error } = await supabase()
      .from("users")
      .update({ name: name.trim() || null })
      .eq("id", userId);
    if (error) throw error;
  }

  async setJobRole(userId: string, role: string): Promise<void> {
    const { error } = await supabase().from("users").update({ job_role: role }).eq("id", userId);
    if (error) throw error;
  }

  async setAvatar(userId: string, image: Blob): Promise<string> {
    const previous = (await this.getProfile(userId)).avatar;
    // A new name on every upload, so no cache anywhere shows the old face.
    const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
    const bucket = supabase().storage.from(BUCKETS.avatars);
    const up = await bucket.upload(path, image, { contentType: image.type || "image/jpeg" });
    if (up.error) throw up.error;
    const ref = formatStorageRef(BUCKETS.avatars, path);
    const { error } = await supabase().from("users").update({ avatar_path: ref }).eq("id", userId);
    if (error) {
      await removeObject(ref);
      throw error;
    }
    await removeObject(previous);
    return ref;
  }

  async removeAvatar(userId: string): Promise<void> {
    const previous = (await this.getProfile(userId)).avatar;
    const { error } = await supabase().from("users").update({ avatar_path: null }).eq("id", userId);
    if (error) throw error;
    await removeObject(previous);
  }

  async changeEmail(email: string): Promise<void> {
    const { error } = await supabase().auth.updateUser(
      { email },
      { emailRedirectTo: `${window.location.origin}${EMAIL_CHANGE_REDIRECT}` },
    );
    if (error) throw error;
  }

  async changePassword(email: string, current: string, next: string): Promise<void> {
    // Supabase sets a password for any live session; asking for the current
    // one first is what keeps an unlocked laptop from changing it.
    const check = await supabase().auth.signInWithPassword({ email, password: current });
    if (check.error) throw check.error;
    const { error } = await supabase().auth.updateUser({ password: next });
    if (error) throw error;
  }

  async getNotificationPrefs(userId: string): Promise<NotificationPrefs> {
    const { data, error } = await supabase()
      .from("user_notification_prefs")
      .select("invite_accepted, weekly_digest, link_expiring")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) throw error;
    const row = data as {
      invite_accepted: boolean;
      weekly_digest: boolean;
      link_expiring: boolean;
    } | null;
    if (!row) return { ...DEFAULT_PREFS };
    return {
      inviteAccepted: row.invite_accepted,
      weeklyDigest: row.weekly_digest,
      linkExpiring: row.link_expiring,
    };
  }

  async setNotificationPrefs(userId: string, prefs: NotificationPrefs): Promise<void> {
    const { error } = await supabase().from("user_notification_prefs").upsert(
      {
        user_id: userId,
        invite_accepted: prefs.inviteAccepted,
        weekly_digest: prefs.weeklyDigest,
        link_expiring: prefs.linkExpiring,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    if (error) throw error;
  }
}

/** Best effort: the row no longer points at the old photo, so a failed
 * delete leaves an unreferenced object, never a broken avatar. Storage
 * reports a refusal in { error } and throws only on a network failure, so
 * both are logged. */
async function removeObject(avatar: string | null): Promise<void> {
  const ref = avatar ? parseStorageRef(avatar) : null;
  if (!ref || ref.bucket !== BUCKETS.avatars) return;
  try {
    const { error } = await supabase().storage.from(BUCKETS.avatars).remove([ref.path]);
    if (error) console.warn("Could not delete the previous profile photo", error);
  } catch (e) {
    console.warn("Could not delete the previous profile photo", e);
  }
}
