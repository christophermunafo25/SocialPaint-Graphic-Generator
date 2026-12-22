import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  CopyIcon,
  EyeClosedIcon,
  EyeIcon,
  FrameIcon,
  LayersIcon,
  PenIcon,
  TrashIcon,
} from "@/app/components/icons";
import type { TemplateSchema } from "@/lib/types";
import { stores } from "@/lib/stores";
import { useAsync } from "@/lib/useAsync";
import { useAuth } from "@/lib/auth/AuthContext";
import { versionName } from "@/lib/templates/reflow";
import type { CanvasSize } from "@/lib/templates/platforms";
import { sameSize } from "@/lib/templates/families";
import { useRouter } from "../../router";
import { ConfirmDialog } from "../ConfirmDialog";
import { ChooseSizeDialog, type SizesState } from "../builder/SizeGallery";
import { Toast, type RowMenuGroup } from "../primitives";
import { SIZE_TAKEN, SizesDialog, familyOf } from "./SizesDialog";

/** A name no other template has: `base`, then `base 2`, 3, and so on. */
function freeName(base: string, taken: Iterable<string>): string {
  const names = new Set(taken);
  let name = base;
  for (let n = 2; names.has(name); n++) name = `${base} ${n}`;
  return name;
}

/** What a template's More menu does, shared by Creator's library (Studio
 * 01) and a template's hub (03): Edit, Duplicate, Make another size, Sizes
 * (the template's size family), then Publish or Unpublish, and Delete, each as the library has always done it.
 * Returns the menu's groups for a template, the dialogs and Toast they
 * open (render `elements` once), and `notify` for the page's own toasts.
 *
 * `templates` are the workspace's templates, every status: they name a copy
 * and make up a size family. Empty while they load.
 * `onChanged` runs after a publish, unpublish or duplicate; `onDeleted`
 * after a delete; `onSizesChanged` after a link or removal in Sizes
 * (`onChanged` when absent). `returnFocus` is where a closing dialog hands focus when
 * the menu it came from is gone. */
export function useTemplateActions({
  templates,
  onChanged,
  onDeleted,
  onSizesChanged = onChanged,
  returnFocus,
  edit = true,
}: {
  templates: readonly TemplateSchema[];
  onChanged(): void;
  onDeleted(t: TemplateSchema): void;
  onSizesChanged?(): void;
  returnFocus: React.RefObject<HTMLElement | null>;
  /** False where the page has its own Edit design (the hub). */
  edit?: boolean;
}) {
  const { company } = useAuth();
  const { navigate } = useRouter();
  const names = templates.map((t) => t.name);
  // The last list that loaded, so a reload after a link or removal doesn't
  // close Sizes while it runs.
  const loaded = useRef<readonly TemplateSchema[]>(templates);
  if (templates.length > 0) loaded.current = templates;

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
  /** Template whose Sizes is open, read from the list so a link or removal
   * shows once the list reloads. */
  const [sizesForId, setSizesForId] = useState<string | null>(null);
  const sizesFor = loaded.current.find((t) => t.id === sizesForId) ?? null;
  /** Where Choose a size, Sizes and Delete hand focus back: the menu they came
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

  const toggleStatus = async (t: TemplateSchema) => {
    await stores.templates.setStatus(t.id, t.status === "published" ? "draft" : "published");
    onChanged();
  };

  const duplicate = async (t: TemplateSchema) => {
    try {
      const copy = await stores.templates.duplicate(t.id, freeName(`${t.name} copy`, names));
      notify("Duplicated.", 4000);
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
    // A custom size can name one the family has; a version there could
    // never join it, so none is made.
    const taken = familyOf(t, loaded.current).some((m) =>
      sameSize(m, { canvasWidth: target.width, canvasHeight: target.height }),
    );
    if (taken) {
      notify(SIZE_TAKEN, 6000);
      return;
    }
    try {
      const copy = await stores.templates.duplicate(
        t.id,
        freeName(versionName(t.name, target), names),
      );
      navigate({
        name: "builder",
        templateId: copy.id,
        reflow: `${target.width}x${target.height}`,
        family: t.id,
      });
    } catch (e) {
      console.error("Version create failed", e);
      notify("Couldn't create the version. Try again.", 4000);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    const gone = deleting;
    await stores.templates.delete(gone.id);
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
        {
          label: "Sizes",
          icon: LayersIcon,
          movesFocus: true,
          onSelect: () => {
            fromOpenMenu();
            setSizesForId(t.id);
          },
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

  // Choose a size leaves out the sizes the template's family already has.
  const versionFamily = versionFor ? familyOf(versionFor, loaded.current) : [];
  const versionSizes: SizesState =
    sizes.status === "ready"
      ? {
          status: "ready",
          sizes: sizes.sizes.filter(
            (s) =>
              !versionFamily.some(
                (m) =>
                  m.id !== versionFor?.id &&
                  sameSize(m, { canvasWidth: s.width, canvasHeight: s.height }),
              ),
          ),
        }
      : sizes;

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
        state={versionSizes}
        current={
          versionFor ? { width: versionFor.canvasWidth, height: versionFor.canvasHeight } : null
        }
        onPick={(size) => versionFor && void createVersion(versionFor, size)}
        returnFocus={dialogReturn}
      />
      {sizesFor && (
        <SizesDialog
          template={sizesFor}
          templates={loaded.current}
          onClose={() => setSizesForId(null)}
          onChanged={onSizesChanged}
          onMakeSize={() => {
            setSizesForId(null);
            setVersionFor(sizesFor);
          }}
          returnFocus={dialogReturn}
        />
      )}
    </>
  );

  return { menuFor, elements, notify, makeAnotherSize };
}
