import React, { useEffect, useRef, useState } from "react";
import { PaperclipIcon } from "@/app/components/icons";
import watercolor from "@/assets/socialpaint/watercolor.webp";
import { IconButton, SendButton, Stepper } from "../primitives";

/** The right-hand panel of the gate and onboarding (`sp-auth-panel`, Figma
 * 6101:661): the watercolor art under a 20% scrim, and a card centred on
 * it. Decorative: hidden from assistive tech, inert, never focusable, and
 * the art loads after the form. It keeps the light token set in every
 * theme, as the frames draw it. */
export function AuthPanel({ children }: { children?: React.ReactNode }) {
  // React 18 drops a boolean `inert`, so it's set on the element directly.
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.setAttribute("inert", ""), []);
  return (
    <div ref={ref} className="sp-auth__panel" data-theme="light" aria-hidden>
      <img className="sp-auth__art" src={watercolor} alt="" loading="lazy" decoding="async" />
      {children}
    </div>
  );
}

/** The gate panel's composer: the library Composer (21:199, Kind
 * Generate) as the Auth art panel draws it (2126:306), 560 wide on glass.
 * The message, then Attach on the left and the Variations stepper and Send
 * on the right, from the same primitives and classes as Generate's
 * composer. Nothing in it responds; the panel around it is inert. */
export function ComposerIllustration() {
  const [count, setCount] = useState(2);
  return (
    <div className="ui-composer sp-auth-composer">
      <p className="t-body-l sp-auth-composer__prompt">
        Make a hiring post for our creative director role
      </p>
      <div className="ui-composer__bar">
        <IconButton variant="filled" icon={PaperclipIcon} label="Attach" tabIndex={-1} />
        <div className="ui-composer__output">
          <Stepper label="Variations" value={count} min={1} max={3} onChange={setCount} />
          <SendButton label="Send" tabIndex={-1} />
        </div>
      </div>
    </div>
  );
}
