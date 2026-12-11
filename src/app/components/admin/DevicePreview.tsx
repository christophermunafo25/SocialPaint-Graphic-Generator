import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Skeleton } from "../primitives";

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
        {!body && (
          <div className="sp-device__pending" role="status" aria-label="Loading the preview">
            <Skeleton width="100%" height="100%" radius="lg" />
          </div>
        )}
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
    const root = to.documentElement;
    for (const { name } of Array.from(root.attributes)) {
      if (!from.documentElement.hasAttribute(name)) root.removeAttribute(name);
    }
    for (const { name, value } of Array.from(from.documentElement.attributes)) {
      root.setAttribute(name, value);
    }
  };
  copyRoot();
  // Styles added or removed, and a style whose text changes in place (Vite
  // replaces a style's text while developing).
  const heads = new MutationObserver((records) => {
    for (const r of records) {
      if (r.target === from.head) {
        r.addedNodes.forEach(copy);
        r.removedNodes.forEach((n) => {
          copied.get(n)?.parentNode?.removeChild(copied.get(n)!);
          copied.delete(n);
        });
        continue;
      }
      const style = r.target instanceof Element ? r.target : r.target.parentNode;
      const clone = style && copied.get(style);
      if (clone && style) clone.textContent = style.textContent;
    }
  });
  heads.observe(from.head, { childList: true, characterData: true, subtree: true });
  const root = new MutationObserver(copyRoot);
  root.observe(from.documentElement, { attributes: true });
  return () => {
    heads.disconnect();
    root.disconnect();
  };
}

function isStyleNode(node: Node): boolean {
  if (node instanceof HTMLStyleElement) return true;
  return node instanceof HTMLLinkElement && node.rel === "stylesheet";
}
