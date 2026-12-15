import React from "react";
import { useAuth } from "@/lib/auth/AuthContext";
import { useNarrowViewport } from "@/lib/viewport";
import { screenFor, useRouter } from "../router";
import { Sidebar } from "./Sidebar";
import { ChromeProvider } from "./layout/ChromeContext";
import { PhoneHeader } from "./mobile/PhoneHeader";
import { TabBar } from "./mobile/TabBar";
import { PhoneChromeProvider, phoneChromeFor, usePhoneHeaderOverride } from "./mobile/phoneChrome";

/** The app frame (App shell 24:1943, Layout=Sidebar; Phone shell 2127:3301).
 * At 1024 and wider: the Sidebar and Main on surface/shell, a border/subtle
 * hairline between them, the window the frame, the Sidebar flush against
 * it (--layout-shell-inset) and only Main's content scrolling
 * (layout/Page.tsx). Below 1024 the phone shell: the Phone header under
 * the top safe area, the document scrolling, and on tab roots and the
 * screens pushed from them the floating Tab bar over the bottom safe area.
 * Focused flows (fill, bulk fill, a Generate thread, quick edit) hide the
 * Tab bar and show Back; their commit sits in the Action bar. Tenant brand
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
  const spec = narrow ? phoneChromeFor(route, screenFor(route, role)) : null;
  const back = override?.onBack ?? (spec?.back ? () => navigate(spec.back!) : undefined);

  return (
    <div className="sp-appshell" data-phone={narrow || undefined}>
      {!narrow && <Sidebar />}
      {spec && (
        <PhoneHeader
          kind={spec.kind}
          title={override?.title ?? spec.title}
          onBack={back}
          actions={override?.actions}
          lead={override?.lead}
        />
      )}
      <main className="sp-main">{children}</main>
      {spec?.tab && <TabBar role={role} active={spec.tab} onNavigate={navigate} />}
    </div>
  );
}
