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
/** Replaced to switch workspaces. */
let auth = AUTH;

const { upsert } = vi.hoisted(() => ({ upsert: vi.fn() }));
vi.mock("@/lib/auth/AuthContext", () => ({ useAuth: () => auth }));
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

describe("BrandStudio after a failed save", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    upsert.mockReset().mockResolvedValue(undefined);
    auth = AUTH;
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

  it("sends the failed change once more when you leave Brand Studio in the app", async () => {
    const { unmount } = render(<BrandStudio category="colors" />);
    await settle();
    upsert.mockRejectedValueOnce(new Error("Dev stall: brandKits.upsert"));
    fireEvent.click(screen.getByRole("button", { name: "Add color" }));
    await settle();
    expect(upsert).toHaveBeenCalledTimes(1);

    // Moving to another page in the app unmounts the studio.
    unmount();
    expect(upsert).toHaveBeenCalledTimes(2);
    expect(upsert.mock.lastCall?.[0]).toBe("co-1");
    expect(upsert.mock.lastCall?.[1].colors).toHaveLength(1);
  });

  it("writes nothing on the way out right after a workspace switch", async () => {
    const { rerender, unmount } = render(<BrandStudio category="colors" />);
    await settle();
    upsert.mockRejectedValueOnce(new Error("Dev stall: brandKits.upsert"));
    fireEvent.click(screen.getByRole("button", { name: "Add color" }));
    await settle();

    // The switcher moves the workspace at once, and the draft keeps the old
    // kit until the new one loads. A load that fails unmounts the studio.
    auth = { company: { id: "co-2" } };
    rerender(<BrandStudio category="colors" />);
    await settle();
    unmount();
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(upsert).not.toHaveBeenCalledWith("co-2", expect.anything());
  });

  it("writes nothing more on the way out once the last save landed", async () => {
    const { unmount } = render(<BrandStudio category="colors" />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Add color" }));
    await settle();
    expect(upsert).toHaveBeenCalledTimes(1);

    unmount();
    expect(upsert).toHaveBeenCalledTimes(1);
  });
});
