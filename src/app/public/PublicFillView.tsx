import { ActionBar } from "../components/mobile/ActionBar";
import { useNarrowViewport } from "@/lib/viewport";
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import type { BrandKit, FieldValues, TemplateField, TemplateSchema } from "@/lib/types";
import type { PublicWorkspace } from "@/lib/publicLink/client";
import { postAuthor } from "@/lib/publicLink/postAuthor";
import { CheckIcon, CopyIcon, UserIcon } from "@/app/components/icons";
import { BrandLockup } from "../components/BrandMark";
import { DetailField } from "../components/details/DetailsPanel";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { ErrorState } from "../components/ErrorState";
import { SchemaRenderer, type SchemaRendererHandle } from "../components/SchemaRenderer";
import { CONFIRM_MS, FooterLinks, IconButton, TextArea } from "../components/primitives";

/** Whose page it is and what it says at the top of the form. */
export interface PublicHead {
  workspace: PublicWorkspace | null;
  /** The link's heading, or the template's name when it has none. */
  heading: string;
}

export interface PublicFillViewProps {
  head: PublicHead;
  /** The template as served, for its variations. */
  template: TemplateSchema;
  /** What the canvas paints (TemplateFill's paintSchema). */
  paintSchema: TemplateSchema;
  values: FieldValues;
  brandKit: BrandKit | null;
  instrument: boolean;
  variantId: string | null;
  /** The chosen variation's id, when the template has several. */
  lookId: string | null;
  onSelectLook(id: string): void;
  formFields: TemplateField[];
  /** The member fields the look shows, a joined line once, as it paints:
   * the post preview reads who posted it from these. */
  lineFields: TemplateField[];
  onValueChange(fieldKey: string, value: string): void;
  maxLengthFor(field: TemplateField): number | undefined;
  errors: Record<string, string | undefined>;
  caption: { value: string; onChange(next: string): void } | null;
  formRef: React.Ref<HTMLFormElement>;
  rendererRef: React.Ref<SchemaRendererHandle>;
  onWarnings(warnings: string[]): void;
  layoutWarning: string | null;
  /** Over the buttons: the status line, "Saved on this device". */
  footerLead?: React.ReactNode;
  actions: React.ReactNode;
}

/** The public link's page (Public Link Reimagined, `11:80`): the fill panel
 * on the left, with whose page it is, the heading, Style when the template
 * has several looks, every member field, Caption, and Download at its foot.
 * The rest is the stage, where the graphic sits in a post as it will be
 * shared, under the visitor's name and caption, with the SocialPaint credit
 * and the legal links along its foot. Under 1024 it is one column: the
 * heading, the post, the fields, and Download held to the window's foot. */
export function PublicFillView({
  head,
  template,
  paintSchema,
  values,
  brandKit,
  instrument,
  variantId,
  lookId,
  onSelectLook,
  formFields,
  lineFields,
  onValueChange,
  maxLengthFor,
  errors,
  caption,
  formRef,
  rendererRef,
  onWarnings,
  layoutWarning,
  footerLead,
  actions,
}: PublicFillViewProps) {
  const titleId = useId();
  /** Below 1024 Download is the Action bar's (Phone/Fill, 2054:459). */
  const narrow = useNarrowViewport();
  const looks = template.variants ?? [];
  const author = useMemo(() => postAuthor(lineFields, values), [lineFields, values]);
  const ratio = template.canvasWidth / template.canvasHeight;

  return (
    <div className="sp-pub" style={{ "--art-ratio": ratio } as React.CSSProperties}>
      <section className="sp-pub__panel" aria-labelledby={titleId}>
        <header className="sp-pub__brand">
          {head.workspace && <WorkspaceMark workspace={head.workspace} />}
        </header>
        <div className="sp-pub__scroll">
          <div className="sp-pub__intro">
            <h1 id={titleId} className="t-title-page sp-pub__title">
              {head.heading}
            </h1>
            <hr className="sp-pub__divider" />
          </div>
          <form
            ref={formRef}
            className="sp-pub__form"
            noValidate
            onSubmit={(e) => e.preventDefault()}
          >
            {looks.length > 1 && (
              <StylePicker
                schema={paintSchema}
                values={values}
                brandKit={brandKit}
                options={looks.map((v) => ({ id: v.id, label: v.name }))}
                selectedId={lookId}
                onSelect={onSelectLook}
              />
            )}
            <div className="sp-pub__fields">
              {formFields.map((field) => (
                <DetailField
                  key={field.id}
                  field={field}
                  value={values[field.fieldKey] ?? ""}
                  onChange={(v) => onValueChange(field.fieldKey, v)}
                  maxLength={maxLengthFor(field) ?? field.maxLength}
                  error={errors[field.fieldKey]}
                  edited={false}
                />
              ))}
            </div>
            {caption && <CaptionField value={caption.value} onChange={caption.onChange} />}
          </form>
        </div>
        {narrow ? (
          footerLead && <div className="sp-pub__foot">{footerLead}</div>
        ) : (
          <div className="sp-pub__foot">
            {footerLead}
            <div className="sp-pub__actions">{actions}</div>
          </div>
        )}
      </section>

      <section className="sp-pub__stage" aria-label="Preview">
        <div className="sp-pub__fit">
          <article className="sp-pub__post">
            <div className="sp-pub__author">
              <span className="sp-pub__avatar">
                {author.photo ? (
                  <img src={author.photo} alt="" />
                ) : (
                  <UserIcon size={20} className="ui-icon" aria-hidden />
                )}
              </span>
              <span className="sp-pub__who">
                <span className="t-label-m sp-pub__name" data-empty={author.name ? undefined : ""}>
                  {author.name ?? "Your name"}
                </span>
                {(author.title || author.titlePlaceholder) && (
                  <span
                    className="t-caption-m sp-pub__role"
                    data-empty={author.title ? undefined : ""}
                  >
                    {author.title ?? author.titlePlaceholder}
                  </span>
                )}
              </span>
            </div>
            {caption && caption.value.trim() && (
              <p className="t-body-m sp-pub__caption">{caption.value}</p>
            )}
            <div className="sp-pub__art">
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
                  onWarnings={onWarnings}
                  variantId={variantId}
                  emptyFields="hideOptional"
                />
              </ErrorBoundary>
            </div>
          </article>
        </div>
        {layoutWarning && (
          <p role="status" className="t-caption-m sp-pub__note">
            {layoutWarning}
          </p>
        )}
        <footer className="sp-pub__credit" data-theme="dark">
          <span className="sp-pub__made">
            <span className="t-caption-m">Made using</span>
            <a
              href="https://socialpaint.ai"
              target="_blank"
              rel="noreferrer noopener"
              className="ui-ring sp-pub__lockup"
              aria-label="SocialPaint"
            >
              <BrandLockup height={17} />
            </a>
          </span>
          <FooterLinks className="sp-pub__legal" />
        </footer>
      </section>
      {narrow && <ActionBar label="Download">{actions}</ActionBar>}
    </div>
  );
}

/** Whose page this is (premium polish D19): the workspace's primary logo,
 * or its name when it has none. A logo made for one ground sits on that
 * ground's plate when the panel is the other. */
function WorkspaceMark({ workspace }: { workspace: PublicWorkspace }) {
  const { name, logo } = workspace;
  if (!logo) return <p className="t-label-m sp-pub__workspace">{name}</p>;
  return (
    <span className="sp-pub__logo" data-surfaces={logo.surfaces.join(" ")}>
      <img src={logo.url} alt={name} referrerPolicy="no-referrer" />
    </span>
  );
}

/** Style: one tile per look, each drawing the visitor's graphic in it. */
function StylePicker({
  schema,
  values,
  brandKit,
  options,
  selectedId,
  onSelect,
}: {
  schema: TemplateSchema;
  values: FieldValues;
  brandKit: BrandKit | null;
  options: Array<{ id: string; label: string }>;
  selectedId: string | null;
  onSelect(id: string): void;
}) {
  const labelId = useId();
  const chosen = selectedId ?? options[0]?.id ?? null;
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const move = (from: number, step: number) => {
    const next = (from + step + options.length) % options.length;
    onSelect(options[next].id);
    refs.current[next]?.focus();
  };
  return (
    <div className="ui-field sp-pub__style">
      <div className="ui-field__row">
        <span id={labelId} className="t-label-s ui-field__label">
          Style
        </span>
      </div>
      <div className="sp-pub__looks" role="radiogroup" aria-labelledby={labelId}>
        {options.map((o, i) => {
          const on = o.id === chosen;
          return (
            <button
              key={o.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={o.label}
              tabIndex={on ? 0 : -1}
              className="ui-reset ui-ring sp-pub__look"
              onClick={() => onSelect(o.id)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                  e.preventDefault();
                  move(i, 1);
                } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                  e.preventDefault();
                  move(i, -1);
                }
              }}
            >
              <span className="sp-pub__lookwell">
                <span className="sp-pub__lookart">
                  <ErrorBoundary level="canvas" resetKeys={[schema, values]} fallback={() => null}>
                    <SchemaRenderer
                      schema={schema}
                      values={values}
                      brandKit={brandKit}
                      instrument={false}
                      variantId={o.id}
                      emptyFields="hideOptional"
                    />
                  </ErrorBoundary>
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Caption: the label with a copy button at the end of its row, over the
 * caption the visitor can still edit. */
/** Puts text on the clipboard. Where the async clipboard is missing or
 * refuses (an embedded page without the permission, an older browser), it
 * falls back to copying a selected off-screen text area. True when one of
 * the two took. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      area.remove();
    }
  }
}

function CaptionField({ value, onChange }: { value: string; onChange(next: string): void }) {
  const id = useId();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    // A denied or missing clipboard must not claim Copied: the icon stays.
    if (!(await copyText(value))) return;
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), CONFIRM_MS);
  };
  return (
    <div className="ui-field sp-pub__caption-field">
      <div className="ui-field__row">
        <label htmlFor={id} className="t-label-s ui-field__label">
          Caption
        </label>
        <IconButton
          variant="outline"
          size="sm"
          icon={copied ? CheckIcon : CopyIcon}
          label={copied ? "Copied" : "Copy caption"}
          onClick={() => void copy()}
        />
      </div>
      <TextArea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="sp-details__caption"
      />
    </div>
  );
}
