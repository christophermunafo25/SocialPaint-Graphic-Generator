import React from "react";
import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RouterProvider, useRouter, type Route } from "./router";
import { useBackGuard, type BackGuard } from "./useBackGuard";

// The guard against the real router and the page's own history: a page that
// holds something stands on a second entry of its own address, Back asks
// instead of leaving, and leaving on purpose leaves no entry behind.

const onBack = vi.fn();
let guard: BackGuard;
let go: (to: Route) => void;

function GuardedPage({ holding }: { holding: boolean }) {
  guard = useBackGuard(holding, onBack);
  return null;
}

function App({ holding }: { holding: boolean }) {
  const { route, navigate } = useRouter();
  go = navigate;
  return (
    <>
      <span data-testid="route">{route.name}</span>
      {route.name === "templateHub" && <GuardedPage holding={holding} />}
    </>
  );
}

/** Lets a history step land: popstate comes a moment after back() or go(). */
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));
const back = async () => {
  window.history.back();
  await settle();
};
const here = () => screen.getByTestId("route").textContent;

/** Library, then Generate, then the guarded page (a template's hub). */
function open(holding: boolean) {
  window.history.pushState(null, "", "/template-builder");
  const view = render(
    <RouterProvider>
      <App holding={holding} />
    </RouterProvider>,
  );
  act(() => go({ name: "generate" }));
  act(() => go({ name: "templateHub", templateId: "t1" }));
  return view;
}

beforeEach(() => {
  onBack.mockClear();
});

describe("useBackGuard", () => {
  it("asks instead of leaving on Back while the page holds something, every time", async () => {
    const { rerender } = open(false);
    rerender(
      <RouterProvider>
        <App holding />
      </RouterProvider>,
    );
    await back();
    expect(here()).toBe("templateHub");
    expect(onBack).toHaveBeenCalledTimes(1);
    await back();
    expect(here()).toBe("templateHub");
    expect(onBack).toHaveBeenCalledTimes(2);
  });

  it("takes its entry away once nothing is left to lose, so the next Back leaves at once", async () => {
    const { rerender } = open(false);
    rerender(
      <RouterProvider>
        <App holding />
      </RouterProvider>,
    );
    rerender(
      <RouterProvider>
        <App holding={false} />
      </RouterProvider>,
    );
    await settle();
    await back();
    expect(here()).toBe("generate");
    expect(onBack).not.toHaveBeenCalled();
  });

  it("leaves on purpose in place of its entry, so Back from there passes the page once", async () => {
    const { rerender } = open(false);
    rerender(
      <RouterProvider>
        <App holding />
      </RouterProvider>,
    );
    act(() => guard.leave({ name: "adminTemplates" }));
    expect(here()).toBe("adminTemplates");
    rerender(
      <RouterProvider>
        <App holding={false} />
      </RouterProvider>,
    );
    await back();
    expect(here()).toBe("templateHub");
    await back();
    expect(here()).toBe("generate");
  });

  it("finishes a Back that asked where that Back was going", async () => {
    const { rerender } = open(false);
    rerender(
      <RouterProvider>
        <App holding />
      </RouterProvider>,
    );
    await back();
    expect(onBack).toHaveBeenCalledTimes(1);
    act(() => guard.finishBack({ name: "adminTemplates" }));
    await settle();
    expect(here()).toBe("generate");
    expect(window.location.pathname).toBe("/generate");
  });

  it("finishes a Back with nothing before the page by leaving for the fallback", async () => {
    const { rerender } = open(false);
    rerender(
      <RouterProvider>
        <App holding />
      </RouterProvider>,
    );
    await back();
    const length = vi.spyOn(History.prototype, "length", "get").mockReturnValue(2);
    act(() => guard.finishBack({ name: "adminTemplates" }));
    length.mockRestore();
    await settle();
    expect(here()).toBe("adminTemplates");
    expect(window.location.pathname).toBe("/template-builder");
  });

  it("lets a jump past the page's own entry go without asking", async () => {
    const { rerender } = open(false);
    rerender(
      <RouterProvider>
        <App holding />
      </RouterProvider>,
    );
    window.history.go(-2);
    await settle();
    expect(here()).toBe("generate");
    expect(onBack).not.toHaveBeenCalled();
  });
});
