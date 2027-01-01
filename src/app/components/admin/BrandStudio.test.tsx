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

describe("A color's fields", () => {
  const box = (top: number, bottom: number) =>
    ({ top, bottom, left: 0, right: 900, width: 900, height: bottom - top }) as DOMRect;

  /** Opens a new color whose card sits at `card`, in a panel that shows 64 to
   * 632 under its top bar. Says where the fields open, and whether they were
   * there already when the name took the focus. */
  function openAt(card: DOMRect) {
    const spies = [
      vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(327),
      vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
        this: HTMLElement,
      ) {
        if (this.hasAttribute("data-frame-scroll")) return box(64, 632);
        return this.classList.contains("sp-bs-color-cell") ? card : box(0, 0);
      }),
    ];
    const above = () => document.querySelector(".sp-bs-popover")!.hasAttribute("data-above");
    let aboveAtFocus: boolean | null = null;
    const onFocus = (e: FocusEvent) => {
      if ((e.target as Element).closest(".sp-bs-popover")) aboveAtFocus ??= above();
    };
    document.addEventListener("focusin", onFocus);
    try {
      render(<BrandStudio category="colors" />);
      fireEvent.click(screen.getByRole("button", { name: "Add color" }));
      expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Color name" }));
      return { above: above(), aboveAtFocus };
    } finally {
      document.removeEventListener("focusin", onFocus);
      spies.forEach((spy) => spy.mockRestore());
    }
  }

  it("open above the card only where the panel has the room, not the window", () => {
    // 356 from the window's top would do. Under the bar that is 292.
    expect(openAt(box(356, 545))).toEqual({ above: false, aboveAtFocus: false });
  });

  it("are in place before the name takes the focus, so the page doesn't scroll to where they were", () => {
    expect(openAt(box(420, 610))).toEqual({ above: true, aboveAtFocus: true });
  });
});
