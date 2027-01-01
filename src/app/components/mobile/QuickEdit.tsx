import React, { useEffect, useMemo, useRef, useState } from "react";
import { EyeIcon, ImageIcon, TextIcon } from "@/app/components/icons";
import type { NewTemplateInput, TemplateField, TemplateSchema } from "@/lib/types";
import { stores } from "@/lib/stores";
import { useAsync } from "@/lib/useAsync";
import { useAuth } from "@/lib/auth/AuthContext";
import { useBrand } from "@/lib/brand/BrandContext";
import {
  applyVariantToFields,
  getVariant,
  hasVariants,
  variationColor,
} from "@/lib/templates/variants";
import { useRouter } from "../../router";
import { ConfirmDialog } from "../ConfirmDialog";
import { ErrorState } from "../ErrorState";
import { ImageSourceDialog, pickableAssets } from "../ImageSourceChooser";
import { Page } from "../layout/Page";
import { SchemaRenderer } from "../SchemaRenderer";
import { Button, ColorDot, IconButton, Skeleton, TextArea, Toast } from "../primitives";
import { ActionBar } from "./ActionBar";
import { Sheet } from "./Sheet";
import { TouchList, TouchRow } from "./TouchRow";
import { usePhoneHeader } from "./phoneChrome";
import { setEntryPatch } from "../builder/fieldOps";
import { joinedEntries } from "@/lib/templates/joinedLine";

/** The longest value a row shows; the Sheet holds the whole of it. */
const ROW_VALUE_MAX = 22;

const shortValue = (text: string) =>
  text.length > ROW_VALUE_MAX ? `${text.slice(0, ROW_VALUE_MAX - 1).trimEnd()}…` : text;

/** What quick edit can change on a field: the words of a text field (its
 * placeholder, or a fixed text's value; a joined line's are its entries'
 * placeholders, a row each) and a fixed image. Layout, sizes, layers and
 * styles stay on the desktop builder. */
type Editable =
  | {
      id: string;
      field: TemplateField;
      kind: "text";
      label: string;
      value: string;
      /** The change that writes `text` to the field. */
      patch(text: string): Partial<TemplateField>;
    }
  | { id: string; field: TemplateField; kind: "image"; value: string };

function editables(fields: TemplateField[]): Editable[] {
  const out: Editable[] = [];
  for (const field of fields) {
    if (field.type === "text" || field.type === "multiline") {
      const entries = joinedEntries(field);
      if (entries) {
        entries.forEach((e, i) =>
          out.push({
            id: `${field.id}:${e.key}`,
            field,
            kind: "text",
            label: e.label,
            value: e.placeholder ?? "",
            patch: (text) => setEntryPatch(field, i, { placeholder: text }),
          }),
        );
        continue;
      }
      const key = field.static ? "staticValue" : "placeholder";
      out.push({
        id: field.id,
        field,
        kind: "text",
        label: field.label,
        value: field[key] ?? "",
        patch: (text) => ({ [key]: text }),
      });
    } else if (field.type === "image" && field.static) {
      out.push({ id: field.id, field, kind: "image", value: field.staticValue ?? "" });
    }
  }
  return out;
}

/**
 * Quick edit (Phone/Quick edit 2056:910): an admin on a phone or tablet
 * changes a template's words, swaps its fixed images and looks at each
 * variation, then publishes from the Action bar. Each element is a Touch
 * row with its current value; a text opens a Sheet with a Touch Text area
 * and Done, its box outlined in editor/selection on the graphic. Back asks
 * before leaving unpublished changes. Saving goes through the same store
 * call the builder uses (stores.templates.update).
 */
export function QuickEdit({
  templateId,
  onDirtyChange,
}: {
  templateId: string;
  /** Told when unpublished changes appear or go, so the route can keep
   * Quick edit on screen while they exist (App.tsx). */
  onDirtyChange?(dirty: boolean): void;
}) {
  const { company } = useAuth();
  const { kit, assets } = useBrand();
  const { navigate } = useRouter();
  const loaded = useAsync(() => stores.templates.get(templateId), [templateId]);

  const [draft, setDraft] = useState<TemplateSchema | null>(null);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (loaded.status === "ready" && loaded.data) {
      setDraft(loaded.data);
      setDirty(false);
    }
  }, [loaded]);

  const [variantId, setVariantId] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [choosingImage, setChoosingImage] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [toast, setToast] = useState<{ message: string; n: number } | null>(null);
  const [confirmingPublish, setConfirmingPublish] = useState(false);
  const rowRefs = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange]);
  // Reload and closing the tab ask too, as the builder does.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const back = () => navigate({ name: "templateHub", templateId });
  usePhoneHeader({
    title: draft?.name,
    onBack: dirty ? () => setLeaving(true) : undefined,
    actions: draft ? (
      <IconButton
        variant="ghost"
        icon={EyeIcon}
        label="Preview"
        onClick={() => setPreviewing(true)}
      />
    ) : undefined,
  });

  const look = draft ? getVariant(draft, variantId) : undefined;
  // What each element shows in the chosen variation; one it hides is not
  // listed.
  const rows = useMemo(
    () => (draft ? editables(applyVariantToFields(draft.fields, look)) : []),
    [draft, look],
  );

  if (loaded.status === "error") {
    return (
      <Page>
        <ErrorState
          title="We couldn't load this template."
          detail="Check your connection and try again."
          onRetry={loaded.retry}
        />
      </Page>
    );
  }
  if (loaded.status === "ready" && !loaded.data) {
    return (
      <Page>
        <ErrorState
          title="We couldn't find this template."
          detail="It may have been deleted, or you may not have access to it."
          onRetry={() => window.location.reload()}
        />
      </Page>
    );
  }
  if (!draft) {
    return (
      <Page footer={false}>
        <div className="sp-quick" role="status" aria-busy="true" aria-label="Loading template">
          <div className="sp-quick__stage">
            <Skeleton width="100%" height="100%" radius="lg" />
          </div>
        </div>
      </Page>
    );
  }

  const editingRow = rows.find((r) => r.id === editing) ?? null;

  /** A fixed element's value the chosen variation overrides is written to
   * that variation; everything else to the field itself. */
  const writeField = (fieldId: string, patch: Partial<TemplateField>) => {
    setDraft((d) => {
      if (!d) return d;
      // Overrides are keyed by the field's fieldKey, not its id.
      const key = d.fields.find((f) => f.id === fieldId)?.fieldKey;
      const v = getVariant(d, variantId);
      const override = key ? v?.overrides[key] : undefined;
      if (v && key && override && "staticValue" in patch && override.staticValue !== undefined) {
        return {
          ...d,
          variants: (d.variants ?? []).map((x) =>
            x.id === v.id
              ? {
                  ...x,
                  overrides: {
                    ...x.overrides,
                    [key]: { ...override, staticValue: patch.staticValue },
                  },
                }
              : x,
          ),
        };
      }
      return { ...d, fields: d.fields.map((f) => (f.id === fieldId ? { ...f, ...patch } : f)) };
    });
    setDirty(true);
  };

  const openText = (row: Editable) => {
    setText(row.value);
    setEditing(row.id);
  };
  const doneText = () => {
    if (editingRow?.kind === "text" && text !== editingRow.value) {
      writeField(editingRow.field.id, editingRow.patch(text));
    }
    setEditing(null);
  };

  const uploadImage = async (fieldId: string, file: File) => {
    if (!company) return;
    try {
      const url = await stores.templates.uploadBackground(company.id, file, file.name);
      writeField(fieldId, { staticValue: url });
    } catch (e) {
      console.error("Quick edit image upload failed", e);
      setToast({ message: "We couldn't upload that image. Try again.", n: Date.now() });
    }
  };

  /** A draft goes out to the team only after a yes. */
  const requestPublish = () => {
    if (!dirty && draft.status === "published") return;
    if (draft.status !== "published") setConfirmingPublish(true);
    else void publish();
  };
  const publish = async () => {
    if (!company || publishing) return;
    setPublishing(true);
    try {
      const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = draft;
      const payload: NewTemplateInput = {
        ...rest,
        companyId: company.id,
        status: "published",
        name: rest.name.trim() || "Untitled template",
      };
      const saved = await stores.templates.update(draft.id, payload);
      setDraft(saved);
      setDirty(false);
      setToast({ message: "Published", n: Date.now() });
    } catch (e) {
      console.error("Quick edit publish failed", e);
      setToast({ message: "We couldn't publish. Try again.", n: Date.now() });
    } finally {
      setPublishing(false);
    }
  };

  // The edited box, outlined over the graphic in canvas percentages.
  const box = editingRow?.field;
  const outline = box && {
    left: `${((box.anchor === "center" ? box.x - box.width / 2 : box.x) / draft.canvasWidth) * 100}%`,
    top: `${((box.anchor === "center" ? box.y - box.height / 2 : box.y) / draft.canvasHeight) * 100}%`,
    width: `${(box.width / draft.canvasWidth) * 100}%`,
    height: `${(box.height / draft.canvasHeight) * 100}%`,
    transform: box.rotation ? `rotate(${box.rotation}deg)` : undefined,
  };

  const graphic = (
    <div
      className="sp-quick__art"
      style={{ "--art-ratio": draft.canvasWidth / draft.canvasHeight } as React.CSSProperties}
    >
      <SchemaRenderer
        schema={draft}
        values={{}}
        brandKit={kit}
        instrument={false}
        variantId={look?.id ?? null}
      />
      {outline && <span className="sp-quick__selection" style={outline} aria-hidden />}
    </div>
  );

  return (
    <Page footer={false}>
      <div className="sp-quick">
        <div className="sp-quick__stage">{graphic}</div>

        {hasVariants(draft) && (
          <div className="sp-quick__variation">
            <span id="quick-variation" className="t-label-m">
              Variation
            </span>
            <div className="sp-quick__dots" role="radiogroup" aria-labelledby="quick-variation">
              {(draft.variants ?? []).map((v, i) => (
                <button
                  key={v.id}
                  type="button"
                  role="radio"
                  aria-checked={look?.id === v.id}
                  aria-label={`Variation ${i + 1}`}
                  className="ui-reset ui-ring sp-quick__dot"
                  onClick={() => setVariantId(v.id)}
                >
                  <ColorDot
                    color={variationColor(draft, v)}
                    size={24}
                    selected={look?.id === v.id}
                  />
                </button>
              ))}
            </div>
          </div>
        )}

        {rows.length > 0 && (
          <section className="sp-quick__group" aria-labelledby="quick-elements">
            <h2 id="quick-elements" className="t-label-s sp-quick__label">
              Elements
            </h2>
            <TouchList framed>
              {rows.map((row) => (
                <TouchRow
                  key={row.id}
                  ref={(el) => {
                    if (el) rowRefs.current.set(row.id, el);
                    else rowRefs.current.delete(row.id);
                  }}
                  icon={row.kind === "text" ? TextIcon : ImageIcon}
                  label={row.kind === "text" ? row.label : row.field.label}
                  value={row.kind === "text" ? shortValue(row.value) : row.value ? "Image" : "Add"}
                  onClick={() =>
                    row.kind === "text" ? openText(row) : setChoosingImage(row.field.id)
                  }
                />
              ))}
            </TouchList>
          </section>
        )}
      </div>

      <ActionBar label="Publish" className="sp-action-bar--keep">
        <Button
          kind="primary"
          onClick={requestPublish}
          disabled={!dirty && draft.status === "published"}
          aria-disabled={publishing || undefined}
          aria-busy={publishing || undefined}
        >
          {publishing ? "Publishing…" : "Publish"}
        </Button>
      </ActionBar>

      <Sheet
        open={editingRow?.kind === "text"}
        onOpenChange={(open) => !open && setEditing(null)}
        title={editingRow?.kind === "text" ? editingRow.label : ""}
        kind="field"
        returnFocus={{ current: editing ? (rowRefs.current.get(editing) ?? null) : null }}
      >
        <TextArea
          aria-label={editingRow?.kind === "text" ? editingRow.label : "Text"}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          maxLength={editingRow?.field.maxLength}
        />
        <Button kind="primary" className="sp-quick__done" onClick={doneText}>
          Done
        </Button>
      </Sheet>

      <Sheet open={previewing} onOpenChange={setPreviewing} title="Preview" kind="field">
        <div className="sp-quick__preview">{graphic}</div>
      </Sheet>

      {choosingImage && (
        <ImageSourceDialog
          open
          onClose={() => setChoosingImage(null)}
          title="Replace image"
          assets={pickableAssets(assets)}
          selectedUrl={rows.find((r) => r.field.id === choosingImage)?.value || undefined}
          onPickAsset={(asset) => {
            writeField(choosingImage, { staticValue: asset.url });
            setChoosingImage(null);
          }}
          onPickFile={(file) => {
            const id = choosingImage;
            setChoosingImage(null);
            void uploadImage(id, file);
          }}
          accept="image/png,image/jpeg,image/svg+xml,image/webp"
        />
      )}

      <ConfirmDialog
        open={confirmingPublish}
        title="Publish this template?"
        description="It goes live in the Library for your team."
        confirmLabel="Publish"
        tone="primary"
        onCancel={() => setConfirmingPublish(false)}
        onConfirm={() => {
          setConfirmingPublish(false);
          void publish();
        }}
      />

      <ConfirmDialog
        open={leaving}
        title="Leave without publishing?"
        description="Your changes to this template haven't been published."
        confirmLabel="Discard changes"
        onCancel={() => setLeaving(false)}
        onConfirm={() => {
          setLeaving(false);
          back();
        }}
      />

      <div className="sp-fill-toast" aria-live="polite">
        <Toast
          open={toast !== null}
          message={toast?.message}
          messageKey={toast?.n}
          duration={4000}
          onTimeout={() => setToast(null)}
        />
      </div>
    </Page>
  );
}
