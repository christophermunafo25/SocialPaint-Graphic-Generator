import React from "react";
import { Button } from "./primitives";

/** Failure state for data loads: the counterpart to the empty states, in the
 * same visual language. It takes the Empty state's layout (2215:304),
 * centered, 20 apart with 32 around, so its lines keep their room wherever
 * it sits; Tailwind's margins between them lost to the Settings cards'
 * reset (mobile pass, 2026-11-30). Copy stays plain and non-technical; the
 * actual error is already in the console.
 *
 * It reads the Alert's Error tone (primitives/Alert.tsx): the title in
 * Label/M on feedback/error-text and the detail in Body/M on text/primary.
 * Each screen moves onto the Alert itself in its own phase. */
export function ErrorState({
  title,
  detail,
  onRetry,
}: {
  title: string;
  detail?: string;
  onRetry: () => void;
}) {
  return (
    <div className="ui-empty ui-error-state">
      <p className="t-label-m ui-error-state__title">{title}</p>
      {detail && <p className="t-body-m">{detail}</p>}
      <Button kind="primary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
