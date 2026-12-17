import { describe, expect, it } from "vitest";
import { nextSession } from "./sessionChurn";

const session = (id: string, email: string) => ({ user: { id, email }, token: Math.random() });

describe("nextSession", () => {
  it("keeps the previous session when the same person refreshes", () => {
    const prev = session("u1", "a@x.com");
    expect(nextSession(prev, session("u1", "a@x.com"))).toBe(prev);
  });

  it("takes the new session once a confirmed email change arrives", () => {
    const next = session("u1", "b@x.com");
    expect(nextSession(session("u1", "a@x.com"), next)).toBe(next);
  });

  it("takes the new session for a different person", () => {
    const next = session("u2", "a@x.com");
    expect(nextSession(session("u1", "a@x.com"), next)).toBe(next);
  });

  it("follows a sign in and a sign out", () => {
    const first = session("u1", "a@x.com");
    expect(nextSession(null, first)).toBe(first);
    expect(nextSession(first, null)).toBeNull();
  });
});
