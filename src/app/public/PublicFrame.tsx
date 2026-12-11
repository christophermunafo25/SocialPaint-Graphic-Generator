import React, { useLayoutEffect, useMemo, useRef } from "react";
import { useHeldColorScheme } from "@/lib/colorScheme";
import type { PublicPage, PublicWorkspace } from "@/lib/publicLink/client";
import { pageLook } from "@/lib/publicLink/pageLook";
import { BrandMark } from "../components/BrandMark";
import { Skeleton } from "../components/primitives";

/** The public page's chrome, and there is deliberately very little of it.
 *
 * No sidebar, no nav, no account affordances, and above all no sign-up
 * prompt. The absence of friction IS the feature: someone lands here from a
 * confirmation email at the exact moment they want to post something, and
 * anything between them and the graphic is what kills the conversion this
 * page exists to win. What it does say, at the top, is whose page this is:
 * the workspace's logo, or its name (premium polish D19), and then whatever
 * the admin who made the link wrote for the people opening it.
 *
 * The link can also color the page, the stage behind the graphic and the
 * primary button (migration 0053). A page color sets the page's theme too,
 * so the words on it read whatever the visitor's own setting, and it is
 * held on the document as well, so menus and the scrollbar agree.
 *
 * Customize page draws this same frame to edit it in place (`edit`): its
 * own controls stand in the header's and the words' places, the page's
 * ground takes a control of its own behind everything, first in the page's
 * order, and the app's own theme stays as it is around it. */
export function PublicFrame({
  workspace = null,
  page = null,
  edit,
  preview = false,
  children,
}: {
  /** "loading" holds the header's place with a bone while the link opens,
   * so the form does not drop when it lands. */
  workspace?: PublicWorkspace | "loading" | null;
  /** What the link's admin set for its page, if anything. */
  page?: PublicPage | null;
  /** Customize page's controls, when the frame is being edited. */
  edit?: PublicFrameEdit;
  /** Drawn as a preview inside the app (a public link's page): the app's
   * own theme stays as it is around it and the attribution is not a link. */
  preview?: boolean;
  children: React.ReactNode;
}) {
  const look = useMemo(() => pageLook(page), [page]);
  useHeldColorScheme(edit || preview ? null : look.theme);
  const rootRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const hasIntro = Boolean(edit) || Boolean(page && (page.heading || page.message));
  useIntroHeight(rootRef, introRef, hasIntro);
  return (
    <div
      ref={rootRef}
      className="sp-public"
      data-theme={look.theme ?? undefined}
      data-page-color={look.theme ? "" : undefined}
      data-editing={edit ? "" : undefined}
      style={look.style as React.CSSProperties}
    >
      {edit?.ground}
      <main className="sp-public__main">
        <div className="sp-page sp-public__column">
          {edit ? (
            <div className="sp-public__head">{edit.head}</div>
          ) : workspace === "loading" ? (
            <div className="sp-public__head" aria-hidden>
              <Skeleton width={120} height={40} radius="sm" />
            </div>
          ) : (
            workspace && <PublicHeader workspace={workspace} />
          )}
          {hasIntro && (
            <div ref={introRef} className="sp-public__intro">
              {edit ? edit.intro : <PublicWords heading={page?.heading} message={page?.message} />}
            </div>
          )}
          {children}
        </div>
      </main>
      <PublicAttribution linked={!edit && !preview} />
    </div>
  );
}

/** What Customize page puts into the frame it edits: what heads the page,
 * the words under it, and the control for the page's own color, which sits
 * behind the rest and comes first. */
export interface PublicFrameEdit {
  head: React.ReactNode;
  intro: React.ReactNode;
  ground: React.ReactNode;
}

/** The admin's words for the people opening the link: the heading in
 * Title/Page as the page's one h1, and the message in Body/L, keeping the
 * line breaks it was written with. */
function PublicWords({
  heading,
  message,
}: {
  heading: string | null | undefined;
  message: string | null | undefined;
}) {
  return (
    <>
      {heading && <h1 className="t-title-page sp-public__heading">{heading}</h1>}
      {message && <p className="t-body-l sp-public__message">{message}</p>}
    </>
  );
}

/** Writes the link's words' height, with the 32 under them, into
 * --_public-intro on the page's root, where the graphic's cap subtracts it
 * (brand-templates.css) so Download PNG stays in the first screen. On the
 * element rather than in state, so a resize never re-renders the form. */
function useIntroHeight(
  root: React.RefObject<HTMLDivElement | null>,
  intro: React.RefObject<HTMLDivElement | null>,
  present: boolean,
) {
  useLayoutEffect(() => {
    const page = root.current;
    const words = intro.current;
    if (!page) return;
    if (!present || !words) {
      page.style.removeProperty("--_public-intro");
      return;
    }
    const measure = () => {
      const below = parseFloat(getComputedStyle(words).marginBottom) || 0;
      const height = Math.ceil(words.getBoundingClientRect().height + below);
      page.style.setProperty("--_public-intro", `${height}px`);
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(words);
    return () => {
      observer?.disconnect();
      page.style.removeProperty("--_public-intro");
    };
  }, [root, intro, present]);
}

/** Whose page this is (premium polish D19, CJ, 2026-11-25): the workspace's
 * primary logo, 24 tall on the plate its tag asks for, or its name in
 * Label/M when it has no logo. A logo tagged for both surfaces sits on the
 * page's own; one tagged for a single surface sits on that surface's plate,
 * which never inverts with the theme. */
function PublicHeader({ workspace }: { workspace: PublicWorkspace }) {
  const { name, logo } = workspace;
  return (
    <header className="sp-public__head">
      {logo ? (
        <span className="sp-public__plate" data-surfaces={logo.surfaces.join(" ")}>
          <img src={logo.url} alt={name} referrerPolicy="no-referrer" />
        </span>
      ) : (
        <p className="t-label-m sp-public__name">{name}</p>
      )}
    </header>
  );
}

/** Attribution: small, quiet, and at the bottom of the page.
 *
 * This link reaches exactly the people worth reaching, and it is the
 * cheapest distribution the product has — but the graphic on this page is
 * the customer's brand moment, not ours. So the mark sits in the footer at
 * caption size, it never touches the canvas, and it is never in the exported
 * PNG. The link opens in a new tab so a half-finished fill is never lost to
 * a stray tap. */
function PublicAttribution({ linked }: { linked: boolean }) {
  return (
    <footer className="sp-public__attribution">
      <BrandMark width={16} />
      <span className="t-caption-m">
        Made with{" "}
        {linked ? (
          <a
            href="https://socialpaint.ai"
            target="_blank"
            rel="noreferrer noopener"
            className="ui-ring sp-public__link"
          >
            SocialPaint
          </a>
        ) : (
          // In Customize page the credit is part of the picture, not a way
          // off it.
          <span className="sp-public__link">SocialPaint</span>
        )}
      </span>
    </footer>
  );
}
