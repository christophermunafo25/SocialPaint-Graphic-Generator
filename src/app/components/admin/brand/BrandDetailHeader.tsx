import React from "react";
import { UndoIcon } from "@/app/components/icons";
import { routeToUrl, useRouter } from "../../../router";
import { Button, PageHeader } from "../../primitives";
import type { BrandDraft } from "./kitPlumbing";

const clockTime = (at: number) =>
  new Date(at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

/** "Saving…" while a write is in flight, "Not saved" once one fails (the
 * builder's words) until a later one lands, then the time of the last save
 * (PHASE-6 §9 D7 to D9), and "All changes saved" before any. */
function saveStatus({ saving, saveFailed, savedAt }: BrandDraft): string {
  if (saving) return "Saving…";
  if (saveFailed) return "Not saved";
  return savedAt ? `Saved ${clockTime(savedAt)}` : "All changes saved";
}

/** A detail page's header (every Brand Studio detail frame, 13:10088): the
 * breadcrumb "Brand Studio" / the page, whose last crumb is the page's
 * heading, then the save status and Undo, 16 apart. "Brand Studio" stays a
 * real link. Undo is disabled with nothing to take back; ⌘Z still works,
 * unhinted. */
export function BrandDetailHeader({ title, brand }: { title: string; brand: BrandDraft }) {
  const { navigate } = useRouter();
  const { canUndo, undo } = brand;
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
      status={saveStatus(brand)}
      actions={
        <Button kind="neutral" icon={UndoIcon} disabled={!canUndo} onClick={() => undo()}>
          Undo
        </Button>
      }
    />
  );
}
