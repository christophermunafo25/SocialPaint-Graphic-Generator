import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// mcp over HTTP, as Claude calls it. The code and its packages are the real
// ones; only the database behind them is a stand-in. What the database lets a
// connected app read is supabase/verify/97_connected_apps.sql.

const PROJECT = "https://qa.supabase.co";
const CODE = "0123456789abcdef0123456789abcdef";
const ADDRESS = `${PROJECT}/functions/v1/mcp/${CODE}`;
const ACME = "aaaaaaaa-0000-4000-8000-000000000001";
const TOOLS = ["get_brand", "list_templates"];

let mcp: { fetch(req: Request): Response | Promise<Response> };
/** A signed-in person's token, from an app they approved. */
let token = "";
/** Every read that reached the database, and the companies it answers with. */
let reads: URL[] = [];
let companies: object[] = [];

beforeAll(async () => {
  const algorithm = { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" };
  const keys = await crypto.subtle.generateKey(algorithm, true, ["sign", "verify"]);
  const jwk = { ...(await crypto.subtle.exportKey("jwk", keys.publicKey)), kid: "k", alg: "ES256" };
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const exp = Math.floor(Date.now() / 1000) + 600;
  const body = `${part({ alg: "ES256", typ: "JWT", kid: "k" })}.${part({
    sub: "person",
    role: "authenticated",
    client_id: "app",
    exp,
  })}`;
  const signed = await crypto.subtle.sign(
    algorithm,
    keys.privateKey,
    new TextEncoder().encode(body),
  );
  token = `${body}.${Buffer.from(signed).toString("base64url")}`;

  const env: Record<string, string> = {
    SUPABASE_URL: PROJECT,
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    SUPABASE_JWKS: JSON.stringify({ keys: [jwk] }),
  };
  vi.stubGlobal("Deno", { env: { get: (name: string) => env[name] } });
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url = new URL(input instanceof Request ? input.url : input);
    reads.push(url);
    return Response.json(url.pathname === "/rest/v1/companies" ? companies : []);
  });
  mcp = (await import("../mcp/index.ts")).default;
});

beforeEach(() => {
  reads = [];
  companies = [];
});

/** Calls a tool at a path, as the gateway hands it over. */
async function call(path: string, { tool = "get_brand", signedIn = true } = {}) {
  const res = await mcp.fetch(
    new Request(`http://edge${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        ...(signedIn && { authorization: `Bearer ${token}` }),
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: tool, arguments: {} },
      }),
    }),
  );
  return { status: res.status, asks: res.headers.get("www-authenticate"), said: await res.text() };
}

describe("mcp at a company's address", () => {
  it("asks for a sign-in in that address's own name", async () => {
    const { status, asks } = await call(`/mcp/${CODE}`, { signedIn: false });
    expect(status).toBe(401);
    expect(asks).toContain(`resource_metadata="${ADDRESS}/oauth-protected-resource"`);
    const about = await mcp.fetch(new Request(`http://edge/mcp/${CODE}/oauth-protected-resource`));
    expect((await about.json()).resource).toBe(ADDRESS);
  });

  it.each(TOOLS)("%s reads the company there, and nobody else's rows", async (tool) => {
    companies = [{ id: ACME, name: "Acme", website: null }];
    const { status, said } = await call(`/mcp/${CODE}`, { tool });
    expect(status).toBe(200);
    expect(said).not.toContain("isError");
    const [first, ...rest] = reads;
    expect(first.pathname).toBe("/rest/v1/companies");
    expect(first.searchParams.get("connector_code")).toBe(`eq.${CODE}`);
    expect(rest.length).toBeGreaterThan(0);
    for (const read of rest) expect(read.searchParams.get("company_id")).toBe(`eq.${ACME}`);
  });

  it.each(TOOLS)("%s reads nothing more when it gets no company", async (tool) => {
    const { said } = await call(`/mcp/${CODE}`, { tool });
    expect(said).toContain("SocialPaint isn't connected to a company.");
    expect(reads).toHaveLength(1);
  });
});

describe("mcp anywhere else", () => {
  it.each([
    "/mcp",
    "/mcp/",
    `/mcp/${CODE}/more`,
    `/mcp/${CODE.slice(1)}`,
    `/mcp/${CODE.toUpperCase()}`,
    "/mcp/oauth-protected-resource",
  ])("answers 404 at %s, signed in or not", async (path) => {
    for (const signedIn of [true, false]) {
      const { status, asks, said } = await call(path, { signedIn });
      expect([status, asks]).toEqual([404, null]);
      expect(said).toContain("This isn't a company's address.");
    }
    expect(reads).toEqual([]);
  });
});
