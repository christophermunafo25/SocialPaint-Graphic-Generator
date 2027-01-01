import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { BrandKit, FieldValues, TemplateField, TemplateSchema } from "@/lib/types";
import type { PublicWorkspace } from "@/lib/publicLink/client";
import { fieldSpans } from "@/lib/publicLink/fieldSpans";
import { CheckIcon, CopyIcon } from "@/app/components/icons";
import { BrandLockup } from "../components/BrandMark";
import { DetailField } from "../components/details/DetailsPanel";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { ErrorState } from "../components/ErrorState";
import { ActionBar } from "../components/mobile/ActionBar";
import { SchemaRenderer, type SchemaRendererHandle } from "../components/SchemaRenderer";
import { Button, CONFIRM_MS, FooterLinks, TextArea } from "../components/primitives";

/** Whose page it is and what it says at the top of the form. */
export interface PublicHead {
  workspace: PublicWorkspace | null;
  /** The link's heading, or the template's name when it has none. */
  heading: string;
}

/** Where the visitor is: filling in the details or, once a file exists, on
 * the caption that goes with it (D53). */
export type PublicStep = "details" | "caption";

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
  /** The same fields as they paint, a joined line once: its entries share
   * a row of the form. */
  memberFields: TemplateField[];
  onValueChange(fieldKey: string, value: string): void;
  maxLengthFor(field: TemplateField): number | undefined;
  errors: Record<string, string | undefined>;
  step: PublicStep;
  /** The second step's text, null on a template that has no caption. */
  caption: { value: string; onChange(next: string): void } | null;
  formRef: React.Ref<HTMLFormElement>;
  rendererRef: React.Ref<SchemaRendererHandle>;
  onWarnings(warnings: string[]): void;
  layoutWarning: string | null;
  /** Over the form's button: the status line, "Saved on this device". */
  footerLead?: React.ReactNode;
  /** The page is laid out for a phone or a tablet: its buttons are the
   * Action bar's (Phone/Fill, 2054:459), not the card's. */
  narrow: boolean;
  /** The step's buttons, at the foot of its card or in the Action bar. */
  actions: React.ReactNode;
}

/** The public link's page (D53; IV0Ei0G7eO76SbISnMBT6S 5:2 and 8:800), in
 * two steps. Two columns: on the left whose page it is, the heading, and
 * one card, the form with Download last until a file exists and then the
 * caption with Post to LinkedIn; on the right, held in view while the form
 * scrolls, the graphic as it fills, on a card of its own. The SocialPaint
 * credit and the legal links run along the foot. Under 1024 it is one
 * column in the same order, with the step's buttons in the Action bar. */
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
  memberFields,
  onValueChange,
  maxLengthFor,
  errors,
  step,
  caption,
  formRef,
  rendererRef,
  onWarnings,
  layoutWarning,
  footerLead,
  narrow,
  actions,
}: PublicFillViewProps) {
  const previewId = useId();
  const looks = template.variants ?? [];
  // Under 1024 Download is the Action bar's, so with nothing to fill in and
  // no variation to choose the form's card would stand empty.
  const hasForm = !narrow || looks.length > 1 || formFields.length > 0;
  const spans = useMemo(() => fieldSpans(formFields, memberFields), [formFields, memberFields]);

  // Focus follows the step: the button that was pressed leaves with its
  // card. The new card is as good as a new page, so its top comes into view
  // where a visitor far down a form would land under it.
  const captioning = step === "caption";
  const detailsRef = useRef<HTMLElement>(null);
  const captionTitleRef = useRef<HTMLHeadingElement>(null);
  const shownStep = useRef(step);
  useLayoutEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    const target = step === "caption" ? captionTitleRef.current : detailsRef.current;
    target?.focus({ preventScroll: true });
    showCard(target?.closest("section"));
  }, [step]);

  return (
    <div
      className="sp-pub"
      style={{ "--art-ratio": template.canvasWidth / template.canvasHeight } as React.CSSProperties}
    >
      <main className="sp-pub__page">
        <div className="sp-pub__main">
          <header className="sp-pub__intro">
            {head.workspace && (
              <div className="sp-pub__brand">
                <WorkspaceMark workspace={head.workspace} />
              </div>
            )}
            <h1 className="t-title-display sp-pub__title">{head.heading}</h1>
          </header>

          {hasForm && (
            <section
              ref={detailsRef}
              className="ui-card sp-pub__card"
              aria-label="Details"
              // Only where a step hands it the focus: Safari gives a pressed
              // button's to the nearest thing around it that takes one, and
              // on a page of one step that has to stay free for Download again.
              tabIndex={caption ? -1 : undefined}
              // Hidden and not gone while the caption is up: a photo's file
              // name and its uncropped original live in its field.
              hidden={captioning}
            >
              <form
                ref={formRef}
                className="sp-pub__form"
                noValidate
                onSubmit={(e) => e.preventDefault()}
              >
                {looks.length > 1 && (
                  <VariationPicker
                    schema={paintSchema}
                    values={values}
                    brandKit={brandKit}
                    // Numbered, never named (D27), as on the fill page.
                    options={looks.map((v, i) => ({ id: v.id, label: `Variation ${i + 1}` }))}
                    selectedId={lookId}
                    onSelect={onSelectLook}
                  />
                )}
                {formFields.length > 0 && (
                  <div className="sp-pub__fields">
                    {formFields.map((field, i) => (
                      <div key={field.id} className="sp-pub__field" data-span={spans[i]}>
                        <DetailField
                          field={field}
                          value={values[field.fieldKey] ?? ""}
                          onChange={(v) => onValueChange(field.fieldKey, v)}
                          maxLength={maxLengthFor(field) ?? field.maxLength}
                          error={errors[field.fieldKey]}
                          edited={false}
                          uploadSize="lg"
                          uploadPrompt={narrow ? "Upload image" : "Drag or upload image"}
                        />
                      </div>
                    ))}
                  </div>
                )}
                {(footerLead || !narrow) && (
                  <div className="sp-pub__foot">
                    {footerLead}
                    {!narrow && !captioning && <div className="sp-pub__actions">{actions}</div>}
                  </div>
                )}
              </form>
            </section>
          )}

          {caption && captioning && (
            <CaptionCard
              titleRef={captionTitleRef}
              value={caption.value}
              onChange={caption.onChange}
              actions={narrow ? null : actions}
            />
          )}
        </div>

        <section className="ui-card sp-pub__card sp-pub__preview" aria-labelledby={previewId}>
          <div className="sp-pub__live">
            <h2 id={previewId} className="t-label-m">
              Live preview
            </h2>
            <span className="t-label-m" aria-hidden>
              ·
            </span>
            <span className="t-label-m">
              {template.canvasWidth} × {template.canvasHeight} px
            </span>
          </div>
          {/* Canvas boundary: the form beside it keeps working even if the
              preview can't render this template. The error takes the stage's
              place in the card. */}
          <ErrorBoundary
            level="canvas"
            context={{ templateId: template.id }}
            resetKeys={[template, values]}
            fallback={(retry) => (
              <ErrorState
                title="We couldn't display this template."
                detail="Try again. If it keeps happening, tell whoever sent you this link."
                onRetry={retry}
              />
            )}
          >
            <div className="sp-pub__stage">
              <div className="sp-pub__art">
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
              </div>
            </div>
          </ErrorBoundary>
          {layoutWarning && (
            <p role="status" className="t-caption-m sp-pub__note">
              {layoutWarning}
            </p>
          )}
        </section>
      </main>

      <footer className="sp-pub__credit">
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
        <FooterLinks small className="sp-pub__legal" />
      </footer>
      {narrow && <ActionBar label={captioning ? "Post" : "Download"}>{actions}</ActionBar>}
    </div>
  );
}

/** Brings a card's top to the window's, unless enough of the card shows
 * already: it starts in the window's upper half. */
function showCard(card: HTMLElement | null | undefined) {
  if (!card) return;
  const { top } = card.getBoundingClientRect();
  if (top < 0 || top > window.innerHeight / 2) card.scrollIntoView({ block: "start" });
}

/** Whose page this is (premium polish D19): the workspace's primary logo,
 * or its name when it has none. A logo made for one ground sits on that
 * ground's plate when the page is the other. */
function WorkspaceMark({ workspace }: { workspace: PublicWorkspace }) {
  const { name, logo } = workspace;
  if (!logo) return <p className="t-label-m sp-pub__workspace">{name}</p>;
  return (
    <span className="sp-pub__logo" data-surfaces={logo.surfaces.join(" ")}>
      <img src={logo.url} alt={name} referrerPolicy="no-referrer" />
    </span>
  );
}

/** Variation: one tile per variation, each drawing the visitor's graphic in
 * it. */
function VariationPicker({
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
    <div className="ui-field">
      <div className="ui-field__row">
        <span id={labelId} className="t-label-s ui-field__label">
          Variation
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

/** The caption's card, the second step: its title with Copy caption at the
 * end of the row, the text, which the visitor can still edit, and the
 * step's buttons under it. The title takes the focus as the card arrives. */
function CaptionCard({
  titleRef,
  value,
  onChange,
  actions,
}: {
  titleRef: React.Ref<HTMLHeadingElement>;
  value: string;
  onChange(next: string): void;
  actions: React.ReactNode;
}) {
  const titleId = useId();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    // A denied or missing clipboard must not claim Copied: the button stays.
    if (!(await copyText(value))) return;
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), CONFIRM_MS);
  };
  return (
    <section className="ui-card sp-pub__card" aria-labelledby={titleId}>
      <header className="ui-card__header">
        <h2 ref={titleRef} id={titleId} className="t-label-m" tabIndex={-1}>
          Post caption
        </h2>
        <Button size="sm" icon={copied ? CheckIcon : CopyIcon} onClick={() => void copy()}>
          {copied ? "Copied" : "Copy caption"}
        </Button>
      </header>
      <TextArea
        aria-labelledby={titleId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="sp-pub__caption"
      />
      {actions && <div className="sp-pub__actions">{actions}</div>}
    </section>
  );
}
