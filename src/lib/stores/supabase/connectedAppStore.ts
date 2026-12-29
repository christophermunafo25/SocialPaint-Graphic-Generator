import type { ConnectedAppRequest, ConnectedAppStore } from "../interfaces";
import { supabase } from "./client";

/** The id comes from the address bar and supabase-js puts it in a path as it
 * is, so `../../user` would call something else as this person. */
function checkedId(authorizationId: string): string {
  if (!/^[\w-]+$/.test(authorizationId)) throw new Error("That isn't an authorization id.");
  return authorizationId;
}

export class SupabaseConnectedAppStore implements ConnectedAppStore {
  /** Which company, before anything else. Asking the OAuth server for a
   * request ties it to this person, and approves it on the spot when they have
   * approved the app before. */
  async request(
    authorizationId: string,
  ): Promise<ConnectedAppRequest | { redirectUrl: string } | null> {
    const id = checkedId(authorizationId);
    const { data: named, error: namedError } = await supabase().rpc(
      "connected_app_request_company",
      { p_authorization_id: id },
    );
    if (namedError) throw namedError;
    const [open] = named as Array<{ company_id: string | null }>;
    if (!open) throw new Error("That request isn't open.");
    if (!open.company_id) return null;

    const { data, error } = await supabase().auth.oauth.getAuthorizationDetails(id);
    if (error) throw error;
    if (!("authorization_id" in data)) return { redirectUrl: data.redirect_url };
    return { redirectUri: data.redirect_uri, companyId: open.company_id };
  }

  /** The connection first: the app can use its token the moment Supabase
   * approves it, and until the connection is there that token reaches nothing. */
  async approve(authorizationId: string): Promise<string> {
    const id = checkedId(authorizationId);
    const { error: grantError } = await supabase().rpc("approve_connected_app", {
      p_authorization_id: id,
    });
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
