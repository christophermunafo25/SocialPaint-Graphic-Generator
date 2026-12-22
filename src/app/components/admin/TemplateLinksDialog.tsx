import React, { useEffect, useMemo, useRef, useState } from "react";
import { LinkIcon } from "@/app/components/icons";
import type { TemplateLink, TemplateSchema } from "@/lib/types";
import { templateAssetDependencies } from "@/lib/brand/assetUsage";
import { resolveImageUrl } from "@/lib/stores/supabase/signedUrls";
import { stores } from "@/lib/stores";
import { useAuth } from "@/lib/auth/AuthContext";
import { publicLinkUrl } from "@/lib/publicLink/route";
import { useRouter } from "../../router";
import { rememberLinkPageReturn } from "./TemplateLinkPage";
import { ErrorState } from "../ErrorState";
import {
  Badge,
  Button,
  Field,
  Input,
  Modal,
  ModalActions,
  ModalBody,
  Skeleton,
  Stat,
} from "../primitives";

/** Public links for one template (new look, 168:758 and 168:846; PHASE-4
 * §9 D7): the template's links, each with its state, New address and
 * Revoke. New link and Edit open the link's own page (Studio 06, PLAN.md
 * P3), where a link is made and its settings and page are edited. One dialog, opened from the fill page, the template chat and
 * Settings › Sharing.
 *
 * A regenerated link's address shows here right away, with Copy link. Since migration 0033 (CJ, 2026-09-15) the token is also stored, so
 * Settings › Sharing and Insights can copy the link again later. Links made
 * before 0033 have no stored token; New address gives them one. */
export function TemplateLinksDialog({
  template,
  onClose,
}: {
  template: TemplateSchema;
  onClose(): void;
}) {
  const { company } = useAuth();
  const available = stores.publicLinks.isAvailable();

  const [links, setLinks] = useState<TemplateLink[] | null>(null);
  const [loadError, setLoadError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** A just-created or regenerated address, shown with Copy link. */
  const [freshUrl, setFreshUrl] = useState<string | null>(null);
  /** Elements whose image no longer exists in storage. A link to this
   * template refuses on every open, uniformly, by design, so the one place
   * to say why is here, before the admin sends anything out. */
  const [missingAssets, setMissingAssets] = useState<string[] | null>(null);
  useEffect(() => {
    if (!available) return;
    let alive = true;
    const deps = templateAssetDependencies(template);
    void Promise.all(deps.map((d) => resolveImageUrl(d.source))).then((urls) => {
      if (!alive) return;
      setMissingAssets(deps.filter((_, i) => urls[i] === null).map((d) => d.label));
    });
    return () => {
      alive = false;
    };
  }, [template, available]);

  const load = useMemo(
    () => async () => {
      if (!company || !available) return;
      try {
        setLinks(await stores.publicLinks.list(company.id, template.id));
        setLoadError(null);
      } catch (e) {
        setLoadError(e instanceof Error ? e : new Error(String(e)));
      }
    },
    [company, available, template.id],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const { route, navigate } = useRouter();
  const open = (linkId: string | null) => {
    rememberLinkPageReturn(route);
    onClose();
    navigate({ name: "templateLink", templateId: template.id, linkId });
  };

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="Public links"
      icon={LinkIcon}
      className="sp-links-dialog"
    >
      <PublicLinksBody
        state={!available ? "unavailable" : template.status !== "published" ? "draft" : "ready"}
        links={links}
        loadError={loadError !== null}
        onRetryLoad={() => void load()}
        busy={busy}
        error={error}
        freshUrl={freshUrl}
        missingAssets={missingAssets}
        onRevoke={(link) => {
          if (!company) return;
          void run(async () => {
            await stores.publicLinks.revoke(company.id, link.id);
            await load();
          });
        }}
        onRegenerate={(link) => {
          if (!company) return;
          void run(async () => {
            const result = await stores.publicLinks.regenerate(company.id, link.id);
            setFreshUrl(publicLinkUrl(window.location.origin, result.token));
            await load();
          });
        }}
        onNew={() => open(null)}
        onEdit={(link) => open(link.id)}
      />
    </Modal>
  );
}

/** The dialog's body: everything under the title, as props, so /dev/ui can
 * show it with sample links (the local backend issues none). */
export function PublicLinksBody({
  state,
  links,
  loadError,
  onRetryLoad,
  busy,
  error,
  freshUrl,
  missingAssets,
  onRevoke,
  onRegenerate,
  onNew,
  onEdit,
}: {
  /** Ready, or why there is nothing to manage. */
  state: "ready" | "unavailable" | "draft";
  /** Null while loading. */
  links: TemplateLink[] | null;
  loadError: boolean;
  onRetryLoad(): void;
  busy: boolean;
  error: string | null;
  freshUrl: string | null;
  missingAssets: string[] | null;
  onRevoke(link: TemplateLink): void;
  onRegenerate(link: TemplateLink): void;
  /** Opens the focused page for a new link (PLAN.md P3). */
  onNew(): void;
  /** Opens a link's own page. */
  onEdit(link: TemplateLink): void;
}) {
  const [revoking, setRevoking] = useState<TemplateLink | null>(null);
  const [regenerating, setRegenerating] = useState<TemplateLink | null>(null);

  if (state === "unavailable") {
    return (
      <p className="t-body-m sp-links__note">
        Public links need the Supabase backend. This session is running on the local development
        store, which has no way to issue or check a link.
      </p>
    );
  }
  if (state === "draft") {
    return (
      <p className="t-body-m sp-links__note">
        Publish this template first. A link to a draft would refuse the moment someone opened it.
      </p>
    );
  }

  return (
    <>
      {/* The confirmations are Modals of their own, over this one. */}
      <Confirm
        open={revoking !== null}
        title={`Revoke "${revoking?.name || "this link"}"?`}
        body="Anyone who opens it from here on gets a page saying the link no longer works. This takes effect immediately and cannot be undone. You'd create a new link instead."
        confirmLabel="Revoke link"
        destructive
        onCancel={() => setRevoking(null)}
        onConfirm={() => {
          if (revoking) onRevoke(revoking);
          setRevoking(null);
        }}
      />
      <Confirm
        open={regenerating !== null}
        title={`Regenerate "${regenerating?.name || "this link"}"?`}
        body="You'll get a new address to share, and the old one stops working straight away. Anyone still holding the old address will need the new one."
        confirmLabel="Regenerate"
        onCancel={() => setRegenerating(null)}
        onConfirm={() => {
          if (regenerating) onRegenerate(regenerating);
          setRegenerating(null);
        }}
      />
      {freshUrl && <FreshLink url={freshUrl} />}

      {missingAssets && missingAssets.length > 0 && (
        <p role="alert" className="t-body-m sp-links__alert">
          Links to this template won't open right now.{" "}
          {missingAssets.length === 1
            ? `“${missingAssets[0]}” points at an image that no longer exists.`
            : `${missingAssets.map((m) => `“${m}”`).join(", ")} point at images that no longer exist.`}{" "}
          Replace {missingAssets.length === 1 ? "it" : "them"} in the builder; existing links start
          working as soon as the template is saved.
        </p>
      )}

      {error && (
        <p role="alert" className="t-caption-m sp-links__error">
          {error}
        </p>
      )}

      <section className="sp-links__list" aria-labelledby="sp-links-title">
        <div className="sp-links__listhead">
          <h3 id="sp-links-title" className="t-label-m">
            Links
          </h3>
          <Button kind="neutral" size="sm" icon={LinkIcon} onClick={onNew}>
            New link
          </Button>
        </div>
        {loadError ? (
          <ErrorState
            title="We couldn't load this template's links."
            detail="Check your connection and try again."
            onRetry={onRetryLoad}
          />
        ) : links === null ? (
          <div className="sp-links__rows" role="status" aria-busy="true" aria-label="Loading links">
            <Skeleton width="40%" height={13} />
            <Skeleton width="100%" height="var(--size-control-md)" radius="control" />
          </div>
        ) : links.length === 0 ? (
          <p className="t-body-m sp-links__note">No links yet.</p>
        ) : (
          <ul className="sp-links__rows">
            {links.map((link) => (
              <li key={link.id}>
                <LinkRow
                  link={link}
                  busy={busy}
                  onRevoke={() => setRevoking(link)}
                  onRegenerate={() => setRegenerating(link)}
                  onEdit={() => onEdit(link)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

/** A confirmation over the dialog: the question, what it does, Cancel and
 * the action. */
function Confirm({
  open,
  title,
  body,
  confirmLabel,
  destructive = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  body: string;
  confirmLabel: string;
  destructive?: boolean;
  onCancel(): void;
  onConfirm(): void;
}) {
  return (
    <Modal open={open} onOpenChange={(next) => !next && onCancel()} title={title}>
      <ModalBody>{body}</ModalBody>
      <ModalActions>
        <Button kind="neutral" onClick={onCancel}>
          Cancel
        </Button>
        <Button kind={destructive ? "destructive" : "primary"} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </ModalActions>
    </Modal>
  );
}

/** A just-made address: selectable, with Copy link focused
 * on arrival, since the whole workflow is paste-into-an-email. */
function FreshLink({ url }: { url: string }) {
  const copyRef = useRef<HTMLButtonElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    copyRef.current?.focus();
    setCopied(false);
  }, [url]);
  return (
    <div className="sp-links__fresh" role="status" aria-live="polite">
      <Field label="Your link is ready. Copy it here or later from Insights">
        <Input readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
      </Field>
      <Button
        ref={copyRef}
        kind="primary"
        size="lg"
        icon={LinkIcon}
        onClick={() => {
          void navigator.clipboard.writeText(url).then(() => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1600);
          });
        }}
      >
        {copied ? "Copied" : "Copy link"}
      </Button>
    </div>
  );
}

/** One link's state at a glance: what it is, whether it still works, how
 * much it has been used and when it was last touched (168:760,
 * sp-link-row). */
function LinkRow({
  link,
  busy,
  onRevoke,
  onRegenerate,
  onEdit,
}: {
  link: TemplateLink;
  busy: boolean;
  onRevoke(): void;
  onRegenerate(): void;
  onEdit(): void;
}) {
  const state = linkState(link);
  const name = link.name || "Untitled link";
  return (
    <div className="sp-links__row">
      <div className="sp-links__rowhead">
        <span className="sp-links__rowname">
          <span className="t-label-m">{name}</span>
          <Badge tone={state.live ? "active" : "neutral"}>{state.label}</Badge>
        </span>
        <span className="sp-links__rowactions">
          {!link.revokedAt && (
            <Button
              kind="neutral"
              size="sm"
              onClick={onEdit}
              disabled={busy}
              aria-label={`Edit ${name}`}
            >
              Edit
            </Button>
          )}
          <Button kind="neutral" size="sm" onClick={onRegenerate} disabled={busy}>
            New address
          </Button>
          {!link.revokedAt && (
            <Button kind="neutral" size="sm" onClick={onRevoke} disabled={busy}>
              Revoke
            </Button>
          )}
        </span>
      </div>
      <div className="sp-links__stats">
        <Stat label="Created" value={shortDate(link.createdAt)} />
        <Stat label="Expires" value={link.expiresAt ? shortDate(link.expiresAt) : "Never"} />
        <Stat
          label="Opens"
          value={link.useCap ? `${link.useCount} of ${link.useCap}` : String(link.useCount)}
        />
        <Stat label="Last used" value={link.lastUsedAt ? shortDate(link.lastUsedAt) : "Never"} />
      </div>
    </div>
  );
}

/** The admin's view of why a link would refuse. The PUBLIC page shows one
 * message for all of these — a visitor cannot act on the difference — but an
 * admin absolutely can, and this is the one place the distinction belongs.
 * Exported: the builder's resize confirmation counts live links with the
 * same definition, so the two surfaces can never disagree. */
export function linkState(
  link: Pick<TemplateLink, "revokedAt" | "expiresAt" | "useCap" | "useCount">,
): { label: string; live: boolean } {
  if (link.revokedAt) return { label: `Revoked ${shortDate(link.revokedAt)}`, live: false };
  if (link.expiresAt && Date.parse(link.expiresAt) <= Date.now()) {
    return { label: `Expired ${shortDate(link.expiresAt)}`, live: false };
  }
  if (link.useCap !== null && link.useCount >= link.useCap) {
    return { label: "Open limit reached", live: false };
  }
  return { label: "Active", live: true };
}

const shortDate = (iso: string): string =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
