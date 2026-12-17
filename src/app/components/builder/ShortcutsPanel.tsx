import React, { useEffect } from "react";
import { Modal } from "../primitives";

interface Row {
  keys: string;
  what: string;
}

interface Section {
  title: string;
  rows: Row[];
}

/** Every shortcut the canvas answers to, grouped the way an admin thinks
 * about them. This panel exists because several of the best ones — alt-click
 * to reach an element underneath, shift to lock a drag to one axis, ⌘ to
 * suppress snapping — leave no trace on screen and were otherwise
 * undiscoverable. Opened with ? and closed with Escape. */
function sections(isMac: boolean): Section[] {
  const mod = isMac ? "⌘" : "Ctrl";
  const alt = isMac ? "⌥" : "Alt";
  return [
    {
      title: "Tools",
      rows: [
        { keys: "V", what: "Move and select" },
        { keys: "T", what: "Text" },
        { keys: "R", what: "Rectangle" },
        { keys: "O", what: "Ellipse" },
        { keys: "L", what: "Line" },
        { keys: "M", what: "Image" },
        { keys: "⇧ + letter", what: "Keep the tool active for more than one draw" },
        { keys: "Esc", what: "Back to Move" },
      ],
    },
    {
      title: "View",
      rows: [
        { keys: `${mod} +`, what: "Zoom in" },
        { keys: `${mod} −`, what: "Zoom out" },
        { keys: `${mod} 0`, what: "Zoom to 100%" },
        { keys: "⇧ 1", what: "Zoom to fit" },
        { keys: "⇧ 2", what: "Zoom to selection" },
        { keys: "Space + drag", what: "Pan" },
        { keys: "Middle-drag", what: "Pan" },
        { keys: "Scroll", what: "Pan" },
        { keys: `${mod} scroll`, what: "Zoom about the pointer" },
      ],
    },
    {
      title: "Selecting",
      rows: [
        { keys: "Drag empty canvas", what: "Rubber-band select" },
        { keys: `${mod} A`, what: "Select everything" },
        { keys: "⇧ drag", what: "Add to the selection" },
        { keys: "⇧ click", what: "Add or remove one element" },
        { keys: `${mod} click`, what: "Select at any depth" },
        { keys: `${alt} click`, what: "Reach the element underneath, then the one under that" },
        {
          keys: "Double-click",
          what: "Select inside a group, edit fixed text in place, or name a member field",
        },
        { keys: "Enter", what: "Select the children" },
        { keys: "⇧ Enter", what: "Select the parent" },
        { keys: "Esc", what: "Deselect" },
      ],
    },
    {
      title: "Moving and resizing",
      rows: [
        { keys: "Arrows", what: "Nudge 1px" },
        { keys: "⇧ arrows", what: "Nudge 10px" },
        { keys: "⇧ drag", what: "Lock the move to one axis" },
        { keys: "⇧ resize", what: "Keep the proportions" },
        { keys: `${alt} resize`, what: "Resize from the centre" },
        { keys: `${mod} drag`, what: "Suppress snapping" },
        { keys: "Corner zones", what: "Rotate; ⇧ snaps to 15°" },
      ],
    },
    {
      title: "Editing",
      rows: [
        { keys: `${mod} Z`, what: "Undo" },
        { keys: isMac ? "⇧⌘ Z" : "Ctrl Y", what: "Redo" },
        { keys: `${mod} C / X / V`, what: "Copy, cut, paste" },
        { keys: `${alt}${mod} C / V`, what: "Copy and paste the style only" },
        { keys: `${mod} D`, what: "Duplicate" },
        { keys: `${mod} G`, what: "Group" },
        { keys: isMac ? "⇧⌘ G" : "Ctrl Shift G", what: "Ungroup" },
        { keys: "⇧ A", what: "Add auto layout" },
        { keys: "Delete", what: "Delete the selection" },
        { keys: "?", what: "Open and close this list" },
      ],
    },
  ];
}

/** Shortcuts panel (2169:2587): every shortcut the canvas answers to, in
 * the groups an admin thinks in, each row what it does beside its Kbd.
 * Opened with ? and closed with Escape, on the shared Modal. */
export function ShortcutsPanel({ isMac, onClose }: { isMac: boolean; onClose(): void }) {
  // ? closes the list as it opened it; the dialog holds focus, so the
  // builder's own key handler never sees it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "?") return;
      e.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <Modal
      open
      onOpenChange={(next) => !next && onClose()}
      title="Keyboard shortcuts"
      titleStyle="card"
      className="sp-shortcuts-dialog"
    >
      <div className="sp-shortcuts">
        {sections(isMac).map((section) => (
          <section key={section.title} className="sp-shortcuts__group">
            <h3 className="t-label-xs sp-shortcuts__title">{section.title}</h3>
            <dl className="sp-shortcuts__rows">
              {section.rows.map((row) => (
                <div key={row.keys + row.what} className="sp-shortcuts__row">
                  <dt className="t-body-s sp-shortcuts__what">{row.what}</dt>
                  <dd className="sp-shortcuts__keys">
                    <kbd className="t-caption-m ui-kbd">{row.keys}</kbd>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Modal>
  );
}
