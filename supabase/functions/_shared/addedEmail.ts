// The email a person gets when they are added to a workspace and already have
// a SocialPaint account. Supabase's invite email only goes to new accounts,
// so this one is ours, sent through Resend.
//
// RESEND_API_KEY and EMAIL_FROM are set in Supabase; the key is never logged.
// Nothing here touches Deno, so vitest covers it under Node.

export interface AddedEmail {
  to: string;
  /** Who added them, as they named themselves. */
  inviterName: string | null;
  companyName: string;
  role: "admin" | "member";
  /** Where Open SocialPaint goes. The caller has checked it is ours. */
  appUrl: string;
}

export const APP_URL = "https://www.socialpaint.ai";
/** public/email/logo.png, which the app's own site serves. */
const LOGO_URL = `${APP_URL}/email/logo.png`;

// Mail clients read no CSS variables, so these are the Light values of
// design/tokens/library/tokens.css, by role.
const COLOR = {
  page: "#f5f5f5", // surface/page
  card: "#ffffff", // surface/card
  text: "#0f0f0f", // text/primary
  secondary: "#6b6b6b", // text/secondary
  action: "#0f0f0f", // action/primary
  onAction: "#ffffff", // action/on-primary
};
const FONT = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** A name someone typed, safe to put in a subject and a sentence: one line,
 * at most 80 characters, and never a web address, so nobody can use our
 * sender to deliver a link of their own. */
export function displayName(raw: string | null | undefined, fallback: string): string {
  const name = (raw ?? "")
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!name || /:\/\/|www\.|\.\w+\//i.test(name)) return fallback;
  const chars = [...name];
  return chars.length > 80 ? `${chars.slice(0, 79).join("").trimEnd()}…` : name;
}

export function composeAddedEmail(m: AddedEmail): { subject: string; html: string; text: string } {
  const who = displayName(m.inviterName, "An admin");
  const company = displayName(m.companyName, "a workspace");
  const heading = `${who} added you to ${company}`;
  const body = `You're ${m.role === "admin" ? "an admin" : "a member"} of this workspace. Sign in with ${m.to}, then choose it from the workspace menu.`;
  const h = escapeHtml;
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<meta name="color-scheme" content="light only">
<title>${h(heading)}</title>
</head>
<body style="margin:0;padding:0;background:${COLOR.page};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLOR.page};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:${COLOR.card};border-radius:16px;">
<tr><td style="padding:32px;font-family:${FONT};color:${COLOR.text};">
<img src="${LOGO_URL}" height="24" alt="SocialPaint" style="display:block;height:24px;width:auto;border:0;font-size:16px;font-weight:600;">
<h1 style="margin:32px 0 12px;font-size:24px;line-height:30px;font-weight:600;letter-spacing:-0.03em;word-break:break-word;">${h(heading)}</h1>
<p style="margin:0 0 24px;font-size:15px;line-height:22px;color:${COLOR.secondary};word-break:break-word;">${h(body)}</p>
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${COLOR.action};border-radius:999px;">
<a href="${h(m.appUrl)}" style="display:inline-block;padding:12px 20px;font-size:15px;line-height:20px;font-weight:600;color:${COLOR.onAction};text-decoration:none;white-space:nowrap;">Open SocialPaint</a>
</td></tr></table>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
  return {
    subject: `${heading} on SocialPaint`,
    html,
    text: `${heading}\n\n${body}\n\n${m.appUrl}\n`,
  };
}

export interface MailConfig {
  apiKey: string | undefined;
  from: string | undefined;
}

/** Sends it. Throws with Resend's status and error name, never the key or
 * the address, when it is not set up or Resend refuses.
 *
 * `idempotencyKey` names the person and workspace: Resend sends one email per
 * key in 24 hours, so removing and adding someone over and over cannot fill
 * their inbox. */
export async function sendAddedEmail(
  mail: AddedEmail,
  config: MailConfig,
  idempotencyKey: string,
): Promise<void> {
  if (!config.apiKey || !config.from) {
    throw new Error("Email isn't set up: RESEND_API_KEY and EMAIL_FROM are both needed.");
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify({ from: config.from, to: [mail.to], ...composeAddedEmail(mail) }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const name = ((await res.json().catch(() => null)) as { name?: unknown } | null)?.name;
    throw new Error(`Resend answered ${res.status} (${typeof name === "string" ? name : "?"}).`);
  }
  await res.body?.cancel();
}
