# Phase L12: Sweep

Part of the component library program. Run it the way `IMPLEMENT.md` says: read section 1 there first, then this prompt, then build straight through.

## Goal

Close the program: every route in both themes is on the system, accessible, and free of clipped text; deprecated names are gone; the readiness tests pass.

## Build

1. **Dark mode.** Capture every route in Dark at 1440, 1024 and 390 and compare with Light and with its Dark copy on the Screens page (D44): fields lighter than the surface (D24), outlined controls border only (D30), menus, Tooltips and Toasts dark, no surface that only works in one theme.
2. **States.** Every page that loads data matches its loading, empty and error screens on the Screens page, and a crash or a missing deployment config matches the System screens.
3. **Accessibility.** `node scripts/new-look/shots.mjs a11y` on every route: focus order, names, contrast on the tokens, targets. Fix every failure outside the recorded exceptions (J4, Q9).
4. **Clipping.** `fit --fail --themes light,dark` on every route: zero findings. Run `scripts/design-system/figma-text-audit.js` on the library once more and record the counts.
5. **Deprecations.** Remove everything `operating-model.md` section 9 lists as removable once nothing reads it, and update the table.
6. **Drift.** Every item in `design-code.md` section 4 is closed or carries a reason and an owner.
7. **Readiness.** Run T1 to T20 again in fresh sessions and record them.
8. **Release.** Add the release line to `operating-model.md`, ask CJ to save a named version of the library file, and set every phase's Status in `PLAN.md`.

## Done when

No open drift item without a reason; 20 of 20 readiness tests; zero clipped text; `npm run verify` green.

## Gate

CJ reviews the sweep before it merges.
