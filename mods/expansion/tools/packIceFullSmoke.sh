#!/usr/bin/env bash
# Smoke-test LEAGUE_CREST=full: compose full/ art, build league with tools/league/romleague.js, optional expansion ROM.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
SET="${1:?usage: packIceFullSmoke.sh LEAGUE_SET [RETAIL_ROM]}"
ROM="${2:-}"
python3 "$ROOT/mods/expansion/tools/composeIceFull.py" "$SET" --all
if [[ -z "$ROM" ]]; then
  ROM="$("$ROOT/node" -e "console.log(require('$ROOT/tools/league/port').cartridge()||'')")"
fi
if [[ -z "$ROM" || ! -f "$ROM" ]]; then
  echo "need NHL 94 retail ROM in repo folder or pass as second argument"
  exit 1
fi
OUT="$(mktemp -d)"
LEAGUE_CREST=full "$ROOT/node" "$ROOT/tools/league/romleague.js" --ice full "$ROM" "$SET" "$OUT"
echo "league built at $OUT ($(wc -c < "$OUT/league.bin") bytes)"
echo "LEAGUE_DIR=$OUT npm run build -- --mods expansion"