# CI and branch protection

Every pull request and every push to `main` runs the two jobs in
`.github/workflows/ci.yml`, side by side. `verify-sql` has its own section
below. `verify` runs these steps:
install with a frozen lockfile, the token check (`tokens.css` matches the
Figma export and no stylesheet redeclares a token), app typecheck (`tsc`),
edge-function typecheck (`deno check`), lint, format check, tests (two Vitest
projects: `unit` runs the `*.test.ts` files in node, `dom` runs the component
`*.test.tsx` files in happy-dom), and a production build (which runs the `scripts/check-production-env.mjs`
configuration guard). Any failing step
fails the run. The same pipeline runs locally as one command:

```bash
npm run verify
```

Requires Node 26 and Deno 2.x (`brew install deno`).

## SQL suite (the `verify-sql` job)

`verify-sql` runs `supabase/verify/run.sh` against an empty Postgres. The
script applies every migration in order, over stand-ins for Supabase's auth
and storage schemas, and seeds a few companies. Then it reads and writes as
the roles a browser gets and checks what comes back: who can see whose rows,
who may write them, the grants, the cascades, and the use cap on public
links. It stops at the first migration that does not apply or check that does
not hold, and the job fails with the reason in the last lines of its log.

A green job means every check in `supabase/verify/` held, not that every
policy has one. A migration that adds or changes a policy needs its own check
there, one that signs in as someone from another company and is refused. A new
file also has to be named in `run.sh`, which does not find files by itself.
Storage signing, the deployed Edge Functions and the browser export are
outside its reach, as the top of `run.sh` says.

It runs on Postgres 17 because production does: `supabase link` recorded
17.6 in `supabase/.temp/postgres-version`. When production moves to a new
major version, change the image in `ci.yml` to match.

It is not part of `npm run verify`, which needs no database. Run it by hand
before a pull request that touches `supabase/migrations/` or
`supabase/verify/`:

```bash
./supabase/verify/run.sh
```

It needs a running Postgres 14 or later, with `psql`, `createdb` and `dropdb`
on the PATH, and reads the usual `PGHOST`, `PGPORT`, `PGUSER` and
`PGPASSWORD`. It drops and rebuilds a database of its own,
`socialpaint_verify`, and takes a few seconds.

It is not a required check today; add **`verify-sql`** to the ruleset below if
it should gate merges. It reports on every pull request, so requiring it never
leaves one waiting.

## Render fidelity (separate workflow)

`.github/workflows/fidelity.yml` runs the render fidelity harness
(`node scripts/fidelity/fidelity.mjs run`, `docs/brand-system/README.md`) on
pull requests that touch the renderer, export, template types, the Figma
importer, the starters, or the harness and its fixtures. It renders every
fixture in Chromium, Firefox, WebKit and an older WebKit that stands in for
Safari before 26 (`test/fidelity/README.md`), compares each with its golden,
and fails when a fixture gets worse than its approved baseline. The renders,
heatmaps and `report.json` upload as the `fidelity-out` artifact on every
run, pass or fail.

It is kept out of `npm run verify` on purpose: it starts a dev server and
four browsers, and takes a few minutes, while verify stays fast. Run it
locally before a pull request that touches those paths. It runs on macOS
because the baselines were recorded there; text rasterizes differently on
Linux. macOS runner minutes bill at a higher rate than Linux on private
repositories, which is one reason it only runs when its paths change.

One thing can move its numbers with no code change: the runner image
(GitHub updates `macos-latest`). When the job fails across many fixtures at
once, check that first: open the `fidelity-out` artifact's heatmaps, and if
only glyph edges moved, re-measure the baselines with CJ's approval.

Google Fonts cannot move them. The harness answers every Google font request
from the recording in `test/fidelity/google-fonts` and never asks Google, so
a new build of a family changes nothing until the recording is refreshed
(`test/fidelity/README.md`). A row that reports `error` with a note about the
recording means a change asks Google for something the recording lacks: run
`node scripts/fidelity/fidelity.mjs fonts` and commit that folder.

It is not a required check today; add **`fidelity`** to the ruleset
below if it should gate merges (it only reports on pull requests that touch
its paths, so a required check would block the others).

Playwright's own install cannot fetch the older WebKit.
`node scripts/fidelity/webkit18.mjs install` does, in the job and once on
each machine that runs the harness. A run that lacks it stops before it
renders anything and names that command.

That build is frozen: it belongs to a Playwright release from June 2025.
If its archive leaves Playwright's CDN, the job fails at its install step,
the gate step is skipped, and the job says nothing about the other three
engines. If a new runner image stops the build launching, the run stops
there with no table and no report for any engine. Either way that is every
pull request that touches these paths. The remedy then is to drop the
engine, with CJ's say: take `webkit18` out of the default engines in
`scripts/fidelity/fidelity.mjs` and its step out of the workflow.

## Build-guard variables (optional)

CI builds with correctly-shaped placeholder Supabase values — it compiles the
bundle but never deploys it (Vercel builds with its own env). To make CI
validate the real configuration instead, add repository **variables** (not
secrets — the anon key is public by design):

1. GitHub → repo → **Settings → Secrets and variables → Actions → Variables**.
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` with the same values
   Vercel uses. No workflow change needed.

## Branch protection — apply by hand in the GitHub UI

CI only gates merges once `main` requires it. Apply once, by hand (a ruleset is
the current mechanism; classic branch protection works the same way):

1. GitHub → repo → **Settings → Rules → Rulesets → New ruleset → New branch
   ruleset**.
2. **Name**: `protect-main`. **Enforcement status**: Active.
3. **Target branches**: Add target → **Include default branch**.
4. Enable **Require a pull request before merging**.
   - **Required approvals: 0** — this is a solo repo and GitHub does not let
     you approve your own PR; the required status check below is the real
     gate. Raise it if a second maintainer ever joins.
5. Enable **Require status checks to pass**.
   - Add check: **`verify`** (the job name in `ci.yml`; it appears in the
     picker after the workflow's first run on GitHub).
   - Add **`verify-sql`** the same way if the SQL suite should gate merges too.
   - Enable **Require branches to be up to date before merging** so stale
     branches re-run CI against current `main`.
6. Enable **Block force pushes**. Leave **Restrict deletions** on (default).
7. Create the ruleset.

With this in place there are no direct pushes to `main` — all work lands via a
PR that `verify` has passed. Note for AI-assisted sessions: agents should
create a branch and open a PR rather than pushing to `main`.

## Renaming caution

The required check is matched by job name. If the `ci` job's `name: verify` in
`ci.yml` ever changes, update the ruleset's required check to match or merges
will block on a check that never reports. The same goes for the `sql` job's
`name: verify-sql` once it is required.
