import { IMPORT_STEP_IDS, type ImportProgressEvent, type ImportStepId } from "./importEvents";

/** How far along a Figma import is. The steps, the frame's name and the
 * image counts come from the import. Inside a step that has no count the
 * share eases toward the step's end and never reaches it, so the bar keeps
 * moving but only a finished step passes its mark.
 *
 * `ms` is a step's usual length and `weight` its part of the bar. */
export const IMPORT_STEPS: ReadonlyArray<{
  id: ImportStepId;
  label: string;
  weight: number;
  ms: number;
}> = [
  { id: "frame", label: "Reading the frame", weight: 20, ms: 4000 },
  { id: "images", label: "Bringing in images", weight: 25, ms: 7000 },
  { id: "background", label: "Drawing the background", weight: 20, ms: 5000 },
  { id: "fields", label: "Choosing what members edit", weight: 35, ms: 14000 },
];

export interface ImportRun {
  /** The step in hand, as an index into IMPORT_STEPS. */
  step: number;
  /** When each step reached so far began, in ms. */
  startedAt: number[];
  /** When the count last moved. */
  countedAt: number;
  done: number;
  total: number;
  frameName?: string;
  /** Whether the import has said anything yet. Functions deployed before
   * they could report never do, and the steps then follow their usual
   * lengths. */
  reported: boolean;
}

export const startRun = (now: number): ImportRun => ({
  step: 0,
  startedAt: [now],
  countedAt: now,
  done: 0,
  total: 0,
  reported: false,
});

function enter(run: ImportRun, step: number, now: number): ImportRun {
  if (step <= run.step) return run;
  const startedAt = IMPORT_STEPS.slice(0, step + 1).map((_, i) => run.startedAt[i] ?? now);
  return { ...run, step, startedAt, countedAt: now, done: 0, total: 0 };
}

/** The run after the import reports. It only moves forward: when the first
 * function fails and the fallback starts over, the loader holds its place
 * until the fallback catches up. */
export function reportStep(run: ImportRun, event: ImportProgressEvent, now: number): ImportRun {
  const at = IMPORT_STEP_IDS.indexOf(event.step);
  const next = enter(run, at, now);
  const counts =
    at === next.step && (event.done ?? 0) >= next.done
      ? {
          done: event.done ?? next.done,
          total: event.total ?? next.total,
          countedAt: (event.done ?? 0) > next.done ? now : next.countedAt,
        }
      : {};
  return { ...next, ...counts, frameName: event.frameName ?? next.frameName, reported: true };
}

/** The run as time passes with nothing reported. */
export function tickRun(run: ImportRun, now: number): ImportRun {
  if (run.reported || run.step === IMPORT_STEPS.length - 1) return run;
  return now - run.startedAt[run.step] >= IMPORT_STEPS[run.step].ms
    ? enter(run, run.step + 1, now)
    : run;
}

const eased = (elapsed: number, ms: number) => 0.95 * (1 - Math.exp(-Math.max(0, elapsed) / ms));

/** 0 to 99: only the finished import is 100. */
export function runPercent(run: ImportRun, now: number): number {
  const { weight, ms } = IMPORT_STEPS[run.step];
  const before = IMPORT_STEPS.slice(0, run.step).reduce((sum, s) => sum + s.weight, 0);
  const within =
    run.total > 0
      ? Math.min(1, (run.done + eased(now - run.countedAt, ms)) / run.total)
      : eased(now - run.startedAt[run.step], ms);
  return Math.min(99, Math.floor(before + weight * within));
}
