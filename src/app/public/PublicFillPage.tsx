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
import { SavedStatus } from "./SavedStatus";

/** One public link, filled in by someone with no account.
 *
 * Everything below the load is the SAME component the signed-in member page
 * renders, given the same schema, the same brand values, and the same
 * values — which is what makes the exported PNG identical either way. */
export function PublicFillPage({ token }: { token: string }) {
  const state = useAsync(() => load(token), [token]);

  if (state.status === "loading") {
    return <PublicFillBones />;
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

/** The page's shape while the link opens (decision 13): the heading, the
 * steps, the form and the caption on the left, the graphic on the right. */
function PublicFillBones() {
  return (
    <div className="sp-pub" role="status" aria-busy="true" aria-label="Opening your template">
      <div className="sp-pub__page">
        <div className="sp-pub__main">
          <div className="sp-pub__intro">
            <div className="sp-pub__brand">
              <Skeleton width={144} height={48} radius="sm" />
            </div>
            <Skeleton width="80%" height={24} />
            <Skeleton width="60%" />
          </div>
          <div className="sp-pub__how">
            <div className="ui-section-heading">
              <Skeleton width={112} />
            </div>
            <div className="sp-pub__steps">
              {[0, 1, 2].map((i) => (
                <div key={i} className="sp-pub__step">
                  <div className="sp-pub__stephead">
                    <div className="sp-pub__steptile">
                      <Skeleton width={36} height={36} radius="sm" />
                    </div>
                  </div>
                  <div className="sp-pub__steptitle">
                    <Skeleton width="72%" />
                  </div>
                  <div className="sp-pub__stepdetail">
                    <Skeleton />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="ui-card sp-pub__card">
            <div className="sp-pub__form">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} height="var(--size-control)" radius="control" />
              ))}
              <Skeleton height="var(--size-control-lg)" radius="control" />
            </div>
          </div>
          <div className="ui-card sp-pub__card">
            <Skeleton width={72} />
            <Skeleton height={128} radius="control" />
          </div>
        </div>
        <div className="sp-pub__preview">
          <div className="sp-pub__live">
            <Skeleton width={160} />
          </div>
          <div className="sp-pub__stage">
            <div className="sp-pub__art" />
          </div>
        </div>
      </div>
    </div>
  );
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
  const heading = data.page?.heading || template.name;

  // The tab says what the page is headed (D51). index.html's own title
  // stands while the link opens, and when it can't.
  useEffect(() => {
    const before = document.title;
    document.title = heading;
    return () => {
      document.title = before;
    };
  }, [heading]);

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
      head={{ workspace: data.workspace, heading }}
    />
  );
}
