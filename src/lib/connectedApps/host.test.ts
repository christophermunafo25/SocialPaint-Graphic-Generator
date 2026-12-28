import { describe, expect, it } from "vitest";
import { askingApp } from "./host";

describe("askingApp", () => {
  it.each([
    "https://claude.ai/api/mcp/auth_callback",
    "https://claude.com/api/mcp/auth_callback",
    "https://claude.ai:443/callback?code=abc&state=xyz",
    "https://CLAUDE.AI/callback",
  ])("knows Claude: %s", (address) => {
    expect(askingApp(address)).toEqual({ kind: "claude" });
  });

  it.each([
    "http://localhost:53682/callback",
    "http://localhost/callback",
    "http://127.0.0.1:8080/callback",
  ])("knows an app on this computer: %s", (address) => {
    expect(askingApp(address)).toEqual({ kind: "local" });
  });

  it.each([
    // The whole host has to match.
    ["https://claude.ai.example.com/callback", "claude.ai.example.com"],
    ["https://notclaude.ai/callback", "notclaude.ai"],
    ["https://evil.claude.ai/callback", "evil.claude.ai"],
    ["https://claude.ai./callback", "claude.ai."],
    ["http://localhost.example.com/callback", "localhost.example.com"],
    ["http://127.0.0.1.example.com/callback", "127.0.0.1.example.com"],
    // Claude's name in any other part of the address.
    ["https://claude.ai@example.com/callback", "example.com"],
    ["https://example.com/https://claude.ai/callback", "example.com"],
    ["https://example.com\\@claude.ai/callback", "example.com"],
    ["https://example.com?next=https://claude.ai", "example.com"],
    // A letter that only looks right.
    ["https://cl\u{430}ude.ai/callback", "xn--clude-5ve.ai"],
    // The right host the wrong way.
    ["http://claude.ai/callback", "claude.ai"],
    ["https://claude.ai:8443/callback", "claude.ai:8443"],
    ["https://localhost:3000/callback", "localhost:3000"],
    ["http://[::1]:3000/callback", "[::1]:3000"],
    ["claude://claude.ai/callback", "claude.ai"],
  ])("refuses %s", (address, host) => {
    expect(askingApp(address)).toEqual({ kind: "refused", host });
  });

  it.each(["", "claude.ai", "cursor:callback", "javascript:alert(1)", "data:text/html,hi"])(
    "refuses an address with no host: %s",
    (address) => {
      expect(askingApp(address)).toEqual({ kind: "refused", host: "" });
    },
  );
});
