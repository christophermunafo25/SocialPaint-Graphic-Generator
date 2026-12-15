import React, { useEffect } from "react";
import { useNarrowViewport } from "@/lib/viewport";
import { useRouter } from "../../router";
import { Page } from "../layout/Page";
import { ProfileScreen } from "./ProfileScreen";
import { StudioScreen } from "./StudioScreen";

/** The Profile or Studio tab below 1024. At 1024 and wider the Sidebar
 * holds what they hold, so the address moves on, without a history entry,
 * to the page each opens there: Settings › Account, and Create templates. */
export function PhoneTabScreen({ tab }: { tab: "profile" | "studio" }) {
  const narrow = useNarrowViewport();
  const { navigate } = useRouter();
  useEffect(() => {
    if (narrow) return;
    navigate(
      tab === "profile" ? { name: "settings", section: "account" } : { name: "adminTemplates" },
      { replace: true },
    );
  }, [narrow, tab, navigate]);
  if (!narrow) return null;
  return <Page footer={false}>{tab === "profile" ? <ProfileScreen /> : <StudioScreen />}</Page>;
}
