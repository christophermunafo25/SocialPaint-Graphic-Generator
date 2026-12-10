import React from "react";

/** Where the visitor's work is kept, in one status line by Download PNG
 * (premium polish D19, CJ, 2026-11-25), in place of the two notes that
 * explained it, which RULES.md section 9 rules out as helper copy. It speaks
 * once something is kept and falls quiet when a download clears the draft.
 * Its line keeps its place either way, so the panel never moves. Customize
 * page draws it too, quiet, so the panel there is the panel here. */
export function SavedStatus({ saved }: { saved: boolean }) {
  return (
    <p role="status" className="t-caption-m sp-fill__saved">
      {saved ? "Saved on this device" : null}
    </p>
  );
}
