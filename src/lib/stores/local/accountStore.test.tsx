import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LocalAccountStore } from "./localStores";

/** A Map-backed localStorage: Node's own global shadows happy-dom's. The dom
 * project is here for FileReader, which the photo needs. */
function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  };
}

describe("LocalAccountStore", () => {
  beforeEach(() => vi.stubGlobal("localStorage", memoryStorage()));
  afterEach(() => vi.unstubAllGlobals());

  it("has no profile until the dev user sets one", async () => {
    const store = new LocalAccountStore();
    expect(await store.getProfile("local-dev-user")).toEqual({
      name: null,
      jobRole: null,
      avatar: null,
    });
  });

  it("keeps the name, role and photo it is given", async () => {
    const store = new LocalAccountStore();
    await store.setDisplayName("local-dev-user", "Dev Person");
    await store.setJobRole("local-dev-user", "design");
    const avatar = await store.setAvatar(
      "local-dev-user",
      new Blob(["jpeg"], { type: "image/jpeg" }),
    );
    expect(avatar).toMatch(/^data:image\/jpeg;base64,/);
    expect(await store.getProfile("local-dev-user")).toEqual({
      name: "Dev Person",
      jobRole: "design",
      avatar,
    });
    await store.removeAvatar("local-dev-user");
    expect((await store.getProfile("local-dev-user")).avatar).toBeNull();
  });

  it("says email and password need real accounts", async () => {
    const store = new LocalAccountStore();
    expect(store.isAvailable()).toBe(false);
    await expect(store.changeEmail()).rejects.toThrow(/Supabase backend/);
    await expect(store.changePassword()).rejects.toThrow(/Supabase backend/);
  });
});
