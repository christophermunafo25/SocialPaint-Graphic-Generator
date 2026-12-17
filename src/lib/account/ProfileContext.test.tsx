import { act, render, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthState } from "@/lib/auth/AuthContext";
import type { AccountProfile } from "@/lib/stores/interfaces";
import type { Company } from "@/lib/types";
import { ProfileProvider, useIdentity, useProfile } from "./ProfileContext";

const account = vi.hoisted(() => ({
  getProfile: vi.fn(async (): Promise<AccountProfile> => ({
    name: "Jordan Lee",
    jobRole: "design",
    avatar: null,
  })),
  setDisplayName: vi.fn(async () => undefined),
  setJobRole: vi.fn(async () => undefined),
  setAvatar: vi.fn(async () => "avatars/u1/2-new.jpg"),
  removeAvatar: vi.fn(async () => undefined),
}));
vi.mock("@/lib/stores", () => ({ stores: { account } }));

function Shell() {
  const { name, initials, avatar } = useIdentity();
  return (
    <p>
      {name} / {initials} / {avatar ?? "initials"}
    </p>
  );
}

let profile: ReturnType<typeof useProfile> | null = null;
function Grab() {
  profile = useProfile();
  return null;
}

function renderWith(auth: Partial<AuthState>) {
  const value = {
    company: { id: "c1", name: "Acme Health" } as Company,
    isDevAuth: false,
    backend: "supabase",
    ...auth,
  } as unknown as AuthState;
  render(
    <AuthContext.Provider value={value}>
      <ProfileProvider>
        <Grab />
        <Shell />
      </ProfileProvider>
    </AuthContext.Provider>,
  );
}

describe("ProfileProvider", () => {
  it("shows the saved name, and every reader sees an edit at once", async () => {
    renderWith({ user: { id: "u1", email: "cj@acme.com" } });
    expect(await screen.findByText("Jordan Lee / JL / initials")).toBeTruthy();
    expect(account.getProfile).toHaveBeenCalledWith("u1");

    await act(() => profile!.setName("CJ Munafo"));
    expect(account.setDisplayName).toHaveBeenCalledWith("u1", "CJ Munafo");
    expect(screen.getByText("CJ Munafo / CM / initials")).toBeTruthy();

    await act(() => profile!.setAvatar(new Blob(["x"])));
    expect(screen.getByText("CJ Munafo / CM / avatars/u1/2-new.jpg")).toBeTruthy();
    await act(() => profile!.removeAvatar());
    expect(screen.getByText("CJ Munafo / CM / initials")).toBeTruthy();
  });

  it("names a person from their email while the profile loads or when it fails", async () => {
    account.getProfile.mockRejectedValueOnce(new Error("offline"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderWith({ user: { id: "u1", email: "cj.munafo@acme.com" } });
    expect(screen.getByText("Cj Munafo / CJ / initials")).toBeTruthy();
    await act(async () => {});
    expect(profile!.status).toBe("error");
    expect(screen.getByText("Cj Munafo / CJ / initials")).toBeTruthy();
  });

  it("gives the dev backend's dev user a profile, named for the workspace until set", async () => {
    account.getProfile.mockResolvedValueOnce({ name: null, jobRole: null, avatar: null });
    renderWith({ user: null, isDevAuth: true, backend: "local" });
    await act(async () => {});
    expect(account.getProfile).toHaveBeenLastCalledWith("local-dev-user");
    expect(screen.getByText("Acme Health / AH / initials")).toBeTruthy();
  });

  it("reads as nobody signed in without a user", () => {
    renderWith({ user: null });
    expect(profile!.userId).toBeNull();
    expect(profile!.status).toBe("idle");
  });
});
