import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { BrandKit } from "@/lib/types";
import { BrandStudio } from "./BrandStudio";

const KIT = {
  id: "kit-1",
  companyId: "co-1",
  colors: [],
  typeStyles: [],
  guidelines: [],
} as unknown as BrandKit;

// The same objects on every render, as the real contexts give: a new company
// each time would restart the bindings' template load on every render.
const AUTH = { company: { id: "co-1" } };
const BRAND = { kit: KIT, assets: [], loading: false, refresh: async () => {} };
const ROUTER = { navigate: () => {}, route: { name: "brandStudio", category: "colors" } };

const { upsert } = vi.hoisted(() => ({ upsert: vi.fn() }));
vi.mock("@/lib/auth/AuthContext", () => ({ useAuth: () => AUTH }));
vi.mock("@/lib/brand/BrandContext", () => ({ useBrand: () => BRAND }));
vi.mock("@/lib/stores", () => ({
  stores: { brandKits: { upsert }, templates: { listAll: async () => [] } },
}));
vi.mock("../../router", () => ({
  routeToUrl: () => "/brand-studio/colors",
  useRouter: () => ROUTER,
}));

/** Whether closing the tab now would ask first. */
function closingAsks(): boolean {
  const unload = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(unload);
  return unload.defaultPrevented;
}

/** Runs the timers set so far (the autosave among them), and lets the
 * write they start settle. */
const settle = () =>
  act(async () => {
    await vi.runOnlyPendingTimersAsync();
  });

describe("BrandStudio close-tab warning", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    upsert.mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => vi.useRealTimers());

  it("asks before closing while a failed save holds the last change", async () => {
    render(<BrandStudio category="colors" />);
    await settle();
    expect(closingAsks()).toBe(false);

    upsert.mockRejectedValueOnce(new Error("Dev stall: brandKits.upsert"));
    fireEvent.click(screen.getByRole("button", { name: "Add color" }));
    await settle();
    expect(screen.getByText("Not saved")).toBeTruthy();
    expect(closingAsks()).toBe(true);

    // The next edit's write lands, carrying the added color with it.
    fireEvent.change(screen.getByRole("textbox", { name: "Color name" }), {
      target: { value: "Sea glass" },
    });
    await settle();
    expect(upsert).toHaveBeenLastCalledWith(
      "co-1",
      expect.objectContaining({ colors: [expect.objectContaining({ name: "Sea glass" })] }),
    );
    expect(closingAsks()).toBe(false);
  });
});
