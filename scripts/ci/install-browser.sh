#!/usr/bin/env bash
# Installs Playwright's Chromium on a CI runner. A download can hang, so each of up to three
# attempts has a time limit. Exit 0: installed. Exit 1: all attempts failed, or it was run outside
# GitHub Actions: its cleanup would kill the apt-get of whoever runs it on their own machine.
#
#   scripts/ci/install-browser.sh    (no arguments)
#
# After each failed attempt it cleans up: Playwright runs apt-get through sudo, which a non-root
# `timeout` cannot signal, and a leftover would hold the dpkg lock against the next attempt.
#
# For tests only (ci.yml sets neither): INSTALL_BROWSER_LIMIT, the limit of one attempt (180s), and
# INSTALL_BROWSER_PAUSE, the pause between killing the leftovers and reconfiguring (2s).
set -euo pipefail

if [ "${GITHUB_ACTIONS:-}" != true ]; then
  echo "install-browser.sh runs only in GitHub Actions: its cleanup kills apt-get and dpkg" >&2
  exit 1
fi

limit="${INSTALL_BROWSER_LIMIT:-180s}"
pause="${INSTALL_BROWSER_PAUSE:-2s}"
attempts=3

cleanup() {
  local name status
  for name in apt-get dpkg; do
    status=0
    sudo pkill -KILL -x "$name" || status=$?
    # 1 is pkill's "no process matched".
    if [ "$status" -gt 1 ]; then
      echo "cleanup: could not kill $name (exit $status)"
    fi
  done
  sleep "$pause"
  sudo timeout --kill-after=5s 30s dpkg --configure -a \
    || echo "cleanup: dpkg --configure -a failed (exit $?)"
}

for ((attempt = 1; attempt <= attempts; attempt++)); do
  echo "attempt $attempt of $attempts, limit $limit"
  status=0
  timeout --kill-after=10s "$limit" npx --prefix web playwright install --with-deps chromium \
    || status=$?
  if [ "$status" -eq 0 ]; then
    exit 0
  fi
  echo "attempt $attempt of $attempts failed (exit $status)"
  cleanup
done

echo "::error title=CI infrastructure::could not install Chromium after $attempts attempts; this is a download or install failure"
exit 1
