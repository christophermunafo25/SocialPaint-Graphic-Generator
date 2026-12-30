import { act, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { RouterProvider, useRouter } from "./router";

const Where = () => <p>{useRouter().route.name}</p>;

afterEach(() => window.history.replaceState(null, "", "/"));

// Invite, confirmation and reset links open on "/" with their session in the
// hash. supabase-js reads it after the router's first effect has run.
describe("the router's first load", () => {
  it("keeps the session an email link carries", () => {
    window.history.replaceState(null, "", "/#access_token=t1&type=invite");
    render(
      <RouterProvider>
        <Where />
      </RouterProvider>,
    );
    expect(screen.getByText("portal")).toBeTruthy();
    expect(window.location.pathname).toBe("/templates");
    expect(window.location.hash).toBe("#access_token=t1&type=invite");
  });

  it("drops an expired link's error, and a used link met on the way back", () => {
    window.history.replaceState(null, "", "/#error=access_denied&error_code=otp_expired");
    render(
      <RouterProvider>
        <Where />
      </RouterProvider>,
    );
    expect(window.location.hash).toBe("");
    window.history.replaceState(null, "", "/templates#access_token=t1&type=invite");
    act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
    expect(window.location.pathname + window.location.hash).toBe("/templates");
  });
});
