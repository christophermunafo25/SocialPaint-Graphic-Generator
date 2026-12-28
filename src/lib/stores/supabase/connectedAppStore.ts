import type { ConnectedAppRequest, ConnectedAppStore } from "../interfaces";
import { supabase } from "./client";

/** The id comes from the address bar and supabase-js puts it in a path as it
 * is, so `../../user` would call something else as this person. */
function checkedId(authorizationId: string): string {
  if (!/^[\w-]+$/.test(authorizationId)) throw new Error("That isn't an authorization id.");
  return authorizationId;
}

export class SupabaseConnectedAppStore implements ConnectedAppStore {
  async request(authorizationId: string): Promise<ConnectedAppRequest | { redirectUrl: string }> {
    const { data, error } = await supabase().auth.oauth.getAuthorizationDetails(
      checkedId(authorizationId),
    );
    if (error) throw error;
    if (!("authorization_id" in data)) return { redirectUrl: data.redirect_url };
    return {
      authorizationId,
      clientId: data.client.id,
      redirectUri: data.redirect_uri,
      userId: data.user.id,
    };
  }

  /** The company first: the app can use its token the moment Supabase
   * approves it, and until the grant is there that token reaches nothing. */
  async approve(request: ConnectedAppRequest, companyId: string): Promise<string> {
    const id = checkedId(request.authorizationId);
    const { error: grantError } = await supabase()
      .from("connected_app_grants")
      .upsert(
        { user_id: request.userId, client_id: request.clientId, company_id: companyId },
        { onConflict: "user_id,client_id" },
      );
    if (grantError) throw grantError;
    const { data, error } = await supabase().auth.oauth.approveAuthorization(id, {
      skipBrowserRedirect: true,
    });
    if (error) throw error;
    return data.redirect_url;
  }

  async decline(authorizationId: string): Promise<string> {
    const { data, error } = await supabase().auth.oauth.denyAuthorization(
      checkedId(authorizationId),
      { skipBrowserRedirect: true },
    );
    if (error) throw error;
    return data.redirect_url;
  }
}
