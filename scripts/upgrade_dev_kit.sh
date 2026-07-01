#!/usr/bin/env bash
# Upgrade the embedded dev-kit FRAMEWORK to a version, preserving YOUR code (extensions/) and config (.env).
#
# Clones the dev-kit (source recorded in .devkit-version by change_git_owner.sh / init-project.sh) into a cache,
# then mirrors the framework files into this repo — everything EXCEPT extensions/, .env, .git, and .devkit-version.
# Keep all your work in extensions/; anything outside it is treated as framework and may be overwritten/removed.
#
# Usage:
#   ./scripts/upgrade_dev_kit.sh [--version <branch|tag|commit>] [--yes]
#     --version <ref>   dev-kit version to move to (branch / tag / commit). Default: main
#     --yes             apply without the interactive confirmation (for scripted/CI use)
set -euo pipefail
cd "$(dirname "$0")/.."   # repo root

REF="main"; ASSUME_YES=0
while [ $# -gt 0 ]; do
  case "$1" in
    --version) REF="${2:?--version needs a value}"; shift ;;
    --yes|-y)  ASSUME_YES=1 ;;
    *) echo "Unknown option: $1 (usage: --version <ref> [--yes])" >&2; exit 1 ;;
  esac
  shift
done

command -v rsync >/dev/null 2>&1 || { echo "rsync is required." >&2; exit 1; }

URL=""; CUR_REF=""
if [ -f .devkit-version ]; then
  URL=$(grep -E '^url='  .devkit-version | cut -d= -f2- || true)
  CUR_REF=$(grep -E '^ref=' .devkit-version | cut -d= -f2- || true)
fi
URL="${URL:-https://github.com/duplocloud/duplo-ai-extension-devkit}"

CACHE=$(mktemp -d)
trap 'rm -rf "$CACHE"' EXIT
echo "==> Cloning $URL (version: $REF) → cache"
# Private repo → prefer gh (authenticated) and fall back to git.
if command -v gh >/dev/null 2>&1; then
  gh repo clone "$URL" "$CACHE" -- -q 2>/dev/null || git clone -q "$URL" "$CACHE"
else
  git clone -q "$URL" "$CACHE"
fi
git -C "$CACHE" checkout -q "$REF"
NEW_REF=$(git -C "$CACHE" rev-parse HEAD)

echo "    current framework : ${CUR_REF:-unknown}"
echo "    new framework     : $NEW_REF (version $REF)"
[ "$CUR_REF" = "$NEW_REF" ] && { echo "==> Already up to date — nothing to do."; exit 0; }

# Mirror framework files; never touch the user's code/config. Preserve both the canonical extensions/ layout and
# the legacy singular extension/ so an upgrade never wipes user code.
EXCLUDES=( --exclude='/extensions/' --exclude='/extension/' --exclude='/.env' --exclude='/.git/' --exclude='/.devkit-version' )

echo "==> Changes to apply (preview; your extensions/ and .env are preserved):"
rsync -a --delete --itemize-changes --dry-run "${EXCLUDES[@]}" "$CACHE"/ ./ | grep -vE '^\.[fd]' | head -80 || true

if [ "$ASSUME_YES" != 1 ]; then
  printf "Apply these framework updates? [y/N] "
  read -r ans || ans=""
  case "$ans" in y|Y|yes|YES) ;; *) echo "Aborted (no changes made)."; exit 1 ;; esac
fi

rsync -a --delete "${EXCLUDES[@]}" "$CACHE"/ ./
printf 'url=%s\nref=%s\n' "$URL" "$NEW_REF" > .devkit-version
echo "==> Framework upgraded: ${CUR_REF:-unknown} → $NEW_REF"
echo "    Review with 'git status' / 'git diff', then commit. Your extensions/ was not touched."
