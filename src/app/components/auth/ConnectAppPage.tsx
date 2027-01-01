import React, { useEffect, useState } from "react";
import { useRouter } from "@/app/router";
import { useAuth } from "@/lib/auth/AuthContext";
import { askingApp } from "@/lib/connectedApps/host";
import { captureError } from "@/lib/monitoring";
import { stores } from "@/lib/stores";
import { useAsync } from "@/lib/useAsync";
import { LoadingPage } from "../LoadingPage";
import { ConnectAppScreen, type ConnectButton, type ConnectView } from "./ConnectAppScreen";

const FAILED = "That didn’t go through. Try again, or start again from Claude.";

/** The one way out to an app, whatever handed over the address. */
function leaveFor(address: string): void {
  if (askingApp(address).kind === "refused") throw new Error("Won't follow that address.");
  window.location.assign(address);
}

/** The approval page's controller (migration 0057): Supabase sends a person
 * here when an app asks to connect, and what they approve is the company at
 * the address the app asked with (0058), whichever workspace they have open.
 * ConnectAppScreen draws each state. */
export function ConnectAppPage({ authorizationId }: { authorizationId: string }) {
  const { companies, roleFor, refresh } = useAuth();
  const { navigate } = useRouter();
  const load = useAsync(() => stores.connectedApps.request(authorizationId), [authorizationId]);
  /** What is running, and the state it was pressed in: turning Claude on
   * changes the company half way, and the page holds still until it's done. */
  const [running, setRunning] = useState<{ button: ConnectButton; view: ConnectView } | null>(null);
  const [error, setError] = useState<string>();

  /** Null when it names no company of theirs. */
  const asked = load.status === "ready" ? load.data : undefined;
  const request = asked && !("redirectUrl" in asked) ? asked : null;
  const address = asked && ("redirectUrl" in asked ? asked.redirectUrl : asked.redirectUri);
  const app = address == null ? null : askingApp(address);
  const company = companies.find((c) => c.id === request?.companyId);

  // This person already approved this app, so there is nothing to ask.
  const leaving = asked && !request && app?.kind !== "refused" ? address : null;
  useEffect(() => {
    if (leaving) leaveFor(leaving);
  }, [leaving]);

  // Back, from the app: the browser can restore this page as it was left,
  // still busy, over a request that has been answered. Ask again.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  if (load.status === "loading" || leaving) return <LoadingPage />;

  const view: ConnectView =
    asked === null
      ? "notYours"
      : app?.kind === "refused"
        ? "refused"
        : !company
          ? "expired"
          : company.connectedAppsEnabled
            ? "ready"
            : roleFor(company.id) === "admin"
              ? "offAdmin"
              : "offMember";

  const connect = async () => leaveFor(await stores.connectedApps.approve(authorizationId));
  const turnOnAndConnect = async () => {
    if (!company) return;
    await stores.companies.update(company.id, { connectedAppsEnabled: true });
    await refresh();
    await connect();
  };
  const goBack = async () => leaveFor(await stores.connectedApps.decline(authorizationId));
  const openSocialPaint = async () => {
    // The Library either way: a request nobody answers runs out by itself. One that
    // names no company of theirs was never tied to them, so it isn't theirs to
    // decline.
    if (asked) await stores.connectedApps.decline(authorizationId).catch(captureError);
    navigate({ name: "portal" }, { replace: true });
  };

  /** The button stays busy once it has worked: the browser is leaving. */
  const run = async (button: ConnectButton, action?: () => Promise<void>) => {
    if (running || !action) return;
    setRunning({ button, view });
    setError(undefined);
    try {
      await action();
    } catch (e) {
      captureError(e);
      setError(FAILED);
      setRunning(null);
    }
  };
  const main: Partial<Record<ConnectView, () => Promise<void>>> = {
    ready: connect,
    offAdmin: turnOnAndConnect,
    offMember: goBack,
    notYours: openSocialPaint,
    refused: openSocialPaint,
  };

  return (
    <ConnectAppScreen
      view={running?.view ?? view}
      app={app?.kind === "local" ? "local" : "claude"}
      company={company?.name ?? ""}
      host={app?.kind === "refused" ? app.host : ""}
      busy={running?.button ?? null}
      error={error}
      onMain={() => void run("main", main[view])}
      onCancel={() => void run("cancel", goBack)}
    />
  );
}
