import React, { useState } from "react";
import {
  CONNECT_VIEWS,
  ConnectAppScreen,
  type ConnectButton,
  type ConnectView,
} from "../components/auth/ConnectAppScreen";

/** /dev/connect?view=&app=&error= — the approval page without Supabase, the
 * way /dev/auth is for the sign-in gate. `app=local` is an app on this
 * computer, `error` puts that message under the buttons, and a press only
 * shows its button busy. Development builds only: the router never returns
 * this route when import.meta.env.DEV is false. */
export function DevConnectPage({
  view,
  app,
  error,
}: {
  view?: string;
  app?: string;
  error?: string;
}) {
  const shown = (CONNECT_VIEWS as readonly string[]).includes(view ?? "")
    ? (view as ConnectView)
    : "ready";
  const [busy, setBusy] = useState<ConnectButton | null>(null);
  return (
    <ConnectAppScreen
      view={shown}
      app={app === "local" ? "local" : "claude"}
      company="Acme Health"
      host="connect.example.com"
      busy={busy}
      error={error}
      onMain={() => setBusy("main")}
      onCancel={() => setBusy("cancel")}
    />
  );
}
