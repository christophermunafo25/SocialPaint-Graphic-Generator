import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { FieldValues } from "@/lib/types";
import { useAsync } from "@/lib/useAsync";
import { registerCustomFont } from "@/lib/render/fonts";
import {
  PublicLinkError,
  fetchPublicTemplate,
  recordPublicDownload,
  recordPublicShare,
  type PublicLinkFailure,
  type PublicTemplate,
} from "@/lib/publicLink/client";
import { clearDraft, hasDraftableFields, loadDraft, saveDraft } from "@/lib/publicLink/draft";
import { TemplateFill } from "../components/TemplateFill";
import { Skeleton } from "../components/primitives";
import { PublicFrame } from "./PublicFrame";
import { PublicLinkUnavailable } from "./PublicLinkUnavailable";

/** One public link, filled in by someone with no account.
 *
 * Everything below the load is the SAME component the signed-in member page
 * renders, given the same schema, the same brand values, and the same
 * values — which is what makes the exported PNG identical either way. */
export function PublicFillPage({ token }: { token: string }) {
  const state = useAsync(() => load(token), [token]);

  if (state.status === "loading") {
    return (
      <PublicFrame workspace="loading">
        {/* The form's shape (decision 13): the stage and the panel's bones. */}
        <div
          className="sp-fill"
          data-place="public"
          role="status"
          aria-busy="true"
          aria-label="Opening your template"
        >
          <div className="sp-fill__preview">
            <div className="sp-fill__stage" />
          </div>
          <div className="sp-details">
            <Skeleton width={80} height={13} />
            <div className="sp-details__fields">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} width="100%" height={36} radius="sm" />
              ))}
            </div>
            <Skeleton width="100%" height={44} radius="sm" />
          </div>
        </div>
      </PublicFrame>
    );
  }

  if (state.status === "error") {
    const reason: PublicLinkFailure =
      state.error instanceof PublicLinkError ? state.error.reason : "unavailable";
    return (
      <PublicFrame>
        <PublicLinkUnavailable reason={reason} onRetry={state.retry} />
      </PublicFrame>
    );
  }

  return <PublicFill token={token} data={state.data} />;
}

/** Fetch the template, then register the uploaded typefaces it renders with
 * BEFORE anything measures text.
 *
 * SchemaRenderer re-measures whenever a face finishes loading, so a late
 * registration would still correct itself; registering first means the
 * visitor never sees the fallback-metrics frame at all. */
async function load(token: string): Promise<PublicTemplate> {
  const data = await fetchPublicTemplate(token);
  await Promise.all(data.fontAssets.map((asset) => registerCustomFont(asset)));
  return data;
}

function PublicFill({ token, data }: { token: string; data: PublicTemplate }) {
  const { template, brandKit, allowUploads } = data;

  const resumable = useMemo(() => hasDraftableFields(template.fields), [template.fields]);
  const [values, setValues] = useState<FieldValues>(
    () => (resumable ? loadDraft(token, template.fields) : null) ?? {},
  );
  /** Whether this device keeps the visitor's entries right now, which the
   * status line by Download PNG says. A restored draft is kept from the
   * start. */
  const [saved, setSaved] = useState(() => Object.keys(values).length > 0);

  useEffect(() => {
    if (!resumable) return;
    setSaved(saveDraft(token, template.fields, values));
  }, [resumable, token, template.fields, values]);

  const onExported = useCallback(
    (_outcome: unknown, variantId?: string) => {
      // The admin who sent this link wants to know it worked. Counts an
      // event, identifies nobody — and names the look, when there was a
      // choice, so the dashboard can say which colourways get used.
      recordPublicDownload(token, variantId);
      // The graphic is made; a draft from here on would just be clutter the
      // next time this person opens the link. Nothing is kept until they
      // change something again.
      clearDraft(token);
      setSaved(false);
    },
    [token],
  );

  const onShared = useCallback(() => recordPublicShare(token), [token]);

  return (
    <PublicFrame workspace={data.workspace} page={data.page}>
      <TemplateFill
        template={template}
        brandKit={brandKit}
        values={values}
        onValuesChange={setValues}
        // No session, so no authenticated usage write. The link's own
        // endpoints count the open and the export instead.
        instrument={false}
        onExported={onExported}
        onShared={onShared}
        allowUploads={allowUploads}
        variant="public"
        footer={resumable ? <SavedStatus saved={saved} /> : undefined}
      />
    </PublicFrame>
  );
}

/** Where the visitor's work is kept, in one status line by Download PNG
 * (premium polish D19, CJ, 2026-11-25), in place of the two notes that
 * explained it, which RULES.md section 9 rules out as helper copy. It speaks
 * once something is kept and falls quiet when a download clears the draft.
 * Its line keeps its place either way, so the panel never moves. */
function SavedStatus({ saved }: { saved: boolean }) {
  return (
    <p role="status" className="t-caption-m sp-fill__saved">
      {saved ? "Saved on this device" : null}
    </p>
  );
}
