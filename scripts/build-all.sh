#!/usr/bin/env bash
# Build every extension in this repo — one per extensions/<name>/manifest.json — into <dir>/dist/extension.zip.
# A repo can hold many independent extensions; this is the canonical "build the whole repo" entrypoint that CI uses.
#
# Usage: ./scripts/build-all.sh
set -euo pipefail
cd "$(dirname "$0")/.."
shopt -s nullglob

# Canonical layout is extensions/<name>/manifest.json. The legacy singular extension/<name>/ and
# extension/manifest.json layouts are still accepted so older repos keep building.
manifests=(extensions/*/manifest.json extension/*/manifest.json extension/manifest.json)
count=0
for m in "${manifests[@]}"; do
  [ -f "$m" ] || continue
  count=$((count + 1))
  dir="$(dirname "$m")"
  echo "==================== build: $dir ===================="
  ./scripts/build-extension.sh "$dir"
done
[ "$count" -gt 0 ] || { echo "No extensions/<name>/manifest.json (or legacy extension/manifest.json) found." >&2; exit 1; }
echo "==> Built $count extension bundle(s)."
