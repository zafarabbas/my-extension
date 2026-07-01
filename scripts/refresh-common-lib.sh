#!/usr/bin/env bash
# Refresh the vendored @duplocloud-internal/ng-common-lib tarball across every sample + the skill template.
#
# The library is built + packed from the platform UI repo (duplo-ui):
#     cd duplo-ui/portal && npm install --legacy-peer-deps && npm run build:lib
#     cd dist/ng-common-lib && npm pack            # → duplocloud-internal-ng-common-lib-<ver>.tgz
# (or download that tgz from GitHub Packages with `npm pack @duplocloud-internal/ng-common-lib@<ver>`).
#
# Then point this script at the produced tgz; it drops it into each frontend's vendor/ dir, removes the old
# lib tarball, and rewrites the `file:` dependency in each package.json. Commit the result.
#
# Usage: ./scripts/refresh-common-lib.sh /path/to/duplocloud-internal-ng-common-lib-<ver>.tgz
set -euo pipefail
cd "$(dirname "$0")/.."

TGZ="${1:?usage: refresh-common-lib.sh <path-to-duplocloud-internal-ng-common-lib-*.tgz>}"
[ -f "$TGZ" ] || { echo "No such file: $TGZ" >&2; exit 1; }
case "$(basename "$TGZ")" in
  duplocloud-internal-ng-common-lib-*.tgz) ;;
  *) echo "Refusing: '$(basename "$TGZ")' is not a duplocloud-internal-ng-common-lib-*.tgz" >&2; exit 1 ;;
esac
NAME="$(basename "$TGZ")"
NEWREF="file:vendor/$NAME"

count=0
while IFS= read -r vdir; do
  fe="$(dirname "$vdir")"
  pkg="$fe/package.json"
  [ -f "$pkg" ] || continue
  # drop the new tarball; remove any older lib tarball in this vendor dir
  find "$vdir" -maxdepth 1 -name 'duplocloud-internal-ng-common-lib-*.tgz' ! -name "$NAME" -delete 2>/dev/null || true
  cp "$TGZ" "$vdir/$NAME"
  # rewrite the file: dependency to the new tarball name
  perl -pi -e 's{"\@duplocloud-internal/ng-common-lib":\s*"file:vendor/duplocloud-internal-ng-common-lib-[^"]+"}{"\@duplocloud-internal/ng-common-lib": "'"$NEWREF"'"}g' "$pkg"
  count=$((count + 1))
  echo "  refreshed $fe"
done < <(find . -path '*/frontend/vendor' -type d 2>/dev/null | grep -v node_modules | sort)

echo "==> Refreshed $count frontend(s) to $NAME."
echo "    Run 'npm install --legacy-peer-deps' in a sample to pick it up; commit the vendor/*.tgz + package.json changes."
