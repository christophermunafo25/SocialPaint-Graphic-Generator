/** Template saves still under way. The editor saves what's left as it
 * closes (Back, a link in the sidebar) while the next page is already
 * loading. A page that reads templates waits for those saves first, so it
 * never shows a template from before its last save, and an editor opened
 * again never loads one and writes it back over the newer save. */
const pending = new Set<Promise<unknown>>();

/** Hold `save` among the saves under way until it settles. */
export function trackTemplateSave<T>(save: Promise<T>): Promise<T> {
  pending.add(save);
  const done = () => {
    pending.delete(save);
  };
  save.then(done, done);
  return save;
}

/** Settles once every template save under way has, or after `maxWaitMs`,
 * so a save that hangs never holds a page in its loading state. */
export function templateSavesSettled(maxWaitMs = 4000): Promise<void> {
  if (pending.size === 0) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, maxWaitMs);
    void Promise.allSettled([...pending]).then(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}
