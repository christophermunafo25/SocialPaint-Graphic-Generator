import React, { useRef } from "react";
import { SidebarIcon } from "@/app/components/icons";
import { useNarrowViewport } from "@/lib/viewport";
import { routeToUrl, useRouter } from "../../router";
import { useBarName, type BarName } from "../mobile/phoneChrome";
import { IconButton, PageHeader } from "../primitives";
import { useOptionalChrome, useSidebarToggleFocus } from "./ChromeContext";
import { ThemeSwitch } from "./ThemeSwitch";

/** The top bar (D54, D58, D59, J81; Top bar 3:109), over the page's
 * scroller, so it never scrolls: Expand while the sidebar is closed, the
 * page's header, and the theme switch at the end. A page that draws no
 * header of its own (one still loading, an error, a template that is gone)
 * takes its name from the address. Below 1024 the Phone header names the
 * screen, so only a page's own header sits here; outside the shell a page
 * with no header has no bar. */
export function TopBar({ header }: { header?: React.ReactNode }) {
  const narrow = useNarrowViewport();
  const chrome = useOptionalChrome();
  const name = useBarName();
  if (narrow) return header ? <div className="sp-frame__head">{header}</div> : null;
  if (!chrome && !header) return null;
  return (
    <div className="sp-frame__head sp-bar">
      {chrome?.sidebarCollapsed && <ExpandSidebar />}
      {header ?? (name && <NamedHeader name={name} />)}
      <ThemeSwitch />
    </div>
  );
}

/** The header of a page that draws none: its name, under the screen that
 * Back would go to. */
function NamedHeader({ name: { title, parent } }: { name: BarName }) {
  const { navigate } = useRouter();
  if (!parent) return <PageHeader title={title} />;
  return (
    <PageHeader
      crumbs={[
        {
          label: parent.title,
          href: routeToUrl(parent.route),
          onClick: () => navigate(parent.route),
        },
        { label: title },
      ]}
    />
  );
}

/** Expand, at the start of the bar while the sidebar is closed. Opening
 * takes it away and brings Collapse, which takes the focus. */
function ExpandSidebar() {
  const chrome = useOptionalChrome()!;
  const ref = useRef<HTMLButtonElement>(null);
  useSidebarToggleFocus(ref, chrome.toggleFocus);
  return (
    <IconButton
      ref={ref}
      variant="ghost"
      icon={SidebarIcon}
      label="Expand sidebar"
      aria-expanded={false}
      onClick={() => {
        chrome.toggleFocus.current = true;
        chrome.setSidebarCollapsed(false);
      }}
    />
  );
}
