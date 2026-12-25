#!/usr/bin/env bash
# Lists the recorded errors, grouped by kind and place (docs/product/error-records.md).
# It only reads them.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -f .env ]; then
  set -a
  . ./.env
  set +a
fi
exec uv run --no-project python -m app.error_records.adapters.cli "$@"
