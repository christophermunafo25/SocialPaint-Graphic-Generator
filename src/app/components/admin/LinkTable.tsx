import React from "react";
import type { CompanyTemplateLink } from "@/lib/types";
import { Badge } from "../primitives";

/** A day like "Nov 18, 2026". */
export const linkDate = (iso: string): string =>
  new Date(iso).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });

const DAY = 24 * 60 * 60 * 1000;
/** A link this close to its expiry warns (Kind Expiring). */
export const EXPIRING_WITHIN_DAYS = 7;

/** Midnight of a moment's day, in the viewer's zone. */
const dayStart = (t: number): number => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

/** Whether a link still opens: not past its expiry and under its open
 * limit. Revoked links are the caller's to drop. */
export function isLinkLive(
  link: Pick<CompanyTemplateLink, "expiresAt" | "useCap" | "useCount">,
  now: number = Date.now(),
): boolean {
  if (link.expiresAt && Date.parse(link.expiresAt) <= now) return false;
  if (link.useCap !== null && link.useCount >= link.useCap) return false;
  return true;
}

/** A live link's Kind: Expiring within a week of its expiry, else Active.
 * The days are calendar days: a link ending tomorrow morning reads "Ends in
 * 1 day" today. */
export function linkKind(
  expiresAt: string | null,
  now: number = Date.now(),
): { kind: "active" | "expiring"; label: string } {
  if (expiresAt) {
    const end = Date.parse(expiresAt);
    if (end > now && end - now <= EXPIRING_WITHIN_DAYS * DAY) {
      const days = Math.round((dayStart(end) - dayStart(now)) / DAY);
      const label =
        days <= 0 ? "Ends today" : days === 1 ? "Ends in 1 day" : `Ends in ${days} days`;
      return { kind: "expiring", label };
    }
  }
  return { kind: "active", label: "Active" };
}

export interface LinkTableRowData {
  id: string;
  name: string;
  templateName: string;
  opens: number;
  exports: number;
  lastUsedAt: string | null;
  /** Unknown (the link list did not load) is undefined; no expiry is null. */
  expiresAt: string | null | undefined;
  kind: "active" | "expiring";
  statusLabel: string;
}

/** The Link table (Link table row 36:567, Kind Header then one row per
 * link): name with its status Badge over its template, Opens, Exports,
 * Last used, Expires, then the actions, one fixed width on every row so the
 * columns line up. A real table; on a phone each row stacks as the name,
 * its template and its counts on one line, with the actions on its right. */
export function LinkTable({
  rows,
  renderActions,
  label,
}: {
  rows: LinkTableRowData[];
  /** The row's actions: Copy (Secondary S), and on a phone a Secondary 32
   * Icon button. */
  renderActions(row: LinkTableRowData): React.ReactNode;
  /** The table's accessible name. */
  label: string;
}) {
  return (
    <table className="sp-links" aria-label={label}>
      <thead>
        <tr className="t-caption-m">
          <th scope="col">Link</th>
          <th scope="col" data-col="num">
            Opens
          </th>
          <th scope="col" data-col="num">
            Exports
          </th>
          <th scope="col" data-col="date">
            Last used
          </th>
          <th scope="col" data-col="expires">
            Expires
          </th>
          <th scope="col" data-col="actions">
            <span className="sr-only">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.id}>
            <td>
              <span className="sp-links__link">
                <span className="sp-links__name">
                  <span className="t-label-m">{row.name}</span>
                  <Badge tone={row.kind === "expiring" ? "warning" : "positive"}>
                    {row.statusLabel}
                  </Badge>
                </span>
                <span className="t-caption-m sp-links__meta">{row.templateName}</span>
                <span className="t-caption-m sp-links__meta sp-links__counts">
                  {`${row.opens.toLocaleString("en-US")} ${row.opens === 1 ? "open" : "opens"} · ${row.exports.toLocaleString("en-US")} ${row.exports === 1 ? "export" : "exports"}`}
                </span>
              </span>
            </td>
            <td className="t-body-s" data-col="num">
              {row.opens.toLocaleString("en-US")}
            </td>
            <td className="t-body-s" data-col="num">
              {row.exports.toLocaleString("en-US")}
            </td>
            <td className="t-body-s" data-col="date">
              {row.lastUsedAt ? linkDate(row.lastUsedAt) : "Never"}
            </td>
            <td className="t-body-s" data-col="expires">
              {row.expiresAt === undefined ? "" : row.expiresAt ? linkDate(row.expiresAt) : "Never"}
            </td>
            <td data-col="actions">
              <span className="sp-links__actions">{renderActions(row)}</span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
