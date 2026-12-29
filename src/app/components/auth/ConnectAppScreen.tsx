import React from "react";
import { PreAppShell } from "../PreAppShell";
import { Button } from "../primitives";
import { ComposerIllustration } from "./AuthPanel";
import { SpinningLoader } from "./AuthScreen";

export type ConnectView = "ready" | "offAdmin" | "offMember" | "notYours" | "refused" | "expired";

export const CONNECT_VIEWS: readonly ConnectView[] = [
  "ready",
  "offAdmin",
  "offMember",
  "notYours",
  "refused",
  "expired",
];

export type ConnectButton = "main" | "cancel";

export interface ConnectAppScreenProps {
  view: ConnectView;
  /** Who is asking: Claude, or an app on this computer. */
  app: "claude" | "local";
  company: string;
  /** Who was refused. Empty when the app's address has no host. */
  host: string;
  /** The button at work. Both hold until the browser leaves. */
  busy: ConnectButton | null;
  /** The last press didn't go through. */
  error?: string;
  /** The state's own button (MAIN). */
  onMain(): void;
  onCancel(): void;
}

const MAIN: Partial<Record<ConnectView, string>> = {
  ready: "Connect",
  offAdmin: "Turn on and connect",
  offMember: "Go back",
  notYours: "Open SocialPaint",
  refused: "Open SocialPaint",
};

const LINE: Partial<Record<ConnectView, string>> = {
  ready: "It can read your colors, type styles, rules, logos, photos and published templates.",
  offMember: "An admin can turn it on in Settings.",
  expired: "Start again from Claude.",
};

function titleFor({ view, app, company, host }: ConnectAppScreenProps): string {
  switch (view) {
    case "ready":
      return `Connect ${app === "claude" ? "Claude" : "an app on this computer"} to ${company}?`;
    case "offAdmin":
    case "offMember":
      return `${app === "claude" ? "Claude" : "An app on this computer"} is off for ${company}`;
    case "notYours":
      return "This connection isn’t for a workspace you’re in";
    case "refused":
      return `SocialPaint can’t connect to ${host || "this app"}`;
    case "expired":
      return "This request has expired";
  }
}

/** The approval page (migration 0057), from props alone, so `/dev/connect`
 * and the tests see every state without Supabase. ConnectAppPage is the
 * controller. The app's own name is never shown: any app can register under
 * any name, so the page says only what its address proves (host.ts). */
export function ConnectAppScreen(props: ConnectAppScreenProps) {
  const { view, busy, error, onMain, onCancel } = props;
  const main = MAIN[view];
  const button = (which: ConnectButton, label: string, onClick: () => void) => (
    <Button
      kind={which === "main" ? "primary" : "neutral"}
      size="lg"
      className="sp-auth-submit"
      icon={busy === which ? SpinningLoader : undefined}
      aria-busy={busy === which || undefined}
      aria-disabled={busy === which || undefined}
      disabled={busy !== null && busy !== which}
      onClick={onClick}
    >
      {label}
    </Button>
  );
  return (
    <PreAppShell panel={<ComposerIllustration />}>
      <h1 className="t-title-page sp-auth-title">{titleFor(props)}</h1>
      {LINE[view] && <p className="t-body-m sp-auth-message">{LINE[view]}</p>}
      {main && (
        <div className="sp-auth-actions">
          {button("main", main, onMain)}
          {(view === "ready" || view === "offAdmin") && button("cancel", "Cancel", onCancel)}
          {error && (
            <p className="t-body-m sp-auth-failure" role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </PreAppShell>
  );
}
