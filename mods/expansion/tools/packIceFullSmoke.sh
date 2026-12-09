#!/usr/bin/env bash
# Smoke-test LEAGUE_CREST=full: compose full/ art, build league with local romleague, optional expansion ROM.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
SET="${1:?usage: packIceFullSmoke.sh LEAGUE_SET [RETAIL_ROM]}"
PORT="${PORT_DIR:-$ROOT/../NHL94Genesis-C-Port}"
ROM="${2:-}"
python3 "$ROOT/mods/expansion/tools/composeIceFull.py" "$SET" --all
if [[ ! -x "$PORT/build/romleague" ]]; then
  echo "build romleague in $PORT first (see docs/CENTRE_ICE_ROM.md)"
  exit 1
fi
if [[ -z "$ROM" ]]; then
  ROM="$("$ROOT/node" -e "console.log(require('$ROOT/tools/league/port').cartridge()||'')")"
fi
if [[ -z "$ROM" || ! -f "$ROM" ]]; then
  echo "need NHL 94 retail ROM in repo folder or pass as second argument"
  exit 1
fi
OUT="$(mktemp -d)"
LEAGUE_CREST=full "$PORT/build/romleague" --ice full "$ROM" "$SET" "$OUT"
echo "league built at $OUT ($(wc -c < "$OUT/league.bin") bytes)"
echo "LEAGUE_DIR=$OUT npm run build -- --mods expansion"