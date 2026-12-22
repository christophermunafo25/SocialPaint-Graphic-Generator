import React, { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon, LinkIcon } from "@/app/components/icons";
import type { LinkCount } from "@/lib/insights/buildInsights";
import type { PublicLinkUsageRow } from "@/lib/types";
import { publicLinkUrl } from "@/lib/publicLink/route";
import { routeToUrl, useRouter } from "../../../router";
import { useLinkClick } from "../brand/useLinkClick";
import { Button, IconButton } from "../../primitives";
import { LinkTable, linkKind, type LinkTableRowData } from "../LinkTable";

/** The rows the card shows; "View all" opens Settings, Sharing (D11). */
const CAP = 5;

/** Public links card (2307:46095, Phone 2309:46155): how each live public
 * link is used, most exports first, five at most: the Link table with its
 * opens, exports, last use and expiry, and Copy. Since migration 0033 the
 * token is stored, so a link copies its address; one made before 0033 has
 * none and offers Sharing instead (D1). */
export function PublicLinksCard({
  links,
  counts,
  expiries,
}: {
  /** Live links, with names and tokens. */
  links: PublicLinkUsageRow[];
  /** Per-link counts for the current window, from buildInsights. */
  counts: LinkCount[];
  /** Each link's expiry from the link list; null while it is unknown. */
  expiries: Map<string, string | null> | null;
}) {
  const linkTo = useLinkClick();
  const { navigate } = useRouter();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async (linkId: string, token: string) => {
    try {
      await navigator.clipboard.writeText(publicLinkUrl(window.location.origin, token));
    } catch (e) {
      // A denied write must not claim "Copied": the button stays put.
      console.warn("clipboard write failed", e);
      return;
    }
    setCopiedId(linkId);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopiedId(null), 1600);
  };

  const countOf = new Map(counts.map((c) => [c.linkId, c]));
  const tokenOf = new Map(links.map((l) => [l.linkId, l.token]));
  const rows: LinkTableRowData[] = links
    .map((l) => {
      const expiresAt = expiries?.has(l.linkId) ? (expiries.get(l.linkId) ?? null) : undefined;
      const status = linkKind(expiresAt ?? null);
      return {
        id: l.linkId,
        name: l.linkName || "Untitled link",
        templateName: l.templateName,
        opens: countOf.get(l.linkId)?.views ?? 0,
        exports: countOf.get(l.linkId)?.exports ?? 0,
        lastUsedAt: l.lastUsedAt,
        expiresAt,
        kind: status.kind,
        statusLabel: status.label,
      };
    })
    .sort((a, b) => b.exports - a.exports || b.opens - a.opens || a.name.localeCompare(b.name))
    .slice(0, CAP);

  const sharing = { name: "settings", section: "sharing" } as const;

  return (
    <section className="sp-in-card sp-in-links" aria-labelledby="sp-in-links-title">
      <div className="sp-in-card__head">
        <h2 id="sp-in-links-title" className="t-label-l">
          Public links
        </h2>
        <a
          className="ui-reset ui-fill ui-ring ui-btn"
          data-kind="neutral"
          data-size="sm"
          href={routeToUrl(sharing)}
          onClick={linkTo(sharing)}
        >
          <span className="t-label-s">View all</span>
        </a>
      </div>
      <LinkTable
        label="Public links"
        rows={rows}
        renderActions={(row) => {
          const token = tokenOf.get(row.id) ?? null;
          if (token === null) {
            // Made before links could be copied (no stored token): the way
            // to a copyable address is New address in Sharing.
            const label = `Open ${row.name} in Sharing to make a new address`;
            return (
              <>
                <Button
                  kind="neutral"
                  size="sm"
                  className="sp-links__wide"
                  icon={LinkIcon}
                  aria-label={label}
                  onClick={() => navigate(sharing)}
                >
                  Open Sharing
                </Button>
                <IconButton
                  className="sp-links__narrow"
                  variant="filled"
                  size="md"
                  icon={LinkIcon}
                  label={label}
                  onClick={() => navigate(sharing)}
                />
              </>
            );
          }
          const copied = copiedId === row.id;
          const label = copied
            ? `Copied the link for ${row.name}`
            : `Copy the link for ${row.name}`;
          return (
            <>
              <Button
                kind="neutral"
                size="sm"
                className="sp-links__wide"
                icon={copied ? CheckIcon : CopyIcon}
                aria-label={label}
                onClick={() => void copy(row.id, token)}
              >
                {copied ? "Copied" : "Copy"}
              </Button>
              <IconButton
                className="sp-links__narrow"
                variant="filled"
                size="md"
                icon={copied ? CheckIcon : CopyIcon}
                label={label}
                onClick={() => void copy(row.id, token)}
              />
            </>
          );
        }}
      />
    </section>
  );
}
