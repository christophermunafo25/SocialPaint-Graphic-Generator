import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth/AuthContext";
import { useNarrowViewport } from "@/lib/viewport";
import { routeToUrl, screenFor, useRouter, type Route } from "../router";
import { NavDrawer, Sidebar } from "./Sidebar";
import { ChromeProvider } from "./layout/ChromeContext";
import { PhoneHeader } from "./mobile/PhoneHeader";
import {
  BarNameProvider,
  PhoneChromeProvider,
  barNameFor,
  phoneChromeFor,
  usePhoneHeaderOverride,
} from "./mobile/phoneChrome";

/** The app frame (D54; Phone shell 2127:3301). At 1024 and wider the window
 * is one gray canvas, surface/page: the Sidebar straight on it, and the page
 * in one panel, its top bar over the content that scrolls (layout/Page.tsx).
 * Below 1024 the Phone header sits under the top safe
 * area and the document scrolls; its menu button drops the Sidebar's nav
 * down as a drawer over a scrim (CJ took the Tab bar out on 2026-12-15).
 * Screens opened from another (a template, a chat, a Settings section)
 * show Back; a focused flow's commit sits in the Action bar. Tenant brand
 * kits style the graphics, never this shell.
 *
 * Every child of `.sp-appshell` but `main` is the app's chrome: Generate's
 * editor sheet makes each one inert while it is open, and below 1024 a
 * full-viewport surface hangs its layout off `.sp-appshell`
 * (`[data-sp-fullscreen]` in socialpaint.css). */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ChromeProvider>
      <PhoneChromeProvider>
        <ShellFrame>{children}</ShellFrame>
      </PhoneChromeProvider>
    </ChromeProvider>
  );
}

function ShellFrame({ children }: { children: React.ReactNode }) {
  const narrow = useNarrowViewport();
  const { route, navigate } = useRouter();
  const { role } = useAuth();
  const override = usePhoneHeaderOverride();
  const screen = screenFor(route, role);
  const spec = narrow ? phoneChromeFor(route, screen) : null;
  const barName = useMemo(() => barNameFor(route, screen), [route, screen]);
  const back = override?.onBack ?? (spec?.back ? () => navigate(spec.back!) : undefined);
  // A page that asks before it is left (Quick edit with unpublished
  // changes) holds the header to its own Back while that guard is up.
  const showMenu = !!spec && !override?.onBack;
  const [menuOpen, setMenuOpen] = useState(false);
  const url = routeToUrl(route);

  // The drawer shuts on any move: a new address, the window widening past
  // the phone shell, or the guard above taking the menu away.
  useEffect(() => setMenuOpen(false), [url, narrow, showMenu]);
  // Escape shuts it.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const go = (target: Route) => {
    setMenuOpen(false);
    navigate(target);
  };

  return (
    <div className="sp-appshell" data-phone={narrow || undefined}>
      {!narrow && <Sidebar />}
      {showMenu && menuOpen && (
        <div className="sp-mobilebar__scrim" onClick={() => setMenuOpen(false)} aria-hidden />
      )}
      {spec && (
        <PhoneHeader
          kind={spec.kind}
          title={override?.title ?? spec.title}
          onBack={back}
          actions={override?.actions}
          lead={override?.lead}
          menu={
            showMenu
              ? {
                  open: menuOpen,
                  onToggle: () => setMenuOpen((open) => !open),
                  drawer: <NavDrawer open={menuOpen} onGo={go} />,
                }
              : undefined
          }
        />
      )}
      <main className="sp-main">
        <BarNameProvider value={barName}>{children}</BarNameProvider>
      </main>
    </div>
  );
}
