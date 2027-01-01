/** Marks the root with how the member last acted: `data-input="keyboard"`
 * after a key, `data-input="pointer"` after the pointer presses or moves.
 *
 * A menu shows the ring on the item the keyboard is on and never on the one
 * under the pointer. `:focus-visible` cannot tell the two apart there: a
 * menu moves focus to the item the pointer is over, and a trigger that
 * cancels pointerdown leaves the browser thinking the keyboard is in use.
 * primitives.css reads the attribute for that one rule.
 *
 * One set of listeners for the whole app, installed on first use. */
let installed = false;

/** The keys that take the focus somewhere, across the page or in a group. */
const MOVES = new Set(["Tab", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"]);
let moving = false;

export function trackInputModality(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const root = document.documentElement;
  const set = (mode: "keyboard" | "pointer", moves = false) => {
    moving = moves;
    if (root.dataset.input !== mode) root.dataset.input = mode;
  };
  let x = Number.NaN;
  let y = Number.NaN;
  window.addEventListener(
    "keydown",
    (e) => {
      // A modifier held on its own is not a move through the page.
      if (e.key === "Shift" || e.key === "Control" || e.key === "Alt" || e.key === "Meta") return;
      set("keyboard", MOVES.has(e.key));
    },
    true,
  );
  // Coming back to the window fires focus again on what already had it.
  window.addEventListener("blur", () => (moving = false));
  window.addEventListener("pointerdown", () => set("pointer"), true);
  window.addEventListener(
    "pointermove",
    (e) => {
      // A real move only: a pointer at rest still reports when the page
      // moves under it (a menu opening beneath it).
      if (e.clientX === x && e.clientY === y) return;
      x = e.clientX;
      y = e.clientY;
      set("pointer");
    },
    true,
  );
}

/** How the member last acted, as marked on the root (none before the first
 * key or pointer). */
export function inputModality(): "keyboard" | "pointer" | undefined {
  if (typeof document === "undefined") return undefined;
  const mode = document.documentElement.dataset.input;
  return mode === "keyboard" || mode === "pointer" ? mode : undefined;
}

/** Whether the member's last key is what moved the focus: Tab, or an arrow in
 * a group. A press never is, and neither is a menu or a dialog that closes
 * and hands the focus back to the button that opened it. */
export function movedByKey(): boolean {
  return moving;
}
