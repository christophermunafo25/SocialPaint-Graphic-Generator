import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The server half of the rule in migration 0057, read from the source: a
// function that forgets it still compiles, and still works for people.

const DIR = "supabase/functions";
/** No one signs in to these: a link's token or Stripe's signature is the key. */
const NO_SIGN_IN = ["billing-webhook", "public-link-event", "public-template"];

const files = readdirSync(DIR, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
  .map((file) => ({ file, code: readFileSync(`${DIR}/${file}`, "utf8") }));
const functions = files.filter(({ file }) => file.endsWith("/index.ts"));
const named = (list: typeof files) => list.map(({ file }) => file);

describe("server functions and connected apps", () => {
  it("wherever a person's token is checked, an app's is refused", () => {
    const checks = files.filter(({ code }) => /\.auth\.(getUser|getClaims)\(/.test(code));
    expect(named(checks)).toContain("_shared/figma.ts");
    expect(named(checks.filter(({ code }) => !code.includes("isConnectedApp(req)")))).toEqual([]);
  });

  it("every function refuses one, except mcp and those no one signs in to", () => {
    const open = functions.filter(({ code }) => !/requireRole\(|isConnectedApp\(req\)/.test(code));
    expect(named(open).sort()).toEqual([...NO_SIGN_IN, "mcp"].map((f) => `${f}/index.ts`).sort());
  });

  it("mcp runs as the person, with no full rights and nothing that writes", () => {
    const mcp = functions.find(({ file }) => file === "mcp/index.ts")!.code;
    expect(mcp).toContain('withSupabase({ auth: "user" })');
    expect(mcp).not.toMatch(/SERVICE_ROLE|supabaseAdmin|createClient/);
    expect(mcp).not.toMatch(/\.(insert|update|upsert|delete|rpc|upload|remove|move|copy)\(/);
  });
});
