import React from "react";
import { CheckIcon, CloseCircleIcon } from "@/app/components/icons";
import { SpinnerGlyph } from "./IconSlot";

export type SaveState = "saved" | "saving" | "unsaved" | "failed";

export interface SaveStatusProps {
  state: SaveState;
  /** What the state is in words ("Saved 10:42", "Not saved"). */
  message: string;
  /** The action after it, 12 on: a Ghost Small Undo, or Retry once a save
   * failed. */
  action?: React.ReactNode;
}

/** Save status (34:375): a detail page's save state in Caption/M on
 * text/secondary after its mark, 6 apart. Saved shows the check, Saving
 * the spinner, Unsaved a 6 dot on feedback/warning, and Failed the error
 * mark on feedback/error-text. The words are read out politely as they
 * change; the action is not part of the live region. */
export function SaveStatus({ state, message, action }: SaveStatusProps) {
  return (
    <span className="ui-save-status" data-state={state}>
      <span className="ui-save-status__status" role="status">
        {state === "saving" ? (
          <SpinnerGlyph size={16} className="ui-icon ui-icon-slot__spinner" />
        ) : state === "unsaved" ? (
          <span className="ui-save-status__dot" aria-hidden />
        ) : state === "failed" ? (
          <CloseCircleIcon size={14} className="ui-icon ui-save-status__mark" aria-hidden />
        ) : (
          <CheckIcon size={14} className="ui-icon ui-save-status__mark" aria-hidden />
        )}
        <span className="t-caption-m">{message}</span>
      </span>
      {action}
    </span>
  );
}
