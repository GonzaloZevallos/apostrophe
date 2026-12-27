#!/usr/bin/env bash
# Serves the app on the home network (docs/adr/0002) and, published, behind Render's
# own TLS-terminating proxy (docs/adr/0016, docs/adr/0017): the only place uvicorn is
# ever started. `--no-access-log` keeps every request's address and path out of the
# log (CODING_STANDARDS section 9); `--no-proxy-headers` keeps uvicorn itself from
# trusting the forwarded headers. In app/accounts/adapters/deps.py, `client_address`
# reads `X-Forwarded-For` and `secure_cookie` reads `X-Forwarded-Proto`, each only from
# a configured trusted proxy.
#
# Through Cloudflare Tunnel on this same computer (README.md, the tunnel section):
#   cloudflared tunnel --url http://localhost:8000
#   APOSTROPHE_TRUSTED_PROXIES=127.0.0.1/32
#   APOSTROPHE_PUBLIC_URL=https://<the tunnel's address>
# Never use that proxy value on the published install, and never list the home network.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -f .env ]; then
  set -a
  . ./.env
  set +a
fi
# The commit being started, for Error records. Only this root's repository is asked,
# never a parent's or one an inherited variable names. Git's own answer wins over .env;
# a git that cannot answer changes nothing and says nothing.
if release="$(unset GIT_COMMON_DIR; git --git-dir=.git rev-parse --verify HEAD 2>/dev/null)"; then
  export APOSTROPHE_RELEASE="$release"
fi
export APOSTROPHE_WEB_DIST="${APOSTROPHE_WEB_DIST:-web/dist}"
# No --workers: the pinned catalog's per-business lock lives in one process's memory
# (ADR-0014). More than one worker would bring back double posts and stale edits.
# Render sets $PORT; the home network sets $APOSTROPHE_PORT (or takes the default).
exec uv run --no-project uvicorn app.main:create_app --factory \
  --host 0.0.0.0 --port "${PORT:-${APOSTROPHE_PORT:-8000}}" \
  --no-access-log --no-proxy-headers
