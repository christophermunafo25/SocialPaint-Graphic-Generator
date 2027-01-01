import { useEffect, type RefObject } from "react";

/** The editor's sheet is modal (aria-modal): while it is up, everything
 * outside it is inert. That is the chat column under the scrim, the page's
 * top bar and footer links, and the app's own chrome beside the page (the
 * sidebar, or below 1024 the phone header the sheet starts under, whose menu
 * would otherwise open over it).
 *
 * The chrome is found as the app shell's children that do not hold the page.
 * It and the page's own parts are found again when either set changes, since
 * the sidebar becomes the phone header and the bar comes and goes as the
 * window narrows. Dialogs opened from the sheet portal to <body>, outside
 * the shell, and stay live. The panel keeps Tab inside itself too. */
export function useSheetInert(active: boolean, chatRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const chat = chatRef.current;
    if (!active || !chat) return;
    const shell = chat.closest(".sp-appshell");
    const frame = chat.closest(".sp-frame");
    const made = new Set<HTMLElement>();
    const apply = () => {
      const chrome = Array.from(shell?.children ?? []).filter((el) => !el.contains(chat));
      const around = Array.from(frame?.querySelectorAll(".sp-frame__head, .sp-frame__foot") ?? []);
      for (const el of [chat, ...around, ...chrome]) {
        if (el instanceof HTMLElement && !el.inert) {
          el.inert = true;
          made.add(el);
        }
      }
    };
    apply();
    const swaps = new MutationObserver(apply);
    if (shell) swaps.observe(shell, { childList: true });
    if (frame) swaps.observe(frame, { childList: true });
    return () => {
      swaps.disconnect();
      for (const el of made) el.inert = false;
    };
  }, [active, chatRef]);
}
