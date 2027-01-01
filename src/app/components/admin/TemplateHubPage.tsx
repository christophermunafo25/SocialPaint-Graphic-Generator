import React, { useRef, useState } from "react";
import {
  ChecklistIcon,
  ChevronRightIcon,
  CopyIcon,
  CreatorIcon,
  EyeIcon,
  PenIcon,
  PlusIcon,
} from "@/app/components/icons";
import type { CompanyTemplateLink, TemplateField, TemplateSchema, UsageSummary } from "@/lib/types";
import { isRequiredField } from "@/lib/templates/fieldRules";
import { joinedEntries } from "@/lib/templates/joinedLine";
import { lineName } from "@/lib/templates/entryFields";
import { stores } from "@/lib/stores";
import { useAsync } from "@/lib/useAsync";
import { useAuth } from "@/lib/auth/AuthContext";
import { useNarrowViewport } from "@/lib/viewport";
import { publicLinkUrl } from "@/lib/publicLink/route";
import { aspectRatioOf } from "@/lib/templates/platforms";
import { editedAgo, exportsLine, sizeName } from "@/lib/templates/builderMeta";
import { routeToUrl, useRouter } from "../../router";
import { ErrorState } from "../ErrorState";
import { Page } from "../layout/Page";
import { PageFacts } from "../layout/PageFacts";
import { TemplateThumbnail } from "../TemplateThumbnail";
import { elementIcon } from "../builder/elementIcons";
import { linkState } from "./TemplateLinksDialog";
import { rememberLinkPageReturn } from "./TemplateLinkPage";
import { openInForm } from "../builder/startHandoff";
import { useTemplateActions } from "./useTemplateActions";
import { Badge, Button, EmptyState, IconButton, PageHeader, RowMenu, Tooltip } from "../primitives";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** The fields a member fills: not static, and not a shape or an icon. */
export const memberFields = (t: TemplateSchema): TemplateField[] =>
  t.fields.filter((f) => !f.static && f.type !== "shape" && f.type !== "icon");

/** A field's kind and limits, in the hub's words (Studio 03): "Text · up
 * to 32 characters", "Choice of Full time, Part time or Contract". */
export function fieldKindLine(f: TemplateField): string {
  const limit = f.maxLength ? ` · up to ${f.maxLength} characters` : "";
  // A joined line: "Title and Organization on one line".
  if (joinedEntries(f)) return `${lineName(f)} on one line${limit}`;
  switch (f.type) {
    case "text":
      return `Text${limit}`;
    case "multiline":
      return `Paragraph${limit}`;
    case "image":
      return "Image";
    case "select": {
      const options = (f.options ?? []).filter(Boolean);
      if (options.length === 0) return "Choice";
      if (options.length === 1) return `Choice of ${options[0]}`;
      return `Choice of ${options.slice(0, -1).join(", ")} or ${options[options.length - 1]}`;
    }
    default:
      return "";
  }
}

/** The caption with each `{fieldKey}` drawn as a chip of the field's name
 * (patterns.md section 9). A key no field has stays as typed. */
function CaptionWithTokens({ caption, fields }: { caption: string; fields: TemplateField[] }) {
  // A joined line's entries are tags of their own.
  const labels = new Map(
    fields.flatMap((f) => [
      [f.fieldKey, lineName(f).trim() || f.fieldKey] as const,
      ...(joinedEntries(f) ?? []).map((e) => [e.key, e.label.trim() || e.key] as const),
    ]),
  );
  const parts = caption.split(/(\{[^{}]+\})/g);
  return (
    <>
      {parts.map((part, i) => {
        const key = /^\{([^{}]+)\}$/.exec(part)?.[1];
        const label = key ? labels.get(key) : undefined;
        return label ? (
          <span key={i} className="t-label-s sp-hub-token">
            {label}
          </span>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        );
      })}
    </>
  );
}

/** A template's hub (Studio 03 `12:378`, PLAN.md P1, patterns.md section
 * 9). In the top bar, its name under Create templates with its status, then
 * More, Preview as member and Edit design. What it is, when it was edited
 * and how often it was exported is the first line of the page. Its sizes
 * and variations as real renders, what members fill and the caption, and
 * how it is shared: its public links and Bulk fill. Checks and Activity
 * are Roadmap (R1, R2) and left out (P5). */
export function TemplateHubPage({ templateId }: { templateId: string }) {
  const { company } = useAuth();
  const { navigate } = useRouter();
  const narrow = useNarrowViewport();
  const [version, setVersion] = useState(0);
  const reload = () => setVersion((v) => v + 1);
  const templateState = useAsync(() => stores.templates.get(templateId), [templateId, version]);
  const namesState = useAsync(
    () => (company ? stores.templates.listAll(company.id) : Promise.resolve([])),
    [company, version],
  );
  const usageState = useAsync<UsageSummary | null>(
    () => (company ? stores.usage.getUsageSummary(company.id) : Promise.resolve(null)),
    [company],
  );
  const linksReady = stores.publicLinks.isAvailable();
  const linksState = useAsync<CompanyTemplateLink[]>(
    () => (company && linksReady ? stores.publicLinks.listAll(company.id) : Promise.resolve([])),
    [company, linksReady],
  );

  const editButton = useRef<HTMLButtonElement>(null);
  const actions = useTemplateActions({
    names: namesState.status === "ready" ? namesState.data.map((t) => t.name) : [],
    onChanged: reload,
    onDeleted: () => navigate({ name: "adminTemplates" }),
    returnFocus: editButton,
    edit: false,
  });

  const creator = {
    label: "Create templates",
    href: routeToUrl({ name: "adminTemplates" }),
    onClick: () => navigate({ name: "adminTemplates" }),
  };

  if (templateState.status === "loading") {
    return (
      <Page header={<PageHeader crumbs={[creator, { label: "Template", pending: true }]} />}>
        <PageFacts loading />
        <div className="sp-hub" role="status" aria-busy="true" aria-label="Loading template">
          <div className="sp-hub__main">
            <div className="sp-hub-card sp-hub-card--loading" />
            <div className="sp-hub-card sp-hub-card--loading" />
          </div>
          <div className="sp-hub__side">
            <div className="sp-hub-card sp-hub-card--loading" />
          </div>
        </div>
      </Page>
    );
  }

  const template = templateState.status === "ready" ? templateState.data : null;
  if (!template || (company && template.companyId !== company.id)) {
    return (
      <Page header={<PageHeader crumbs={[creator, { label: "Template" }]} />}>
        {templateState.status === "error" ? (
          <ErrorState
            title="We couldn't load this template."
            detail="Check your connection and try again."
            onRetry={templateState.retry}
          />
        ) : (
          <EmptyState
            icon={CreatorIcon}
            title="This template is gone"
            className="sp-tb-empty"
            action={
              <Button kind="neutral" onClick={() => navigate({ name: "adminTemplates" })}>
                Back to Create templates
              </Button>
            }
          />
        )}
      </Page>
    );
  }

  const name = template.name.trim() || "Untitled template";
  const published = template.status === "published";
  const ago = editedAgo(template.updatedAt, new Date());
  const exports =
    usageState.status === "ready"
      ? (usageState.data?.rows.find((r) => r.templateId === template.id)?.downloads ?? 0)
      : null;
  const facts = [
    template.category.trim(),
    ago ? `Edited ${ago}` : null,
    exports ? exportsLine(exports) : null,
  ];

  const variants = template.variants ?? [];
  const rows =
    variants.length > 1
      ? [...variants].sort((a, b) => Number(!!b.isDefault) - Number(!!a.isDefault))
      : null;
  const fields = memberFields(template);
  const links =
    linksState.status === "ready"
      ? linksState.data.filter((l) => l.templateId === template.id && linkState(l).live)
      : [];

  const openLink = (linkId: string | null) => {
    rememberLinkPageReturn({ name: "templateHub", templateId: template.id });
    navigate({ name: "templateLink", templateId: template.id, linkId });
  };

  const copyLink = (token: string) => {
    void navigator.clipboard
      .writeText(publicLinkUrl(window.location.origin, token))
      .then(() => actions.notify("Link copied", 3000))
      .catch(() => actions.notify("Couldn't copy the link. Try again.", 4000));
  };

  const previewAsMember = () => navigate({ name: "template", templateId: template.id });
  const header = (
    <PageHeader
      crumbs={[creator, { label: name }]}
      badge={<Badge tone="neutral">{published ? "Published" : "Draft"}</Badge>}
      actions={
        <>
          <RowMenu
            groups={actions.menuFor(template)}
            label={`More actions for ${name}`}
            variant={narrow ? "ghost" : "outline"}
            size={narrow ? "sm" : "md"}
          />
          {/* One of the two shows: the round one while the bar is under 880
              wide (.sp-hub-preview). */}
          <Button
            kind="neutral"
            icon={EyeIcon}
            className="sp-hub-preview"
            onClick={previewAsMember}
          >
            Preview as member
          </Button>
          <Tooltip label="Preview as member" placement="bottom">
            <IconButton
              icon={EyeIcon}
              label="Preview as member"
              className="sp-hub-preview"
              data-round
              onClick={previewAsMember}
            />
          </Tooltip>
          <Button
            ref={editButton}
            kind="primary"
            icon={PenIcon}
            onClick={() => navigate({ name: "builder", templateId: template.id })}
          >
            Edit design
          </Button>
        </>
      }
    />
  );

  const sizeLabel = sizeName(template.canvasWidth, template.canvasHeight);
  const ratio = aspectRatioOf(template.canvasWidth, template.canvasHeight);
  const cell = (variantId?: string) => (
    <div className="sp-hub-cell">
      <span
        className="sp-tbcard__art"
        style={
          { "--fit-ratio": template.canvasWidth / template.canvasHeight } as React.CSSProperties
        }
      >
        <span className="sp-tbcard__overscan">
          <TemplateThumbnail template={template} variantId={variantId} />
        </span>
      </span>
    </div>
  );

  return (
    <Page header={header}>
      {actions.elements}
      <PageFacts facts={facts} />
      <div className="sp-hub">
        <div className="sp-hub__main">
          <section className="sp-hub-card" aria-labelledby="sp-hub-sizes">
            <div className="sp-hub-card__head">
              <h2 id="sp-hub-sizes" className="sp-hub-card__title">
                <span className="t-label-l">Sizes and variations</span>
                <span className="t-label-m sp-hub-card__count">
                  {["1 size", rows ? plural(rows.length, "variation") : null]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </h2>
              <div className="sp-hub-card__actions">
                <Button
                  kind="ghost"
                  size="sm"
                  icon={PlusIcon}
                  onClick={(e) => actions.makeAnotherSize(template, e.currentTarget)}
                >
                  Make another size
                </Button>
              </div>
            </div>
            <div className="sp-hub-matrix" data-rows={rows ? "" : undefined}>
              {rows && <span aria-hidden />}
              <p className="sp-hub-matrix__size">
                <span className="t-label-xs-caps">{sizeLabel}</span>
                <span className="t-label-xs-caps sp-hub-matrix__ratio">{ratio}</span>
              </p>
              {rows
                ? rows.map((v) => (
                    <React.Fragment key={v.id}>
                      <div className="sp-hub-matrix__variant">
                        {/* The variation's own background, a data mark; none
                            when it has no color of its own (an image or a
                            gradient). */}
                        {(v.backgroundColor ?? (v.isDefault && template.backgroundColor)) && (
                          <span
                            className="sp-hub-matrix__swatch"
                            style={{
                              background:
                                v.backgroundColor ??
                                (v.isDefault ? template.backgroundColor : undefined),
                            }}
                            aria-hidden
                          />
                        )}
                        <span className="sp-hub-matrix__name">
                          <span className="t-label-m sp-hub-matrix__label">
                            {v.name.trim() || "Untitled"}
                          </span>
                          {v.isDefault && (
                            <span className="t-caption-m sp-hub-matrix__default">Default</span>
                          )}
                        </span>
                      </div>
                      {cell(v.id)}
                    </React.Fragment>
                  ))
                : cell()}
            </div>
          </section>

          <section className="sp-hub-card" aria-labelledby="sp-hub-fill">
            <div className="sp-hub-card__head">
              <h2 id="sp-hub-fill" className="sp-hub-card__title">
                <span className="t-label-l">What members fill</span>
                <span className="t-label-m sp-hub-card__count">
                  {plural(fields.length, "field")}
                </span>
              </h2>
              <div className="sp-hub-card__actions">
                <Button
                  kind="ghost"
                  size="sm"
                  icon={PenIcon}
                  onClick={() => {
                    openInForm(template.id);
                    navigate({ name: "builder", templateId: template.id });
                  }}
                >
                  Edit form
                </Button>
              </div>
            </div>
            {fields.length > 0 ? (
              <ul className="sp-hub-fields">
                {fields.map((f) => {
                  const Icon = elementIcon(f);
                  return (
                    <li key={f.id} className="sp-hub-field">
                      <span className="sp-hub-field__icon" aria-hidden>
                        <Icon size={16} className="ui-icon" />
                      </span>
                      <span className="sp-hub-field__text">
                        <span className="t-label-m">{f.label.trim() || f.fieldKey}</span>
                        <span className="t-caption-m sp-hub-field__kind">{fieldKindLine(f)}</span>
                      </span>
                      <span
                        className="t-caption-m sp-hub-field__need"
                        data-need={isRequiredField(f) ? "required" : "optional"}
                      >
                        {isRequiredField(f) ? "Required" : "Optional"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="t-body-s sp-hub-card__empty">Nothing for members to fill yet</p>
            )}
            {template.captionTemplate.trim() && (
              <div className="sp-hub-caption">
                <p className="t-caption-m sp-hub-caption__label">Caption</p>
                <p className="t-body-m sp-hub-caption__text">
                  <CaptionWithTokens caption={template.captionTemplate} fields={fields} />
                </p>
              </div>
            )}
          </section>
        </div>

        <div className="sp-hub__side">
          <section className="sp-hub-card" aria-labelledby="sp-hub-links">
            <div className="sp-hub-card__head">
              <h2 id="sp-hub-links" className="sp-hub-card__title">
                <span className="t-label-l">Public links</span>
                {links.length > 0 && (
                  <span className="t-label-m sp-hub-card__count">{links.length} active</span>
                )}
              </h2>
              {linksReady && published && (
                <div className="sp-hub-card__actions">
                  <Button kind="neutral" size="sm" icon={PlusIcon} onClick={() => openLink(null)}>
                    New link
                  </Button>
                </div>
              )}
            </div>
            <ul className="sp-hub-links">
              {links.map((l) => (
                <li key={l.id} className="sp-hub-link">
                  <span className="sp-hub-link__text">
                    <button
                      type="button"
                      className="ui-reset ui-ring t-label-m sp-hub-link__name"
                      onClick={() => openLink(l.id)}
                    >
                      {l.name.trim() || "Untitled link"}
                    </button>
                    {l.token && (
                      <span className="t-caption-m sp-hub-link__address">
                        {publicLinkUrl(window.location.origin, l.token).replace(/^https?:\/\//, "")}
                      </span>
                    )}
                    <span className="t-caption-m sp-hub-link__detail">
                      {[
                        plural(l.useCount, "open"),
                        l.expiresAt
                          ? `Ends ${new Date(l.expiresAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}`
                          : "No end date",
                      ].join(" · ")}
                    </span>
                  </span>
                  {l.token && (
                    <IconButton
                      icon={CopyIcon}
                      label={`Copy ${l.name.trim() || "link"}`}
                      variant="filled"
                      size="sm"
                      onClick={() => copyLink(l.token!)}
                    />
                  )}
                </li>
              ))}
              {published && (
                <li className="sp-hub-link">
                  <button
                    type="button"
                    className="ui-reset ui-fill ui-ring sp-hub-bulk"
                    onClick={() => navigate({ name: "bulk", templateId: template.id })}
                  >
                    <span className="sp-hub-field__icon" aria-hidden>
                      <ChecklistIcon size={16} className="ui-icon" />
                    </span>
                    <span className="t-label-m sp-hub-bulk__label">Bulk fill</span>
                    <ChevronRightIcon
                      size={16}
                      className="ui-icon sp-hub-bulk__chevron"
                      aria-hidden
                    />
                  </button>
                </li>
              )}
            </ul>
            {!published && <p className="t-body-s sp-hub-card__empty">Publish it to share it</p>}
          </section>
        </div>
      </div>
    </Page>
  );
}
