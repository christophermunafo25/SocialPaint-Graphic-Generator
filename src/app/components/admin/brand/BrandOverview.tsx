import React, { useState } from "react";
import { useBrand } from "@/lib/brand/BrandContext";
import { routeToUrl, useRouter, type BrandCategory } from "../../../router";
import {
  ChevronRightIcon,
  CloseIcon,
  PlusIcon,
  UploadIcon,
  type IconComponent,
} from "@/app/components/icons";
import { Alert, Button, IconButton, PreviewOverlay, Skeleton } from "../../primitives";
import { roleStyle } from "@/lib/brand/fontRoles";
import { requestAddFlow } from "./addFlow";
import { CATEGORY_ORDER, CATEGORY_TITLES, categoryCount } from "./categories";
import type { BrandDraft } from "./kitPlumbing";
import { useLinkClick } from "./useLinkClick";
import coverColors from "@/assets/socialpaint/brand-studio/brand-studio-cover-colors.webp";
import coverLogos from "@/assets/socialpaint/brand-studio/brand-studio-cover-logos.webp";
import coverFonts from "@/assets/socialpaint/brand-studio/brand-studio-cover-fonts.webp";
import coverTypeStyles from "@/assets/socialpaint/brand-studio/brand-studio-cover-type-styles.webp";
import coverImages from "@/assets/socialpaint/brand-studio/brand-studio-cover-images.webp";
import coverImport from "@/assets/socialpaint/brand-studio/brand-studio-cover-import.webp";

/** Category art in the SocialPaint brand — identical for every tenant. */
const COVERS: Record<BrandCategory, string> = {
  colors: coverColors,
  logos: coverLogos,
  typography: coverFonts,
  "type-styles": coverTypeStyles,
  images: coverImages,
  import: coverImport,
};

interface SetupSection {
  category: BrandCategory;
  ready: boolean;
  /** Why it isn't ready, shown for the FIRST unfinished section. */
  reason: string;
  /** The banner's one action, named for this section. */
  action: string;
  /** The action's leading icon: a plus to add, an upload to upload. */
  icon?: IconComponent;
  /** The action opens the page without starting its add flow (the fonts
   * check, which is about roles, not a new style). */
  openOnly?: boolean;
}

/** What an empty section's gray cover offers to add (40:2559, Empty). */
const EMPTY_ADD: Record<BrandCategory, string> = {
  colors: "Add colors",
  logos: "Add logos",
  typography: "Add fonts",
  "type-styles": "Add type styles",
  images: "Add images",
  import: "",
};

const dismissKey = (companyId: string) => `sp:brand-setup-dismissed:${companyId}`;

const readDismissed = (companyId: string | undefined): boolean => {
  if (!companyId) return false;
  try {
    return localStorage.getItem(dismissKey(companyId)) === "1";
  } catch {
    return false;
  }
};

/** The overview (13:9043): the Setup banner (40:2601), then three columns of
 * Studio section tiles (40:2559). Each tile is a REAL link to its section;
 * a Ready tile shows the SocialPaint brand cover (J42) with the edit overlay
 * on hover and keyboard focus, an Empty one the gray cover with what to add
 * and Not set up. */
export function BrandOverview({ brand, companyId }: { brand: BrandDraft; companyId?: string }) {
  const linkClick = useLinkClick();
  const { navigate } = useRouter();
  const { loading } = useBrand();
  const { draft, assets } = brand;
  const [dismissed, setDismissed] = useState(() => readDismissed(companyId));

  const logoCount = assets.filter((a) => a.kind === "logo").length;
  const imageCount = assets.filter((a) => a.kind === "image").length;
  const sections: SetupSection[] = [
    {
      category: "colors",
      ready: draft.colors.length >= 4,
      reason: "The palette is still under 4 colors.",
      action: "Add color",
      icon: PlusIcon,
    },
    {
      category: "logos",
      ready: logoCount >= 1,
      reason: "Logos is still empty.",
      action: "Upload logo",
      icon: UploadIcon,
    },
    // Type styles: ready with one style used for Heading and one for Body.
    // The fonts check reads Type styles (PHASE-6 §9 D3), so it is this
    // card's bar, not a bar of its own: a bar beside the others read as
    // the Fonts card, which counts uploaded files and can say Empty while
    // the brand's Google faces are set.
    draft.typeStyles.length === 0
      ? {
          category: "type-styles",
          ready: false,
          reason: "Type styles is still empty.",
          action: "Add style",
          icon: PlusIcon,
        }
      : {
          category: "type-styles",
          ready: !!(roleStyle(draft, "heading") && roleStyle(draft, "body")),
          reason: "Type styles still need a Heading and a Body.",
          action: "Set fonts",
          openOnly: true,
        },
    {
      category: "images",
      ready: imageCount >= 1,
      reason: "Images is still empty.",
      action: "Upload images",
      icon: UploadIcon,
    },
  ];
  const readyCount = sections.filter((s) => s.ready).length;
  const firstUnfinished = sections.find((s) => !s.ready);
  const allReady = !firstUnfinished;

  const dismiss = () => {
    setDismissed(true);
    if (!companyId) return;
    try {
      localStorage.setItem(dismissKey(companyId), "1");
    } catch {
      // Storage can be unavailable (private window); the strip just
      // reappears next visit.
    }
  };

  const startAddFlow = (section: SetupSection) => {
    if (!section.openOnly) requestAddFlow(section.category);
    navigate({ name: "brandStudio", category: section.category });
  };

  const showStrip = !loading && (!allReady || !dismissed);

  return (
    <>
      <div className="sp-bs-overview">
        {brand.error && <Alert tone="error" title={brand.error} className="sp-bs-error" />}

        {showStrip && (
          <section className="sp-bs-strip" data-done={allReady || undefined} aria-label="Setup">
            <div className="sp-bs-strip__progress" role="status" aria-live="polite">
              <p className="sp-bs-strip__status">
                <span className="t-label-m">
                  {allReady
                    ? `All ${sections.length} sections ready`
                    : `${readyCount} of ${sections.length} sections ready`}
                </span>
                {!allReady && (
                  <span className="t-body-s sp-bs-strip__reason">{firstUnfinished.reason}</span>
                )}
              </p>
              <div className="sp-bs-strip__bars" aria-hidden>
                {sections.map((s, i) => (
                  <span key={i} className="sp-bs-strip__bar" data-ready={s.ready} />
                ))}
              </div>
            </div>
            {allReady ? (
              <IconButton icon={CloseIcon} size="sm" label="Dismiss setup" onClick={dismiss} />
            ) : (
              <Button
                kind="neutral"
                size="sm"
                icon={firstUnfinished.icon}
                onClick={() => startAddFlow(firstUnfinished)}
              >
                {firstUnfinished.action}
              </Button>
            )}
          </section>
        )}

        {/* While the kit loads, a strip that hasn't been dismissed will
            show, so its shape holds the grid's place. */}
        {loading && !dismissed && (
          <div className="sp-bs-strip" aria-hidden>
            <div className="sp-bs-strip__progress">
              <div className="sp-bs-strip__status">
                <Skeleton width={128} height={10} />
              </div>
              <Skeleton width={296} height={4} radius="full" />
            </div>
            <Skeleton width={120} height="var(--size-control-sm)" radius="control" />
          </div>
        )}

        {loading ? (
          <div
            className="sp-bs-overview__grid"
            role="status"
            aria-busy="true"
            aria-label="Loading Brand Studio"
          >
            {CATEGORY_ORDER.map((category) => (
              <div key={category} className="sp-bs-cat" aria-hidden>
                <Skeleton className="sp-bs-cat__cover" />
                <span className="sp-bs-cat__meta">
                  <span className="sp-bs-cat__text">
                    <Skeleton width={64} height={10} />
                    <Skeleton width={48} height={8} />
                  </span>
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="sp-bs-overview__grid">
            {CATEGORY_ORDER.map((category) => {
              const route = { name: "brandStudio" as const, category };
              const count = categoryCount(category, draft, assets);
              const empty = count === null;
              return (
                <a
                  key={category}
                  href={routeToUrl(route)}
                  onClick={linkClick(route)}
                  aria-label={`Edit ${CATEGORY_TITLES[category]}, ${count ?? "Not set up"}`}
                  className="ui-ring sp-bs-cat"
                >
                  {empty ? (
                    <span className="sp-bs-cat__cover" data-empty>
                      <span className="sp-bs-cat__plus" aria-hidden>
                        <PlusIcon size={18} className="ui-icon" />
                      </span>
                      <span className="t-label-s sp-bs-cat__add">{EMPTY_ADD[category]}</span>
                    </span>
                  ) : (
                    <PreviewOverlay decorative className="sp-bs-cat__cover">
                      <img src={COVERS[category]} alt="" />
                    </PreviewOverlay>
                  )}
                  <span className="sp-bs-cat__meta">
                    <span className="sp-bs-cat__text">
                      <span className="t-label-l sp-bs-cat__title">
                        {CATEGORY_TITLES[category]}
                      </span>
                      <span
                        className="t-caption-m sp-bs-cat__count"
                        data-empty={empty || undefined}
                      >
                        {count ?? "Not set up"}
                      </span>
                    </span>
                    <ChevronRightIcon
                      size={16}
                      className="ui-icon sp-bs-cat__chevron"
                      aria-hidden
                    />
                  </span>
                </a>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
