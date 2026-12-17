import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useOnboardingServices } from "./services";

// enter() is where a first workspace opens. Onboarding wrote the person's
// name and role straight to the store, and the shared profile loaded before
// it began, so enter() has to reload it before the app shows the sidebar.

const order: string[] = [];
const step = (name: string) => vi.fn(async () => void order.push(name));

const auth = {
  user: { id: "u1", email: "cj@acme.com" },
  refresh: step("memberships"),
  setCompany: step("company"),
  setRole: vi.fn(),
};
const brand = { refresh: step("brand") };
const profile = { retry: vi.fn(() => void order.push("profile")) };
const router = { navigate: vi.fn(() => void order.push("navigate")) };

vi.mock("@/lib/auth/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("@/lib/brand/BrandContext", () => ({ useBrand: () => brand }));
vi.mock("@/lib/account/ProfileContext", () => ({ useProfile: () => profile }));
vi.mock("../../router", () => ({ useRouter: () => router }));

describe("useOnboardingServices", () => {
  it("reloads the profile when it opens the new workspace", async () => {
    const { result } = renderHook(() => useOnboardingServices());
    await result.current.enter("c1", { name: "portal" });
    expect(auth.setCompany).toHaveBeenCalledWith("c1");
    expect(order).toEqual(["memberships", "company", "brand", "profile", "navigate"]);
  });
});
