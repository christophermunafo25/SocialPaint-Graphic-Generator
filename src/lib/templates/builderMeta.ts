/** The usage line under a template in the Creator list (new brand,
 * 328:1944): a published template's downloads ("128 downloads", or "Not
 * used yet"), and a draft's last edit ("Edited 2 hours ago"). Empty for a
 * published template while its usage is still loading or failed to load,
 * so the line never claims "Not used yet" before it knows. */
export function builderUsageLine(
  template: { status: "draft" | "published"; updatedAt: string },
  downloads: number | null,
  now: Date = new Date(),
): string {
  if (template.status === "published") {
    if (downloads === null) return "";
    return downloads > 0 ? `${downloads} download${downloads === 1 ? "" : "s"}` : "Not used yet";
  }
  const ago = editedAgo(template.updatedAt, now);
  return ago ? `Edited ${ago}` : "";
}

const MINUTE = 60_000;

/** How long ago an edit was, in the list's words: "just now", "5 minutes
 * ago", "2 hours ago" the same day, "yesterday" the calendar day before,
 * "3 days ago" within the week, and the date ("Sep 30") past that. */
export function editedAgo(iso: string, now: Date): string {
  const then = new Date(iso);
  const ms = now.getTime() - then.getTime();
  if (!Number.isFinite(ms)) return "";
  const minutes = Math.floor(ms / MINUTE);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const days = calendarDaysBetween(then, now);
  if (days === 0) {
    const hours = Math.floor(minutes / 60);
    return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  }
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return then.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Whole calendar days from `a` to `b` in local time (0 on the same day). */
function calendarDaysBetween(a: Date, b: Date): number {
  const start = new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime();
  const end = new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime();
  return Math.round((end - start) / (24 * 60 * MINUTE));
}

/** A size's short name in Creator (Studio 01 and 03): Square, Portrait
 * (the 4:5 band), Story (9:16 and taller) or Landscape. */
export function sizeName(width: number, height: number): string {
  const r = width / height;
  if (Math.abs(r - 1) < 0.01) return "Square";
  if (r > 1) return "Landscape";
  return r <= 0.6 ? "Story" : "Portrait";
}

/** A size as the library's filter keeps it in the URL: "1080x1350". */
export const sizeKey = (width: number, height: number): string => `${width}x${height}`;

/** A template card's meta line (patterns.md section 5): its category and
 * its size, "Hiring · Portrait". Its variations show as the card's dots. */
export function templateMetaLine(t: {
  category: string;
  canvasWidth: number;
  canvasHeight: number;
}): string {
  return [t.category.trim(), sizeName(t.canvasWidth, t.canvasHeight)].filter(Boolean).join(" · ");
}

/** Exports in words, for a card and the hub: "128 exports", "1 export". */
export const exportsLine = (n: number): string => `${n} export${n === 1 ? "" : "s"}`;
