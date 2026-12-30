import React, { useEffect, useMemo, useRef, useState } from "react";
import type { BrandKit, FieldValues, TemplateField, TemplateSchema } from "@/lib/types";
import { isRequiredField } from "@/lib/templates/fieldRules";
import { filledIn, lineLimitErrors, withEntryFields } from "@/lib/templates/entryFields";
import { requiredError } from "@/lib/templates/fieldCopy";
import { captionRuns, mergeCaption } from "@/lib/caption";
import { resolveFieldStyle } from "@/lib/brand/resolveStyle";
import {
  applyVariantToSchema,
  getVariant,
  hasVariants,
  variationColor,
} from "@/lib/templates/variants";
import { ErrorBoundary } from "./ErrorBoundary";
import { ErrorState } from "./ErrorState";
import { SchemaRenderer, type SchemaRendererHandle } from "./SchemaRenderer";
import { ExportAssetError, type ExportOutcome } from "@/lib/render/exportPng";
import { celebrate } from "@/lib/celebrate";
import { openLinkedInComposer, postedMessage } from "@/lib/share/linkedin";
import { LinkedinMono } from "@/lib/templates/platformIcons";
import { DownloadIcon } from "@/app/components/icons";
import { DetailsPanel } from "./details/DetailsPanel";
import { ActionBar } from "./mobile/ActionBar";
import { useNarrowViewport } from "@/lib/viewport";
import { Button, FooterLinks, Toast, focusFirstInvalid } from "./primitives";
import type { IconComponent } from "./primitives/cx";
import { PublicFillView, type PublicHead, type PublicStep } from "../public/PublicFillView";

interface TemplateFillProps {
  template: TemplateSchema;
  brandKit: BrandKit | null;
  values: FieldValues;
  onValuesChange(next: FieldValues): void;
  /** Record open/download usage through the authenticated store. False on
   * the public path, which has no session and counts its own events through
   * the link's own endpoint. */
  instrument?: boolean;
  /** Fired after an export that actually produced a graphic (a dismissed
   * share sheet is not one). `variantId` is the look it was exported in,
   * undefined on a single-variant template. */
  onExported?(outcome: Exclude<ExportOutcome, "canceled">, variantId?: string): void;
  /** Fired when the person sends the graphic to LinkedIn. Reported on the
   * CLICK, not on a confirmed post: LinkedIn tells us nothing about what
   * happens in their composer, so intent is the honest thing to measure.
   * Fires even when the popup is blocked: the intent was the same. */
  onShared?(): void;
  /** Whether member-fillable image fields are offered. A public link can turn
   * them off; the member path never does. */
  allowUploads?: boolean;
  /** Rendered in the panel above its buttons. The public page puts its
   * status line here, "Saved on this device". */
  footer?: React.ReactNode;
  /** Where the form sits: the fill page in the app frame, which holds it to
   * the window, or the public link page, which scrolls. */
  variant?: "member" | "public";
  /** The public page's head: whose page it is and its heading. */
  head?: PublicHead;
  /** Whether the form is laid out for a phone or a tablet, its buttons in
   * the Action bar. The window's width says so, except where the form is
   * drawn in a frame of its own (the link editor's Device preview). */
  narrow?: boolean;
}

type ToastKind = "downloaded" | "shared" | "error" | "linkedin" | "popup-blocked";

/** Today's export messages, on the Toast primitive. A hand-off to LinkedIn
 * writes its own (`postedMessage`). */
const TOAST_COPY = {
  downloaded: "Graphic downloaded. It's in your downloads folder.",
  shared: "Graphic shared. Sent through your device's share sheet.",
  error: "Couldn't export the graphic. Try again. If it keeps failing, upload any images again.",
};

/** How long each stays up. After a hand-off to LinkedIn there is the most
 * to read, and something left to do. */
const TOAST_MS: Record<ToastKind, number> = {
  downloaded: 4000,
  shared: 4000,
  error: 6000,
  linkedin: 8000,
  "popup-blocked": 8000,
};

/** LinkedIn's own mark, the one the platform chips draw, as a Button takes
 * an icon: Button passes `size`, and the mark goes by width and height. */
const LinkedInIcon: IconComponent = ({ size = 16, ...rest }) => (
  <LinkedinMono width={size} height={size} data-icon="linkedin" {...rest} />
);

/** THE fill surface (new brand, 2322:918; decision 9): the graphic on its
 * stage on the left, with Terms and Privacy under it, and the Details panel
 * on the right: Variation when the template has several, every member
 * field at once, then Caption, with Download last in the form's flow (J64). Once
 * a file exists, Download again and Post to LinkedIn take its place.
 *
 * The public link page draws the same state in its own layout
 * (PublicFillView), in two steps: the form, then the caption once a file
 * exists (D53). So a fix in one is a fix in both, and the PNG a stranger
 * exports from a link is byte-identical to the one a member exports from
 * the library.
 * Fillers change field CONTENT only; every guardrail the admin locked
 * travels with the schema and applies here regardless of who is filling. */
export function TemplateFill({
  template,
  brandKit,
  values,
  onValuesChange,
  instrument = true,
  onExported,
  onShared,
  allowUploads = true,
  footer,
  variant: place = "member",
  head,
  narrow: framed,
}: TemplateFillProps) {
  /** Variations (looks in the schema). The chosen one changes nothing about
   * the VALUES: they are keyed by fieldKey, which every variation shares,
   * so switching keeps every entry. */
  const multiLook = hasVariants(template);
  /** Below 1024 Download is the Action bar's (Phone/Fill, 2054:544). */
  const windowNarrow = useNarrowViewport();
  const narrow = framed ?? windowNarrow;
  const [variantId, setVariantId] = useState<string | null>(null);
  const look = getVariant(template, variantId);
  /** The schema as the chosen variation renders it: the form reads from
   * this too, so an element hidden in it is not asked for. */
  const rendered = useMemo(() => applyVariantToSchema(template, variantId), [template, variantId]);
  /** What the canvas paints. On a link with uploads switched off, image
   * fields are not member fields for this visitor: they keep their designed
   * artwork whatever their optional flag. */
  const paintSchema = useMemo(
    () =>
      allowUploads
        ? template
        : {
            ...template,
            fields: template.fields.map((f) =>
              f.type === "image" && f.optional ? { ...f, optional: undefined } : f,
            ),
          },
    [template, allowUploads],
  );

  // Fixed elements render on the graphic like any field, but nobody fills
  // them in. Image fields drop out too when the link has uploads off.
  const memberFields = useMemo(
    () =>
      (rendered.fields ?? []).filter(
        (f) =>
          !f.static &&
          f.type !== "shape" &&
          f.type !== "icon" &&
          (allowUploads || f.type !== "image"),
      ),
    [rendered, allowUploads],
  );
  /** The inputs: a joined line is filled as its entries, one input each. */
  const formFields = useMemo(() => withEntryFields(memberFields), [memberFields]);
  /** The limit the form enforces: a bound type style's, else the field's
   * own. An entry has its joined line's, which the entries share. */
  const maxLengthFor = (field: TemplateField): number | undefined =>
    resolveFieldStyle(field, brandKit).maxLength;
  const missingRequired = useMemo(
    () => formFields.filter((f) => isRequiredField(f) && !filledIn(memberFields, values, f)),
    [formFields, memberFields, values],
  );
  /** A joined line whose entries run past its limit together. Said as
   * the member types, and Download waits until they fit. */
  const overLimit = useMemo(
    () => lineLimitErrors(memberFields, values, (f) => resolveFieldStyle(f, brandKit).maxLength),
    [memberFields, values, brandKit],
  );

  /** The caption follows the fields until the person types in it. */
  const [caption, setCaption] = useState<string | null>(null);
  const shownCaption = caption ?? mergeCaption(template, values);

  /** Set by a refused Download: from then on an empty required field shows
   * its error, and filling it clears it. Each refusal takes the person to
   * the first one. */
  const [checked, setChecked] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (attempt > 0 && formRef.current) focusFirstInvalid(formRef.current);
  }, [attempt]);
  const errors = useMemo<Record<string, string | undefined>>(
    () => ({
      ...(checked
        ? Object.fromEntries(missingRequired.map((f) => [f.fieldKey, requiredError(f)]))
        : {}),
      ...overLimit,
    }),
    [checked, missingRequired, overLimit],
  );

  const [exporting, setExporting] = useState(false);
  /** A file exists: Download again, and Post to LinkedIn leads. */
  const [downloaded, setDownloaded] = useState(false);
  /** A public link with a caption asks for the details first, and brings the
   * caption in once a file exists (D53). Without one it is the form alone,
   * as the fill page is. */
  const twoSteps = place === "public" && template.captionTemplate.trim() !== "";
  const [step, setStep] = useState<PublicStep>("details");
  // n tells a repeat of the same message from the last one, so the Toast
  // restarts its time (PROMPT.md section 7.2).
  const [toast, setToast] = useState<{ kind: ToastKind; message: string; n: number } | null>(null);
  const lastToast = useRef<{ kind: ToastKind } | null>(null);
  const rendererRef = useRef<SchemaRendererHandle>(null);
  const downloadRef = useRef<HTMLButtonElement>(null);
  /** Text at its minimum size that still doesn't fit: said under the
   * graphic; shortening the entry is the fix. */
  const [layoutWarnings, setLayoutWarnings] = useState<string[]>([]);

  // Safari leaves a clicked button without focus: once a file exists,
  // keep the person's place by handing it to Download again. In two steps
  // the focus follows the step instead (PublicFillView).
  useEffect(() => {
    if (!downloaded || twoSteps) return;
    const active = document.activeElement;
    if (!active || active === document.body || !active.isConnected) downloadRef.current?.focus();
  }, [downloaded, twoSteps]);

  const showToast = (kind: ToastKind, message: string) => {
    setToast((prev) => ({ kind, message, n: (prev?.n ?? 0) + 1 }));
  };
  // The kind of the toast showing or leaving, so its region and its time
  // hold while it eases out.
  if (toast) lastToast.current = toast;
  const toastKind = (toast ?? lastToast.current)?.kind;

  const setValue = (fieldKey: string, value: string) =>
    onValuesChange({ ...values, [fieldKey]: value });

  /** A required field still empty, or a joined line too long: show the
   * errors and take the person to the first one. Returns whether it did. */
  const sendToMissing = (): boolean => {
    if (missingRequired.length === 0 && Object.keys(overLimit).length === 0) return false;
    setChecked(true);
    setAttempt((n) => n + 1);
    return true;
  };

  const handleDownload = async () => {
    if (exporting || sendToMissing() || !rendererRef.current) return;
    setExporting(true);
    try {
      const outcome = await rendererRef.current.exportPng();
      // Canceling the share sheet needs no confirmation of anything.
      if (outcome !== "canceled") {
        // It starts where the button is, so before the step takes it away.
        celebrate(downloadRef.current);
        setDownloaded(true);
        if (twoSteps) setStep("caption");
        showToast(outcome, TOAST_COPY[outcome]);
        onExported?.(outcome, look?.id);
      }
    } catch (e) {
      console.error("Export failed", e);
      // Only an ExportAssetError message is filler-facing: it says WHICH
      // image is missing, which the generic line cannot.
      showToast(
        "error",
        e instanceof ExportAssetError
          ? `Couldn't export the graphic. ${e.message}`
          : TOAST_COPY.error,
      );
    } finally {
      setExporting(false);
    }
  };

  /** Hand the caption to LinkedIn's composer. The graphic does NOT go with
   * it (LinkedIn takes no image from a URL), so the person attaches the
   * file they downloaded; the toast says so. */
  const handlePostToLinkedIn = async () => {
    if (sendToMissing()) {
      // Emptied while the file was being made. The field is on the form, and
      // in two steps that is off the page until the step brings it back.
      if (twoSteps) setStep("details");
      return;
    }
    const handoff = openLinkedInComposer(shownCaption);
    onShared?.();
    const { opened, copied } = await handoff;
    showToast(
      opened ? "linkedin" : "popup-blocked",
      postedMessage({ opened, copied, caption: shownCaption }),
    );
  };

  /** Post to LinkedIn leads: there is a file, and in two steps the form
   * isn't back up asking for the next one. */
  const posting = twoSteps ? step === "caption" : downloaded;
  /** Something to go back to the form for. */
  const editable = multiLook || formFields.length > 0;

  // Download always draws as the page's enabled primary (CJ,
  // 2026-11-25): pressed before every required field has a value, it shows
  // each missing field's error and takes the person to the first. Only
  // while a file is being made is it aria-disabled; it keeps its place in
  // the tab order then, and a press does nothing.
  const downloadButton = (
    <Button
      key="download"
      ref={downloadRef}
      kind={posting ? "neutral" : "primary"}
      size="lg"
      icon={posting ? undefined : DownloadIcon}
      className={posting ? undefined : "sp-details__grow"}
      onClick={() => void handleDownload()}
      aria-disabled={exporting || undefined}
      aria-busy={exporting || undefined}
    >
      {exporting ? "Generating…" : posting ? "Download again" : "Download"}
    </Button>
  );
  const editButton = (
    <Button key="edit" size="lg" onClick={() => setStep("details")}>
      Edit details
    </Button>
  );
  const postButton = (
    <Button
      key="post"
      kind="primary"
      size="lg"
      icon={LinkedInIcon}
      className="sp-details__grow"
      onClick={() => void handlePostToLinkedIn()}
    >
      Post to LinkedIn
    </Button>
  );
  const actions = (
    <>
      {twoSteps && posting && editable ? editButton : downloadButton}
      {posting && postButton}
    </>
  );

  const toastRegion = (
    <div className="sp-fill-toast" aria-live={toastKind === "error" ? "assertive" : "polite"}>
      <Toast
        open={toast !== null}
        message={toast?.message}
        messageKey={toast?.n}
        duration={TOAST_MS[toastKind ?? "downloaded"]}
        onTimeout={() => setToast(null)}
      />
    </div>
  );

  if (place === "public") {
    return (
      <>
        {toastRegion}
        <PublicFillView
          head={head ?? { workspace: null, heading: template.name }}
          template={template}
          paintSchema={paintSchema}
          values={values}
          brandKit={brandKit}
          instrument={instrument}
          variantId={variantId}
          lookId={multiLook ? (look?.id ?? null) : null}
          onSelectLook={setVariantId}
          formFields={formFields}
          memberFields={memberFields}
          onValueChange={setValue}
          maxLengthFor={maxLengthFor}
          errors={errors}
          step={step}
          caption={twoSteps ? { value: shownCaption, onChange: setCaption } : null}
          formRef={formRef}
          rendererRef={rendererRef}
          onWarnings={setLayoutWarnings}
          layoutWarning={layoutWarnings[0] ?? null}
          footerLead={footer}
          narrow={narrow}
          actions={actions}
        />
      </>
    );
  }

  return (
    <>
      {toastRegion}

      <div className="sp-fill" data-place={place}>
        {/* The stage (2322:931), with Terms and Privacy under it. */}
        <div className="sp-fill__preview">
          <div className="sp-fill__stage">
            <div
              className="sp-fill__art"
              style={
                {
                  "--art-ratio": template.canvasWidth / template.canvasHeight,
                } as React.CSSProperties
              }
            >
              {/* Canvas boundary: the form beside it keeps working even if
                  the preview can't render this template. */}
              <ErrorBoundary
                level="canvas"
                context={{ templateId: template.id }}
                resetKeys={[template, values]}
                fallback={(retry) => (
                  <ErrorState
                    title="We couldn't display this template."
                    detail="Your other templates are fine. Try again, and tell your admin about this one if it keeps happening."
                    onRetry={retry}
                  />
                )}
              >
                <SchemaRenderer
                  ref={rendererRef}
                  schema={paintSchema}
                  values={values}
                  brandKit={brandKit}
                  instrument={instrument}
                  onWarnings={setLayoutWarnings}
                  variantId={variantId}
                  emptyFields="hideOptional"
                />
              </ErrorBoundary>
            </div>
          </div>
          {layoutWarnings.length > 0 && (
            <p role="status" className="t-caption-m sp-fill__note">
              {layoutWarnings[0]}
            </p>
          )}
          <FooterLinks className="sp-fill__legal" />
        </div>

        <DetailsPanel
          title="Details"
          titleHidden
          footerInFlow
          className="sp-fill__details"
          look={
            multiLook
              ? {
                  // Numbered, never named (D27), each shown by its dot.
                  options: (template.variants ?? []).map((v, i) => ({
                    id: v.id,
                    label: `Variation ${i + 1}`,
                    color: variationColor(template, v),
                  })),
                  selectedId: look?.id ?? null,
                  onSelect: setVariantId,
                }
              : null
          }
          fields={formFields}
          values={values}
          onValueChange={setValue}
          maxLengthFor={maxLengthFor}
          errors={errors}
          caption={
            template.captionTemplate
              ? {
                  value: shownCaption,
                  onChange: setCaption,
                  runs: caption === null ? captionRuns(template, values) : null,
                }
              : null
          }
          formRef={formRef}
          footerLead={narrow ? undefined : footer}
          footer={narrow ? undefined : actions}
        />
      </div>
      {narrow && (
        <ActionBar label="Download">
          {footer}
          {actions}
        </ActionBar>
      )}
    </>
  );
}
