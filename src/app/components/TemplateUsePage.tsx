import React, { useState } from "react";
import { GridIcon, LinkIcon } from "@/app/components/icons";
import type { FieldValues } from "@/lib/types";
import { stores } from "@/lib/stores";
import { useAsync } from "@/lib/useAsync";
import { useAuth } from "@/lib/auth/AuthContext";
import { useBrand } from "@/lib/brand/BrandContext";
import { useRouter } from "../router";
import { ErrorState } from "./ErrorState";
import { TemplateFill } from "./TemplateFill";
import { TemplateLinksDialog } from "./admin/TemplateLinksDialog";
import { Page } from "./layout/Page";
import { Button, PageHeader, RowMenu, Skeleton } from "./primitives";
import { usePhoneHeader } from "./mobile/phoneChrome";
import { useNarrowViewport } from "@/lib/viewport";

/** Member self-service flow. Loads the template through the authenticated
 * store, then hands it to the shared fill surface — the same component the
 * public link page uses, so the two paths cannot drift apart. */
export function TemplateUsePage({ templateId }: { templateId: string }) {
  const { kit } = useBrand();
  const { role } = useAuth();
  const { navigate } = useRouter();
  const templateState = useAsync(() => stores.templates.get(templateId), [templateId]);
  const template = templateState.status === "ready" ? templateState.data : null;
  const [values, setValues] = useState<FieldValues>({});
  const [sharing, setSharing] = useState(false);
  const narrow = useNarrowViewport();
  const canShare = role === "admin";
  const canBulkFill = role === "admin" && template?.status === "published";
  // Below 1024 the Phone header carries the template's name, with Bulk fill
  // and Public link in its More menu (Phone/Fill, 2054:335).
  usePhoneHeader({
    title: template?.name,
    actions:
      template && (canBulkFill || canShare) ? (
        <RowMenu
          label="More actions"
          size="md"
          groups={[
            {
              items: [
                ...(canBulkFill
                  ? [
                      {
                        label: "Bulk fill",
                        icon: GridIcon,
                        onSelect: () => navigate({ name: "bulk", templateId: template.id }),
                      },
                    ]
                  : []),
                ...(canShare
                  ? [{ label: "Public link", icon: LinkIcon, onSelect: () => setSharing(true) }]
                  : []),
              ],
            },
          ]}
        />
      ) : undefined,
  });

  if (templateState.status === "loading") {
    // The fill page's shape (header, stage, panel), so nothing jumps when
    // the template lands.
    return (
      <Page
        layout={{ className: "sp-fill-page" }}
        kind="self"
        footer={false}
        header={
          <div className="ui-page-header" aria-hidden>
            <div className="ui-page-header__crumb">
              <Skeleton width={112} height={14} />
            </div>
            <div className="ui-page-header__row">
              <Skeleton width={220} height={24} />
            </div>
          </div>
        }
      >
        <div
          className="sp-fill"
          data-place="member"
          role="status"
          aria-busy="true"
          aria-label="Loading template"
        >
          <div className="sp-fill__preview">
            <div className="sp-fill__stage" />
          </div>
          <div className="sp-details">
            <Skeleton width={80} height={13} />
            <div className="sp-details__fields">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} width="100%" height="var(--size-control-md)" radius="control" />
              ))}
            </div>
            <Skeleton width="100%" height="var(--size-control-lg)" radius="control" />
          </div>
        </div>
      </Page>
    );
  }
  // With no form there are no links under a stage, so these two states
  // take the frame's footer links.
  if (templateState.status === "error") {
    return (
      <Page>
        <ErrorState
          title="We couldn't load this template."
          detail="Check your connection and try again."
          onRetry={templateState.retry}
        />
      </Page>
    );
  }
  if (!template) {
    return (
      <Page>
        <p className="t-body-m text-center py-24" style={{ color: "var(--text-secondary)" }}>
          Template not found.
        </p>
      </Page>
    );
  }

  /** Sharing a template publicly is an admin decision, and this page is the
   * moment an admin is actually looking at the thing they want to share.
   * Members see the fill flow and nothing else — the button does not exist
   * for them, not merely disabled. Draft templates have nothing to share
   * yet, and the dialog says so rather than the button vanishing without
   * explanation. */
  /* Bulk fill follows the same rule: admin-only, and only once there is a
   * published template to fill. A draft has nothing to run forty times. */

  // The page is form only (new brand, PLAN.md decision 9): no way into the
  // template chat from here.
  const header = narrow ? undefined : (
    <PageHeader
      crumbs={[
        { label: "Library", onClick: () => navigate({ name: "portal" }) },
        { label: template.name },
      ]}
      actions={
        (canBulkFill || canShare) && (
          <>
            {canBulkFill && (
              <Button
                kind="neutral"
                icon={GridIcon}
                onClick={() => navigate({ name: "bulk", templateId: template.id })}
              >
                Bulk fill
              </Button>
            )}
            {canShare && (
              <Button kind="neutral" icon={LinkIcon} onClick={() => setSharing(true)}>
                Public link
              </Button>
            )}
          </>
        )
      }
    />
  );

  return (
    // The page holds to the window in the app frame and the panel's fields
    // scroll ("self"); Terms and Privacy sit under the stage, so the frame
    // has no footer here.
    <Page layout={{ className: "sp-fill-page" }} kind="self" header={header} footer={false}>
      {sharing && <TemplateLinksDialog template={template} onClose={() => setSharing(false)} />}

      <TemplateFill
        template={template}
        brandKit={kit}
        values={values}
        onValuesChange={setValues}
        // Opens and downloads are recorded inside SchemaRenderer; a share
        // happens outside the canvas, so this is its one recording point.
        onShared={() => void stores.usage.record(template.companyId, template.id, "share")}
      />
    </Page>
  );
}
