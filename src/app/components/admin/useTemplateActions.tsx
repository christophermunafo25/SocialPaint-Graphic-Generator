import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  CopyIcon,
  EyeClosedIcon,
  EyeIcon,
  FrameIcon,
  PenIcon,
  TrashIcon,
} from "@/app/components/icons";
import type { TemplateSchema } from "@/lib/types";
import { stores } from "@/lib/stores";
import { useAsync } from "@/lib/useAsync";
import { useAuth } from "@/lib/auth/AuthContext";
import { versionName } from "@/lib/templates/reflow";
import type { CanvasSize } from "@/lib/templates/platforms";
import { useRouter } from "../../router";
import { ConfirmDialog } from "../ConfirmDialog";
import { ChooseSizeDialog, type SizesState } from "../builder/SizeGallery";
import { Toast, type RowMenuGroup } from "../primitives";

/** A name no other template has: `base`, then `base 2`, 3, and so on. */
function freeName(base: string, taken: Iterable<string>): string {
  const names = new Set(taken);
  let name = base;
  for (let n = 2; names.has(name); n++) name = `${base} ${n}`;
  return name;
}

/** What a template's More menu does, shared by Creator's library (Studio
 * 01) and a template's hub (03): Edit, Duplicate, Make another size, then
 * Publish or Unpublish, and Delete, each as the library has always done it.
 * Returns the menu's groups for a template, the dialogs and Toast they
 * open (render `elements` once), and `notify` for the page's own toasts.
 *
 * `names` are the workspace's template names, for a copy's name.
 * `onChanged` runs after a publish, unpublish or duplicate; `onDeleted`
 * after a delete. `returnFocus` is where a closing dialog hands focus when
 * the menu it came from is gone. */
export function useTemplateActions({
  names,
  onChanged,
  onDeleted,
  returnFocus,
  edit = true,
}: {
  names: readonly string[];
  onChanged(): void;
  onDeleted(t: TemplateSchema): void;
  returnFocus: React.RefObject<HTMLElement | null>;
  /** False where the page has its own Edit design (the hub). */
  edit?: boolean;
}) {
  const { company } = useAuth();
  const { navigate } = useRouter();

  // The Toast owns its time (PROMPT.md section 7.2); each message keeps its
  // own length, and n restarts it for a repeat.
  const [toast, setToast] = useState<{ message: string; ms: number; n: number } | null>(null);
  const notify = useCallback((message: string, ms: number) => {
    setToast((prev) => ({ message, ms, n: (prev?.n ?? 0) + 1 }));
  }, []);
  // Duplicate hands over to the editor a moment after its toast.
  const hopTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(hopTimer.current), []);

  const [deleting, setDeleting] = useState<TemplateSchema | null>(null);
  /** Template whose Make another size is open (Choose a size). */
  const [versionFor, setVersionFor] = useState<TemplateSchema | null>(null);
  /** Where Choose a size and Delete hand focus back: the menu they came
   * from while it is still there, else `returnFocus`. */
  const dialogReturn = useRef<HTMLElement | null>(null);
  const fromOpenMenu = () => {
    dialogReturn.current =
      document.querySelector<HTMLElement>('.ui-rowmenu[aria-expanded="true"]') ??
      returnFocus.current;
  };

  // The workspace's enabled sizes, for Choose a size.
  const sizesState = useAsync<CanvasSize[]>(
    () => (company ? stores.companies.listCanvasSizes(company.id) : Promise.resolve([])),
    [company],
  );
  const sizes: SizesState =
    sizesState.status === "ready"
      ? { status: "ready", sizes: sizesState.data }
      : sizesState.status === "error"
        ? { status: "error", retry: sizesState.retry }
        : { status: "loading" };

  /** Publish or unpublish from the menu. Publishing holds to the editor's
   * rules, a real name and something on the canvas, and a failure says so
   * rather than leaving the badge as it was without a word. */
  const toggleStatus = async (t: TemplateSchema) => {
    const publishing = t.status !== "published";
    if (publishing && (!t.name.trim() || t.name.trim() === "Untitled template")) {
      notify("Name the template before you publish.", 4000);
      return;
    }
    if (publishing && t.fields.length === 0) {
      notify("Add an element before you publish.", 4000);
      return;
    }
    try {
      await stores.templates.setStatus(t.id, publishing ? "published" : "draft");
      onChanged();
    } catch (e) {
      console.error("Status change failed", e);
      notify(publishing ? "Couldn't publish. Try again." : "Couldn't unpublish. Try again.", 4000);
    }
  };

  const duplicate = async (t: TemplateSchema) => {
    try {
      const copy = await stores.templates.duplicate(t.id, freeName(`${t.name} copy`, names));
      notify("Duplicated", 4000);
      onChanged();
      // The person duplicating is about to edit it: the toast covers the hop.
      window.clearTimeout(hopTimer.current);
      hopTimer.current = window.setTimeout(
        () => navigate({ name: "builder", templateId: copy.id }),
        600,
      );
    } catch (e) {
      console.error("Duplicate failed", e);
      notify("Couldn't duplicate. Try again.", 4000);
    }
  };

  /** Make another size: duplicate (the original is never touched), then
   * open the copy with the reflow handoff so the editor reflows it for
   * review. Named from what the size means ("Hiring announcement, Story"). */
  const createVersion = async (t: TemplateSchema, target: { width: number; height: number }) => {
    setVersionFor(null);
    try {
      const copy = await stores.templates.duplicate(
        t.id,
        freeName(versionName(t.name, target), names),
      );
      navigate({
        name: "builder",
        templateId: copy.id,
        reflow: `${target.width}x${target.height}`,
      });
    } catch (e) {
      console.error("Version create failed", e);
      notify("Couldn't create the version. Try again.", 4000);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    const gone = deleting;
    try {
      await stores.templates.delete(gone.id);
    } catch (e) {
      console.error("Delete failed", e);
      setDeleting(null);
      notify("Couldn't delete the template. Try again.", 4000);
      return;
    }
    // The menu goes with the card, so focus goes to the page's own place.
    dialogReturn.current = returnFocus.current;
    setDeleting(null);
    onDeleted(gone);
  };

  const makeAnotherSize = (t: TemplateSchema, from?: HTMLElement | null) => {
    if (from) dialogReturn.current = from;
    else fromOpenMenu();
    setVersionFor(t);
  };

  const menuFor = (t: TemplateSchema): RowMenuGroup[] => [
    {
      items: [
        ...(edit
          ? [
              {
                label: "Edit",
                icon: PenIcon,
                movesFocus: true,
                onSelect: () => navigate({ name: "builder", templateId: t.id }),
              },
            ]
          : []),
        { label: "Duplicate", icon: CopyIcon, onSelect: () => void duplicate(t) },
        {
          label: "Make another size",
          icon: FrameIcon,
          movesFocus: true,
          onSelect: () => makeAnotherSize(t),
        },
      ],
    },
    {
      items: [
        t.status === "published"
          ? { label: "Unpublish", icon: EyeClosedIcon, onSelect: () => void toggleStatus(t) }
          : { label: "Publish", icon: EyeIcon, onSelect: () => void toggleStatus(t) },
        {
          label: "Delete",
          icon: TrashIcon,
          movesFocus: true,
          onSelect: () => {
            fromOpenMenu();
            setDeleting(t);
          },
        },
      ],
    },
  ];

  const elements = (
    <>
      {/* The fill page's toast position: centred at the foot of the page. */}
      <div className="sp-fill-toast" aria-live="polite">
        <Toast
          open={toast !== null}
          message={toast?.message}
          messageKey={toast?.n}
          duration={toast?.ms}
          onTimeout={() => setToast(null)}
        />
      </div>
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete template "${deleting?.name ?? ""}"?`}
        description="This cannot be undone."
        confirmLabel="Delete template"
        returnFocus={dialogReturn}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
      {/* Make another size: Choose a size, marking the template's own. */}
      <ChooseSizeDialog
        open={versionFor !== null}
        onOpenChange={(next) => !next && setVersionFor(null)}
        state={sizes}
        current={
          versionFor ? { width: versionFor.canvasWidth, height: versionFor.canvasHeight } : null
        }
        onPick={(size) => versionFor && void createVersion(versionFor, size)}
        returnFocus={dialogReturn}
      />
    </>
  );

  return { menuFor, elements, notify, makeAnotherSize };
}
