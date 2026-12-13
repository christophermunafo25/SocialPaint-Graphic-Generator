/** Template saves still under way. The editor saves what's left as it
 * closes (Back, a link in the sidebar) while the next page is already
 * loading. A page that reads templates waits for those saves first, so it
 * shows the template as just saved, and an editor opened again loads that
 * rather than the version before it. The wait has a limit: a save that takes
 * longer can still land after a page has read the version before it. */
const pending = new Map<Promise<unknown>, number>();

/** How long after it began a save still holds pages up. One out longer is
 * taken as hung: it slows the pages that load while it may yet land, never
 * every page after that. */
export const SAVE_HUNG_AFTER_MS = 30_000;

/** Hold `save` among the saves under way until it settles. */
export function trackTemplateSave<T>(save: Promise<T>): Promise<T> {
  pending.set(save, Date.now());
  const done = () => {
    pending.delete(save);
  };
  save.then(done, done);
  return save;
}

/** Settles once every template save under way has, waiting at most
 * `maxWaitMs` from now, and not on a save out past SAVE_HUNG_AFTER_MS. */
export function templateSavesSettled(maxWaitMs = 4000): Promise<void> {
  const now = Date.now();
  const waits: Promise<void>[] = [];
  for (const [save, began] of pending) {
    const left = Math.min(maxWaitMs, began + SAVE_HUNG_AFTER_MS - now);
    if (left <= 0) continue;
    waits.push(
      new Promise((resolve) => {
        const timer = setTimeout(resolve, left);
        const done = () => {
          clearTimeout(timer);
          resolve();
        };
        save.then(done, done);
      }),
    );
  }
  return Promise.all(waits).then(() => undefined);
}
