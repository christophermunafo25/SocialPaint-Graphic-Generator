import { describe, expect, it } from "vitest";
import { isConnectedApp } from "./connectedApp.ts";

const encode = (payload: unknown) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(payload))))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const request = (token?: string) =>
  new Request("https://x.test", { headers: token ? { Authorization: `Bearer ${token}` } : {} });

describe("isConnectedApp", () => {
  it("is true for a token the OAuth server gave an app", () => {
    expect(isConnectedApp(request(`h.${encode({ sub: "u1", client_id: "app1" })}.s`))).toBe(true);
  });

  it("is false for a person's own session, whatever is in their name", () => {
    const payload = { sub: "u1", user_metadata: { name: "Zoë Müller 李" } };
    expect(isConnectedApp(request(`h.${encode(payload)}.s`))).toBe(false);
  });

  it("fails closed when there is no token, or one it can't read", () => {
    expect(isConnectedApp(request())).toBe(true);
    expect(isConnectedApp(request("a.b.c"))).toBe(true);
  });
});
