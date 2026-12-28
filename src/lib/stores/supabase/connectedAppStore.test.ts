import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ConnectedAppRequest } from "../interfaces";
import { LocalConnectedAppStore } from "../local/localStores";
import { SupabaseConnectedAppStore } from "./connectedAppStore";
import { supabase } from "./client";

// The approval page's calls against stand-ins for Supabase's OAuth server
// and PostgREST: the real supabase-js client with a fetch that records each
// request and answers from the test. What the grant's policies allow is
// proved against Postgres in supabase/verify/97_connected_apps.sql.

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
const CLIENT = "c1a0de00-0000-4000-8000-000000000001";
const BACK = "https://claude.ai/api/mcp/auth_callback";
const REQUEST: ConnectedAppRequest = {
  authorizationId: ID,
  clientId: CLIENT,
  redirectUri: BACK,
  userId: USER,
};

const store = new SupabaseConnectedAppStore();
const calls = () => h.requests.map((r) => `${r.method} ${r.url.pathname}${r.url.search}`);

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
  it("reads who is asking, and leaves out the name the app gave itself", async () => {
    h.answer = () => ({
      status: 200,
      body: {
        authorization_id: ID,
        redirect_uri: BACK,
        client: { id: CLIENT, name: "Totally Claude", uri: "", logo_uri: "" },
        user: { id: USER, email: "a@example.com" },
        scope: "openid",
      },
    });
    expect(await store.request(ID)).toEqual(REQUEST);
    expect(calls()).toEqual([`GET /auth/v1/oauth/authorizations/${ID}`]);
  });

  it("has only an address for a request this person already approved", async () => {
    h.answer = () => ({ status: 200, body: { redirect_url: `${BACK}?code=1` } });
    expect(await store.request(ID)).toEqual({ redirectUrl: `${BACK}?code=1` });
  });

  it("rejects when Supabase no longer holds it", async () => {
    h.answer = () => ({ status: 404, body: { msg: "authorization not found" } });
    await expect(store.request(ID)).rejects.toThrow("authorization not found");
  });
});

describe("SupabaseConnectedAppStore.approve", () => {
  const consent = `POST /auth/v1/oauth/authorizations/${ID}/consent`;
  const grant = "POST /rest/v1/connected_app_grants?on_conflict=user_id%2Cclient_id";

  it("stores the company, then approves", async () => {
    h.answer = ({ url }) =>
      url.pathname.endsWith("/consent")
        ? { status: 200, body: { redirect_url: `${BACK}?code=2` } }
        : { status: 201 };
    expect(await store.approve(REQUEST, "c1")).toBe(`${BACK}?code=2`);
    expect(calls()).toEqual([grant, consent]);
    expect(h.requests.map((r) => r.body)).toEqual([
      { user_id: USER, client_id: CLIENT, company_id: "c1" },
      { action: "approve" },
    ]);
  });

  it("approves nothing when the company can't be stored", async () => {
    h.answer = () => ({ status: 403, body: { code: "42501", message: "row-level security" } });
    await expect(store.approve(REQUEST, "c1")).rejects.toMatchObject({ code: "42501" });
    expect(calls()).toEqual([grant]);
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
      await expect(store.approve({ ...REQUEST, authorizationId: id }, "c1")).rejects.toThrow();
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
