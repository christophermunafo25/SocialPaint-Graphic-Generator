import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { BrandKit } from "@/lib/types";
import { BrandDetailHeader } from "./BrandDetailHeader";
import { useBrandDraft } from "./kitPlumbing";

const KIT = {
  id: "kit-1",
  companyId: "co-1",
  colors: [],
  typeStyles: [],
  guidelines: [],
} as unknown as BrandKit;

const { upsert, refresh } = vi.hoisted(() => ({ upsert: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/auth/AuthContext", () => ({ useAuth: () => ({ company: { id: "co-1" } }) }));
vi.mock("@/lib/brand/BrandContext", () => ({
  useBrand: () => ({ kit: KIT, assets: [], refresh }),
}));
vi.mock("@/lib/stores", () => ({ stores: { brandKits: { upsert } } }));
vi.mock("../../../router", () => ({
  routeToUrl: () => "/brand-studio",
  useRouter: () => ({ navigate: () => {} }),
}));

/** A detail page as BrandStudio wires it: the header over a live draft, two
 * edits to make, and a failure from outside the kit's autosave. */
function Studio() {
  const brand = useBrandDraft();
  return (
    <>
      <BrandDetailHeader title="Colors" brand={brand} />
      <button type="button" onClick={() => brand.commit({ allowOffPalette: false })}>
        Lock the palette
      </button>
      <button type="button" onClick={() => brand.commit({ allowStyleOverride: true })}>
        Allow overrides
      </button>
      <button type="button" onClick={() => brand.setError("Couldn't copy the link.")}>
        Copy link
      </button>
    </>
  );
}

const status = () => screen.getByRole("status").textContent;
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

/** Runs the autosave the last edit scheduled, and lets its write settle. */
const autosave = () =>
  act(async () => {
    await vi.runOnlyPendingTimersAsync();
  });

describe("BrandDetailHeader save status", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    upsert.mockReset().mockResolvedValue(undefined);
    refresh.mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => vi.useRealTimers());

  it("says Not saved once a write fails, until a later write lands", async () => {
    render(<Studio />);
    expect(status()).toBe("All changes saved");

    upsert.mockRejectedValueOnce(new Error("Dev stall: brandKits.upsert"));
    press("Lock the palette");
    await autosave();
    expect(status()).toBe("Not saved");

    // A second edit waits on its own write, so nothing is stored yet.
    let land = () => {};
    upsert.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          land = () => resolve();
        }),
    );
    press("Allow overrides");
    expect(status()).toBe("Not saved");
    await autosave();
    expect(status()).toBe("Saving…");

    await act(async () => {
      land();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(status()).toMatch(/^Saved \d/);
    // Every write carries the whole draft, so the failed edit landed too.
    expect(upsert).toHaveBeenLastCalledWith(
      "co-1",
      expect.objectContaining({ allowOffPalette: false, allowStyleOverride: true }),
    );
  });

  it("counts a write that landed as saved when only the refresh after it fails", async () => {
    render(<Studio />);
    refresh.mockRejectedValueOnce(new Error("Failed to fetch"));
    press("Lock the palette");
    await autosave();
    expect(status()).toMatch(/^Saved \d/);
  });

  it("says Unsaved changes while an edit waits, and keeps Undo off while saving", async () => {
    render(<Studio />);
    press("Lock the palette");
    expect(status()).toBe("Unsaved changes");
    upsert.mockImplementationOnce(() => new Promise<void>(() => {}));
    await autosave();
    expect(status()).toBe("Saving…");
    expect((screen.getByRole("button", { name: "Undo" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("offers Retry once a save fails, and Retry writes the draft again", async () => {
    render(<Studio />);
    upsert.mockRejectedValueOnce(new Error("Dev stall: brandKits.upsert"));
    press("Lock the palette");
    await autosave();
    expect(status()).toBe("Not saved");
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
    await act(async () => {
      press("Retry");
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(upsert).toHaveBeenCalledTimes(2);
    expect(status()).toMatch(/^Saved \d/);
  });

  it("leaves the status alone for a failure outside the kit's autosave", () => {
    render(<Studio />);
    press("Copy link");
    expect(status()).toBe("All changes saved");
  });
});
