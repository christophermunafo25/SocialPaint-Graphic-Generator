import React from "react";
import { LOCKUP_MARK, LOCKUP_MARK_SIZE, LOCKUP_VIEWBOX, LOCKUP_WORDMARK } from "./brandArt";

/** The SocialPaint mark alone (Logo/Mark, Studio 6:3): the lockup's mark in
 * logo/mark, at the width each placement passes. Generate's assistant
 * byline, the public link page's footer and the link page editor's preview
 * place it (D8, the new mark everywhere). Where the ground is the mark's own
 * green, the page sets --logo-mark to logo/ink (pageLook.ts). */
export function BrandMark({ width = 20 }: { width?: number }) {
  return (
    <svg
      className="sp-brand-mark"
      width={width}
      height={width}
      viewBox={`0 0 ${LOCKUP_MARK_SIZE} ${LOCKUP_MARK_SIZE}`}
      aria-hidden
      focusable="false"
    >
      <path className="sp-logo-mark" d={LOCKUP_MARK} />
    </svg>
  );
}

/** The lockup (Logo/Lockup, Studio 6:2): the mark in logo/mark (Slime in both
 * themes) beside the wordmark in logo/ink (near-black on Light, off-white on
 * Dark). Sized by height. Shared by the sidebar, the mobile bar, the sign-in
 * gate and onboarding. */
export function BrandLockup({
  height = 16,
  scheme,
}: {
  height?: number;
  /** A surface that keeps one theme whatever the app's (the Light gate,
   * PHASE-8B §9 D1) names it; the nested theme recomputes --logo-ink.
   * Otherwise the lockup follows the theme it sits in. */
  scheme?: "light" | "dark";
}) {
  const { width: w, height: h } = LOCKUP_VIEWBOX;
  const width = Math.round(((height * w) / h) * 100) / 100;
  return (
    <span className="sp-brand-lockup" data-theme={scheme}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${w} ${h}`}
        role="img"
        aria-label="SocialPaint"
        focusable="false"
      >
        <path className="sp-logo-mark" d={LOCKUP_MARK} />
        {LOCKUP_WORDMARK.map((d, i) => (
          <path key={i} className="sp-logo-ink" d={d} />
        ))}
      </svg>
    </span>
  );
}

/** The lockup's mark alone (Logo/Mark, Studio 6:3), the same path in
 * logo/mark, at its own size (21.16) unless the caller gives one. The closed
 * sidebar draws it at 20. */
export function BrandLockupMark({ size = LOCKUP_MARK_SIZE }: { size?: number } = {}) {
  return (
    <svg
      className="sp-brand-lockup-mark"
      width={size}
      height={size}
      viewBox={`0 0 ${LOCKUP_MARK_SIZE} ${LOCKUP_MARK_SIZE}`}
      aria-hidden
      focusable="false"
    >
      <path className="sp-logo-mark" d={LOCKUP_MARK} />
    </svg>
  );
}
