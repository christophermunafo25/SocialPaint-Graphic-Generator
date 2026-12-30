import React, { useEffect, useId, useRef, useState } from "react";
import { CloseIcon } from "@/app/components/icons";
import type { FieldValues, TemplateField } from "@/lib/types";
import type { CaptionRun } from "@/lib/caption";
import { isRequiredField } from "@/lib/templates/fieldRules";
import { addPhotoPlaceholder } from "@/lib/templates/fieldCopy";
import { useImagePick } from "../imagePick";
import { ImageSourceDialog } from "../ImageSourceChooser";
import {
  ColorDot,
  Field,
  IconButton,
  Input,
  SegmentedControl,
  Select,
  TextArea,
  Upload,
  CONFIRM_MS,
  type UploadSize,
} from "../primitives";
import { useRovingSelect } from "../primitives/roving";

export interface DetailsLook {
  /** With a `color` on every option, the variation is picked by its Color
   *  dot (Fill panel 37:1904); otherwise by a Segmented control. */
  options: Array<{ id: string; label: string; color?: string }>;
  selectedId: string | null;
  onSelect(id: string): void;
}

export interface DetailsCaption {
  value: string;
  onChange(next: string): void;
  /** Edited, in the template chat. */
  edited?: boolean;
  /** A generated caption's own copy button in the field too (judgement
   * call 10), the template chat's. The fill page and the public link keep
   * the label row's Copy alone (premium polish D19, CJ, 2026-11-25). */
  copyInField?: boolean;
  /** The caption as runs while it still follows the fields: at rest the
   *  words that came from a field read on text/primary and the template's
   *  own on text/secondary (Caption box, J63). */
  runs?: CaptionRun[] | null;
}

export interface DetailsPanelProps {
  /** "Details" on the fill page, "Edit details" in the template chat. */
  title: string;
  /** The title names the region for assistive tech only (the Fill panel
   *  draws no title, 37:1904). */
  titleHidden?: boolean;
  /** The footer is the form's last item, 24 under the caption, rather
   *  than held at the panel's foot (Fill panel, J64). */
  footerInFlow?: boolean;
  /** The header's close button (the template chat's Edit details). */
  onClose?(): void;
  closeLabel?: string;
  /** Generate's size switch (13:3312): which draft the stage shows and
   * Download PNG exports, as a Segmented control under the title. */
  sizeSwitch?: DetailsLook | null;
  /** Generate's preview stage, under the size switch. */
  stage?: React.ReactNode;
  /** The variation (a look in the schema), as a Segmented control, when the
   * template has more than one. */
  look?: DetailsLook | null;
  /** The member fields to show, in the template's order. */
  fields?: TemplateField[];
  values?: FieldValues;
  onValueChange?(fieldKey: string, value: string): void;
  /** The field rows, built by the caller from DetailField, in place of
   * `fields` (the template chat, whose rows edit a draft). */
  fieldRows?: React.ReactNode;
  /** A field's character cap, where the brand sets one. */
  maxLengthFor?(field: TemplateField): number | undefined;
  /** A field's error line: a required value missing, or the value too long. */
  errors?: Record<string, string | undefined>;
  /** Edited markers (the template chat only): the value differs from when
   * the panel opened. */
  isEdited?(fieldKey: string): boolean;
  caption?: DetailsCaption | null;
  /** The footer's buttons. */
  footer?: React.ReactNode;
  /** Above the footer's row, full width (Generate's Save to library). */
  footerLead?: React.ReactNode;
  /** The form the fields sit in, for focusFirstInvalid; it is also the
   * fields' scroller. */
  formRef?: React.Ref<HTMLFormElement>;
  /** The panel itself, and what the caller puts on it (the template chat's
   * Escape and focus handling). */
  panelRef?: React.Ref<HTMLElement>;
  panelProps?: React.HTMLAttributes<HTMLElement>;
  closeRef?: React.Ref<HTMLButtonElement>;
  className?: string;
}

/**
 * The Details panel (new look, 156:782 and 13:8148): one component,
 * configured per place (PHASE-4.md §9 D4). The fill page titles it
 * "Details" (new brand, 2322:918); the template chat "Edit details", with a
 * close button. The fields come from the template in both: Variation,
 * every member field (a photo as the Upload control), then Caption, whose
 * label row carries Copy, its one copy control unless the caption is a
 * generated one (`copyInField`). The fields scroll inside the panel; the
 * title and the footer stay put.
 */
export function DetailsPanel({
  title,
  titleHidden,
  footerInFlow,
  onClose,
  closeLabel = "Close",
  sizeSwitch,
  stage,
  look,
  fields = [],
  values = {},
  onValueChange,
  fieldRows,
  maxLengthFor,
  errors = {},
  isEdited,
  caption,
  footer,
  footerLead,
  formRef,
  panelRef,
  panelProps,
  closeRef,
  className,
}: DetailsPanelProps) {
  const titleId = useId();
  const lookLabelId = useId();
  const lookOptions = look?.options ?? [];
  const dots = useRovingSelect(
    lookOptions,
    lookOptions.findIndex((o) => o.id === look?.selectedId),
    (o) => look?.onSelect(o.id),
  );
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);

  const copyCaption = async () => {
    if (!caption) return;
    await navigator.clipboard.writeText(caption.value);
    setCopied(true);
    window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopied(false), CONFIRM_MS);
  };

  // Below 1024 the fill page moves its buttons to the Action bar and
  // passes no footer, so nothing is drawn here.
  const foot =
    footer == null && !footerLead ? null : footerLead ? (
      <div className="sp-details__footer">
        {footerLead}
        <div className="sp-details__foot">{footer}</div>
      </div>
    ) : (
      <div className="sp-details__foot">{footer}</div>
    );

  return (
    <section
      ref={panelRef}
      aria-labelledby={titleId}
      {...panelProps}
      className={["sp-details", className].filter(Boolean).join(" ")}
    >
      <div className={titleHidden ? "sp-live" : "sp-details__head"}>
        <h2 id={titleId} className="t-title-card">
          {title}
        </h2>
        {onClose && (
          <IconButton
            ref={closeRef}
            variant="ghost"
            size="sm"
            icon={CloseIcon}
            label={closeLabel}
            onClick={onClose}
          />
        )}
      </div>

      {sizeSwitch && sizeSwitch.options.length > 1 && (
        <SegmentedControl
          aria-label="Size"
          options={sizeSwitch.options}
          selectedId={sizeSwitch.selectedId}
          onSelect={sizeSwitch.onSelect}
          className="sp-details__look"
        />
      )}
      {stage}

      <form
        ref={formRef}
        className="sp-details__fields"
        noValidate
        onSubmit={(e) => e.preventDefault()}
      >
        {look &&
          look.options.length > 1 &&
          (look.options.every((o) => o.color) ? (
            <>
              <div className="ui-field">
                <div className="ui-field__row">
                  <span id={lookLabelId} className="t-label-s ui-field__label">
                    Variation
                  </span>
                </div>
                <div role="radiogroup" aria-labelledby={lookLabelId} className="sp-details__dots">
                  {look.options.map((o, i) => {
                    const on = o.id === look.selectedId;
                    return (
                      <button
                        key={o.id}
                        {...dots.itemProps(i)}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        aria-label={o.label}
                        title={o.label}
                        className="ui-reset ui-ring sp-details__dot"
                        onClick={() => look.onSelect(o.id)}
                      >
                        <ColorDot color={o.color as string} size={24} selected={on} />
                      </button>
                    );
                  })}
                </div>
              </div>
              <hr className="sp-details__divider" />
            </>
          ) : (
            <div className="ui-field">
              <div className="ui-field__row">
                <span id={lookLabelId} className="t-label-s ui-field__label">
                  Variation
                </span>
              </div>
              <SegmentedControl
                aria-labelledby={lookLabelId}
                options={look.options}
                selectedId={look.selectedId}
                onSelect={look.onSelect}
                className="sp-details__look"
              />
            </div>
          ))}

        {fieldRows}
        {fields.map((field) => (
          <DetailField
            key={field.id}
            field={field}
            value={values[field.fieldKey] ?? ""}
            onChange={(v) => onValueChange?.(field.fieldKey, v)}
            maxLength={maxLengthFor?.(field) ?? field.maxLength}
            error={errors[field.fieldKey]}
            edited={isEdited?.(field.fieldKey) ?? false}
          />
        ))}

        {caption && (
          <Field
            label="Caption"
            edited={caption.edited}
            action={{ label: copied ? "Copied" : "Copy", onClick: () => void copyCaption() }}
          >
            <CaptionArea caption={caption} copied={copied} onCopy={() => void copyCaption()} />
          </Field>
        )}
        {footerInFlow && foot}
      </form>

      {!footerInFlow && foot}
    </section>
  );
}

/** The caption's Text area. While the caption follows the fields it reads
 * as finished content at rest: the field words on text/primary over the
 * template's words on text/secondary, drawn by a copy of its text under
 * the area's own, which stays the one control (Caption box, J63). Pointing
 * at it gives the field look, and focus shows every word as typed. */
function CaptionArea({
  caption,
  copied,
  onCopy,
  ...control
}: {
  caption: DetailsCaption;
  copied: boolean;
  onCopy(): void;
  /** The id and aria props Field gives its control. */
  id?: string;
  "aria-invalid"?: React.AriaAttributes["aria-invalid"];
  "aria-describedby"?: string;
}) {
  const runsRef = React.useRef<HTMLSpanElement>(null);
  // One wrapper whether or not the runs show, so typing the first
  // character (which stops the caption following the fields) never swaps
  // the root and remounts the area under the cursor.
  return (
    <span className="sp-caption-box" data-runs={caption.runs ? "" : undefined}>
      <TextArea
        {...control}
        value={caption.value}
        onChange={(e) => caption.onChange(e.target.value)}
        // The runs scroll with the area where it cannot grow to fit.
        onScroll={(e) => {
          if (runsRef.current) runsRef.current.scrollTop = e.currentTarget.scrollTop;
        }}
        className="sp-details__caption"
        copy={
          caption.copyInField && caption.value.trim()
            ? { label: "Copy caption", onCopy, copied }
            : undefined
        }
      />
      {caption.runs && (
        <span ref={runsRef} className="sp-caption-box__runs" aria-hidden>
          {caption.runs.map((r, i) =>
            r.fromField ? (
              <span key={i} className="sp-caption-box__field">
                {r.text}
              </span>
            ) : (
              <React.Fragment key={i}>{r.text}</React.Fragment>
            ),
          )}
        </span>
      )}
    </span>
  );
}

/** One field row of the panel: the Field with the control its type takes
 * (Input, TextArea, Select, or the Upload row for a photo). */
export function DetailField({
  field,
  value,
  onChange,
  maxLength,
  error,
  edited,
  optional: optionalProp,
  controlId,
  uploadSize,
  uploadPrompt,
}: {
  field: TemplateField;
  value: string;
  onChange(value: string): void;
  maxLength?: number;
  error?: string;
  edited: boolean;
  /** Whether it can stay empty; by default, from the field. */
  optional?: boolean;
  /** The control's id, for a caller that focuses it. */
  controlId?: string;
  /** A photo field's size: Large is a drop zone (the public link page). */
  uploadSize?: UploadSize;
  /** What an empty photo field reads, in place of Add and its label ("Add a
   * photo"). */
  uploadPrompt?: string;
}) {
  const optional = optionalProp ?? !isRequiredField(field);
  if (field.type === "image") {
    return (
      <PhotoField
        field={field}
        value={value}
        onChange={onChange}
        error={error}
        edited={edited}
        optional={optional}
        controlId={controlId}
        size={uploadSize}
        prompt={uploadPrompt}
      />
    );
  }
  const required = isRequiredField(field) || undefined;
  return (
    <Field label={field.label} error={error} edited={edited} optional={optional}>
      {field.type === "multiline" ? (
        <TextArea
          id={controlId}
          value={value}
          maxLength={maxLength}
          placeholder={field.placeholder ?? field.label}
          aria-required={required}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : field.type === "select" ? (
        <Select
          id={controlId}
          ariaLabel={field.label}
          value={value || undefined}
          placeholder={field.placeholder || "Select…"}
          options={(field.options ?? []).map((o) => ({ value: o, label: o }))}
          onSelect={onChange}
        />
      ) : (
        <Input
          id={controlId}
          value={value}
          maxLength={maxLength}
          placeholder={field.placeholder ?? field.label}
          aria-required={required}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </Field>
  );
}

/** A photo field (PHASE-4.md §9 D5): the Upload row, one button that opens
 * today's picker (brand images or a device file; the device alone where no
 * brand is loaded, as on the public link page). A file dropped on the row
 * takes the same road, and every pick opens the cropper. Once there is a
 * photo, Adjust crop on the label row opens the cropper again, on the
 * uncropped original when it was picked on this page. */
function PhotoField({
  field,
  value,
  onChange,
  error,
  edited,
  optional,
  controlId,
  size,
  prompt,
}: {
  field: TemplateField;
  value: string;
  onChange(value: string): void;
  error?: string;
  edited: boolean;
  optional: boolean;
  controlId?: string;
  size?: UploadSize;
  prompt?: string;
}) {
  // The picked file's or brand image's name. Not part of the values (a
  // value is the cropped picture itself), so a photo that arrived another
  // way shows the field's label.
  const [name, setName] = useState("");
  const [asking, setAsking] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const pick = useImagePick({
    aspect: field.aspectRatio ?? field.width / field.height,
    current: value,
    onPicked: (image) => {
      setName(image.name);
      onChange(image.dataUrl);
    },
  });
  const placeholder = prompt ?? addPhotoPlaceholder(field.label);
  const shownName = value ? name || field.label : "";

  const open = () => {
    if (pick.brandAssets.length > 0) setAsking(true);
    else fileRef.current?.click();
  };

  return (
    <>
      {pick.cropper}
      <ImageSourceDialog
        open={asking}
        onClose={() => setAsking(false)}
        assets={pick.brandAssets}
        onPickAsset={pick.pickAsset}
        onPickFile={pick.pickFile}
        accept="image/png,image/jpeg,image/webp"
        title={value ? "Replace image" : placeholder}
      />
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) pick.pickFile(file);
        }}
      />
      <Field
        label={field.label}
        error={error ?? pick.error}
        edited={edited}
        optional={optional}
        action={value ? { label: "Adjust crop", onClick: pick.recrop } : undefined}
      >
        <UploadField
          id={controlId}
          size={size}
          placeholder={placeholder}
          note={value ? "Cropped to fit" : "JPG, PNG or WebP"}
          thumbnail={value || null}
          fileName={shownName}
          // The row's text is its state; the name says the field and what a
          // press does.
          aria-label={
            value ? `${field.label}: ${shownName}. Replace` : `${field.label}: ${placeholder}`
          }
          onClick={open}
          onDropFile={pick.pickFile}
          removeLabel={value ? `Remove ${field.label}` : undefined}
          onRemove={() => {
            setName("");
            onChange("");
          }}
        />
      </Field>
    </>
  );
}

/** Upload field (36:715): the Upload control in its field appearance, with
 * the remove button on its end once filled. It takes the id and aria props
 * Field gives its control and hands them to the Upload. */
function UploadField({
  removeLabel,
  onRemove,
  ...upload
}: React.ComponentProps<typeof Upload> & { removeLabel?: string; onRemove(): void }) {
  const wrap = useRef<HTMLSpanElement>(null);
  return (
    <span ref={wrap} className="ui-upload-field" data-size={upload.size}>
      <Upload {...upload} appearance="field" />
      {removeLabel && (
        <IconButton
          variant="ghost"
          size="sm"
          icon={CloseIcon}
          label={removeLabel}
          className="ui-upload-field__remove"
          onClick={() => {
            onRemove();
            // The button leaves with the photo; focus goes back to the field.
            wrap.current?.querySelector<HTMLElement>(".ui-upload")?.focus();
          }}
        />
      )}
    </span>
  );
}
