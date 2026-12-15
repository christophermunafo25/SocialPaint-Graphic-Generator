import React from "react";
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { LinkTable, linkKind, type LinkTableRowData } from "./LinkTable";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse("2026-12-15T12:00:00Z");

describe("linkKind", () => {
  it("is Active with no expiry or one more than a week away", () => {
    expect(linkKind(null, NOW)).toEqual({ kind: "active", label: "Active" });
    expect(linkKind(new Date(NOW + 8 * DAY).toISOString(), NOW).kind).toBe("active");
  });

  it("is Expiring within a week, counting whole days", () => {
    const inThree = new Date(NOW);
    inThree.setDate(inThree.getDate() + 3);
    inThree.setHours(9, 0, 0, 0);
    expect(linkKind(inThree.toISOString(), NOW)).toEqual({
      kind: "expiring",
      label: "Ends in 3 days",
    });
    expect(linkKind(new Date(NOW + 3 * 60 * 60 * 1000).toISOString(), NOW).label).toBe(
      "Ends today",
    );
    // Tomorrow morning, read today: one calendar day away.
    const tomorrow = new Date(NOW);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    expect(linkKind(tomorrow.toISOString(), NOW).label).toBe("Ends in 1 day");
  });
});

describe("LinkTable", () => {
  const row = (over: Partial<LinkTableRowData>): LinkTableRowData => ({
    id: "l1",
    name: "Career fair",
    templateName: "Event story",
    opens: 9,
    exports: 1,
    lastUsedAt: null,
    expiresAt: null,
    kind: "active",
    statusLabel: "Active",
    ...over,
  });

  it("is a real table with a header cell per column and one fixed actions cell per row", () => {
    const { container } = render(
      <LinkTable
        label="Public links"
        rows={[row({}), row({ id: "l2", kind: "expiring", statusLabel: "Ends in 3 days" })]}
        renderActions={() => <button type="button">Copy</button>}
      />,
    );
    const headers = Array.from(container.querySelectorAll("th")).map((th) => th.textContent);
    expect(headers).toEqual(["Link", "Opens", "Exports", "Last used", "Expires", "Actions"]);
    expect(container.querySelectorAll('td[data-col="actions"]')).toHaveLength(2);
    const badges = Array.from(container.querySelectorAll(".ui-badge")) as HTMLElement[];
    expect(badges.map((b) => b.dataset.tone)).toEqual(["positive", "warning"]);
  });

  it("reads Never for no last use or no expiry, and leaves an unknown expiry blank", () => {
    const { container } = render(
      <LinkTable
        label="Public links"
        rows={[row({}), row({ id: "l2", expiresAt: undefined })]}
        renderActions={() => null}
      />,
    );
    const expires = Array.from(container.querySelectorAll('td[data-col="expires"]'));
    expect(expires.map((td) => td.textContent)).toEqual(["Never", ""]);
    expect(container.querySelector('td[data-col="date"]')?.textContent).toBe("Never");
  });
});
