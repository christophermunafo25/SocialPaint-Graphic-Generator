import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { BrandKit } from "@/lib/types";
import { BrandStudio } from "./BrandStudio";
import { kitShape } from "./brand/kitPlumbing";

const KIT = {
  id: "kit-1",
  companyId: "co-1",
  colors: [],
  typeStyles: [],
  guidelines: [],
} as unknown as BrandKit;
/** The kit of the workspace a test switches to. */
const OTHER_KIT = {
  id: "kit-2",
  companyId: "co-2",
  colors: [],
  typeStyles: [],
  guidelines: [],
} as unknown as BrandKit;

// The same objects on every render, as the real contexts give: a new company
// each time would restart the bindings' template load on every render.
const AUTH = { company: { id: "co-1" } };
interface BrandMock {
  kit: BrandKit | null;
  kitFor: string | null;
  assets: never[];
  loading: boolean;
  refresh(): Promise<void>;
}
const BRAND: BrandMock = {
  kit: KIT,
  kitFor: "co-1",
  assets: [],
  loading: false,
  refresh: async () => {},
};
const ROUTER = { navigate: () => {}, route: { name: "brandStudio", category: "colors" } };
/** Replaced to switch workspaces, and to load the new one's kit. */
let auth = AUTH;
let brand: BrandMock = BRAND;

const { upsert } = vi.hoisted(() => ({ upsert: vi.fn() }));
vi.mock("@/lib/auth/AuthContext", () => ({ useAuth: () => auth }));
vi.mock("@/lib/brand/BrandContext", () => ({ useBrand: () => brand }));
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
    brand = BRAND;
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

  it("doesn't retry a failed save once the draft holds another workspace's kit", async () => {
    const { rerender, unmount } = render(<BrandStudio category="colors" />);
    await settle();
    upsert.mockRejectedValueOnce(new Error("Dev stall: brandKits.upsert"));
    fireEvent.click(screen.getByRole("button", { name: "Add color" }));
    await settle();

    auth = { company: { id: "co-2" } };
    brand = { ...BRAND, kit: OTHER_KIT, kitFor: "co-2" };
    rerender(<BrandStudio category="colors" />);
    await settle();
    unmount();
    expect(upsert).toHaveBeenCalledTimes(1);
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

describe("BrandStudio's waiting edit across a workspace switch", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    upsert.mockReset().mockResolvedValue(undefined);
    auth = AUTH;
    brand = BRAND;
  });
  afterEach(() => vi.useRealTimers());

  it("still saves it in its own workspace while the new kit loads", async () => {
    const { rerender } = render(<BrandStudio category="colors" />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Add color" }));

    // The switch lands inside the autosave delay.
    auth = { company: { id: "co-2" } };
    rerender(<BrandStudio category="colors" />);
    await settle();
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(upsert.mock.lastCall?.[0]).toBe("co-1");
    expect(upsert.mock.lastCall?.[1].colors).toHaveLength(1);
  });

  it("writes nothing when you leave before the new kit loads", async () => {
    const { rerender, unmount } = render(<BrandStudio category="colors" />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Add color" }));

    auth = { company: { id: "co-2" } };
    rerender(<BrandStudio category="colors" />);
    unmount();
    await settle();
    expect(upsert).not.toHaveBeenCalled();
  });

  it("never writes the new workspace's kit into the old one", async () => {
    const { rerender } = render(<BrandStudio category="colors" />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Add color" }));

    // The new kit loads before the autosave set for the old workspace fires.
    auth = { company: { id: "co-2" } };
    brand = { ...BRAND, kit: OTHER_KIT, kitFor: "co-2" };
    rerender(<BrandStudio category="colors" />);
    await settle();
    expect(upsert).not.toHaveBeenCalled();
    expect(closingAsks()).toBe(false);
  });
});

describe("BrandStudio in a workspace with no kit", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    upsert.mockReset().mockResolvedValue(undefined);
    auth = AUTH;
    brand = BRAND;
  });
  afterEach(() => vi.useRealTimers());

  const WITH_RULE = { ...BRAND, kit: { ...KIT, guidelines: ["Keep it calm"] } as BrandKit };
  const NO_KIT = { ...BRAND, kit: null, kitFor: "co-2" };

  it("starts from the defaults after a switch, and saves there", async () => {
    brand = WITH_RULE;
    const { rerender } = render(<BrandStudio category="colors" />);
    await settle();

    // The new workspace's load lands, with no kit.
    auth = { company: { id: "co-2" } };
    brand = NO_KIT;
    rerender(<BrandStudio category="colors" />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Add color" }));
    await settle();
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(upsert.mock.lastCall?.[0]).toBe("co-2");
    expect(upsert.mock.lastCall?.[1].guidelines).toEqual([]);
    expect(upsert.mock.lastCall?.[1].colors).toHaveLength(kitShape(null).colors.length + 1);
  });

  it("waits for the new workspace's own load before taking the defaults", async () => {
    // A workspace with no kit, then a switch whose load hasn't landed.
    auth = AUTH;
    brand = { ...BRAND, kit: null, kitFor: "co-1" };
    const { rerender, unmount } = render(<BrandStudio category="colors" />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Add color" }));

    auth = { company: { id: "co-2" } };
    rerender(<BrandStudio category="colors" />);
    unmount();
    await settle();
    expect(upsert).not.toHaveBeenCalled();
  });

  it("takes a workspace's own kit back when you return to it", async () => {
    const { rerender } = render(<BrandStudio category="colors" />);
    await settle();
    auth = { company: { id: "co-2" } };
    brand = NO_KIT;
    rerender(<BrandStudio category="colors" />);
    await settle();

    auth = AUTH;
    rerender(<BrandStudio category="colors" />);
    brand = BRAND;
    rerender(<BrandStudio category="colors" />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Add color" }));
    await settle();
    expect(upsert).toHaveBeenCalledTimes(1);
    expect(upsert.mock.lastCall?.[0]).toBe("co-1");
    expect(upsert.mock.lastCall?.[1].colors).toHaveLength(1);
  });
});

describe("BrandStudio's save status across a workspace switch", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    upsert.mockReset().mockResolvedValue(undefined);
    auth = AUTH;
    brand = BRAND;
  });
  afterEach(() => vi.useRealTimers());

  /** The switch to co-2, its kit loaded. */
  const switchToOther = (rerender: (ui: ReactElement) => void) => {
    auth = { company: { id: "co-2" } };
    brand = { ...BRAND, kit: OTHER_KIT, kitFor: "co-2" };
    rerender(<BrandStudio category="colors" />);
  };

  it("doesn't carry a failed save into the next workspace", async () => {
    upsert.mockRejectedValue(new Error("Storage full"));
    const { rerender } = render(<BrandStudio category="colors" />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Add color" }));
    await settle();
    expect(screen.getByText("Not saved")).toBeTruthy();

    switchToOther(rerender);
    await settle();
    expect(screen.queryByText("Not saved")).toBeNull();
    expect(screen.getByText("All changes saved")).toBeTruthy();
    expect(closingAsks()).toBe(false);
  });

  it("doesn't carry the last save's time into the next workspace", async () => {
    const { rerender } = render(<BrandStudio category="colors" />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Add color" }));
    await settle();
    expect(screen.getByText(/^Saved /)).toBeTruthy();

    switchToOther(rerender);
    await settle();
    expect(screen.getByText("All changes saved")).toBeTruthy();
  });

  it("keeps a write that fails after the switch out of the next workspace", async () => {
    let fail: (e: Error) => void = () => {};
    upsert.mockImplementation(() => new Promise((_, reject) => (fail = reject)));
    const { rerender } = render(<BrandStudio category="colors" />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Add color" }));
    await settle();
    expect(upsert).toHaveBeenCalledTimes(1);

    switchToOther(rerender);
    await settle();
    await act(async () => fail(new Error("Storage full")));
    await settle();
    expect(screen.queryByText("Not saved")).toBeNull();
    expect(closingAsks()).toBe(false);
  });

  it("drops the old workspace's undo toast, so its kit can't come back here", async () => {
    brand = { ...BRAND, kit: { ...KIT, guidelines: ["Keep it calm"] } as BrandKit };
    const { rerender } = render(<BrandStudio category="colors" />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Add color" }));
    expect(screen.getByText(/^Added /)).toBeTruthy();

    switchToOther(rerender);
    // It starts leaving at once, and is gone once its exit runs.
    const toast = screen.getByText(/^Added /).closest(".ui-toast");
    expect(toast?.hasAttribute("data-leaving")).toBe(true);
    await settle();
    expect(screen.queryByText(/^Added /)).toBeNull();
    expect(upsert).not.toHaveBeenCalled();
  });

  it("keeps Undo after the first save makes a workspace's kit", async () => {
    brand = { ...BRAND, kit: null, kitFor: "co-1" };
    const { rerender } = render(<BrandStudio category="colors" />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Add color" }));
    await settle();
    expect(upsert).toHaveBeenCalledTimes(1);

    // The refresh after that save brings the kit it made.
    brand = { ...BRAND, kit: { ...KIT, id: "kit-new" } as BrandKit, kitFor: "co-1" };
    rerender(<BrandStudio category="colors" />);
    await settle();
    const undo = screen.getByRole("button", { name: "Undo" }) as HTMLButtonElement;
    expect(undo.disabled).toBe(false);
  });
});
