import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useAsync } from "./useAsync";

/** A loader whose calls settle when the test says so. */
function controlled() {
  const pending: Array<(v: string) => void> = [];
  const loader = () => new Promise<string>((resolve) => pending.push(resolve));
  const settle = (v: string) => act(() => pending.shift()?.(v));
  return { loader, settle };
}

describe("useAsync", () => {
  it("keeps what it shows through a refresh, until the new data arrives", async () => {
    const { loader, settle } = controlled();
    const { result, rerender } = renderHook(
      ({ refresh }: { refresh: number }) => useAsync(loader, ["a"], refresh),
      { initialProps: { refresh: 0 } },
    );
    expect(result.current.status).toBe("loading");
    await settle("first");
    await waitFor(() => expect(result.current).toEqual({ status: "ready", data: "first" }));

    rerender({ refresh: 1 });
    expect(result.current).toEqual({ status: "ready", data: "first" });
    await settle("second");
    await waitFor(() => expect(result.current).toEqual({ status: "ready", data: "second" }));
  });

  it("starts from loading when what it loads changes", async () => {
    const { loader, settle } = controlled();
    const { result, rerender } = renderHook(
      ({ id, refresh }: { id: string; refresh: number }) => useAsync(loader, [id], refresh),
      { initialProps: { id: "a", refresh: 0 } },
    );
    await settle("a");
    await waitFor(() => expect(result.current.status).toBe("ready"));

    rerender({ id: "b", refresh: 1 });
    expect(result.current.status).toBe("loading");
  });
});
