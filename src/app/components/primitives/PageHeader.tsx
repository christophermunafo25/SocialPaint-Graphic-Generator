import React from "react";
import { PRIVACY_URL, TERMS_URL } from "@/lib/legalLinks";
import { useNarrowViewport } from "@/lib/viewport";
import { ChevronRightIcon } from "@/app/components/icons";
import { cx } from "./cx";
import { Skeleton } from "./Skeleton";

export interface Crumb {
  label: string;
  /** Where the crumb goes. The last crumb is the page itself and has none. */
  onClick?(): void;
  /** With an address, the crumb is a real link: a plain click runs
   * `onClick` in place, and a modified or middle click is the browser's
   * (a new tab or window). */
  href?: string;
  /** The name is the data's and still loading: in a page header a bar
   * stands in for the word, so no word swaps under the reader. A parent
   * stays a link, named by `label` until then. */
  pending?: boolean;
}

const isPlainClick = (e: React.MouseEvent) =>
  !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

/** An earlier crumb: a real link when it has an address, else a button. Its
 * words sit in a box of their own, which is what shortens: the link's hit
 * area reaches past its edges, so the link itself never clips. */
function CrumbLink({ crumb, type }: { crumb: Crumb; type: "t-body-s" | "t-body-l" }) {
  const shared = {
    className: "ui-reset ui-ring ui-breadcrumb__link",
    "aria-label": crumb.pending ? crumb.label : undefined,
    title: crumb.pending ? undefined : crumb.label,
  };
  const label = crumb.pending ? (
    <NameSkeleton />
  ) : (
    <span className={cx("ui-breadcrumb__label", type)}>{crumb.label}</span>
  );
  return crumb.href ? (
    <a
      {...shared}
      href={crumb.href}
      onClick={(e) => {
        if (!isPlainClick(e)) return;
        e.preventDefault();
        crumb.onClick?.();
      }}
    >
      {label}
    </a>
  ) : (
    <button {...shared} type="button" onClick={crumb.onClick}>
      {label}
    </button>
  );
}

/** The bar that stands in for a name while it loads (J81). */
const NameSkeleton = () => <Skeleton width={112} height={10} />;

/** The divider between crumbs: a chevron on text/secondary, 14 in the
 * trail and 16 in a page header. */
const CrumbDivider = ({ size = 14 }: { size?: 14 | 16 }) => (
  <ChevronRightIcon size={size} className="ui-icon ui-breadcrumb__divider" aria-hidden />
);

export interface BreadcrumbProps {
  crumbs: Crumb[];
  /** The id of the last crumb, which names the page and is its heading. */
  currentId?: string;
  /** Whether the last crumb is the page's heading (it is, unless the page
   * sets its own title under the trail, as History does). */
  currentIsHeading?: boolean;
  className?: string;
}

/** Breadcrumb (8:252): the trail in Body/S, 4 apart, with a
 * 14 chevron between crumbs. Earlier crumbs are links on text/secondary;
 * the last names the page, on text/primary, and is its heading. */
export function Breadcrumb({
  crumbs,
  currentId,
  currentIsHeading = true,
  className,
}: BreadcrumbProps) {
  const last = crumbs.length - 1;
  const Current = currentIsHeading ? "h1" : "span";
  return (
    <nav aria-label="Breadcrumb" className={cx("ui-breadcrumb", className)}>
      <ol>
        {crumbs.map((crumb, i) => (
          <li key={`${i}-${crumb.label}`}>
            {i > 0 && <CrumbDivider />}
            {i === last ? (
              <Current
                id={currentId}
                className="t-body-s ui-breadcrumb__current"
                aria-current="page"
              >
                {crumb.label}
              </Current>
            ) : (
              <CrumbLink crumb={crumb} type="t-body-s" />
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

interface PageHeaderShared {
  /** The page's buttons, at the end, 8 apart: More first, neutral buttons,
   * the one primary last. */
  actions?: React.ReactNode;
  /** A detail page's Save status, before the buttons. It reads its own
   * words out as they change. */
  status?: React.ReactNode;
  /** A status Badge, 12 after the name. */
  badge?: React.ReactNode;
  className?: string;
}

export type PageHeaderProps = PageHeaderShared &
  (
    | {
        /** The page's name. */
        title: React.ReactNode;
        /** False when the page sets its own heading (Generate Start's
         * greeting), so the name is not a second h1. */
        titleIsHeading?: boolean;
        crumbs?: undefined;
        currentId?: undefined;
        currentIsHeading?: undefined;
      }
    | {
        title?: undefined;
        titleIsHeading?: undefined;
        /** The trail to the page: the crumb before the last is the parent the
         * header links back to, and the last names the page. */
        crumbs: Crumb[];
        /** The page heading's id, for a region it names. */
        currentId?: string;
        /** False when the page sets its own title. */
        currentIsHeading?: boolean;
      }
  );

/** Page header (D55, D58; Top bar 3:109): what a page puts in the top bar,
 * on one row. The parent, one level up, as a link, a 16 chevron, then the
 * page's name, both in Body/L; a Badge after it; the Save status and the
 * page's buttons at the end. When the row is tight the name shortens first,
 * then the parent, and a button never does. The name is the page's h1. */
export const PageHeader = React.forwardRef<HTMLElement, PageHeaderProps>(function PageHeader(
  {
    title,
    titleIsHeading = true,
    crumbs,
    currentId,
    currentIsHeading = true,
    actions,
    status,
    badge,
    className,
  },
  ref,
) {
  const parent = crumbs && crumbs.length > 1 ? crumbs[crumbs.length - 2] : undefined;
  const current = crumbs?.[crumbs.length - 1];
  const name = current ? current.label : title;
  const isHeading = crumbs ? currentIsHeading : titleIsHeading;
  const Title = isHeading ? "h1" : "p";
  return (
    <header ref={ref} className={cx("ui-page-header", className)}>
      {parent && (
        <nav aria-label="Breadcrumb" className="ui-page-header__crumb">
          <CrumbLink crumb={parent} type="t-body-l" />
          <CrumbDivider size={16} />
        </nav>
      )}
      {current?.pending ? (
        <NameSkeleton />
      ) : (
        <Title
          id={currentId}
          className="t-body-l ui-page-header__title"
          title={typeof name === "string" ? name : undefined}
          aria-current={crumbs ? "page" : undefined}
        >
          {name}
        </Title>
      )}
      {badge && <span className="ui-page-header__badge">{badge}</span>}
      {(status || actions) && (
        <div className="ui-page-header__end">
          {status}
          {actions && <div className="ui-page-header__actions">{actions}</div>}
        </div>
      )}
    </header>
  );
});

/** Footer links (Figma 4015:750; J79): Terms of Service and Privacy Policy,
 * centered. In the app's panel they are Body/S, 24 apart. Small is Caption/M,
 * 16 apart: every width below 1024, and a public link's page, where they
 * share a line with "Made using". They leave the app, so they open in a new
 * tab with the opener cut. */
export function FooterLinks({
  small: asked = false,
  className,
}: {
  small?: boolean;
  className?: string;
}) {
  const small = useNarrowViewport() || asked;
  const link = cx("ui-reset ui-ring ui-footer-links__link", small ? "t-caption-m" : "t-body-s");
  return (
    <div className={cx("ui-footer-links", className)} data-small={small || undefined}>
      <a className={link} href={TERMS_URL} target="_blank" rel="noopener noreferrer">
        Terms of Service
      </a>
      <a className={link} href={PRIVACY_URL} target="_blank" rel="noopener noreferrer">
        Privacy Policy
      </a>
    </div>
  );
}
