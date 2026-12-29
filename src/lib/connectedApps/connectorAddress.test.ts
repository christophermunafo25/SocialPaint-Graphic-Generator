import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { connectorAddress, connectorCode } from "./connectorAddress";

const PROJECT = "https://qa.supabase.co";
const CODE = "0123456789abcdef0123456789abcdef";
const ADDRESS = `${PROJECT}/functions/v1/mcp/${CODE}`;

describe("connectorAddress", () => {
  it("is the project's mcp function, then the company's code", () => {
    expect(connectorAddress(PROJECT, CODE)).toBe(ADDRESS);
    expect(connectorAddress(`${PROJECT}/`, CODE)).toBe(ADDRESS);
  });

  it("is the address the database compares a request with", () => {
    const sql = readFileSync("supabase/migrations/0058_connector_address.sql", "utf8");
    expect(sql).toContain("replace(auth.jwt() ->> 'iss', '/auth/v1', '/functions/v1/mcp/')");
    expect(sql).toContain("check (connector_code ~ '^[0-9a-f]{32}$')");
  });
});

describe("connectorCode", () => {
  it.each([
    ADDRESS,
    `${ADDRESS}/`,
    `${ADDRESS}/oauth-protected-resource`,
    // As the function gets it, behind Supabase's gateway.
    `http://localhost:9999/mcp/${CODE}`,
    `http://localhost:9999/mcp/${CODE}/oauth-protected-resource`,
  ])("reads it back from %s", (url) => {
    expect(connectorCode(url)).toBe(CODE);
  });

  it.each([
    `${PROJECT}/functions/v1/mcp`,
    `${PROJECT}/functions/v1/mcp/`,
    `${PROJECT}/functions/v1/mcp/oauth-protected-resource`,
    `${PROJECT}/functions/v1/mcp/${CODE.slice(1)}`,
    `${PROJECT}/functions/v1/mcp/${CODE}0`,
    `${PROJECT}/functions/v1/mcp/${CODE.toUpperCase()}`,
    `${PROJECT}/functions/v1/mcp/${CODE}/more`,
    `${PROJECT}/functions/v1/mcp?code=${CODE}`,
    `${PROJECT}/functions/v1/other/${CODE}`,
  ])("finds none in %s", (url) => {
    expect(connectorCode(url)).toBeNull();
  });
});

describe("the edge functions' copy", () => {
  it("is byte-identical", () => {
    const [ours, theirs] = [
      "src/lib/connectedApps/connectorAddress.ts",
      "supabase/functions/_shared/connectorAddress.ts",
    ].map((file) => readFileSync(file));
    expect(theirs.equals(ours)).toBe(true);
  });
});
