// Tells a connected app's request from a person's own. Supabase's OAuth
// server puts the app's id in the token's client_id claim; a normal session
// has none. auth.getUser() accepts both, so every function that acts with
// full rights has to ask.

/** Call it only after auth.getUser() has accepted the token: this reads the
 * claim, it doesn't verify the signature. A token it can't read counts as a
 * connected app, so the answer fails closed. */
export function isConnectedApp(req: Request): boolean {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return (JSON.parse(atob(payload)) as { client_id?: unknown }).client_id != null;
  } catch {
    return true;
  }
}

export const CONNECTED_APP_REFUSED = "Connected apps can't do this. Open SocialPaint to do it.";
