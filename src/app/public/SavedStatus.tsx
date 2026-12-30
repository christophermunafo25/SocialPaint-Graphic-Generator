import React from "react";

/** Where the visitor's work is kept, in one status line by Download PNG
 * (premium polish D19, CJ, 2026-11-25), in place of the two notes that
 * explained it, which RULES.md section 9 rules out as helper copy. It speaks
 * once something is kept and falls quiet when a download clears the draft.
 * Over Download its line keeps its place either way, so the button never
 * moves; alone at the form's foot, under 1024, it takes no room until it
 * speaks. */
export function SavedStatus({ saved }: { saved: boolean }) {
  return (
    <p role="status" className="t-caption-m sp-fill__saved">
      {saved ? "Saved on this device" : null}
    </p>
  );
}
