import React from "react";
import { Sidebar } from "./Sidebar";
import { ChromeProvider } from "./layout/ChromeContext";
import { useRouter } from "../router";

/** The app frame (every product frame of the ElevenLabs file, e.g.
 * 6010:2064; docs/design/elevenlabs/RULES.md section 10): the Sidebar and
 * Main on surface/page. At 1024 and wider the window is the frame, the
 * Sidebar flush against it with no inset (--layout-shell-inset), and only
 * Main's content scrolls (layout/Page.tsx). Below 1024 the mobile bar sits on top and the
 * document scrolls. Tenant brand kits style the graphics, never this shell.
 *
 * Every child of `.sp-appshell` but `main` is the app's chrome: Generate's
 * editor sheet makes each one inert while it is open, and below 1024 a
 * full-viewport surface hangs its layout off `.sp-appshell`
 * (`[data-sp-fullscreen]` in socialpaint.css). */
export function AppShell({ children }: { children: React.ReactNode }) {
  // The editor (Studio 04) takes the whole window at 1024 and wider: its
  // own top bar leads back, so the Sidebar steps out (shell.css).
  const { route } = useRouter();
  return (
    <ChromeProvider>
      <div className="sp-appshell" data-editor={route.name === "builder" || undefined}>
        <Sidebar />
        <main className="sp-main">{children}</main>
      </div>
    </ChromeProvider>
  );
}
