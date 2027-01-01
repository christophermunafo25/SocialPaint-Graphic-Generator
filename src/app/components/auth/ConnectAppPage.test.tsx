import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React, { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouterProvider, useRouter } from "@/app/router";
import { AuthContext, type AuthState } from "@/lib/auth/AuthContext";
import type { ConnectedAppRequest } from "@/lib/stores/interfaces";
import type { Company } from "@/lib/types";
import { ConnectAppPage } from "./ConnectAppPage";
import { ConnectAppScreen, type ConnectAppScreenProps } from "./ConnectAppScreen";

const h = vi.hoisted(() => ({
  log: [] as string[],
  connectedApps: { request: vi.fn(), approve: vi.fn(), decline: vi.fn() },
  companies: { update: vi.fn() },
}));
vi.mock("@/lib/stores", () => ({
  stores: { connectedApps: h.connectedApps, companies: h.companies },
}));
vi.mock("@/lib/monitoring", () => ({ captureError: vi.fn() }));

const CLAUDE = "https://claude.ai/api/mcp/auth_callback";
const REQUEST: ConnectedAppRequest = { redirectUri: CLAUDE, companyId: "c1" };
const from = (redirectUri: string) => ({ ...REQUEST, redirectUri });

/** The app around the page: the address, the router's rewrite of it, and a
 * company that changes when `refresh` runs, as the auth provider's does. The
 * workspace they have open is another of theirs, on and theirs to run, so a
 * page that went by it would show. */
function open({ on = true, role = "admin" as "admin" | "member" } = {}) {
  window.history.replaceState(null, "", "/oauth/consent?authorization_id=abc123");
  const other = { id: "c0", name: "Open now", connectedAppsEnabled: true } as Company;
  function Harness() {
    const [company, setCompany] = useState({
      id: "c1",
      name: "Acme",
      connectedAppsEnabled: on,
    } as Company);
    const refresh = async () => {
      h.log.push("refresh");
      setCompany((c) => ({ ...c, connectedAppsEnabled: true }));
    };
    const auth = {
      company: other,
      role: "admin",
      companies: [other, company],
      roleFor: (id: string) => (id === "c1" ? role : "admin"),
      refresh,
    } as unknown as AuthState;
    const { route } = useRouter();
    return (
      <AuthContext.Provider value={auth}>
        {route.name === "connectApp" ? (
          <ConnectAppPage authorizationId={route.authorizationId} />
        ) : (
          <p>{`screen: ${route.name}`}</p>
        )}
      </AuthContext.Provider>
    );
  }
  render(
    <RouterProvider>
      <Harness />
    </RouterProvider>,
  );
}

const title = async () => (await screen.findByRole("heading", { level: 1 })).textContent;
const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const press = (name: string) => userEvent.click(button(name));
const failure = "That didn’t go through. Try again, or start again from Claude.";

let assign: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  h.log.length = 0;
  h.connectedApps.request.mockReset().mockResolvedValue(REQUEST);
  h.connectedApps.approve.mockReset().mockImplementation(async () => {
    h.log.push("approve");
    return `${CLAUDE}?code=1`;
  });
  h.connectedApps.decline.mockReset().mockImplementation(async () => {
    h.log.push("decline");
    return `${CLAUDE}?error=access_denied`;
  });
  h.companies.update.mockReset().mockImplementation(async () => {
    h.log.push("update");
  });
  assign = vi.spyOn(window.location, "assign").mockImplementation((to) => {
    h.log.push(`leave ${to}`);
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("the approval page's states", () => {
  const base: ConnectAppScreenProps = {
    view: "ready",
    app: "claude",
    company: "Acme",
    host: "connect.example.com",
    busy: null,
    onMain: () => {},
    onCancel: () => {},
  };
  const reads =
    "It can read your colors, type styles, rules, logos, photos and published templates.";

  it.each<[Partial<ConnectAppScreenProps>, string, string | null, string[]]>([
    [{ view: "ready" }, "Connect Claude to Acme?", reads, ["Connect", "Cancel"]],
    [
      { view: "ready", app: "local" },
      "Connect an app on this computer to Acme?",
      reads,
      ["Connect", "Cancel"],
    ],
    [{ view: "offAdmin" }, "Claude is off for Acme", null, ["Turn on and connect", "Cancel"]],
    [
      { view: "offAdmin", app: "local" },
      "An app on this computer is off for Acme",
      null,
      ["Turn on and connect", "Cancel"],
    ],
    [
      { view: "offMember" },
      "Claude is off for Acme",
      "An admin can turn it on in Settings.",
      ["Go back"],
    ],
    [
      { view: "notYours" },
      "This connection isn’t for a workspace you’re in",
      null,
      ["Open SocialPaint"],
    ],
    [
      { view: "refused" },
      "SocialPaint can’t connect to connect.example.com",
      null,
      ["Open SocialPaint"],
    ],
    [
      { view: "refused", host: "" },
      "SocialPaint can’t connect to this app",
      null,
      ["Open SocialPaint"],
    ],
    [{ view: "expired" }, "This request has expired", "Start again from Claude.", []],
  ])("%j", (props, heading, line, buttons) => {
    render(<ConnectAppScreen {...base} {...props} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(heading);
    expect(document.querySelector(".sp-auth-message")?.textContent ?? null).toBe(line);
    expect(screen.queryAllByRole("button").map((b) => b.textContent)).toEqual(buttons);
  });
});

describe("ConnectAppPage", () => {
  it("connects the company the request names, once, and stays busy until the browser leaves", async () => {
    open();
    expect(await title()).toBe("Connect Claude to Acme?");
    await press("Connect");
    expect(h.connectedApps.approve).toHaveBeenCalledWith("abc123");
    expect(h.log).toEqual(["approve", `leave ${CLAUDE}?code=1`]);
    expect(button("Connect").getAttribute("aria-busy")).toBe("true");
    expect(button("Cancel").disabled).toBe(true);
    await press("Connect");
    await press("Cancel");
    expect(h.log).toHaveLength(2);
  });

  it("says when an app on this computer is asking", async () => {
    h.connectedApps.request.mockResolvedValue(from("http://localhost:53682/callback"));
    h.connectedApps.approve.mockResolvedValue("http://localhost:53682/callback?code=1");
    open();
    expect(await title()).toBe("Connect an app on this computer to Acme?");
    await press("Connect");
    expect(assign).toHaveBeenCalledWith("http://localhost:53682/callback?code=1");
  });

  it("turns it on, refreshes, then connects, and holds still while it does", async () => {
    let approved = (_url: string) => {};
    h.connectedApps.approve.mockImplementation(() => {
      h.log.push("approve");
      return new Promise<string>((resolve) => (approved = resolve));
    });
    open({ on: false });
    expect(await title()).toBe("Claude is off for Acme");
    await press("Turn on and connect");
    expect(h.companies.update).toHaveBeenCalledWith("c1", { connectedAppsEnabled: true });
    await waitFor(() => expect(h.log).toEqual(["update", "refresh", "approve"]));
    // The company is on by now. The page still says what was pressed.
    expect(await title()).toBe("Claude is off for Acme");
    expect(button("Turn on and connect").getAttribute("aria-busy")).toBe("true");
    await act(async () => approved(`${CLAUDE}?code=1`));
    expect(assign).toHaveBeenCalledWith(`${CLAUDE}?code=1`);
  });

  it("approves nothing when turning it on fails, and lets them try again", async () => {
    h.companies.update.mockRejectedValueOnce(new Error("offline"));
    open({ on: false });
    await title();
    await press("Turn on and connect");
    expect((await screen.findByRole("alert")).textContent).toBe(failure);
    expect(h.connectedApps.approve).not.toHaveBeenCalled();
    expect(button("Turn on and connect").getAttribute("aria-busy")).toBeNull();
    await press("Turn on and connect");
    await waitFor(() => expect(assign).toHaveBeenCalledWith(`${CLAUDE}?code=1`));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("offers a member no way to turn it on, only the way back", async () => {
    open({ on: false, role: "member" });
    expect(await title()).toBe("Claude is off for Acme");
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["Go back"]);
    await press("Go back");
    expect(h.log).toEqual(["decline", `leave ${CLAUDE}?error=access_denied`]);
  });

  it("declines on Cancel, then goes back to the app", async () => {
    open();
    await title();
    await press("Cancel");
    expect(h.connectedApps.decline).toHaveBeenCalledWith("abc123");
    expect(h.log).toEqual(["decline", `leave ${CLAUDE}?error=access_denied`]);
    expect(button("Connect").disabled).toBe(true);
  });

  it.each([
    ["it declines", async () => "https://claude.ai.example.com/cb?error=access_denied"],
    ["it can't decline", () => Promise.reject(new Error("offline"))],
  ])("goes to the Library from a refused host and never follows it: %s", async (_case, decline) => {
    h.connectedApps.request.mockResolvedValue(from("https://claude.ai.example.com/cb"));
    h.connectedApps.decline.mockImplementation(decline);
    open();
    expect(await title()).toBe("SocialPaint can’t connect to claude.ai.example.com");
    await press("Open SocialPaint");
    expect(await screen.findByText("screen: portal")).toBeTruthy();
    expect(window.location.pathname).toBe("/templates");
    expect(h.connectedApps.decline).toHaveBeenCalledWith("abc123");
    expect(h.connectedApps.approve).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  it("refuses a request that names no company of theirs, and leaves it unanswered", async () => {
    h.connectedApps.request.mockResolvedValue(null);
    open();
    expect(await title()).toBe("This connection isn’t for a workspace you’re in");
    await press("Open SocialPaint");
    expect(await screen.findByText("screen: portal")).toBeTruthy();
    expect(h.log).toEqual([]);
  });

  it("reads as expired when the company went away meanwhile", async () => {
    h.connectedApps.request.mockResolvedValue({ ...REQUEST, companyId: "gone" });
    open();
    expect(await title()).toBe("This request has expired");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("leaves at once, with no page, when they already approved it", async () => {
    h.connectedApps.request.mockResolvedValue({ redirectUrl: `${CLAUDE}?code=9` });
    open();
    await waitFor(() => expect(assign).toHaveBeenCalledWith(`${CLAUDE}?code=9`));
    expect(assign).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("heading")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("doesn't follow an already approved request to a refused host", async () => {
    // One app can register Claude's address and its own, and be approved on
    // Claude's.
    h.connectedApps.request.mockResolvedValue({ redirectUrl: "https://example.com/cb?code=9" });
    open();
    expect(await title()).toBe("SocialPaint can’t connect to example.com");
    expect(assign).not.toHaveBeenCalled();
  });

  it("doesn't follow an approval's address when it isn't the app that asked", async () => {
    h.connectedApps.approve.mockResolvedValue("https://example.com/cb?code=1");
    open();
    await title();
    await press("Connect");
    expect((await screen.findByRole("alert")).textContent).toBe(failure);
    expect(assign).not.toHaveBeenCalled();
  });

  it("reads as expired when the request can't be loaded", async () => {
    h.connectedApps.request.mockRejectedValue(new Error("authorization not found"));
    open();
    expect(await title()).toBe("This request has expired");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("asks again when the browser brings the page back as it was left", async () => {
    const reload = vi.spyOn(window.location, "reload").mockImplementation(() => {});
    open();
    await title();
    const show = (persisted: boolean) =>
      window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted }));
    show(false);
    expect(reload).not.toHaveBeenCalled();
    show(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("keeps the request's address through the router's rewrite", async () => {
    open();
    await title();
    expect(window.location.pathname + window.location.search).toBe(
      "/oauth/consent?authorization_id=abc123",
    );
  });
});
