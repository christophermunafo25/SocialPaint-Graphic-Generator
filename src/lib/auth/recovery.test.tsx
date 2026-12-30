import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Who the gate holds for a password after an invite link. The module reads
// the address as it loads, so each test loads it fresh.
const session = (access_token: string, id = "pat") => ({ access_token, user: { id } });

async function open(hash: string) {
  vi.resetModules();
  window.location.hash = hash;
  return import("./recovery");
}

// Node's own localStorage global shadows the DOM's here.
beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.location.hash = "";
});

const INVITE = "#access_token=t1&expires_in=3600&refresh_token=r&token_type=bearer&type=invite";

describe("an invite link", () => {
  it("holds the account it signed in until a password is saved", async () => {
    const m = await open(INVITE);
    const { result } = renderHook(() => m.useNeedsPassword("pat"));
    expect(result.current).toBe(false);
    act(() => m.noteInvite(session("t1")));
    expect(result.current).toBe(true);
    act(() => m.endRecovery());
    expect(result.current).toBe(false);
    // supabase-js repeats its events; the saved password still stands.
    act(() => m.noteInvite(session("t1")));
    expect(result.current).toBe(false);
  });

  it("still asks after the tab is closed, for that account only", async () => {
    (await open(INVITE)).noteInvite(session("t1"));
    const later = await open("");
    expect(renderHook(() => later.useNeedsPassword("pat")).result.current).toBe(true);
    expect(renderHook(() => later.useNeedsPassword("sam")).result.current).toBe(false);
    expect(renderHook(() => later.useNeedsPassword(null)).result.current).toBe(false);
  });

  it("asks nothing of someone already signed in when the link is dead", async () => {
    const m = await open(INVITE);
    m.noteInvite(null);
    m.noteInvite(session("their own"));
    expect(renderHook(() => m.useNeedsPassword("pat")).result.current).toBe(false);
  });

  it("follows another tab taking the invite, then saving the password", async () => {
    const m = await open("");
    const { result } = renderHook(() => m.useNeedsPassword("pat"));
    const key = "sp-invite-needs-password";
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key, newValue: "pat" })));
    expect(result.current).toBe(true);
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key, newValue: null })));
    expect(result.current).toBe(false);
  });

  it.each([
    ["a sign-up", "#access_token=t1&type=signup"],
    ["a reset", "#access_token=t1&type=recovery"],
    ["an expired link", "#error=access_denied&error_code=otp_expired"],
    ["no link", ""],
  ])("is not %s", async (_, hash) => {
    const m = await open(hash);
    m.noteInvite(session("t1"));
    expect(renderHook(() => m.useNeedsPassword("pat")).result.current).toBe(false);
  });
});
