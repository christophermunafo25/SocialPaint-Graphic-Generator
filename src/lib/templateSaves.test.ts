import { afterEach, describe, expect, it, vi } from "vitest";
import { templateSavesSettled, trackTemplateSave } from "./templateSaves";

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

afterEach(() => {
  vi.useRealTimers();
});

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
});
