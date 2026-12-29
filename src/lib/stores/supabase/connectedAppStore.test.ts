import { beforeEach, describe, expect, it, vi } from "vitest";
import { LocalConnectedAppStore } from "../local/localStores";
import { SupabaseConnectedAppStore } from "./connectedAppStore";
import { supabase } from "./client";

// The approval page's calls against stand-ins for Supabase's OAuth server
// and PostgREST: the real supabase-js client with a fetch that records each
// request and answers from the test. Which company a request is for, and who
// may approve it, is proved against Postgres in
// supabase/verify/97_connected_apps.sql.

interface Sent {
  method: string;
  url: URL;
  body: unknown;
}
type Answer = { status: number; body?: unknown };

const h = vi.hoisted(() => ({
  requests: [] as Sent[],
  answer: (() => ({ status: 200, body: {} })) as (req: Sent) => Answer,
}));

vi.mock("./client", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  const client = createClient("https://qa.supabase.co", "anon-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
        const sent: Sent = {
          method: init?.method ?? "GET",
          url: new URL(String(input)),
          body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
        };
        h.requests.push(sent);
        const { status, body } = h.answer(sent);
        return new Response(body === undefined ? null : JSON.stringify(body), {
          status,
          headers: { "content-type": "application/json" },
        });
      },
    },
  });
  return { supabase: () => client, isSupabaseConfigured: true, BUCKETS: {} };
});

const ID = "aBcD1234efgh5678";
const USER = "aa970000-0000-4000-8000-00000000000a";
const COMPANY = "ca970000-0000-4000-8000-000000000001";
const BACK = "https://claude.ai/api/mcp/auth_callback";
const WHICH = "POST /rest/v1/rpc/connected_app_request_company";
const OPEN = `GET /auth/v1/oauth/authorizations/${ID}`;

const store = new SupabaseConnectedAppStore();
const calls = () => h.requests.map((r) => `${r.method} ${r.url.pathname}${r.url.search}`);
/** The database names a company for the request, then the OAuth server
 * answers `details` for it. */
const named = (rows: unknown, details: Answer = { status: 500 }) => {
  h.answer = ({ url }) =>
    url.pathname.endsWith("/connected_app_request_company") ? { status: 200, body: rows } : details;
};

beforeEach(async () => {
  h.answer = ({ url }) => ({
    status: 200,
    body: url.pathname.endsWith("/user") ? { id: USER, email: "a@example.com" } : {},
  });
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const jwt = ['{"alg":"none"}', JSON.stringify({ sub: USER, exp: expires }), "x"]
    .map((part) => btoa(part).replace(/=+$/, ""))
    .join(".");
  await supabase().auth.setSession({ access_token: jwt, refresh_token: "r" });
  h.requests.length = 0;
});

describe("SupabaseConnectedAppStore.request", () => {
  it("reads the company and who is asking, and leaves out the name the app gave itself", async () => {
    named([{ company_id: COMPANY }], {
      status: 200,
      body: {
        authorization_id: ID,
        redirect_uri: BACK,
        client: { id: "client-1", name: "Totally Claude", uri: "", logo_uri: "" },
        user: { id: USER, email: "a@example.com" },
        scope: "openid",
      },
    });
    expect(await store.request(ID)).toEqual({ redirectUri: BACK, companyId: COMPANY });
    expect(calls()).toEqual([WHICH, OPEN]);
    expect(h.requests[0].body).toEqual({ p_authorization_id: ID });
  });

  it("has only an address for a request this person already approved", async () => {
    named([{ company_id: COMPANY }], { status: 200, body: { redirect_url: `${BACK}?code=1` } });
    expect(await store.request(ID)).toEqual({ redirectUrl: `${BACK}?code=1` });
  });

  // Opening a request can approve it, so these never reach the OAuth server.
  it("is null, unopened, when it names no company of theirs", async () => {
    named([{ company_id: null }]);
    expect(await store.request(ID)).toBeNull();
    expect(calls()).toEqual([WHICH]);
  });

  it("rejects, unopened, when there is no such request for them", async () => {
    named([]);
    await expect(store.request(ID)).rejects.toThrow("That request isn't open.");
    expect(calls()).toEqual([WHICH]);
  });

  it("rejects, unopened, when the database can't say which company", async () => {
    h.answer = () => ({ status: 500, body: { code: "XX000", message: "down" } });
    await expect(store.request(ID)).rejects.toMatchObject({ code: "XX000" });
    expect(calls()).toEqual([WHICH]);
  });

  it("rejects when Supabase no longer holds it", async () => {
    named([{ company_id: COMPANY }], { status: 404, body: { msg: "authorization not found" } });
    await expect(store.request(ID)).rejects.toThrow("authorization not found");
  });
});

describe("SupabaseConnectedAppStore.approve", () => {
  const consent = `POST /auth/v1/oauth/authorizations/${ID}/consent`;
  const connection = "POST /rest/v1/rpc/approve_connected_app";

  it("stores the connection, then approves", async () => {
    h.answer = ({ url }) =>
      url.pathname.endsWith("/consent")
        ? { status: 200, body: { redirect_url: `${BACK}?code=2` } }
        : { status: 204 };
    expect(await store.approve(ID)).toBe(`${BACK}?code=2`);
    expect(calls()).toEqual([connection, consent]);
    // The request says which app and which company, so nothing else is sent.
    expect(h.requests.map((r) => r.body)).toEqual([
      { p_authorization_id: ID },
      { action: "approve" },
    ]);
  });

  it("approves nothing when the database refuses the connection", async () => {
    h.answer = () => ({ status: 403, body: { code: "42501", message: "can't be approved" } });
    await expect(store.approve(ID)).rejects.toMatchObject({ code: "42501" });
    expect(calls()).toEqual([connection]);
  });
});

describe("SupabaseConnectedAppStore.decline", () => {
  it("says no, and has the address that tells the app", async () => {
    h.answer = () => ({ status: 200, body: { redirect_url: `${BACK}?error=access_denied` } });
    expect(await store.decline(ID)).toBe(`${BACK}?error=access_denied`);
    expect(calls()).toEqual([`POST /auth/v1/oauth/authorizations/${ID}/consent`]);
    expect(h.requests[0].body).toEqual({ action: "deny" });
  });
});

describe("an id that isn't one", () => {
  // From the address bar, and supabase-js puts it in a path as it is.
  it.each(["", "..", "../../user", "a/consent", "a?b=c", "a#b", "a%2Fb", "a b"])(
    "calls nothing: %j",
    async (id) => {
      await expect(store.request(id)).rejects.toThrow();
      await expect(store.decline(id)).rejects.toThrow();
      await expect(store.approve(id)).rejects.toThrow();
      expect(calls()).toEqual([]);
    },
  );
});

describe("LocalConnectedAppStore", () => {
  it("says what connecting needs, on every call", async () => {
    const local = new LocalConnectedAppStore();
    const says = "Connecting Claude needs the Supabase backend.";
    await expect(local.request()).rejects.toThrow(says);
    await expect(local.approve()).rejects.toThrow(says);
    await expect(local.decline()).rejects.toThrow(says);
  });
});
