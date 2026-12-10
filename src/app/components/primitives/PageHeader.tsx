import React from "react";
import { PRIVACY_URL, TERMS_URL } from "@/lib/legalLinks";
import { ChevronRightIcon } from "@/app/components/icons";
import { cx } from "./cx";

export interface Crumb {
  label: string;
  /** Where the crumb goes. The last crumb is the page itself and has none. */
  onClick?(): void;
  /** With an address, the crumb is a real link: a plain click runs
   * `onClick` in place, and a modified or middle click is the browser's
   * (a new tab or window). */
  href?: string;
}

const isPlainClick = (e: React.MouseEvent) =>
  !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

/** An earlier crumb: a real link when it has an address, else a button. */
function CrumbLink({ crumb }: { crumb: Crumb }) {
  return crumb.href ? (
    <a
      href={crumb.href}
      className="ui-reset ui-ring t-body-s ui-breadcrumb__link"
      onClick={(e) => {
        if (!isPlainClick(e)) return;
        e.preventDefault();
        crumb.onClick?.();
      }}
    >
      {crumb.label}
    </a>
  ) : (
    <button
      type="button"
      className="ui-reset ui-ring t-body-s ui-breadcrumb__link"
      onClick={crumb.onClick}
    >
      {crumb.label}
    </button>
  );
}

/** The divider between crumbs: a 14 chevron on text/secondary. */
const CrumbDivider = () => (
  <ChevronRightIcon size={14} className="ui-icon ui-breadcrumb__divider" aria-hidden />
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

/** Breadcrumb (patterns.md section 2): the trail in Body/S, 8 apart, with a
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
              <CrumbLink crumb={crumb} />
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

interface PageHeaderShared {
  /** The page's actions, on the right, 8 apart and centred on the title
   * row: a ghost More first, neutral buttons, the one primary last. */
  actions?: React.ReactNode;
  /** A quiet line before the actions, in Body/S (a detail page's save
   * status), read out politely as it changes. */
  status?: React.ReactNode;
  /** A status Badge, 12 after the title. */
  badge?: React.ReactNode;
  /** The meta line under the title, in Body/S on text/secondary: counts
   * and dates joined by a middle dot. */
  meta?: React.ReactNode;
  className?: string;
}

export type PageHeaderProps = PageHeaderShared &
  (
    | {
        /** The page's name, in Title/Page. */
        title: React.ReactNode;
        /** False when the page sets its own heading (Generate Start's
         * greeting), so the title is not a second h1. */
        titleIsHeading?: boolean;
        crumbs?: undefined;
        currentId?: undefined;
        currentIsHeading?: undefined;
      }
    | {
        title?: undefined;
        titleIsHeading?: undefined;
        /** The trail to the page: the crumb before the last is the parent the
         * breadcrumb links back to, and the last names the page. */
        crumbs: Crumb[];
        /** The page heading's id, for a region it names. */
        currentId?: string;
        /** False when the page sets its own title. */
        currentIsHeading?: boolean;
      }
  );

/** Page header (patterns.md section 2; Studio 01 `10:2`, 02 `11:254`, 03
 * `12:378`), at the top of the page's content. A breadcrumb one level up
 * when the page sits under another, the title in Title/Page 12 under it,
 * an optional Badge 12 after the title, and a meta line 8 under the title;
 * the actions on the right, centred on the title row. The area's icon no
 * longer leads it (J8): the sidebar names the area. */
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
    meta,
    className,
  },
  ref,
) {
  const parent = crumbs && crumbs.length > 1 ? crumbs[crumbs.length - 2] : undefined;
  const name = crumbs ? crumbs[crumbs.length - 1]?.label : title;
  const isHeading = crumbs ? currentIsHeading : titleIsHeading;
  const Title = isHeading ? "h1" : "p";
  return (
    <header ref={ref} className={cx("ui-page-header", className)}>
      {parent && (
        <nav aria-label="Breadcrumb" className="ui-page-header__crumb">
          <CrumbLink crumb={parent} />
          <CrumbDivider />
        </nav>
      )}
      <div className="ui-page-header__row">
        <div className="ui-page-header__lead">
          <Title
            id={currentId}
            className="t-title-page ui-page-header__title"
            aria-current={crumbs ? "page" : undefined}
          >
            {name}
          </Title>
          {badge}
        </div>
        {(status || actions) && (
          <div className="ui-page-header__end">
            {status && (
              <span className="t-body-s ui-page-header__status" role="status">
                {status}
              </span>
            )}
            {actions && <div className="ui-page-header__actions">{actions}</div>}
          </div>
        )}
      </div>
      {meta && <p className="t-body-s ui-page-header__meta">{meta}</p>}
    </header>
  );
});

/** Footer links (Figma 4015:750): Terms of Service and Privacy Policy in
 * Caption/M, 16 apart and centered. They leave the app, so they open in a
 * new tab with the opener cut. */
export function FooterLinks({ className }: { className?: string }) {
  return (
    <div className={cx("ui-footer-links", className)}>
      <a
        className="ui-reset ui-ring t-caption-m ui-footer-links__link"
        href={TERMS_URL}
        target="_blank"
        rel="noopener noreferrer"
      >
        Terms of Service
      </a>
      <a
        className="ui-reset ui-ring t-caption-m ui-footer-links__link"
        href={PRIVACY_URL}
        target="_blank"
        rel="noopener noreferrer"
      >
        Privacy Policy
      </a>
    </div>
  );
}
