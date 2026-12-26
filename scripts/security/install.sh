#!/usr/bin/env bash
# Installs the pinned scanners in <target dir>, for Linux x86-64: pip-audit as
# <target dir>/pip-audit/bin/pip-audit and gitleaks as <target dir>/gitleaks. pip-audit's version is
# pinned in tools/pip-audit, with its own lock, and it is synced with the machine's uv and its
# settings. The version and checksum of gitleaks live here and nowhere else; the checksum is the one
# in the release's published checksums file.
set -euo pipefail

GITLEAKS_VERSION="8.30.1"
GITLEAKS_SHA256="551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb"

if [ "$#" -ne 1 ] || [ -z "$1" ]; then
  echo "install.sh needs one argument: the target directory" >&2
  exit 2
fi
target="$1"

platform="$(uname -s) $(uname -m)"
if [ "$platform" != "Linux x86_64" ]; then
  echo "install.sh: only Linux x86-64 is supported, found $platform" >&2
  exit 2
fi

# Absolute, because uv resolves a relative environment against the project.
case "$target" in
  /*) ;;
  *) target="$PWD/$target" ;;
esac
UV_PROJECT_ENVIRONMENT="$target/pip-audit" \
  uv sync --frozen --project "$(dirname "${BASH_SOURCE[0]}")/tools/pip-audit"

source "$(dirname "${BASH_SOURCE[0]}")/../docs/ci-fetch.sh"

downloads="$(mktemp -d)"
trap 'rm -rf "$downloads"' EXIT

archive="$downloads/gitleaks.tar.gz"
fetch gitleaks "$GITLEAKS_VERSION" \
  "https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz" \
  "$GITLEAKS_SHA256" "$archive"

mkdir -p -- "$target"
tar -xzf "$archive" -C "$target" gitleaks
