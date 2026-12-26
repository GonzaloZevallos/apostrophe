#!/usr/bin/env bash
# install.sh <target dir> installs the security scanners, for Linux x86-64. It needs git and uv.
# What it installs, and where:
#   <target dir>/gitleaks                  the pinned gitleaks
#   <target dir>/pip-audit/bin/pip-audit   the pinned pip-audit, in its own uv environment
#   <target dir>/semgrep-env/bin/semgrep   the pinned Semgrep, in its own uv environment
#   <target dir>/semgrep-rules/            the rules of the directories listed in RULE_DIRECTORIES,
#                                          without the files listed in REMOVED_RULE_FILES, from
#                                          semgrep/semgrep-rules at one pinned commit, with their
#                                          relative paths; replaced whole on every install
#
# To bump:
#   gitleaks   GITLEAKS_VERSION and GITLEAKS_SHA256 below, the checksum being the one in the
#              release's published checksums file. They live here and nowhere else.
#   Semgrep    the version in tools/semgrep/pyproject.toml, then the lock, with
#              `uv lock --project scripts/security/tools/semgrep`.
#   pip-audit  the version in tools/pip-audit/pyproject.toml, then the lock, with
#              `uv lock --project scripts/security/tools/pip-audit`.
#   the rules  RULES_COMMIT below, a full commit id. Check RULE_DIRECTORIES and
#              REMOVED_RULE_FILES against the tree at that commit (a removed file that is gone or
#              renamed fails the install), and read its LICENSE: the rules are never copied into
#              this repository.
#   After bumping Semgrep or the rules, repeat the checks listed in
#   docs/adr/20261225-semgrep-with-rules-fetched-at-a-pinned-commit.md.
#
# A run that fails leaves any previous rules in place, but its target must not be used: gitleaks,
# Semgrep or pip-audit may already be new.
set -euo pipefail

RULES_REPOSITORY="https://github.com/semgrep/semgrep-rules"
RULES_COMMIT="bcee624f7732fd29d7fea9a3256a4aa9d3a9bbe3"
# The only rules installed: the language-general security directories and those of the libraries
# the product uses. A new framework in the product adds its directory here.
RULE_DIRECTORIES=(
  python/lang/security
  python/cryptography/security
  python/sqlalchemy/security
  python/fastapi/security
  javascript/lang/security
  javascript/browser/security
  typescript/lang/security
  typescript/react/security
)
# Rule files of those directories that are not installed: each holds one rule that flags a
# construct by its mere presence, and every match in this repository was read and is safe. The
# reason for each is in docs/adr/20261225-semgrep-with-rules-fetched-at-a-pinned-commit.md.
REMOVED_RULE_FILES=(
  python/lang/security/audit/formatted-sql-query.yaml
  python/sqlalchemy/security/sqlalchemy-execute-raw-query.yaml
  python/sqlalchemy/security/audit/avoid-sqlalchemy-text.yaml
  javascript/lang/security/audit/detect-non-literal-regexp.yaml
  javascript/lang/security/html-in-template-string.yaml
  python/lang/security/audit/dangerous-subprocess-use-audit.yaml
  python/lang/security/audit/dynamic-urllib-use-detected.yaml
  python/lang/security/use-defused-xml.yaml
  python/lang/security/use-defused-xml-parse.yaml
)

GITLEAKS_VERSION="8.30.1"
GITLEAKS_SHA256="551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb"

if [ "$#" -ne 1 ] || [ -z "$1" ]; then
  echo "install.sh needs one argument: the target directory" >&2
  exit 2
fi

platform="$(uname -s) $(uname -m)"
if [ "$platform" != "Linux x86_64" ]; then
  echo "install.sh: only Linux x86-64 is supported, found $platform" >&2
  exit 2
fi

# Absolute, because uv resolves a relative environment path against the project.
target="$(realpath -m -- "$1")"
staging="$target/.semgrep-rules.partial"
semgrep_project="$(dirname "${BASH_SOURCE[0]}")/tools/semgrep"

# git with none of the caller's GIT_* variables and none of the machine's configuration. The low
# speed limit ends a transfer that stalls.
isolated_git() (
  unset "${!GIT_@}"
  export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 GIT_TERMINAL_PROMPT=0
  exec git -c http.lowSpeedLimit=1000 -c http.lowSpeedTime=30 "$@"
)

# One attempt at the rules in <clone>. The steps are chained because bash ignores `set -e`
# in a function whose status is tested.
fetch_rules_once() {
  local clone="$1"
  rm -rf -- "$clone" &&
    mkdir -- "$clone" &&
    isolated_git -C "$clone" init --quiet &&
    isolated_git -C "$clone" fetch --quiet --depth 1 "$RULES_REPOSITORY" "$RULES_COMMIT" &&
    isolated_git -C "$clone" checkout --quiet --detach "$RULES_COMMIT"
}

fetch_rules() {
  local clone="$1" attempt
  for attempt in 1 2 3; do
    if [ "$attempt" -gt 1 ]; then
      sleep "${CI_FETCH_RETRY_DELAY:-5}"
    fi
    if fetch_rules_once "$clone"; then
      return 0
    fi
  done
  echo "::error title=CI infrastructure::could not fetch the Semgrep rules at commit $RULES_COMMIT from $RULES_REPOSITORY after 3 attempts" >&2
  return 1
}

# Copies the rule files of the listed directories from <clone> to <selection>, which it creates,
# keeping their relative paths. The `*.test.yaml` files are samples, not rules. A directory that
# is missing or has no rule file means the list is wrong, so there is nothing to retry. Call it as
# a plain command.
select_rules() {
  local clone="$1" selection="$2" list="$2.list" directory file
  local -a files
  mkdir -- "$selection" || exit 1
  for directory in "${RULE_DIRECTORIES[@]}"; do
    files=()
    if [ -d "$clone/$directory" ]; then
      find "$clone/$directory" -type f \( -name '*.yaml' -o -name '*.yml' \) \
        ! -name '*.test.yaml' ! -name '*.test.yml' -print0 >"$list" || exit 1
      mapfile -d '' files <"$list" || exit 1
    fi
    if [ "${#files[@]}" -eq 0 ]; then
      echo "install.sh: no Semgrep rule file at commit $RULES_COMMIT in the listed directory $directory" >&2
      exit 1
    fi
    for file in "${files[@]}"; do
      file="${file#"$clone/"}"
      mkdir -p -- "$selection/${file%/*}" || exit 1
      cp -- "$clone/$file" "$selection/$file" || exit 1
    done
  done
}

source "$(dirname "${BASH_SOURCE[0]}")/../docs/ci-fetch.sh"

downloads="$(mktemp -d)"
trap 'rm -rf "$downloads" "$staging"' EXIT

fetch_rules "$downloads/rules-clone"
select_rules "$downloads/rules-clone" "$downloads/rules"
# Without `-f`, so that a name that is stale after a bump fails the install.
if ! rm -- "${REMOVED_RULE_FILES[@]/#/$downloads/rules/}"; then
  echo "install.sh: a file listed in REMOVED_RULE_FILES is not among the rules of commit $RULES_COMMIT" >&2
  exit 1
fi

# Frozen, not locked: the install does not depend on the machine's own uv settings.
UV_PROJECT_ENVIRONMENT="$target/pip-audit" \
  uv sync --frozen --project "$(dirname "${BASH_SOURCE[0]}")/tools/pip-audit"

archive="$downloads/gitleaks.tar.gz"
fetch gitleaks "$GITLEAKS_VERSION" \
  "https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz" \
  "$GITLEAKS_SHA256" "$archive"

mkdir -p -- "$target"
tar -xzf "$archive" -C "$target" gitleaks

if ! UV_PROJECT_ENVIRONMENT="$target/semgrep-env" uv sync --locked --project "$semgrep_project"; then
  echo "install.sh: Semgrep could not be installed from its lock: either a download failed or the lock needs \`uv lock\`" >&2
  exit 1
fi

# Copied next to their place first and renamed, so the final name never holds a partial tree.
rm -rf -- "$staging"
cp -R -- "$downloads/rules" "$staging"
rm -rf -- "$target/semgrep-rules"
mv -T -- "$staging" "$target/semgrep-rules"
