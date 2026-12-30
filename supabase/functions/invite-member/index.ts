import { APP_URL, sendAddedEmail } from "../_shared/addedEmail.ts";
import { requireRole, serviceClient } from "../_shared/figma.ts";
import {
  GENERIC_ERROR,
  HttpError,
  handleOptions,
  jsonResponder,
  logError,
} from "../_shared/http.ts";
import {
  parseBody,
  requireAllowedRedirect,
  requireEmail,
  requireEnum,
  requireUuid,
} from "../_shared/validate.ts";

/** Invite a person to a company. Caller must be an ADMIN of that company
 * (verified from their JWT). Uses the service role to send the email and
 * create the membership; the service role never leaves here.
 *
 * A new address gets Supabase's invite email. Someone who already has an
 * account gets ours (addedEmail.ts), because Supabase sends them nothing.
 * `delivery` says which happened, so the app never claims an email that did
 * not go:
 *   invited  Supabase's invite email was sent
 *   added    they had an account; they were added and our email was sent
 *   member   they were already in this workspace; nothing changed or was sent
 *   unsent   they are in the workspace, but no email went */
Deno.serve(async (req) => {
  const options = handleOptions(req);
  if (options) return options;
  const json = jsonResponder(req);
  try {
    const body = await parseBody(req);
    const companyId = requireUuid(body.companyId, "companyId");
    const email = requireEmail(body.email, "email");
    const role = requireEnum(body.role, "role", ["admin", "member"] as const);
    // The invite email's landing link must be one of OUR origins — anything
    // else would let a compromised session mint phishing links from our
    // sender address.
    const redirectTo =
      body.redirectTo === undefined || body.redirectTo === null
        ? undefined
        : requireAllowedRedirect(body.redirectTo, "redirectTo");

    const caller = await requireRole(req, companyId, "admin");
    if ("error" in caller) return json({ error: caller.error }, caller.status);

    const db = serviceClient();

    const invited = await db.auth.admin.inviteUserByEmail(email, { redirectTo });
    let userId = invited.data.user?.id ?? null;
    if (!userId) {
      // Accounts keep their address in lower case.
      const { data: existing } = await db
        .from("users")
        .select("id")
        .eq("email", email.toLowerCase())
        .maybeSingle();
      userId = (existing as { id: string } | null)?.id ?? null;
      if (!userId) {
        logError("invite-member", invited.error);
        return json({ error: "Could not invite that address." }, 400);
      }
    }

    // Someone already here keeps the role they have: roles change in People,
    // not by inviting again. Only a row that was added comes back.
    const { data: added, error } = await db
      .from("memberships")
      .upsert(
        { user_id: userId, company_id: companyId, role },
        { onConflict: "user_id,company_id", ignoreDuplicates: true },
      )
      .select("user_id");
    if (error) {
      logError("invite-member", error);
      return json({ error: "Could not save the membership. Try again." }, 500);
    }

    let delivery: "invited" | "added" | "member" | "unsent";
    if (invited.data.user) {
      delivery = "invited";
    } else if (invited.error?.code !== "email_exists") {
      // An invite that is still open, which Supabase would have sent again
      // but could not (its hourly limit, say). Our email is no use to them:
      // they have no password until they open an invite.
      logError("invite-member", invited.error);
      delivery = "unsent";
    } else if (!added?.length) {
      delivery = "member";
    } else {
      delivery = "added";
      try {
        const [company, inviter] = await Promise.all([
          db.from("companies").select("name").eq("id", companyId).maybeSingle(),
          db.from("users").select("name").eq("id", caller.userId).maybeSingle(),
        ]);
        await sendAddedEmail(
          {
            to: email,
            inviterName: (inviter.data as { name: string | null } | null)?.name ?? null,
            companyName: (company.data as { name: string } | null)?.name ?? "",
            role,
            appUrl: redirectTo ?? APP_URL,
          },
          { apiKey: Deno.env.get("RESEND_API_KEY"), from: Deno.env.get("EMAIL_FROM") },
          `added/${companyId}/${userId}`,
        );
      } catch (e) {
        // They are in the workspace either way, so this is not a failure.
        logError("invite-member", e);
        delivery = "unsent";
      }
    }

    return json({ ok: true, existing: !invited.data.user, delivery });
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    logError("invite-member", e);
    return json({ error: GENERIC_ERROR }, 500);
  }
});
