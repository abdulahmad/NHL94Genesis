#!/usr/bin/env bash
# Smoke romleague main path for each Studio set (needs a 1 MiB ROM file; bytes may be zeros).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
ROM="${1:-/tmp/nhl94-smoke-1mb.bin}"
if [[ ! -f "$ROM" ]] || [[ "$(wc -c < "$ROM")" -ne 1048576 ]]; then
  dd if=/dev/zero of="$ROM" bs=1048576 count=1 status=none
fi
LEAGUES=(current deadline opening opening27)
for set in "${LEAGUES[@]}"; do
  out=$(mktemp -d)
  node "$ROOT/tools/league/romleague.js" "$ROM" "$ROOT/studio-leagues/leagues/$set" "$out" \
    || { echo "season smoke failed for $set (exit $?)"; rm -rf "$out"; exit 1; }
  test -f "$out/league.bin" || { echo "missing league.bin for $set"; exit 1; }
  rm -rf "$out"
  echo "season smoke: $set ok"
done