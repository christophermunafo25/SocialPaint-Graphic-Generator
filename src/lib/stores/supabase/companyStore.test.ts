import { beforeEach, describe, expect, it, vi } from "vitest";
import { SupabaseCompanyStore } from "./companyStore";

// The real supabase-js client with a fetch that records each request and
// answers as PostgREST does: the row, with what was written to it.

const h = vi.hoisted(() => ({ requests: [] as Array<{ method: string; body: unknown }> }));

vi.mock("./client", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  const client = createClient("https://qa.supabase.co", "anon-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (_input: RequestInfo | URL, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body));
        h.requests.push({ method: init?.method ?? "GET", body });
        return new Response(JSON.stringify([{ id: "c1", name: "Acme", slug: "acme", ...body }]), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    },
  });
  return { supabase: () => client };
});

beforeEach(() => {
  h.requests.length = 0;
});

describe("SupabaseCompanyStore.update (migration 0057)", () => {
  it.each([true, false])("writes whether connected apps are allowed: %s", async (on) => {
    const saved = await new SupabaseCompanyStore().update("c1", { connectedAppsEnabled: on });
    expect(h.requests).toEqual([{ method: "PATCH", body: { connected_apps_enabled: on } }]);
    expect(saved.connectedAppsEnabled).toBe(on);
  });

  it("leaves the column alone when the patch doesn't name it", async () => {
    await new SupabaseCompanyStore().update("c1", { name: "Acme Health" });
    expect(h.requests).toEqual([{ method: "PATCH", body: { name: "Acme Health" } }]);
  });
});
