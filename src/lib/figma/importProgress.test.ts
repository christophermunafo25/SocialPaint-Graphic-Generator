import { describe, expect, it } from "vitest";
import { IMPORT_STEP_IDS } from "./importEvents";
import { IMPORT_STEPS, reportStep, runPercent, startRun, tickRun } from "./importProgress";

describe("a Figma import's progress", () => {
  it("names every step once, in order, and fills the bar", () => {
    expect(IMPORT_STEPS.map((s) => s.id)).toEqual([...IMPORT_STEP_IDS]);
    expect(IMPORT_STEPS.reduce((sum, s) => sum + s.weight, 0)).toBe(100);
  });

  it("counts the images that landed", () => {
    let run = reportStep(startRun(0), { step: "images", done: 0, total: 5 }, 1000);
    expect(runPercent(run, 1000)).toBe(20);
    run = reportStep(run, { step: "images", done: 3, total: 5 }, 2000);
    expect(runPercent(run, 2000)).toBe(35);
  });

  it("eases inside a step without passing it, and never says 100", () => {
    const run = reportStep(startRun(0), { step: "background" }, 0);
    expect(runPercent(run, 1000)).toBeGreaterThan(45);
    expect(runPercent(run, 1e9)).toBeLessThan(65);
    const last = reportStep(run, { step: "fields" }, 0);
    expect(runPercent(last, 1e9)).toBeLessThan(100);
  });

  it("waits on a slow step once the import reports", () => {
    const run = reportStep(startRun(0), { step: "frame" }, 0);
    expect(tickRun(run, 60_000).step).toBe(0);
  });

  it("follows the usual lengths while nothing is reported, and stops at the last", () => {
    let run = startRun(0);
    for (let t = 0; t <= 120_000; t += 200) run = tickRun(run, t);
    expect(run.step).toBe(IMPORT_STEPS.length - 1);
  });

  it("holds its place when the fallback starts the import over", () => {
    let run = reportStep(startRun(0), { step: "background", frameName: "Hiring" }, 1000);
    run = reportStep(run, { step: "frame" }, 2000);
    expect(run.step).toBe(2);
    expect(run.frameName).toBe("Hiring");
  });
});
