import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/** The two sizes a public link's page is previewed at (patterns.md section
 * 12): a phone at 390 by 844 and a desktop window at 1280 by 800. */
export const DEVICES = {
  phone: { width: 390, height: 844 },
  desktop: { width: 1280, height: 800 },
} as const;
export type Device = keyof typeof DEVICES;

const BLANK = "<!DOCTYPE html><html><head></head><body></body></html>";

/** Draws its children in a frame of the device's own size, so the page
 * inside answers to that width as it does on the device: the public page's
 * layout follows the window (brand-templates.css), and a frame is a window
 * of its own. The app's styles and fonts are copied into it, and kept in
 * step as more load. Scaled down to fit the room it has, never up.
 *
 * The page inside is a picture: it takes no focus and no clicks, so nothing
 * in it opens, uploads or exports. It still scrolls. */
export function DevicePreview({
  device,
  title,
  children,
}: {
  device: Device;
  title: string;
  children: React.ReactNode;
}) {
  const { width, height } = DEVICES[device];
  const roomRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const room = roomRef.current;
    if (!room) return;
    const fit = () => {
      const box = room.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return;
      setScale(Math.min(1, box.width / width, box.height / height));
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(room);
    return () => watch.disconnect();
  }, [width, height]);

  const [body, setBody] = useState<HTMLElement | null>(null);
  const stopCopying = useRef<(() => void) | null>(null);
  const onLoad = useCallback((e: React.SyntheticEvent<HTMLIFrameElement>) => {
    const doc = e.currentTarget.contentDocument;
    if (!doc) return;
    stopCopying.current?.();
    stopCopying.current = mirrorDocument(document, doc);
    doc.body.style.margin = "0";
    const root = doc.createElement("div");
    root.inert = true;
    doc.body.append(root);
    setBody(root);
  }, []);
  useEffect(() => () => stopCopying.current?.(), []);

  return (
    <div ref={roomRef} className="sp-device">
      <div
        className="sp-device__frame"
        data-device={device}
        style={{ width: width * scale, height: height * scale }}
      >
        <iframe
          title={title}
          srcDoc={BLANK}
          onLoad={onLoad}
          tabIndex={-1}
          className="sp-device__window"
          style={{ width, height, transform: `scale(${scale})` }}
        />
      </div>
      {body && createPortal(children, body)}
    </div>
  );
}

/** Copies the app's stylesheets and the root's theme into the frame, and
 * keeps copying what loads later (a tenant's fonts arrive as stylesheets in
 * the head). Returns the way to stop. */
function mirrorDocument(from: Document, to: Document): () => void {
  const copied = new Map<Node, Node>();
  const copy = (node: Node) => {
    if (copied.has(node) || !isStyleNode(node)) return;
    const clone = node.cloneNode(true);
    copied.set(node, clone);
    to.head.append(clone);
  };
  from.head.childNodes.forEach(copy);
  const copyRoot = () => {
    for (const { name, value } of Array.from(from.documentElement.attributes)) {
      to.documentElement.setAttribute(name, value);
    }
  };
  copyRoot();
  const heads = new MutationObserver((records) => {
    for (const r of records) {
      r.addedNodes.forEach(copy);
      r.removedNodes.forEach((n) => {
        copied.get(n)?.parentNode?.removeChild(copied.get(n)!);
        copied.delete(n);
      });
    }
  });
  heads.observe(from.head, { childList: true });
  // A Vite style updates its text in place while developing.
  const texts = new MutationObserver((records) => {
    for (const r of records) {
      const style = r.target.parentNode ?? r.target;
      const clone = copied.get(style);
      if (clone) clone.textContent = style.textContent;
    }
  });
  texts.observe(from.head, { characterData: true, subtree: true });
  const root = new MutationObserver(copyRoot);
  root.observe(from.documentElement, { attributes: true });
  return () => {
    heads.disconnect();
    texts.disconnect();
    root.disconnect();
  };
}

function isStyleNode(node: Node): boolean {
  if (node instanceof HTMLStyleElement) return true;
  return node instanceof HTMLLinkElement && node.rel === "stylesheet";
}
