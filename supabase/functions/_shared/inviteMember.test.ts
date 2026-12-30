import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { composeAddedEmail, displayName } from "./addedEmail.ts";

// invite-member's own file, over HTTP. Supabase and Resend are stand-ins at
// fetch; everything between is real.

const COMPANY = "aaaaaaaa-0000-4000-8000-000000000001";
const ADMIN = "bbbbbbbb-0000-4000-8000-000000000001";
const PERSON = "bbbbbbbb-0000-4000-8000-000000000002";

const env: Record<string, string | undefined> = {};
let handler: (req: Request) => Promise<Response>;
let world = {
  callerRole: "admin",
  invite: "exists" as "new" | "exists" | "limited",
  known: true,
  alreadyMember: false,
  resend: 200,
};
let mails: { headers: Headers; body: Record<string, unknown> }[] = [];
let writes: { url: URL; prefer: string; body: Record<string, unknown> }[] = [];
let lookups: string[] = [];

beforeAll(async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("Deno", {
    env: { get: (name: string) => env[name] },
    serve: (h: typeof handler) => (handler = h),
  });
  vi.stubGlobal("fetch", async (input: RequestInfo | URL, init?: RequestInit) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    if (url.hostname === "api.resend.com") {
      mails.push({ headers: req.headers, body: await req.json() });
      return Response.json(world.resend === 200 ? { id: "m" } : { name: "validation_error" }, {
        status: world.resend,
      });
    }
    switch (url.pathname) {
      case "/auth/v1/user":
        return Response.json({ id: ADMIN, email: "cj@acme.com" });
      case "/auth/v1/invite":
        if (world.invite === "new") return Response.json({ id: PERSON, email: "p@acme.com" });
        return world.invite === "exists"
          ? Response.json({ error_code: "email_exists", msg: "exists" }, { status: 422 })
          : Response.json({ error_code: "over_email_send_rate_limit", msg: "x" }, { status: 429 });
      case "/rest/v1/memberships":
        if (req.method === "GET") return Response.json([{ role: world.callerRole }]);
        writes.push({ url, prefer: req.headers.get("prefer") ?? "", body: await req.json() });
        return Response.json(world.alreadyMember ? [] : [{ user_id: PERSON }], { status: 201 });
      case "/rest/v1/companies":
        return Response.json([{ name: "Acme <b>Health</b>" }]);
      case "/rest/v1/users":
        if (url.searchParams.get("select") === "name") return Response.json([{ name: "CJ" }]);
        lookups.push(url.searchParams.get("email") ?? "");
        return Response.json(world.known ? [{ id: PERSON }] : []);
    }
    throw new Error(`Unexpected request: ${req.method} ${url}`);
  });
  Object.assign(env, { SUPABASE_URL: "https://qa.supabase.co", SUPABASE_ANON_KEY: "anon" });
  env.SUPABASE_SERVICE_ROLE_KEY = "service";
  env.ALLOWED_ORIGINS = "https://www.socialpaint.ai";
  await import("../invite-member/index.ts");
});

beforeEach(() => {
  world = { callerRole: "admin", invite: "exists", known: true, alreadyMember: false, resend: 200 };
  mails = [];
  writes = [];
  lookups = [];
  env.RESEND_API_KEY = "re_test";
  env.EMAIL_FROM = "SocialPaint <hello@socialpaint.ai>";
});

async function invite(email = "p@acme.com") {
  const res = await handler(
    new Request("http://edge/invite-member", {
      method: "POST",
      // Shaped as a person's own token: no client_id, so no connected app.
      headers: { authorization: `Bearer h.${btoa(JSON.stringify({ sub: ADMIN }))}.s` },
      body: JSON.stringify({
        companyId: COMPANY,
        email,
        role: "member",
        redirectTo: "https://www.socialpaint.ai",
      }),
    }),
  );
  return { status: res.status, body: await res.json() };
}

describe("invite-member", () => {
  it("leaves a new person to Supabase's invite email", async () => {
    world.invite = "new";
    expect((await invite()).body).toEqual({ ok: true, existing: false, delivery: "invited" });
    expect(writes).toHaveLength(1);
    expect(mails).toEqual([]);
  });

  it("adds someone with an account and emails them", async () => {
    const { status, body } = await invite("P@Acme.com");
    expect([status, body.delivery]).toEqual([200, "added"]);
    expect(lookups).toEqual(["eq.p@acme.com"]);
    expect(writes[0].body).toEqual({ user_id: PERSON, company_id: COMPANY, role: "member" });
    expect(mails).toHaveLength(1);
    const [{ headers, body: mail }] = mails;
    expect(headers.get("authorization")).toBe("Bearer re_test");
    expect(headers.get("idempotency-key")).toBe(`added/${COMPANY}/${PERSON}`);
    expect(mail.from).toBe(env.EMAIL_FROM);
    expect(mail.to).toEqual(["P@Acme.com"]);
    expect(mail.subject).toBe("CJ added you to Acme <b>Health</b> on SocialPaint");
    expect(mail.html).toContain("Acme &lt;b&gt;Health&lt;/b&gt;");
    expect(mail.html).not.toContain("<b>");
  });

  it("changes and sends nothing for someone already in the workspace", async () => {
    world.alreadyMember = true;
    expect((await invite()).body.delivery).toBe("member");
    expect(writes[0].prefer).toContain("resolution=ignore-duplicates");
    expect(mails).toEqual([]);
  });

  it.each([
    ["the key is missing", () => (env.RESEND_API_KEY = undefined)],
    ["the sender is missing", () => (env.EMAIL_FROM = undefined)],
    ["Resend refuses", () => (world.resend = 403)],
  ])("still adds them, and says no email went, when %s", async (_why, arrange) => {
    arrange();
    const { status, body } = await invite();
    expect([status, body.delivery]).toEqual([200, "unsent"]);
    expect(writes).toHaveLength(1);
  });

  it("does not claim an open invite was sent again when Supabase couldn't", async () => {
    world.invite = "limited";
    expect((await invite()).body.delivery).toBe("unsent");
    expect(mails).toEqual([]);
  });

  it("refuses an address it could neither invite nor find", async () => {
    world.invite = "limited";
    world.known = false;
    expect((await invite()).status).toBe(400);
    expect(writes).toEqual([]);
  });

  it("is for admins only", async () => {
    world.callerRole = "member";
    expect((await invite()).status).toBe(403);
    expect([writes, mails]).toEqual([[], []]);
  });
});

describe("the email's words", () => {
  it("keeps a typed name to one line, 80 characters and no web address", () => {
    expect(displayName(" Acme\r\nBcc: x ", "F")).toBe("Acme Bcc: x");
    expect([...displayName("a".repeat(200), "F")]).toHaveLength(80);
    for (const bad of ["", null, "https://evil.example", "WWW.evil.example", "evil.com/login"]) {
      expect(displayName(bad, "F")).toBe("F");
    }
    expect(displayName("socialpaint.ai", "F")).toBe("socialpaint.ai");
  });

  it("escapes the link and names the role", () => {
    const { html, text } = composeAddedEmail({
      to: "p@acme.com",
      inviterName: null,
      companyName: "Acme",
      role: "admin",
      appUrl: 'https://www.socialpaint.ai/?a="b"',
    });
    expect(html).toContain('href="https://www.socialpaint.ai/?a=&quot;b&quot;"');
    expect(text).toContain("An admin added you to Acme");
    expect(text).toContain("You're an admin of this workspace.");
  });
});
