// Handing a finished graphic to LinkedIn.
//
// What LinkedIn actually allows, because it shapes everything below:
//
//   * There is NO way to attach an image from a URL. LinkedIn's share
//     endpoints take text or a link, never a file. The person posting has to
//     attach the PNG themselves, and the UI has to say so rather than let
//     them discover it in the composer.
//   * The documented endpoint (`/sharing/share-offsite/`) accepts a URL and
//     nothing else — it cannot carry a caption at all. It is the wrong tool
//     here: we are not sharing a page, we are handing over a caption.
//   * `/feed/?shareActive=true&text=…` opens the composer with the text
//     filled in. It works today and is what every tool in this space uses,
//     but it is undocumented, so it is treated as best-effort: the caller
//     copies the caption to the clipboard at the same moment, and a person
//     whose composer comes up empty can paste instead of retyping.

/** LinkedIn caps a post at 3000 characters. Trimming just under that keeps
 * the composer from silently rejecting a long caption, and keeps the URL to
 * a length every browser handles. */
export const MAX_POST_CHARS = 2900;

const COMPOSER = "https://www.linkedin.com/feed/";

/** The composer URL for a caption. An empty caption still returns a usable
 * URL — the composer opens blank, which is the honest outcome for a template
 * with no caption rather than a dead button. */
export function linkedInComposerUrl(caption: string): string {
  const params = new URLSearchParams({ shareActive: "true" });
  const text = caption.trim().slice(0, MAX_POST_CHARS);
  if (text) params.set("text", text);
  return `${COMPOSER}?${params.toString()}`;
}

/** What became of a hand-off. */
export interface PostHandoff {
  /** The composer is open in a new tab. False when the browser blocked it. */
  opened: boolean;
  /** The caption is on the clipboard. */
  copied: boolean;
}

/** Put the caption on the clipboard and open the composer, in one click.
 *
 * Both have to happen in the click's own task, and in this order. A browser
 * lets a click open one tab, and opening it uses the click up: Firefox and
 * Safari's current engine then refuse the copy. Nothing is awaited until the
 * tab is asked for, and a refused copy never costs the person their tab.
 *
 * The tab is asked for without `noopener`, because with it window.open
 * answers null whether or not the tab opened. Its opener is cut right after
 * instead, before LinkedIn's page can load.
 */
export async function openLinkedInComposer(caption: string): Promise<PostHandoff> {
  const copying = caption.trim()
    ? navigator.clipboard?.writeText(caption).then(
        () => true,
        () => false,
      )
    : undefined;
  const tab = window.open(linkedInComposerUrl(caption), "_blank");
  if (tab) tab.opener = null;
  return { opened: tab !== null, copied: (await copying) ?? false };
}

/** What the page says after a hand-off: what happened, then what is left
 * for the person to do. LinkedIn takes no file from here, so it always ends
 * in attaching the graphic. */
export function postedMessage({
  opened,
  copied,
  caption,
  downloaded,
}: PostHandoff & {
  caption: string;
  /** They have the file already. */
  downloaded: boolean;
}): string {
  const graphic = downloaded
    ? "Attach the graphic from your downloads."
    : "Download your graphic, then attach it to your post.";
  if (opened) {
    const pasted = copied ? " Your caption is copied too, in case it didn't carry across." : "";
    return `LinkedIn is open in a new tab.${pasted} ${graphic}`;
  }
  const next = copied
    ? "Your caption is copied. Open LinkedIn and paste it into a new post."
    : caption.trim()
      ? "Copy your caption, then open LinkedIn and paste it into a new post."
      : "Open LinkedIn and start a new post.";
  return `Your browser blocked the new tab. ${next} ${graphic}`;
}
