import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BrushIcon,
  CheckIcon,
  FigmaIcon,
  FrameIcon,
  ImagesIcon,
  PenIcon,
} from "@/app/components/icons";
import type { ImportProgressEvent, ImportStepId } from "@/lib/figma/importEvents";
import {
  IMPORT_STEPS,
  reportStep,
  runPercent,
  startRun,
  tickRun,
  type ImportRun,
} from "@/lib/figma/importProgress";
import { Button, ModalActions, ProgressBar, Tooltip } from "../primitives";
import type { IconComponent } from "../primitives/cx";
import { motionMs } from "../primitives/motion";

const TICK_MS = 200;

const STEP_ICONS: Record<ImportStepId, IconComponent> = {
  frame: FigmaIcon,
  images: ImagesIcon,
  background: BrushIcon,
  fields: PenIcon,
};

export interface ImportProgressView {
  run: ImportRun;
  now: number;
  percent: number;
  finished: boolean;
}

/** A Figma import's progress while `busy`: `report` takes what the import
 * says, `finish` fills the bar and resolves once it is seen full (at once
 * under reduced motion). Each run starts from nothing. */
export function useImportProgress(busy: boolean) {
  const [run, setRun] = useState(() => startRun(Date.now()));
  const [now, setNow] = useState(() => Date.now());
  const [finished, setFinished] = useState(false);
  // The bar never goes back, whatever a late count says.
  const furthest = useRef(0);

  useEffect(() => {
    if (!busy) return;
    const began = Date.now();
    furthest.current = 0;
    setRun(startRun(began));
    setNow(began);
    setFinished(false);
    const id = window.setInterval(() => {
      const t = Date.now();
      setNow(t);
      setRun((r) => tickRun(r, t));
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [busy]);

  const report = useCallback((event: ImportProgressEvent) => {
    const t = Date.now();
    setNow(t);
    setRun((r) => reportStep(r, event, t));
  }, []);

  const finish = useCallback(() => {
    setFinished(true);
    const seen = motionMs(document.documentElement, "--motion-duration-slow");
    return new Promise<void>((resolve) => window.setTimeout(resolve, seen * 1.5));
  }, []);

  furthest.current = finished ? 100 : Math.max(furthest.current, runPercent(run, now));
  const view: ImportProgressView = { run, now, percent: furthest.current, finished };
  return { view, report, finish };
}

type StepState = "done" | "now" | "waiting";

const seconds = (ms: number) => `${Math.max(0, Math.floor(ms / 1000))} s`;

/** A Figma import in progress: the frame's name beside its bar and
 * percentage, then every step, done, in hand or waiting, with its count and
 * how long it has taken. Cancel closes the dialog and the result is dropped
 * when it lands; it takes the focus from the button that started the
 * import, which is gone. */
export function ImportProgress({ view, onCancel }: { view: ImportProgressView; onCancel(): void }) {
  const { run, now, percent, finished } = view;
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => cancel.current?.focus(), []);
  const name = run.frameName ?? "Figma frame";
  // Only a new step is read out. The bar holds the percentage for whoever
  // asks for it.
  const spoken = useMemo(
    () =>
      finished
        ? "Imported"
        : `Step ${run.step + 1} of ${IMPORT_STEPS.length}: ${IMPORT_STEPS[run.step].label}`,
    [finished, run.step],
  );

  return (
    <div className="sp-tb-dialog__form">
      <div className="sp-import">
        <div className="sp-import__head">
          <span className="sp-import__tile" aria-hidden>
            <FrameIcon size={18} className="ui-icon" />
          </span>
          <Tooltip label={name}>
            <span className="t-label-l sp-import__name">{name}</span>
          </Tooltip>
          <div className="sp-import__bar" data-finished={finished || undefined}>
            <ProgressBar value={percent / 100} label="Import progress" />
          </div>
          <span className="t-body-s sp-import__percent" aria-hidden>
            {percent}%
          </span>
        </div>
        <ol className="sp-import__steps">
          {IMPORT_STEPS.map((step, i) => {
            const state: StepState =
              finished || i < run.step ? "done" : i === run.step ? "now" : "waiting";
            const Icon = state === "done" ? CheckIcon : STEP_ICONS[step.id];
            const began = run.startedAt[i];
            const ended = run.startedAt[i + 1] ?? now;
            return (
              <li
                key={step.id}
                className="sp-import__step"
                data-state={state}
                aria-current={state === "now" ? "step" : undefined}
              >
                <span className="sp-import__mark" aria-hidden>
                  {state === "now" && (
                    <svg className="sp-import__ring" viewBox="0 0 32 32" fill="none">
                      <path pathLength={4} d="M16 1a15 15 0 1 1 0 30a15 15 0 1 1 0-30" />
                    </svg>
                  )}
                  <Icon key={state} size={16} className="ui-icon sp-import__glyph" />
                </span>
                <span className="t-body-m sp-import__label">{step.label}</span>
                {state === "now" && run.total > 0 && (
                  <span className="t-body-s sp-import__meta">
                    {run.done} of {run.total}
                  </span>
                )}
                {began !== undefined && (
                  <span className="t-body-s sp-import__meta sp-import__time">
                    {seconds(ended - began)}
                  </span>
                )}
                {state === "done" && <span className="sp-live">Done</span>}
              </li>
            );
          })}
        </ol>
      </div>
      <p className="sp-live" role="status">
        {spoken}
      </p>
      <ModalActions>
        <Button ref={cancel} kind="neutral" onClick={onCancel}>
          Cancel
        </Button>
      </ModalActions>
    </div>
  );
}
