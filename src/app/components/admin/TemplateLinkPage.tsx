import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRightIcon, CloseIcon, LinkIcon } from "@/app/components/icons";
import type {
  BrandColor,
  CompanyLinkDefaults,
  TemplateLink,
  TemplateLinkPatch,
  TemplateSchema,
} from "@/lib/types";
import { stores } from "@/lib/stores";
import { useAsync } from "@/lib/useAsync";
import { useAuth } from "@/lib/auth/AuthContext";
import { useBrandOptional } from "@/lib/brand/BrandContext";
import { hasVariants } from "@/lib/templates/variants";
import { hasDraftableFields } from "@/lib/publicLink/draft";
import { publicLinkUrl } from "@/lib/publicLink/route";
import type { PublicPage, PublicWorkspace } from "@/lib/publicLink/client";
import {
  PAGE_HEADING_MAX,
  PAGE_MESSAGE_MAX,
  readPageText,
  type PageColorKey,
  type PageStyle,
} from "@/lib/publicLink/pageStyle";
import { resolveImageUrl } from "@/lib/stores/supabase/signedUrls";
import { useRouter, type Route } from "../../router";
import { ColorControl } from "../ColorControl";
import { ErrorState } from "../ErrorState";
import { SignedImg } from "../SignedImg";
import { TemplateFill } from "../TemplateFill";
import { PublicFrame } from "../../public/PublicFrame";
import { SavedStatus } from "../../public/SavedStatus";
import { DevicePreview, type Device } from "./DevicePreview";
import { libraryRoute } from "./libraryReturn";
import {
  headerFor,
  logoOptions,
  pageChanges,
  servedTemplate,
  withStyle,
  withoutGoneLogo,
  type LinkPage,
  type PageContext,
} from "./linkPage";
import {
  Button,
  EmptyState,
  Field,
  IconButton,
  Input,
  Modal,
  ModalActions,
  ModalBody,
  SegmentedControl,
  Select,
  Skeleton,
  Switch,
  TextArea,
} from "../primitives";

/** A public link's focused page (Studio 06 `18:1316`, patterns.md sections
 * 11 and 12, PLAN.md P3): the link's settings in a column on the left and
 * the visitor's page, live, on the right. It makes a new link or edits one,
 * in place of the create and edit steps the Public links dialog had.
 *
 * No sidebar: Close, the breadcrumb and the one primary action sit in the
 * top bar. Close asks before throwing away unsaved changes, and so does
 * leaving the page; Escape closes only while nothing is unsaved. */
export function TemplateLinkPage({
  templateId,
  linkId,
}: {
  templateId: string;
  linkId: string | null;
}) {
  const { company } = useAuth();
  const { navigate } = useRouter();
  const available = stores.publicLinks.isAvailable();
  const templateState = useAsync(() => stores.templates.get(templateId), [templateId]);
  const companyId = company?.id ?? null;
  const linkState = useAsync(async () => {
    if (!linkId || !companyId || !available) return null;
    const [links, all] = await Promise.all([
      stores.publicLinks.list(companyId, templateId),
      stores.publicLinks.listAll(companyId),
    ]);
    const link = links.find((l) => l.id === linkId);
    if (!link) return null;
    return { link, token: all.find((l) => l.id === linkId)?.token ?? null };
  }, [linkId, companyId, available, templateId]);

  const template = templateState.status === "ready" ? templateState.data : null;
  const title = linkId === null ? "New public link" : "Public link";

  if (templateState.status === "loading" || (linkId && linkState.status === "loading")) {
    return (
      <LinkShell templateId={templateId} templateName={null} title={title}>
        <div className="sp-linkpage__body" role="status" aria-busy="true" aria-label="Loading">
          <div className="sp-linkpage__settings">
            <Skeleton width="30%" height={13} />
            <Skeleton width="100%" height={36} radius="sm" />
            <Skeleton width="100%" height={36} radius="sm" />
          </div>
          <div className="sp-linkpage__preview">
            <Skeleton width={390} height={600} radius="lg" />
          </div>
        </div>
      </LinkShell>
    );
  }
  if (templateState.status === "error" || linkState.status === "error") {
    const retry =
      templateState.status === "error"
        ? templateState.retry
        : linkState.status === "error"
          ? linkState.retry
          : () => {};
    return (
      <LinkShell templateId={templateId} templateName={template?.name ?? null} title={title}>
        <div className="sp-linkpage__state">
          <ErrorState
            title="We couldn't open this link."
            detail="Check your connection and try again."
            onRetry={retry}
          />
        </div>
      </LinkShell>
    );
  }
  // A template from another workspace isn't this one's to share: after a
  // switch in the sidebar the page reads as gone, as the hub does.
  if (!template || (companyId && template.companyId !== companyId)) {
    return (
      <LinkShell templateId={templateId} templateName={null} title={title}>
        <div className="sp-linkpage__state">
          <EmptyState
            icon={LinkIcon}
            title="This template no longer exists"
            action={
              <Button kind="neutral" onClick={() => navigate(libraryRoute(companyId ?? undefined))}>
                Back to Creator
              </Button>
            }
          />
        </div>
      </LinkShell>
    );
  }
  const found = linkState.status === "ready" ? linkState.data : null;
  if (linkId && (!found || found.link.revokedAt)) {
    return (
      <LinkShell templateId={templateId} templateName={template.name} title={title}>
        <div className="sp-linkpage__state">
          <EmptyState
            icon={LinkIcon}
            title={found ? "This link was revoked" : "This link isn't available"}
            action={
              <Button kind="neutral" onClick={() => navigate({ name: "templateHub", templateId })}>
                Back to the template
              </Button>
            }
          >
            {available ? undefined : UNAVAILABLE}
          </EmptyState>
        </div>
      </LinkShell>
    );
  }
  return (
    <LinkEditor
      key={found?.link.id ?? "new"}
      template={template}
      link={found?.link ?? null}
      token={found?.token ?? null}
      available={available}
      defaults={company?.linkDefaults ?? NO_DEFAULTS}
      companyId={company?.id ?? null}
    />
  );
}

const UNAVAILABLE =
  "Public links need the Supabase backend. This session is running on the local development store, which has no way to issue or check a link.";
const DRAFT_NOTE =
  "Publish this template first. A link to a draft would refuse the moment someone opened it.";
const NO_DEFAULTS: CompanyLinkDefaults = { allowUploads: true, expiryDays: null, useCap: null };

/** The link a page just made, so the page it lands on can say so. */
let justCreated: string | null = null;

/** Where Close goes: the page that opened the link's page, or the
 * template's hub. Kept across the new link's page becoming its own. */
let returnTo: Route | null = null;
/** Remembers the page a link's page was opened from, for Close. */
export function rememberLinkPageReturn(route: Route): void {
  returnTo = route;
}
const backFrom = (templateId: string): Route => returnTo ?? { name: "templateHub", templateId };

/** The top bar and the page under it, without the sidebar (shell.css):
 * Close, then the breadcrumb, then the page's action. */
function LinkShell({
  templateId,
  templateName,
  title,
  onLeave,
  action,
  children,
}: {
  templateId: string;
  templateName: string | null;
  title: string;
  /** Leaving, when it needs a word first; otherwise it simply goes. */
  onLeave?(to: Route): void;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { navigate } = useRouter();
  const leave = onLeave ?? ((to: Route) => navigate(to));
  return (
    <div className="sp-linkpage">
      <header className="sp-linkpage__bar">
        <div className="sp-linkpage__lead">
          <IconButton
            variant="ghost"
            size="sm"
            icon={CloseIcon}
            label="Close"
            onClick={() => leave(backFrom(templateId))}
          />
          <nav className="sp-linkpage__crumbs" aria-label="Breadcrumb">
            {templateName !== null && (
              <>
                <button
                  type="button"
                  className="ui-reset ui-ring t-label-m sp-linkpage__crumb"
                  onClick={() => leave({ name: "templateHub", templateId })}
                >
                  {templateName || "Untitled template"}
                </button>
                <ChevronRightIcon size={14} className="ui-icon sp-linkpage__chevron" aria-hidden />
              </>
            )}
            <span className="t-label-m sp-linkpage__here" aria-current="page">
              {title}
            </span>
          </nav>
        </div>
        <div className="sp-linkpage__end">{action}</div>
      </header>
      {children}
    </div>
  );
}

/** What the settings hold while they are edited. `pinned` is the pinned
 * variation's id, empty while visitors pick. */
interface Draft {
  name: string;
  expires: string;
  cap: string;
  allowUploads: boolean;
  pinned: string;
  heading: string;
  message: string;
  style: PageStyle;
}

const pad = (n: number) => String(n).padStart(2, "0");
/** A day as a date input holds it, in the admin's own timezone. */
const dayOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function draftOf(link: TemplateLink | null, defaults: CompanyLinkDefaults): Draft {
  if (link) {
    return {
      name: link.name,
      expires: link.expiresAt ? dayOf(new Date(link.expiresAt)) : "",
      cap: link.useCap === null ? "" : String(link.useCap),
      allowUploads: link.allowUploads,
      pinned: link.pinnedVariantId ?? "",
      heading: link.heading ?? "",
      message: link.message ?? "",
      style: link.pageStyle ?? {},
    };
  }
  let expires = "";
  if (defaults.expiryDays !== null) {
    const d = new Date();
    d.setDate(d.getDate() + defaults.expiryDays);
    expires = dayOf(d);
  }
  return {
    name: "",
    expires,
    cap: defaults.useCap === null ? "" : String(defaults.useCap),
    allowUploads: defaults.allowUploads,
    pinned: "",
    heading: "",
    message: "",
    style: {},
  };
}

/** The open limit as a number, null for none, or NaN when it is not a whole
 * number above 0. */
function capOf(cap: string): number | null {
  const t = cap.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isInteger(n) && n > 0 ? n : NaN;
}

/** The page as a save sends it: the words as the page shows them, and the
 * look without a logo that has left the workspace. */
function pageOfDraft(draft: Draft, context: PageContext): LinkPage {
  const kept = withoutGoneLogo(draft.style, context);
  return {
    heading: readPageText(draft.heading, "heading"),
    message: readPageText(draft.message, "message"),
    pageStyle: Object.keys(kept).length > 0 ? kept : null,
  };
}

/** Everything a link stores, as the draft would save it. */
function settingsOf(draft: Draft, context: PageContext, pinnable: boolean) {
  const cap = capOf(draft.cap);
  return {
    name: draft.name.trim(),
    // A date input gives a day, not an instant. End of that day in the
    // admin's own timezone is what "stops working" means to them.
    expiresAt: draft.expires ? new Date(`${draft.expires}T23:59:59`).toISOString() : null,
    useCap: cap === null || Number.isNaN(cap) ? null : cap,
    allowUploads: draft.allowUploads,
    ...(pinnable ? { pinnedVariantId: draft.pinned || null } : {}),
  };
}

function LinkEditor({
  template,
  link,
  token,
  available,
  defaults,
  companyId,
}: {
  template: TemplateSchema;
  link: TemplateLink | null;
  token: string | null;
  available: boolean;
  defaults: CompanyLinkDefaults;
  companyId: string | null;
}) {
  const { navigate } = useRouter();
  const { company } = useAuth();
  const brand = useBrandOptional();
  const context = useMemo<PageContext>(
    () => ({
      workspaceName: company?.name ?? "",
      logos: (brand?.assets ?? [])
        .filter((a) => a.kind === "logo")
        .map((a) => ({
          id: a.id,
          name: a.name,
          url: a.url,
          surfaces: a.metadata.surfaces,
          createdAt: a.createdAt,
        })),
      primaryLogoId: brand?.kit?.primaryLogoAssetId ?? null,
      logosKnown: Boolean(brand && !brand.loading && !brand.error),
      brandKit: brand?.kit ?? null,
      template,
    }),
    [company?.name, brand, template],
  );
  const variants = hasVariants(template) ? (template.variants ?? []) : [];
  const pinnable = variants.length > 0;

  const [opened, setOpened] = useState(() => draftOf(link, defaults));
  const [draft, setDraft] = useState(opened);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));
  /** The variation the select shows, kept while visitors pick so Pinned
   * comes back to it. */
  const [variantChoice, setVariantChoice] = useState(
    () => opened.pinned || variants.find((v) => v.isDefault)?.id || variants[0]?.id || "",
  );

  const before = useMemo(
    () => ({ ...settingsOf(opened, context, pinnable), page: pageOfDraft(opened, context) }),
    [opened, context, pinnable],
  );
  const after = useMemo(
    () => ({ ...settingsOf(draft, context, pinnable), page: pageOfDraft(draft, context) }),
    [draft, context, pinnable],
  );
  const dirty = JSON.stringify(before) !== JSON.stringify(after);
  const capError = Number.isNaN(capOf(draft.cap)) ? "Enter a whole number above 0." : null;

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(() =>
    link && justCreated === link.id ? "Link created" : null,
  );
  useEffect(() => {
    if (link && justCreated === link.id) justCreated = null;
  }, [link]);
  useEffect(() => {
    if (dirty) setStatus(null);
  }, [dirty]);

  const blocked = !available
    ? UNAVAILABLE
    : template.status !== "published" && !link
      ? DRAFT_NOTE
      : null;

  const save = async () => {
    if (saving || !companyId || blocked) return;
    if (capError) {
      document.getElementById(capId)?.focus();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (!link) {
        const page = after.page;
        const made = await stores.publicLinks.create(companyId, template.id, {
          ...settingsOf(draft, context, pinnable),
          name: draft.name.trim() || undefined,
          ...(page.heading !== null ? { heading: page.heading } : {}),
          ...(page.message !== null ? { message: page.message } : {}),
          ...(page.pageStyle !== null ? { pageStyle: page.pageStyle } : {}),
        } as TemplateLinkPatch);
        justCreated = made.link.id;
        leaving.current = true;
        navigate(
          { name: "templateLink", templateId: template.id, linkId: made.link.id },
          { replace: true },
        );
        return;
      }
      const patch: TemplateLinkPatch = {};
      const was = settingsOf(opened, context, pinnable);
      const now = settingsOf(draft, context, pinnable);
      for (const key of Object.keys(now) as Array<keyof typeof now>) {
        if (JSON.stringify(was[key]) !== JSON.stringify(now[key])) {
          (patch as Record<string, unknown>)[key] = now[key];
        }
      }
      Object.assign(patch, pageChanges(before.page, after.page));
      if (Object.keys(patch).length > 0) await stores.publicLinks.update(companyId, link.id, patch);
      setOpened(draft);
      setStatus("Saved");
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work. Try again.");
    } finally {
      setSaving(false);
    }
  };

  /** Set once the page leaves on purpose, so leaving does not ask. */
  const leaving = useRef(false);
  /** Where leaving was headed when it stopped to ask. */
  const [asking, setAsking] = useState<Route | null>(null);
  const go = (to: Route) => {
    leaving.current = true;
    returnTo = null;
    navigate(to);
  };
  const leave = (to: Route) => (dirty ? setAsking(to) : go(to));
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  useEffect(() => {
    if (!dirty) return;
    const hold = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", hold);
    return () => window.removeEventListener("beforeunload", hold);
  }, [dirty]);
  // Back asks too. The router cannot refuse a step back, so while there are
  // changes the page stands on a second history entry of its own address:
  // Back lands on the same page, which puts the entry back and asks.
  const guarded = useRef(false);
  useEffect(() => {
    if (!dirty || guarded.current) return;
    window.history.pushState(window.history.state, "", window.location.href);
    guarded.current = true;
  }, [dirty]);
  const templateId = template.id;
  useEffect(() => {
    const onPop = () => {
      if (!guarded.current || leaving.current) return;
      guarded.current = false;
      if (!dirtyRef.current) return;
      window.history.pushState(window.history.state, "", window.location.href);
      guarded.current = true;
      setAsking(backFrom(templateId));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [templateId]);
  const leaveRef = useRef(leave);
  leaveRef.current = leave;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || asking) return;
      if (document.querySelector("[role=dialog], [role=listbox], [role=menu]")) return;
      if (!dirtyRef.current) leaveRef.current(backFrom(templateId));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [asking, templateId]);

  const capId = "sp-linkpage-cap";
  const addressId = "sp-linkpage-address";
  const [liveToken, setLiveToken] = useState(token);
  const address = liveToken ? publicLinkUrl(window.location.origin, liveToken) : "";
  const [copied, setCopied] = useState(false);
  const copy = () => {
    if (!address) return;
    navigator.clipboard.writeText(address).then(
      () => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      },
      () => setError("Couldn't copy the link. Try again."),
    );
  };
  // A link just made: focus lands on its address, ready to copy.
  useEffect(() => {
    if (status === "Link created") document.getElementById(addressId)?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [confirming, setConfirming] = useState<"regenerate" | "revoke" | null>(null);
  const act = async (kind: "regenerate" | "revoke") => {
    if (!link || !companyId) return;
    setConfirming(null);
    setError(null);
    try {
      if (kind === "regenerate") {
        const made = await stores.publicLinks.regenerate(companyId, link.id);
        setLiveToken(made.token);
        setStatus("New address made");
      } else {
        await stores.publicLinks.revoke(companyId, link.id);
        go(backFrom(template.id));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work. Try again.");
    }
  };

  const logos = logoOptions(context);
  const logoValue = logos.some((o) => o.value === draft.style.logo) ? draft.style.logo! : "primary";
  const header = headerFor(draft.style.logo, context);
  const setColor = (key: PageColorKey, hex: string | undefined) =>
    set("style", withStyle(draft.style, key, hex));
  const brandColors = brand?.kit?.colors ?? [];

  const [device, setDevice] = useState<Device>("phone");

  return (
    <LinkShell
      templateId={template.id}
      templateName={template.name}
      title={link ? opened.name.trim() || "Untitled link" : "New public link"}
      onLeave={leave}
      action={
        <>
          {error && (
            <p role="alert" className="t-caption-m sp-linkpage__error">
              {error}
            </p>
          )}
          <span role="status" className="t-caption-m sp-linkpage__status">
            {status}
          </span>
          <Button
            kind="primary"
            onClick={() => void save()}
            disabled={Boolean(blocked) || (Boolean(link) && !dirty)}
            aria-busy={saving || undefined}
          >
            {link ? "Save changes" : "Create link"}
          </Button>
        </>
      }
    >
      <Modal
        open={asking !== null}
        onOpenChange={(next) => !next && setAsking(null)}
        title="Discard your changes?"
      >
        <ModalBody>The changes you made to this link haven't been saved.</ModalBody>
        <ModalActions>
          <Button kind="neutral" onClick={() => setAsking(null)}>
            Keep editing
          </Button>
          <Button kind="destructive" onClick={() => asking && go(asking)}>
            Discard changes
          </Button>
        </ModalActions>
      </Modal>
      <Modal
        open={confirming === "regenerate"}
        onOpenChange={(next) => !next && setConfirming(null)}
        title="Make a new address?"
      >
        <ModalBody>
          You'll get a new address to share, and the old one stops working straight away.
        </ModalBody>
        <ModalActions>
          <Button kind="neutral" onClick={() => setConfirming(null)}>
            Cancel
          </Button>
          <Button kind="primary" onClick={() => void act("regenerate")}>
            New address
          </Button>
        </ModalActions>
      </Modal>
      <Modal
        open={confirming === "revoke"}
        onOpenChange={(next) => !next && setConfirming(null)}
        title="Revoke this link?"
      >
        <ModalBody>
          Anyone who opens it from here on gets a page saying the link no longer works. This cannot
          be undone.
        </ModalBody>
        <ModalActions>
          <Button kind="neutral" onClick={() => setConfirming(null)}>
            Cancel
          </Button>
          <Button kind="destructive" onClick={() => void act("revoke")}>
            Revoke link
          </Button>
        </ModalActions>
      </Modal>
      <div className="sp-linkpage__body">
        <form
          className="sp-linkpage__settings"
          aria-label="Link settings"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          {blocked && <p className="t-body-m sp-linkpage__note">{blocked}</p>}

          <section className="sp-linkpage__section" aria-labelledby="sp-linkpage-link">
            <h2 id="sp-linkpage-link" className="t-label-l">
              Link
            </h2>
            <Field label="Name">
              <Input
                value={draft.name}
                onChange={(e) => set("name", e.target.value)}
                maxLength={80}
                placeholder="Speaker confirmation email"
              />
            </Field>
            {address && (
              <Field label="Address" action={{ label: copied ? "Copied" : "Copy", onClick: copy }}>
                <Input id={addressId} readOnly value={address} />
              </Field>
            )}
            {link && (
              <div className="sp-linkpage__linkactions">
                <Button kind="neutral" size="sm" onClick={() => setConfirming("regenerate")}>
                  New address
                </Button>
                <Button kind="neutral" size="sm" onClick={() => setConfirming("revoke")}>
                  Revoke link
                </Button>
              </div>
            )}
          </section>

          <section className="sp-linkpage__section" aria-labelledby="sp-linkpage-page">
            <h2 id="sp-linkpage-page" className="t-label-l">
              Page
            </h2>
            <Field label="Heading" optional>
              <Input
                value={draft.heading}
                onChange={(e) => set("heading", e.target.value)}
                maxLength={PAGE_HEADING_MAX}
              />
            </Field>
            <Field label="Message" optional>
              <TextArea
                value={draft.message}
                onChange={(e) => set("message", e.target.value)}
                maxLength={PAGE_MESSAGE_MAX}
                rows={3}
              />
            </Field>
            <div className="ui-field">
              <span className="t-label-xs ui-field__label">Logo</span>
              <div className="sp-linkpage__logo">
                <span className="sp-linkpage__logotile" aria-hidden>
                  {header && "logo" in header ? (
                    <SignedImg src={header.logo.url} alt="" />
                  ) : header ? (
                    <span className="t-label-m">{(context.workspaceName || "?").slice(0, 1)}</span>
                  ) : null}
                </span>
                <Select<string>
                  ariaLabel="Logo"
                  value={logoValue}
                  options={logos}
                  onSelect={(next) =>
                    set(
                      "style",
                      withStyle(draft.style, "logo", next === "primary" ? undefined : next),
                    )
                  }
                  className="sp-linkpage__logoselect"
                />
              </div>
            </div>
            <div className="ui-field">
              <span className="t-label-xs ui-field__label">Colors</span>
              <div className="sp-linkpage__colors">
                {COLOR_KEYS.map(([key, label]) => (
                  <ColorChoice
                    key={key}
                    label={label}
                    value={draft.style[key]}
                    colors={brandColors}
                    onChange={(hex) => setColor(key, hex)}
                  />
                ))}
              </div>
            </div>
          </section>

          <section className="sp-linkpage__section" aria-labelledby="sp-linkpage-make">
            <h2 id="sp-linkpage-make" className="t-label-l">
              What visitors make
            </h2>
            {pinnable && (
              <div className="ui-field">
                <span className="t-label-xs ui-field__label" id="sp-linkpage-variation">
                  Variation
                </span>
                <div className="sp-linkpage__variation">
                  <SegmentedControl
                    aria-labelledby="sp-linkpage-variation"
                    options={[
                      { id: "visitor", label: "Visitor picks" },
                      { id: "pinned", label: "Pinned" },
                    ]}
                    selectedId={draft.pinned ? "pinned" : "visitor"}
                    onSelect={(id) => set("pinned", id === "pinned" ? variantChoice : "")}
                  />
                  <Select<string>
                    ariaLabel="Pinned variation"
                    value={variantChoice}
                    options={variants.map((v) => ({ value: v.id, label: v.name }))}
                    disabled={!draft.pinned}
                    onSelect={(id) => {
                      setVariantChoice(id);
                      set("pinned", id);
                    }}
                    className="sp-linkpage__variant"
                  />
                </div>
              </div>
            )}
            <div className="sp-linkpage__toggle">
              <span className="t-body-m">Visitors can add their own photo</span>
              <Switch
                checked={draft.allowUploads}
                onChange={(next) => set("allowUploads", next)}
                ariaLabel="Visitors can add their own photo"
              />
            </div>
          </section>

          <section className="sp-linkpage__section" aria-labelledby="sp-linkpage-limits">
            <h2 id="sp-linkpage-limits" className="t-label-l">
              Limits
            </h2>
            <div className="sp-linkpage__pair">
              <Field label="Stops working" optional>
                <Input
                  type="date"
                  min={dayOf(new Date())}
                  value={draft.expires}
                  onChange={(e) => set("expires", e.target.value)}
                />
              </Field>
              <Field label="Open limit" optional error={capError}>
                <Input
                  id={capId}
                  type="number"
                  min={1}
                  inputMode="numeric"
                  value={draft.cap}
                  onChange={(e) => set("cap", e.target.value)}
                  placeholder="No limit"
                />
              </Field>
            </div>
          </section>
        </form>

        <section className="sp-linkpage__preview" aria-label="Preview">
          <SegmentedControl
            aria-label="Preview size"
            options={[
              { id: "phone", label: "Phone" },
              { id: "desktop", label: "Desktop" },
            ]}
            selectedId={device}
            onSelect={(id) => setDevice(id === "desktop" ? "desktop" : "phone")}
          />
          <DevicePreview device={device} title="The visitor's page">
            <VisitorPage
              template={template}
              pinned={draft.pinned || null}
              allowUploads={draft.allowUploads}
              header={header}
              workspaceName={context.workspaceName}
              page={after.page}
            />
          </DevicePreview>
        </section>
      </div>
    </LinkShell>
  );
}

const COLOR_KEYS: Array<[PageColorKey, string]> = [
  ["pageColor", "Page"],
  ["stageColor", "Behind the graphic"],
  ["buttonColor", "Button"],
];

/** Swatches for one of the page's colors: the default, the brand's colors
 * and any color at all, then the chosen one's name. */
function ColorChoice({
  label,
  value,
  colors,
  onChange,
}: {
  label: string;
  value: string | undefined;
  colors: BrandColor[];
  onChange(hex: string | undefined): void;
}) {
  const chosen = value ? colors.find((c) => c.hex.toLowerCase() === value.toLowerCase()) : null;
  const name = !value ? "Default" : (chosen?.name ?? value.toUpperCase());
  return (
    <div className="sp-linkpage__color" role="group" aria-label={label}>
      <span className="t-caption-m sp-linkpage__colorlabel">{label}</span>
      <div className="sp-linkpage__swatches">
        <button
          type="button"
          className="ui-reset ui-ring sp-linkpage__swatch"
          data-default=""
          aria-pressed={!value}
          aria-label={`${label}: Default`}
          onClick={() => onChange(undefined)}
        >
          <span />
        </button>
        {colors.map((c) => (
          <button
            key={c.key}
            type="button"
            className="ui-reset ui-ring sp-linkpage__swatch"
            aria-pressed={chosen?.key === c.key}
            aria-label={`${label}: ${c.name}`}
            onClick={() => onChange(c.hex)}
          >
            <span style={{ background: c.hex }} />
          </button>
        ))}
        <span className="sp-linkpage__custom" data-chosen={value && !chosen ? "" : undefined}>
          <ColorControl
            value={value && !chosen ? value : undefined}
            onChange={(hex) => onChange(hex)}
            size={24}
            swatchStyle={{ borderRadius: "50%" }}
            hexField={false}
            brandSwatches={false}
            ariaLabel={`${label}: Any color`}
          />
        </span>
        <span className="t-body-s sp-linkpage__colorname">{name}</span>
      </div>
    </div>
  );
}

/** The visitor's page as the link would serve it now: the page's header,
 * words and colors, and the form on the variation it opens with. */
function VisitorPage({
  template,
  pinned,
  allowUploads,
  header,
  workspaceName,
  page,
}: {
  template: TemplateSchema;
  pinned: string | null;
  allowUploads: boolean;
  header: ReturnType<typeof headerFor>;
  workspaceName: string;
  page: LinkPage;
}) {
  const brand = useBrandOptional();
  const logoPath = header && "logo" in header ? header.logo.url : null;
  const logoSurfaces = header && "logo" in header ? (header.logo.surfaces ?? []) : [];
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    if (!logoPath) {
      setLogoUrl(null);
      return;
    }
    void resolveImageUrl(logoPath).then((url) => alive && setLogoUrl(url));
    return () => {
      alive = false;
    };
  }, [logoPath]);
  const workspace: PublicWorkspace | null = !header
    ? null
    : "name" in header
      ? { name: header.name || workspaceName, logo: null }
      : {
          name: workspaceName,
          logo: logoUrl
            ? { url: logoUrl, surfaces: logoSurfaces.length > 0 ? logoSurfaces : ["dark", "light"] }
            : null,
        };
  const look = useMemo<PublicPage>(
    () => ({
      heading: page.heading,
      message: page.message,
      pageColor: page.pageStyle?.pageColor ?? null,
      stageColor: page.pageStyle?.stageColor ?? null,
      buttonColor: page.pageStyle?.buttonColor ?? null,
    }),
    [page],
  );
  const served = useMemo(() => servedTemplate(template, pinned), [template, pinned]);
  const form = useMemo(
    () => (
      <TemplateFill
        template={served}
        brandKit={brand?.kit ?? null}
        values={NO_VALUES}
        onValuesChange={keepValues}
        instrument={false}
        allowUploads={allowUploads}
        variant="public"
        footer={hasDraftableFields(served.fields) ? <SavedStatus saved={false} /> : undefined}
      />
    ),
    [served, brand?.kit, allowUploads],
  );
  return (
    <PublicFrame workspace={workspace} page={look} preview>
      {form}
    </PublicFrame>
  );
}

const NO_VALUES = {};
const keepValues = () => {};
