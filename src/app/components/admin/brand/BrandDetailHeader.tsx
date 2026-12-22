import React from "react";
import { UndoIcon } from "@/app/components/icons";
import { routeToUrl, useRouter } from "../../../router";
import { Button, PageHeader, SaveStatus, type SaveState } from "../../primitives";
import type { BrandDraft } from "./kitPlumbing";

const clockTime = (at: number) =>
  new Date(at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

/** "Saving…" while a write is in flight, "Not saved" once one fails (the
 * builder's words) until a later one lands, "Unsaved changes" while an edit
 * waits for its write, then the time of the last save (PHASE-6 §9 D7 to
 * D9), and "All changes saved" before any. */
function saveStatus({ saving, saveFailed, savedAt, pending }: BrandDraft): {
  state: SaveState;
  message: string;
} {
  if (saving) return { state: "saving", message: "Saving…" };
  if (saveFailed) return { state: "failed", message: "Not saved" };
  if (pending) return { state: "unsaved", message: "Unsaved changes" };
  return {
    state: "saved",
    message: savedAt ? `Saved ${clockTime(savedAt)}` : "All changes saved",
  };
}

/** A detail page's header (every Brand Studio detail frame, 13:10088): the
 * breadcrumb "Brand Studio" / the page, whose last crumb is the page's
 * heading, then the Save status (34:375) with its Ghost Small action: Undo,
 * disabled while a save is in flight or with nothing to take back, or
 * Retry once a save failed. "Brand Studio" stays a real link. ⌘Z still
 * works, unhinted. */
export function BrandDetailHeader({ title, brand }: { title: string; brand: BrandDraft }) {
  const { navigate } = useRouter();
  const { canUndo, undo, flush } = brand;
  const status = saveStatus(brand);
  return (
    <PageHeader
      crumbs={[
        {
          label: "Brand Studio",
          href: routeToUrl({ name: "brandStudio" }),
          onClick: () => navigate({ name: "brandStudio" }),
        },
        { label: title },
      ]}
      actions={
        <SaveStatus
          state={status.state}
          message={status.message}
          action={
            status.state === "failed" ? (
              <Button kind="ghost" size="sm" onClick={() => void flush()}>
                Retry
              </Button>
            ) : (
              <Button
                kind="ghost"
                size="sm"
                icon={UndoIcon}
                disabled={!canUndo || status.state === "saving"}
                onClick={() => undo()}
              >
                Undo
              </Button>
            )
          }
        />
      }
    />
  );
}
