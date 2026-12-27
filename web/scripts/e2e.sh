#!/bin/sh
# The supported full e2e run (ADR-0040, GH-152, GH-251): `npm run e2e`.
# `vite build`, then one `npx playwright test` on the configured workers, whose exit status
# is returned unchanged. There is one phase: no spec measures elapsed time (ADR-0038).
# Extra arguments reach Playwright, so the affected form (scripts/affected.py, ADR-0039) can
# pass `--only-changed=<base>`. No option turns zero selected tests into success: an empty
# selection is sent to the full run by scripts/affected.py.
#
# Two modes. Without `--shard`, every argument reaches `playwright test`. With `--shard=N/M`
# (CI, ADR-0067), the tests are listed, `scripts/ci_e2e.py` picks shard N of the split by
# measured time, Playwright runs that test list and, after a green run, the shard is checked to
# have run what it owed. There the other arguments shape only the listing, so an execution flag
# such as `--headed` has no effect. A failed listing or plan never falls back to an unsplit run.
#
# Each run writes into its own directory, `test-results/<short sha>-<UTC stamp>`, so a rerun
# never overwrites the traces of the run before it. The `date -u` below is the harness's one
# deliberate real-clock read: it names a directory and is read by no assertion (ADR-0040).
# A red run ends with the failing tests' names and that directory.
set -u

# `--shard=N/M` comes out of the arguments, which keep their order. `plan` validates N/M.
sharded=
shard=
left=$#
while [ "$left" -gt 0 ]; do
  argument=$1
  shift
  left=$((left - 1))
  case $argument in
    --shard | --shard=*)
      # Passed on, Playwright would split by test count, with no check of what ran.
      if [ -n "$sharded" ] || [ "$argument" = --shard ]; then
        echo "e2e: the shard is given once, as --shard=N/M" >&2
        exit 1
      fi
      sharded=yes
      shard=${argument#--shard=}
      ;;
    *) set -- "$@" "$argument" ;;
  esac
done

# Runs older than 14 days go (CI keeps its upload for the same 14).
if [ -d test-results ]; then
  find test-results -mindepth 1 -maxdepth 1 -type d -mtime +14 -exec rm -rf {} +
fi

PLAYWRIGHT_OUTPUT_DIR="test-results/$(git rev-parse --short HEAD 2>/dev/null || echo nogit)-$(date -u +%Y%m%dT%H%M%SZ)"
export PLAYWRIGHT_OUTPUT_DIR

npx vite build || exit 1

ci_e2e() {
  (cd .. && uv run --no-project python -m scripts.ci_e2e "$@")
}

if [ -n "$sharded" ]; then
  scratch=$(mktemp -d) || exit 1
  # Python runs from the repo root, so every path it gets is absolute.
  case $scratch in
    /*) ;;
    *) scratch=$PWD/$scratch ;;
  esac
  trap 'rm -rf "$scratch"' EXIT
  # A signal ends the script: a trap that only cleaned up would let it go on.
  trap 'exit 130' INT
  trap 'exit 143' TERM
  trap 'exit 129' HUP
  listing=$scratch/listing.json
  test_list=$scratch/test-list

  npx playwright test --list --reporter=json "$@" >"$listing"
  listed=$?
  if [ "$listed" -ne 0 ]; then
    # The json reporter puts a load error in the report, not on stderr: `plan` names the first.
    ci_e2e plan --shard "$shard" "$listing" >/dev/null
    echo "e2e: the listing failed" >&2
    exit "$listed"
  fi
  ci_e2e plan --shard "$shard" "$listing" >"$test_list" || exit 1
  # `scripts/e2e_times.py` reads this line, before the header Playwright prints for the run.
  echo "e2e: shard ${shard%/*} of ${shard#*/}"
  npx playwright test --test-list="$test_list"
  status=$?
else
  npx playwright test "$@"
  status=$?
fi

if [ "$status" -ne 0 ]; then
  echo "e2e: failed:"
  uv run --no-project python ../scripts/e2e_failures.py "$PLAYWRIGHT_OUTPUT_DIR/junit.xml"
  echo "e2e: traces in $PLAYWRIGHT_OUTPUT_DIR"
elif [ -n "$sharded" ]; then
  ci_e2e verify --shard "$shard" "$listing" "$PWD/$PLAYWRIGHT_OUTPUT_DIR/results.json"
  status=$?
fi

exit "$status"
