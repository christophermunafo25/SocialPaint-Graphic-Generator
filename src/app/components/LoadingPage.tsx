import React from "react";

/** The whole window while there is nothing to draw yet: the session and
 * workspace loading, and an app's request to connect. */
export function LoadingPage() {
  return (
    <div
      className="min-h-screen flex items-center justify-center"
      style={{ background: "var(--surface-page)" }}
    >
      <p className="t-body-m" style={{ color: "var(--text-secondary)" }}>
        Loading…
      </p>
    </div>
  );
}
