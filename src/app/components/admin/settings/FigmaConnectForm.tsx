import React, { useId, useState } from "react";
import { stores } from "@/lib/stores";
import { useAuth } from "@/lib/auth/AuthContext";
import { Button, Input } from "../../primitives";

/** Figma's own page on personal access tokens (file-read scope). */
const TOKEN_HELP_URL =
  "https://help.figma.com/hc/en-us/articles/8085703771159-Manage-personal-access-tokens";

/** Figma connect form (2174:7205), under the Figma card in Settings ›
 * Integrations: the label, then the token field and Connect on one row,
 * centred on the field, so a failure shown under that row never moves
 * Connect; then "How to get a token" at the row's end, 16 below. The token
 * goes straight to the figma-connect Edge Function and is stored
 * server-side; it never renders back into any browser again. */
export function FigmaConnectForm({ onConnected }: { onConnected(): void }) {
  const { company } = useAuth();
  const [pat, setPat] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connect = async () => {
    if (!company || !pat.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await stores.designImport.connect(company.id, { kind: "pat", value: pat.trim() });
      setPat("");
      onConnected();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not connect to Figma.");
    } finally {
      setBusy(false);
    }
  };

  const inputId = useId();
  const errorId = useId();
  return (
    <div className="sp-st-token">
      <div className="sp-st-token__field">
        <label htmlFor={inputId} className="t-label-m sp-st-token__label">
          Personal access token
        </label>
        <div className="sp-st-token__row">
          <Input
            id={inputId}
            type="password"
            value={pat}
            onChange={(e) => setPat(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void connect()}
            placeholder="figd_…"
            autoComplete="off"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
          />
          <Button kind="primary" disabled={busy || !pat.trim()} onClick={() => void connect()}>
            {busy ? "Connecting…" : "Connect"}
          </Button>
        </div>
        {error && (
          <p id={errorId} role="alert" className="t-caption-m sp-st-token__error">
            {error}
          </p>
        )}
      </div>
      <a
        className="ui-reset ui-ring t-label-m sp-st-token__help"
        href={TOKEN_HELP_URL}
        target="_blank"
        rel="noopener noreferrer"
      >
        How to get a token
      </a>
    </div>
  );
}
