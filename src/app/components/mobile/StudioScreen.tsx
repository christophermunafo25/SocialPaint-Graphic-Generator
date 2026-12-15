import React from "react";
import { useRouter } from "../../router";
import { AREA_ICON } from "../areas";
import { TouchList, TouchRow } from "./TouchRow";

/** Phone/Studio (Figma 2149:1859), the Studio tab for admins: Create
 * templates, Brand Studio and Insights, each a Touch row in one group
 * card. Building stays on desktop; on a phone these open quick edits and
 * read-only views. */
export function StudioScreen() {
  const { navigate } = useRouter();
  return (
    <div className="sp-phone-screen">
      <TouchList framed aria-label="Studio">
        <TouchRow
          icon={AREA_ICON.creator}
          label="Create templates"
          onClick={() => navigate({ name: "adminTemplates" })}
        />
        <TouchRow
          icon={AREA_ICON.brandStudio}
          label="Brand Studio"
          onClick={() => navigate({ name: "brandStudio" })}
        />
        <TouchRow
          icon={AREA_ICON.insights}
          label="Insights"
          onClick={() => navigate({ name: "dashboard" })}
        />
      </TouchList>
    </div>
  );
}
