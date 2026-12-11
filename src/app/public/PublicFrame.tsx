import React from "react";
import { BrandMark } from "../components/BrandMark";

/** The frame around a public link that cannot open (PublicLinkUnavailable),
 * and there is deliberately very little of it: no sidebar, no nav, no
 * account affordances and no sign-up prompt, only the page and a quiet
 * credit at its foot. A link that opens draws its own page
 * (PublicFillView). */
export function PublicFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="sp-public">
      <main className="sp-public__main">
        <div className="sp-page sp-public__column">{children}</div>
      </main>
      <PublicAttribution />
    </div>
  );
}

/** Attribution: small, quiet, and at the bottom of the page. The link opens
 * in a new tab. */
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
