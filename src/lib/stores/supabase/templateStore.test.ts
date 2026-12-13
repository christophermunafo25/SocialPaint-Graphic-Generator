import { beforeEach, describe, expect, it, vi } from "vitest";
import { SupabaseTemplateStore } from "./templateStore";

// The Supabase TemplateStore's get against a stand-in PostgREST: the real
// supabase-js client, with a fetch that answers as the test says. What is
// pinned here is how get reads a refusal.

const h = vi.hoisted(() => ({
  answer: { status: 200, body: null as unknown },
}));

vi.mock("./client", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  const client = createClient("https://qa.supabase.co", "anon-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async () =>
        new Response(JSON.stringify(h.answer.body), {
          status: h.answer.status,
          headers: { "content-type": "application/json" },
        }),
    },
  });
  return { supabase: () => client, isSupabaseConfigured: true, BUCKETS: {} };
});

const store = new SupabaseTemplateStore();

beforeEach(() => {
  h.answer = { status: 200, body: null };
});

describe("SupabaseTemplateStore.get", () => {
  it("reads a malformed id as no template, not a failure", async () => {
    h.answer = {
      status: 400,
      body: {
        code: "22P02",
        details: null,
        hint: null,
        message: 'invalid input syntax for type uuid: "abc"',
      },
    };
    await expect(store.get("abc")).resolves.toBeNull();
  });

  it("still throws when the request itself fails", async () => {
    h.answer = {
      status: 500,
      body: { code: "XX000", details: null, hint: null, message: "internal error" },
    };
    await expect(store.get("9e300000-0000-4000-8000-000000000001")).rejects.toMatchObject({
      code: "XX000",
    });
  });
});
