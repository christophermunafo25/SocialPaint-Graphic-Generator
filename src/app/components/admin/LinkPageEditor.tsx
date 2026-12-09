import React, { useMemo, useState } from "react";
import type { TemplateSchema } from "@/lib/types";
import {
  PAGE_COLOR_KEYS,
  PAGE_HEADING_MAX,
  PAGE_MESSAGE_MAX,
  readPageText,
  type PageColorKey,
  type PageStyle,
} from "@/lib/publicLink/pageStyle";
import { pageLook } from "@/lib/publicLink/pageLook";
import { BrandMark } from "../BrandMark";
import { ColorControl } from "../ColorControl";
import { SignedImg } from "../SignedImg";
import { TemplateThumbnail } from "../TemplateThumbnail";
import { Button, Field, Input, Modal, ModalActions, Select, TextArea } from "../primitives";

/** A link's own page (migration 0053): the words its admin wrote for the
 * people opening it, and its look. Null and an empty look are the defaults:
 * no words, the primary logo, and the house colors. */
export interface LinkPage {
  heading: string | null;
  message: string | null;
  pageStyle: PageStyle | null;
}

export const NO_PAGE: LinkPage = { heading: null, message: null, pageStyle: null };

/** Whether a page has anything of its own. */
export function isCustomPage(page: LinkPage): boolean {
  return Boolean(
    page.heading || page.message || (page.pageStyle && Object.keys(page.pageStyle).length > 0),
  );
}

const PAGE_STYLE_KEYS = ["logo", ...PAGE_COLOR_KEYS] as const;

const sameStyle = (a: PageStyle | null, b: PageStyle | null): boolean =>
  PAGE_STYLE_KEYS.every((key) => (a?.[key] ?? null) === (b?.[key] ?? null));

/** The parts of a page that a save changes, and only those, so a save that
 * changes nothing sends nothing and the link's audit trail names only
 * what moved. */
export function pageChanges(before: LinkPage, after: LinkPage): Partial<LinkPage> {
  const changes: Partial<LinkPage> = {};
  if ((before.heading ?? null) !== (after.heading ?? null)) changes.heading = after.heading;
  if ((before.message ?? null) !== (after.message ?? null)) changes.message = after.message;
  if (!sameStyle(before.pageStyle, after.pageStyle)) changes.pageStyle = after.pageStyle;
  return changes;
}

/** One of the workspace's logos, as the editor offers it. */
export interface PageLogoOption {
  id: string;
  name: string;
  url: string;
  surfaces?: Array<"dark" | "light">;
  createdAt: string;
}

/** What the editor knows of the workspace: its name and logos for the logo
 * choice, and the template for the preview's graphic. */
export interface PageContext {
  workspaceName: string;
  logos: PageLogoOption[];
  primaryLogoId: string | null;
  /** Whether `logos` is the workspace's whole list (the brand loaded), so a
   * logo missing from it is truly gone. */
  logosKnown: boolean;
  template?: TemplateSchema;
}

export const NO_PAGE_CONTEXT: PageContext = {
  workspaceName: "",
  logos: [],
  primaryLogoId: null,
  logosKnown: false,
};

const isLogoMode = (logo: string): boolean => logo === "name" || logo === "none";

/** A style without a logo that has since left the workspace. The editor
 * already shows the primary in its place, as the page does, and the server
 * refuses an id that is not one of the workspace's logos, so keeping it
 * would block every save. Kept while the logos are not known. */
function withoutGoneLogo(style: PageStyle, context: PageContext): PageStyle {
  const { logo } = style;
  if (!logo || isLogoMode(logo) || !context.logosKnown) return style;
  return context.logos.some((l) => l.id === logo) ? style : withStyle(style, "logo", undefined);
}

/** The logo "primary" stands for, as public-template picks it: the kit's
 * primary while it is one of the logos, else the oldest. */
function primaryLogo(context: PageContext): PageLogoOption | null {
  const { logos, primaryLogoId } = context;
  const byAge = [...logos].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return logos.find((l) => l.id === primaryLogoId) ?? byAge[0] ?? null;
}

/** The logo choices: the primary, the workspace's other logos by name, the
 * name instead, or nothing at all. With no logos, the default already shows
 * the name. */
function logoOptions(context: PageContext): Array<{ value: string; label: string }> {
  const primary = primaryLogo(context);
  if (!primary) {
    return [
      { value: "primary", label: "Workspace name" },
      { value: "none", label: "No logo or name" },
    ];
  }
  return [
    { value: "primary", label: "Primary logo" },
    ...context.logos
      .filter((l) => l.id !== primary.id)
      .map((l) => ({ value: l.id, label: l.name || "Untitled logo" })),
    { value: "name", label: "Workspace name" },
    { value: "none", label: "No logo or name" },
  ];
}

/** What the top of the page shows for a choice: a logo, the name, or
 * nothing. A logo that is gone falls back to the primary, as on the page. */
function headerFor(
  choice: string | undefined,
  context: PageContext,
): { logo: PageLogoOption } | { name: string } | null {
  if (choice === "none") return null;
  if (choice === "name") return { name: context.workspaceName };
  const logo = context.logos.find((l) => l.id === choice) ?? primaryLogo(context);
  return logo ? { logo } : { name: context.workspaceName };
}

function withStyle<K extends keyof PageStyle>(
  style: PageStyle,
  key: K,
  value: PageStyle[K] | undefined,
): PageStyle {
  const next = { ...style };
  if (value === undefined) delete next[key];
  else next[key] = value;
  return next;
}

const COLOR_ROWS: Array<{ key: PageColorKey; label: string }> = [
  { key: "pageColor", label: "Page color" },
  { key: "stageColor", label: "Behind the graphic" },
  { key: "buttonColor", label: "Button color" },
];

/** Customize page: a link's words and look beside a live picture of the
 * page they make. The words go under the header in Title/Page and Body/L;
 * the colors stand in for the page's ground, the stage behind the graphic
 * and the primary button, and the page's theme follows its color so the
 * words on it read (pageLook.ts). */
export function LinkPageEditor({
  open,
  page,
  context,
  variantId,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  page: LinkPage;
  context: PageContext;
  /** The look the link opens on, for the preview's graphic. */
  variantId?: string | null;
  confirmLabel: string;
  onCancel(): void;
  /** Keeps the page. A rejection's message shows in the editor, which
   * stays open. */
  onConfirm(page: LinkPage): void | Promise<void>;
}) {
  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onCancel()}
      title="Customize page"
      className="sp-pageedit"
    >
      <LinkPageEditorBody
        page={page}
        context={context}
        variantId={variantId}
        confirmLabel={confirmLabel}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
    </Modal>
  );
}

/** Customize page's inside, exported for a static picture in /dev/ui. */
export function LinkPageEditorBody({
  page,
  context,
  variantId,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  page: LinkPage;
  context: PageContext;
  variantId?: string | null;
  confirmLabel: string;
  onCancel(): void;
  onConfirm(page: LinkPage): void | Promise<void>;
}) {
  const [heading, setHeading] = useState(page.heading ?? "");
  const [message, setMessage] = useState(page.message ?? "");
  const [style, setStyle] = useState<PageStyle>(page.pageStyle ?? {});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const options = logoOptions(context);
  const logoValue = options.some((o) => o.value === style.logo) ? style.logo! : "primary";

  const confirm = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const kept = withoutGoneLogo(style, context);
      await onConfirm({
        heading: heading.trim() || null,
        message: message.trim() || null,
        pageStyle: Object.keys(kept).length > 0 ? kept : null,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="sp-pageedit__grid">
        <div className="sp-pageedit__controls">
          <Field label="Heading">
            <Input
              value={heading}
              onChange={(e) => setHeading(e.target.value)}
              maxLength={PAGE_HEADING_MAX}
              placeholder="Make your speaker graphic"
            />
          </Field>
          <Field label="Message">
            <TextArea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={PAGE_MESSAGE_MAX}
              placeholder="Add your name and photo, then download it and post it."
            />
          </Field>
          <Field label="Logo">
            <Select
              ariaLabel="Logo"
              value={logoValue}
              options={options}
              onSelect={(next) =>
                setStyle((s) => withStyle(s, "logo", next === "primary" ? undefined : next))
              }
            />
          </Field>
          {COLOR_ROWS.map(({ key, label }) => (
            <div key={key} className="ui-field">
              <span className="t-label-xs ui-field__label">{label}</span>
              <ColorControl
                value={style[key]}
                onChange={(hex) => setStyle((s) => withStyle(s, key, hex))}
                onClear={() => setStyle((s) => withStyle(s, key, undefined))}
                ariaLabel={label}
              />
            </div>
          ))}
        </div>
        <PagePreview
          heading={readPageText(heading, "heading") ?? ""}
          message={readPageText(message, "message") ?? ""}
          style={style}
          context={context}
          variantId={variantId}
        />
      </div>
      {error && (
        <p role="alert" className="t-caption-m sp-pageedit__error">
          {error}
        </p>
      )}
      <ModalActions>
        <Button kind="neutral" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          kind="primary"
          onClick={() => void confirm()}
          aria-disabled={saving || undefined}
          aria-busy={saving || undefined}
        >
          {confirmLabel}
        </Button>
      </ModalActions>
    </>
  );
}

/** The plate a logo asks for, as public-template reads its tag: a logo
 * tagged for no surface in particular sits on either, like one tagged for
 * both. */
function plateSurfaces(surfaces: PageLogoOption["surfaces"]): string {
  return (surfaces && surfaces.length > 0 ? surfaces : ["dark", "light"]).join(" ");
}

/** The page in small: the header, the words, the stage with the graphic,
 * the panel with its primary button, and the attribution, in the colors
 * and the theme the page will have. A picture only, so it is hidden from
 * assistive tech and takes no pointer. */
function PagePreview({
  heading,
  message,
  style,
  context,
  variantId,
}: {
  heading: string;
  message: string;
  style: PageStyle;
  context: PageContext;
  variantId?: string | null;
}) {
  const look = pageLook(style);
  const header = headerFor(style.logo, context);
  const template = context.template;
  // The graphic only changes with the template and the look, so typing
  // and dragging a color never redraw it.
  const art = useMemo(
    () => template && <TemplateThumbnail template={template} variantId={variantId ?? undefined} />,
    [template, variantId],
  );
  return (
    <div className="sp-pageedit__preview">
      <div
        className="sp-pagepreview"
        data-testid="page-preview"
        data-theme={look.theme ?? undefined}
        data-page-color={look.theme ? "" : undefined}
        style={look.style as React.CSSProperties}
        aria-hidden
      >
        {header && (
          <div className="sp-pagepreview__head">
            {"logo" in header ? (
              <span
                className="sp-public__plate sp-pagepreview__plate"
                data-surfaces={plateSurfaces(header.logo.surfaces)}
              >
                <SignedImg src={header.logo.url} alt="" />
              </span>
            ) : (
              <span className="t-label-xs">{header.name}</span>
            )}
          </div>
        )}
        {(heading || message) && (
          <div className="sp-pagepreview__intro">
            {heading && <span className="t-label-m sp-pagepreview__heading">{heading}</span>}
            {message && <span className="t-caption-m sp-pagepreview__message">{message}</span>}
          </div>
        )}
        <div className="sp-pagepreview__body">
          <div className="sp-pagepreview__stage">
            <div
              className="sp-pagepreview__art"
              style={
                {
                  "--art-ratio": template ? template.canvasWidth / template.canvasHeight : 1,
                } as React.CSSProperties
              }
            >
              {art}
            </div>
          </div>
          <div className="sp-pagepreview__panel">
            <span className="sp-pagepreview__field" />
            <span className="sp-pagepreview__field" />
            <span className="sp-pagepreview__field" />
            <span
              className="ui-reset ui-fill ui-btn sp-pagepreview__button"
              data-kind="primary"
              data-size="sm"
            >
              <span className="t-label-s">Download PNG</span>
            </span>
          </div>
        </div>
        <div className="sp-pagepreview__foot">
          <BrandMark width={12} />
          <span className="t-caption-s">Made with SocialPaint</span>
        </div>
      </div>
    </div>
  );
}
