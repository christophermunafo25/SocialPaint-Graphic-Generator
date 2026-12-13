import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Each test gets the module fresh, so a save one test leaves hanging never
// holds up the next.
let templateSavesSettled: typeof import("./templateSaves").templateSavesSettled;
let trackTemplateSave: typeof import("./templateSaves").trackTemplateSave;
let SAVE_HUNG_AFTER_MS: number;

beforeEach(async () => {
  vi.resetModules();
  ({ templateSavesSettled, trackTemplateSave, SAVE_HUNG_AFTER_MS } =
    await import("./templateSaves"));
});

afterEach(() => {
  vi.useRealTimers();
});

/** A save that settles when the test says so. */
function save() {
  let resolve!: () => void;
  let reject!: (e: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/** Whether `p` has settled by the time pending callbacks have run. */
async function settled(p: Promise<unknown>): Promise<boolean> {
  let done = false;
  void p.then(() => (done = true));
  await new Promise((r) => setTimeout(r, 0));
  return done;
}

describe("templateSavesSettled", () => {
  it("settles at once with no save under way", async () => {
    expect(await settled(templateSavesSettled())).toBe(true);
  });

  it("waits for every save under way, a failed one included", async () => {
    const a = save();
    const b = save();
    void trackTemplateSave(a.promise);
    trackTemplateSave(b.promise).catch(() => {});
    const wait = templateSavesSettled();
    a.resolve();
    expect(await settled(wait)).toBe(false);
    b.reject(new Error("offline"));
    expect(await settled(wait)).toBe(true);
    expect(await settled(templateSavesSettled())).toBe(true);
  });

  it("stops waiting on a save that hangs", async () => {
    vi.useFakeTimers();
    void trackTemplateSave(new Promise(() => {}));
    let done = false;
    void templateSavesSettled(4000).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(3999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
  });

  it("waits for a slow save that began a while before the page asked", async () => {
    // Left at 0s, Edit pressed on the hub at 5s, the save landing at 6s: the
    // editor opens on what it wrote.
    vi.useFakeTimers();
    const slow = save();
    void trackTemplateSave(slow.promise);
    await vi.advanceTimersByTimeAsync(5000);
    let done = false;
    void templateSavesSettled(4000).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(999);
    expect(done).toBe(false);
    slow.resolve();
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toBe(true);
  });

  it("waits on a save no longer than it can still count as under way", async () => {
    vi.useFakeTimers();
    void trackTemplateSave(new Promise(() => {}));
    await vi.advanceTimersByTimeAsync(SAVE_HUNG_AFTER_MS - 2000);
    let done = false;
    void templateSavesSettled(4000).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(1999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
  });

  it("no longer holds pages up once a save has hung past that", async () => {
    vi.useFakeTimers();
    void trackTemplateSave(new Promise(() => {}));
    await vi.advanceTimersByTimeAsync(SAVE_HUNG_AFTER_MS);
    let done = false;
    void templateSavesSettled(4000).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toBe(true);
  });
});
