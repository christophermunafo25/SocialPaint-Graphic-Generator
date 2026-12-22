import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SupabaseAccountStore } from "./accountStore";
import { supabase } from "./client";

// The Supabase AccountStore against stand-ins for PostgREST, Storage and
// Auth: the real supabase-js client with a fetch that records each request
// and answers from the test. The policies behind it are proved against
// Postgres in supabase/verify/95_profile.sql.

const h = vi.hoisted(() => ({
  requests: [] as Array<{ method: string; url: URL; body: unknown }>,
  answer: (() => ({ status: 200, body: [] })) as (req: { method: string; url: URL }) => {
    status: number;
    body: unknown;
  },
}));

vi.mock("./client", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  const client = createClient("https://qa.supabase.co", "anon-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(String(input));
        const method = init?.method ?? "GET";
        const headers = new Headers(init?.headers);
        const body = typeof init?.body === "string" ? JSON.parse(init.body) : init?.body;
        h.requests.push({ method, url, body });
        let { status, body: data } = h.answer({ method, url });
        if ((headers.get("Accept") ?? "").includes("vnd.pgrst.object") && Array.isArray(data)) {
          data = data[0] ?? null;
        }
        return new Response(JSON.stringify(data), {
          status,
          headers: { "content-type": "application/json" },
        });
      },
    },
  });
  return {
    supabase: () => client,
    isSupabaseConfigured: true,
    BUCKETS: {
      brandAssets: "brand-assets",
      templateBackgrounds: "template-backgrounds",
      avatars: "avatars",
    },
  };
});

const USER = "aa950000-0000-4000-8000-00000000000a";
const OLD = `avatars/${USER}/1-old.jpg`;

const session = {
  access_token: "t",
  refresh_token: "r",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: {
    id: USER,
    aud: "authenticated",
    email: "a@example.com",
    app_metadata: {},
    user_metadata: {},
  },
};

const calls = () => h.requests.map((r) => `${r.method} ${r.url.pathname}`);

beforeEach(() => {
  h.requests.length = 0;
  h.answer = () => ({ status: 200, body: [] });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Storage and PostgREST answers for setAvatar, with one step failing. */
const avatarAnswers =
  (fail: "upload" | "row" | null) =>
  ({ method, url }: { method: string; url: URL }) => {
    if (method === "GET" && url.pathname === "/rest/v1/users") {
      return { status: 200, body: [{ name: null, job_role: null, avatar_path: OLD }] };
    }
    if (method === "POST" && url.pathname.startsWith("/storage/v1/object/avatars/")) {
      return fail === "upload"
        ? { status: 400, body: { statusCode: "403", error: "Unauthorized", message: "refused" } }
        : { status: 200, body: { Key: "x" } };
    }
    if (method === "PATCH") {
      return fail === "row"
        ? { status: 400, body: { code: "23514", message: "check violation" } }
        : { status: 200, body: [] };
    }
    return { status: 200, body: [] };
  };

describe("SupabaseAccountStore", () => {
  it("reads the name, role and photo from the person's own row", async () => {
    h.answer = () => ({
      status: 200,
      body: [{ name: "Jordan Lee", job_role: "design", avatar_path: OLD }],
    });
    const profile = await new SupabaseAccountStore().getProfile(USER);
    expect(profile).toEqual({ name: "Jordan Lee", jobRole: "design", avatar: OLD });
    const req = h.requests[0];
    expect(req.url.pathname).toBe("/rest/v1/users");
    expect(req.url.searchParams.get("select")).toBe("name,job_role,avatar_path");
    expect(req.url.searchParams.get("id")).toBe(`eq.${USER}`);
  });

  it("uploads a new photo under the person's folder, points the row at it, then deletes the old one", async () => {
    h.answer = ({ method, url }) => {
      if (method === "GET" && url.pathname === "/rest/v1/users") {
        return { status: 200, body: [{ name: null, job_role: null, avatar_path: OLD }] };
      }
      if (url.pathname.startsWith("/storage/v1/object/avatars/")) {
        return { status: 200, body: { Key: "x" } };
      }
      return { status: 200, body: [] };
    };
    const ref = await new SupabaseAccountStore().setAvatar(
      USER,
      new Blob(["jpeg"], { type: "image/jpeg" }),
    );
    expect(ref).toMatch(new RegExp(`^avatars/${USER}/\\d+-[a-z0-9]+\\.jpg$`));
    const upload = h.requests.find((r) => r.url.pathname.startsWith("/storage/v1/object/avatars/"));
    expect(upload?.method).toBe("POST");
    expect(upload?.url.pathname).toBe(`/storage/v1/object/${ref}`);
    const update = h.requests.find((r) => r.method === "PATCH");
    expect(update?.body).toEqual({ avatar_path: ref });
    const remove = h.requests.find((r) => r.method === "DELETE");
    expect(remove?.url.pathname).toBe("/storage/v1/object/avatars");
    expect(remove?.body).toEqual({ prefixes: [`${USER}/1-old.jpg`] });
    expect(calls().indexOf("PATCH /rest/v1/users")).toBeLessThan(
      calls().indexOf("DELETE /storage/v1/object/avatars"),
    );
  });

  it("sends no row update when the upload fails", async () => {
    h.answer = avatarAnswers("upload");
    await expect(
      new SupabaseAccountStore().setAvatar(USER, new Blob(["jpeg"], { type: "image/jpeg" })),
    ).rejects.toBeTruthy();
    expect(calls().filter((c) => !c.startsWith("GET"))).toEqual([
      expect.stringMatching(new RegExp(`^POST /storage/v1/object/avatars/${USER}/`)),
    ]);
  });

  it("deletes the new upload, and keeps the old photo, when the row update fails", async () => {
    h.answer = avatarAnswers("row");
    await expect(
      new SupabaseAccountStore().setAvatar(USER, new Blob(["jpeg"], { type: "image/jpeg" })),
    ).rejects.toMatchObject({ code: "23514" });
    const uploaded = h.requests
      .find((r) => r.method === "POST")!
      .url.pathname.replace("/storage/v1/object/avatars/", "");
    const deletes = h.requests.filter((r) => r.method === "DELETE");
    expect(deletes.map((r) => r.body)).toEqual([{ prefixes: [uploaded] }]);
  });

  it("stores a cleared name as none", async () => {
    await new SupabaseAccountStore().setDisplayName(USER, "   ");
    expect(h.requests.find((r) => r.method === "PATCH")?.body).toEqual({ name: null });
  });

  it("removes a photo by clearing the row, then deleting the object", async () => {
    h.answer = ({ method }) =>
      method === "GET"
        ? { status: 200, body: [{ name: null, job_role: null, avatar_path: OLD }] }
        : { status: 200, body: [] };
    await new SupabaseAccountStore().removeAvatar(USER);
    expect(h.requests.find((r) => r.method === "PATCH")?.body).toEqual({ avatar_path: null });
    expect(h.requests.find((r) => r.method === "DELETE")?.body).toEqual({
      prefixes: [`${USER}/1-old.jpg`],
    });
  });

  it("checks the current password before it sets a new one", async () => {
    h.answer = ({ url }) =>
      url.pathname === "/auth/v1/token"
        ? { status: 200, body: session }
        : { status: 200, body: session.user };
    await new SupabaseAccountStore().changePassword("a@example.com", "old-secret", "new-secret");
    expect(calls()).toEqual(["POST /auth/v1/token", "PUT /auth/v1/user"]);
    expect(h.requests[0].body).toMatchObject({ email: "a@example.com", password: "old-secret" });
    expect(h.requests[1].body).toMatchObject({ password: "new-secret" });
  });

  it("stops at a wrong current password", async () => {
    h.answer = () => ({
      status: 400,
      body: { error_code: "invalid_credentials", msg: "Invalid login credentials" },
    });
    await expect(
      new SupabaseAccountStore().changePassword("a@example.com", "wrong", "new-secret"),
    ).rejects.toMatchObject({ code: "invalid_credentials" });
    expect(calls()).toEqual(["POST /auth/v1/token"]);
  });

  it("asks for an email change with a link back to Settings, Account", async () => {
    vi.stubGlobal("window", { location: { origin: "https://app.example.com" } });
    h.answer = ({ url }) =>
      url.pathname === "/auth/v1/token"
        ? { status: 200, body: session }
        : { status: 200, body: session.user };
    await supabase().auth.signInWithPassword({ email: "a@example.com", password: "secret" });
    h.requests.length = 0;
    await new SupabaseAccountStore().changeEmail("b@example.com");
    expect(calls()).toEqual(["PUT /auth/v1/user"]);
    expect(h.requests[0].body).toMatchObject({ email: "b@example.com" });
    expect(h.requests[0].url.searchParams.get("redirect_to")).toBe(
      "https://app.example.com/settings/account",
    );
  });
});
