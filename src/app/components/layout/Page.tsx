import React, { useLayoutEffect, useRef } from "react";
import { routeToUrl, useRouter } from "../../router";
import { FooterLinks } from "../primitives/PageHeader";
import { cx } from "../primitives/cx";
import { useFrameKeys } from "./useFrameKeys";

/** How a page sits in the panel:
 * - "scroll", most pages: the content and the footer links scroll under the
 *   top bar as one page.
 * - "self", a template and History: the content is a column as tall as the
 *   panel allows, and the page scrolls its own region inside it.
 * - "bare", the template editor: it fills the panel with no gutters and no
 *   footer links, and draws its own bar. */
export type PageKind = "scroll" | "self" | "bare";

/** One page in the app's panel (D54; docs/design-system/patterns.md sections
 * 1 and 2). At 1024 and wider the frame is the panel: the top bar holds the
 * page's header and never scrolls, and the content scrolls under it with the
 * footer links at its foot. Below 1024 the document scrolls, the page keeps
 * its earlier gutters (--page-pad) and the links follow the content.
 *
 * The content is `.sp-page` with the page's own layout class and state, so
 * every page rule written against `.sp-page.sp-x` still matches. The
 * scroller carries [data-frame-scroll] for the screenshot tool. It returns
 * to the top when the route's path changes (a new page or section); a filter
 * in the address keeps the scroll. */
export function Page({
  header,
  kind = "scroll",
  footer = true,
  bleed,
  layout,
  children,
}: {
  /** The page's header, in the top bar: the PageHeader primitive. */
  header?: React.ReactNode;
  kind?: PageKind;
  /** Terms of Service and Privacy Policy at the page's foot (4015:750). Off
   * where the page sets them itself: the fill page puts them under its
   * stage, as the public link page needs them too. */
  footer?: boolean;
  /** Mobile gutter model (2026-09): below 768 the page drops its horizontal
   *  padding so rails bleed to the screen edge, and the 16px gutter moves
   *  onto the children (see .sp-page--bleed). Library only. */
  bleed?: boolean;
  /** The page's own column class and state, set on the content. */
  layout?: { className: string; state?: string };
  children: React.ReactNode;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { route } = useRouter();
  const path = routeToUrl(route).split("?")[0];
  const scrolls = kind === "scroll";
  const headed = Boolean(header) && kind !== "bare";
  const footed = footer && kind !== "bare";

  useLayoutEffect(() => {
    if (scrolls && scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [path, scrolls]);
  useFrameKeys(scrollRef, scrolls);

  return (
    <div
      className="sp-frame"
      data-kind={kind}
      data-head={headed || undefined}
      data-foot={footed || undefined}
    >
      {headed && <div className="sp-frame__head">{header}</div>}
      <div ref={scrollRef} className="sp-frame__scroll" data-frame-scroll="">
        <div className="sp-frame__body">
          <div
            className={cx("sp-page", bleed && "sp-page--bleed", layout?.className)}
            data-state={layout?.state}
          >
            {children}
          </div>
        </div>
        {footed && (
          <footer className="sp-frame__foot">
            <FooterLinks />
          </footer>
        )}
      </div>
    </div>
  );
}
