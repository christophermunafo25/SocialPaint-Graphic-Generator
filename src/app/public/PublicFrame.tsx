import React from "react";
import type { PublicWorkspace } from "@/lib/publicLink/client";
import { BrandMark } from "../components/BrandMark";
import { Skeleton } from "../components/primitives";

/** The public page's chrome, and there is deliberately very little of it.
 *
 * No sidebar, no nav, no account affordances, and above all no sign-up
 * prompt. The absence of friction IS the feature: someone lands here from a
 * confirmation email at the exact moment they want to post something, and
 * anything between them and the graphic is what kills the conversion this
 * page exists to win. What it does say, at the top, is whose page this is:
 * the workspace's logo, or its name (premium polish D19). */
export function PublicFrame({
  workspace = null,
  children,
}: {
  /** "loading" holds the header's place with a bone while the link opens,
   * so the form does not drop when it lands. */
  workspace?: PublicWorkspace | "loading" | null;
  children: React.ReactNode;
}) {
  return (
    <div className="sp-public">
      <main className="sp-public__main">
        <div className="sp-page sp-public__column">
          {workspace === "loading" ? (
            <div className="sp-public__head" aria-hidden>
              <Skeleton width={120} height={40} radius="sm" />
            </div>
          ) : (
            workspace && <PublicHeader workspace={workspace} />
          )}
          {children}
        </div>
      </main>
      <PublicAttribution />
    </div>
  );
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
function PublicAttribution() {
  return (
    <footer className="sp-public__attribution">
      <BrandMark width={16} />
      <span className="t-caption-m">
        Made with{" "}
        <a
          href="https://socialpaint.ai"
          target="_blank"
          rel="noreferrer noopener"
          className="ui-ring sp-public__link"
        >
          SocialPaint
        </a>
      </span>
    </footer>
  );
}
