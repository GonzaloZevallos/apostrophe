---
status: accepted
date: 2026-10-26
summary: "los chequeos locales y la integración continua corren una sola lista verificada por una prueba"
---

# Local checks and CI run one list, enforced by a test

GH-432. CI was off from 2026-10-14 to 2026-10-25 (billing) and drifted: `ci.yml` ran
`mypy app tests scripts` while `checks.types` ran `mypy app tests`, so a script that was never
type-checked locally failed on GitHub's runner.

## Decision

- **One list.** Every command of `.agentic/stack.yaml` `checks` is a `run:` step of exactly one job of
  `.github/workflows/ci.yml`, verbatim. Every `run:` step of `ci.yml` is a `setup` command, a `checks`
  command or a named `CI_ONLY` entry. `tests/test_stack_ci.py` enforces it, with `ci:` absent and with it
  present, and when `ci:` is present, each of its names is a job id and every check runs in a gated job.
- **`CI_ONLY` entries, each with its reason** (in the test):
  - `bash scripts/ci/install-browser.sh`: runs the root `--with-deps` form of `setup.web-browsers`, which
    the runner needs, with a limit per attempt and retries.
  - `npm --prefix web run e2e`: off locally by the owner's decision of 2026-10-26, not reopened here.
- **mypy sees `scripts/`.** `[tool.mypy]` carries `mypy_path = "scripts/design"` and
  `explicit_package_bases = true`, so `import sample_app` resolves as it does at run time. Nothing is
  silenced.
- **A CI-only check gates every merge.** With `ci:` on, e2e, which runs only in CI, gates every merge. Its
  flakes are fixed at their cause and never retried away.

## Rejected

- **Reading `ci.yml` by hand at review.** It is the drift this ADR closes; a test does not forget.
- **`exclude = ["scripts"]` for mypy.** It hides the file instead of checking it.

## Amendment (GH-444): `PARKED` commands run in CI and gate nothing

- **`PARKED` beside `CI_ONLY`.** `tests/test_stack_ci.py` gets a second dict, `PARKED`, in the same shape
  (command, reason). A parked command is a known `run:` step of `ci.yml` that some job must run, so it is
  never dead; it runs on every pull request and gates nothing. With `ci:` set, the test refuses a parked
  command that sits in a gated job, and refuses a command listed in both dicts. `CI_ONLY` keeps its rule:
  with `ci:` set, its command is in a gated job.
- **e2e moves from `CI_ONLY` to `PARKED`.** By the owner's decision of 2026-10-26 (local e2e off, PR #434)
  and because `flow.spec.ts` flakes (#428), `npm --prefix web run e2e` stays out of `ci:`. It joins `ci:`
  when the owner turns local e2e back on and #428 has fixed the flake; the entry then leaves `PARKED`.
- **Superseded.** The bullet "A CI-only check gates every merge" no longer holds for e2e: `ci: [test, web]`
  gates the merge, and `test` and `web` together run every check of `.agentic/stack.yaml`.

## Amendment (GH-533): e2e is `CI_ONLY` and gates every merge

- **The owner's rule (2026-10-29).** A pull request lands only with every CI job green, e2e included. The
  merges of #523 and #525 landed with a red e2e because the job gated nothing.
- **#428 is closed.** The condition of the GH-444 amendment ("joins `ci:` when the owner turns local e2e back
  on and #428 has fixed the flake") no longer holds, and neither does its "Superseded" bullet.
- **Local web-e2e stays off** (owner, 2026-10-26). So `npm --prefix web run e2e` is a `CI_ONLY` command again,
  and `ci:` is `[test, web, docs, e2e]`. `PARKED` stays as a mechanism and is now empty.
- **The `CI_ONLY` rule is now every-holder.** With `ci:` set, every job that runs a `CI_ONLY` command is in
  `ci:`, one problem per ungated holder, so an unlisted e2e shard is refused.
- **e2e gates unconditionally** (no `if:`, no `needs:`) until GH-448 part 2 decides how a selectively skipped
  e2e is read (ADR-0064, rule 7).

## Amendment (GH-476): gating is the `needs` closure of `ci:`, and `CI_FORMS` ties a check to its CI form

- **Gated jobs.** `ci: [ci-ok]` names one job. The gated jobs are its transitive `needs` closure, and
  `ci-ok` must `need` every other job and carry `if: always()` (ADR-0067). `PARKED` and its tests are gone:
  e2e gates again, so `npm --prefix web run e2e` is a check of the full tier and of CI.
- **`CI_FORMS`.** A check that CI runs in another form (pytest in area shards, vitest with coverage and a
  selection, e2e in `--shard=i/N`) has an entry `check -> exact run: line` in `tests/test_stack_ci.py`. A
  check is either an exact step of one gated job or has a `CI_FORMS` entry that some gated job runs, never
  both; a `CI_FORMS` key that is not a check, or a value no gated job runs, is refused.
- **What proves a `CI_FORMS` check.** The check is proven when every shard the `changes` job selected
  either succeeded or was skipped on a `"false"` flag, which is what `ci_verdict.py` reads. `tests` and
  `tests-fast` both map to the pytest shard command: the `always` shard holds every top-level
  `tests/test_*.py` plus `architecture` and `migrations`, which covers every path `tests-fast` names.
- **Supersedes the GH-533 amendment above where they differ.** "Local web-e2e stays off" no longer holds:
  `web-e2e: npm --prefix web run e2e` is restored in `checks` and `affected_checks` of `.agentic/stack.yaml`
  (full tier; not in `delivery_checks`). `e2e` is no longer `CI_ONLY` (it is a check
  with a `CI_FORMS` entry), `ci:` is `[ci-ok]`, and e2e is skipped, never unconditional: `ci-ok` reads the
  `changes` flag (ADR-0064, rule 7; ADR-0067). The every-holder rule for `CI_ONLY` commands stays.

## Amendment (GH-699): e2e is judged by GitHub CI only

- **The owner's rule.** End-to-end tests are judged by GitHub CI only. The owner's machine does not run the
  full e2e suite for a task. `web-e2e` leaves `checks` and `affected_checks` in `.agentic/stack.yaml`, so the
  full tier and `full_checks` no longer run it, and no local check runs Playwright.
- **Why.** GH-407 escalated after two `full_checks` failures in e2e on head c12b4df at a load average above 40
  on 16 cores, while CI's shards on the same branch were green. `ci_covers` (agentic-system GH-453) only
  deferred a local timeout to CI; a failure caused by load alone counted as a real failure.
- **What changes.** `npm --prefix web run e2e` is a `CI_ONLY` command again (no `CI_FORMS` entry) and
  `ci_covers` is removed from `stack.yaml`; the agentic-system loader treats the key as optional. The
  `ci-ok` `needs` closure is unchanged: `e2e` stays in it, so the merge still waits for CI's `e2e` check-run.
  `tests/test_stack_ci.py` pins both (`test_no_local_check_runs_playwright`,
  `test_e2e_has_no_local_cover_and_gates_through_ci_ok`).
- **Supersedes the GH-476 amendment only where they differ.** "`web-e2e` is restored in `checks` and
  `affected_checks`" and "`e2e` is a check with a `CI_FORMS` entry" no longer hold. The `ci-ok` `needs`
  closure, `CI_FORMS` for `tests`, `tests-fast` and `web-tests`, and the skipped-by-flag rule stay.
- **A single spec by hand** while debugging is a tool, not a gate; `setup.web-browsers` stays for it.
- **Known risk.** A head that touches only the backend selects no e2e spec, so nothing runs e2e before the
  merge. The net is the full run on the push to master. A red `e2e` on master is a product regression and
  gets its own issue naming the run, the sha and the failing spec.
