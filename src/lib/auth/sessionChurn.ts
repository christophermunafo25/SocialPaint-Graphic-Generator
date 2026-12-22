/** The part of a session that decides whether it is news. */
interface SessionLike {
  user: { id: string; email?: string | null };
}

/** Supabase re-emits the session on every token refresh and window focus.
 * Keeping the previous object for the same person and address means nothing
 * downstream re-runs. A different person, signing out, or a confirmed email
 * change (USER_UPDATED with the new address) is news and goes through, so
 * Settings, Account shows the new address. */
export function nextSession<S extends SessionLike>(prev: S | null, next: S | null): S | null {
  if (prev && next && prev.user.id === next.user.id && prev.user.email === next.user.email) {
    return prev;
  }
  return next;
}
