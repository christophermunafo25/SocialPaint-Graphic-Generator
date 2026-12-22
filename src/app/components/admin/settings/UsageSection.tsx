import React from "react";
import type { MonthlyUsage } from "@/lib/types";
import type { Member } from "@/lib/stores/interfaces";
import { stores } from "@/lib/stores";
import { useAsync } from "@/lib/useAsync";
import { useAuth } from "@/lib/auth/AuthContext";
import { compactCount, exactMonthStartIso } from "@/lib/stores/monthlyUsage";
import { ErrorState } from "../../ErrorState";
import { SettingsCard, Skeleton, Stat } from "../../primitives";

const count = (n: number): string => n.toLocaleString("en");

/** This workspace's admins, for the Plan card. A viewer here is an admin,
 * so the count is never below one (the local backend lists nobody). */
export function adminCount(members: Member[]): number {
  return Math.max(1, members.filter((m) => m.role === "admin").length);
}

/** The header's meta line: the plan, this workspace's admins (no limit)
 * and its members. "Early access" is the no-plan state with real values
 * only; plans, prices and their buttons arrive with billing in Phase 7b
 * (PHASE-7 §9 D1, D12). */
export function planMeta(admins: number | null): string {
  return [
    "Early access",
    admins === null ? null : `${count(admins)} ${admins === 1 ? "admin" : "admins"}`,
    "unlimited members",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Settings › Plan and usage (Settings card 43:3059): one card titled with
 * the month, the plan in its header's meta line, this month's four figures
 * as Metrics, then a line of AI usage under a border/subtle rule (admins
 * only, and only where the store meters it). */
export function UsageSection() {
  const { company, role } = useAuth();
  const state = useAsync<MonthlyUsage | null>(
    () =>
      company ? stores.usage.getMonthlyUsage(company.id, company.timezone) : Promise.resolve(null),
    [company],
  );
  const members = useAsync(
    () => (company ? stores.people.list(company.id) : Promise.resolve([])),
    [company],
  );

  const monthName = new Date().toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: company?.timezone ?? undefined,
  });

  return (
    <div className="sp-st-section">
      <SettingsCard
        title={monthName}
        action={
          <span className="t-caption-m sp-st-meta">
            {planMeta(members.status === "ready" ? adminCount(members.data) : null)}
          </span>
        }
      >
        {state.status === "loading" ? (
          <div className="sp-st-metrics" role="status" aria-busy="true" aria-label="Loading usage">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} width={96} height={64} />
            ))}
          </div>
        ) : state.status === "error" ? (
          <ErrorState
            layout="inline"
            title="We couldn't load this month's usage."
            detail="Check your connection and try again."
            onRetry={state.retry}
          />
        ) : (
          state.data && (
            <div className="sp-st-metrics">
              <Stat size="lg" label="Exports" value={count(state.data.downloads)} />
              <Stat
                size="lg"
                label="Opens"
                value={count(state.data.opens)}
                sub={
                  state.data.publicOpens > 0
                    ? `${count(state.data.publicOpens)} via public links`
                    : undefined
                }
              />
              <Stat size="lg" label="Templates used" value={count(state.data.templatesUsed)} />
              <Stat size="lg" label="Members active" value={count(state.data.membersActive)} />
            </div>
          )
        )}
        {role === "admin" && company && (
          <AiUsageLine companyId={company.id} timeZone={company.timezone} />
        )}
      </SettingsCard>
    </div>
  );
}

/** "AI usage" (template-chat PROMPT §14): this calendar month's model
 * requests and tokens, in the workspace timezone, from every model call the
 * Edge Functions metered (ai_usage_events), as one line under the figures.
 * Left out where the store has nothing to report (the localStorage
 * backend). It measures and nothing more: no quota, no limit. */
function AiUsageLine({ companyId, timeZone }: { companyId: string; timeZone?: string }) {
  const state = useAsync(
    () => stores.usage.getAiUsage(companyId, exactMonthStartIso(timeZone ?? "UTC")),
    [companyId, timeZone],
  );
  if (state.status === "ready" && state.data === null) return null;
  return (
    <div className="sp-st-ai">
      <h3 className="t-label-m">AI usage</h3>
      {state.status === "loading" ? (
        <Skeleton width={240} height={12} aria-busy="true" aria-label="Loading AI usage" />
      ) : state.status === "error" ? (
        <ErrorState
          layout="inline"
          title="We couldn't load AI usage."
          detail="Check your connection and try again."
          onRetry={state.retry}
        />
      ) : (
        state.data && (
          <dl className="t-body-s sp-st-ai__counts">
            <div>
              <dt>Requests</dt>
              <dd>{count(state.data.requests)}</dd>
            </div>
            <div>
              <dt>Tokens in</dt>
              <dd>{compactCount(state.data.inputTokens)}</dd>
            </div>
            <div>
              <dt>Tokens out</dt>
              <dd>{compactCount(state.data.outputTokens)}</dd>
            </div>
          </dl>
        )
      )}
    </div>
  );
}
