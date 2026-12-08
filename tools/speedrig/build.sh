#!/usr/bin/env bash
# Build a ROM and keep it with its own listing: build.sh OUTDIR [MODS]
#   OUTDIR/rom.bin, OUTDIR/rom.lst   (no MODS = the retail build, verified)
set -euo pipefail
OUT="$1"; MODS="${2:-}"
cd "$(dirname "$0")/../.."
if [ -z "$MODS" ]; then node tools/build.js retail >/tmp/speedrig-build.log 2>&1 || { tail -20 /tmp/speedrig-build.log; exit 1; }; ROM=output/nhl94.bin
else node tools/build.js --mods "$MODS" >/tmp/speedrig-build.log 2>&1 || { tail -20 /tmp/speedrig-build.log; exit 1; }
     ROM=$(ls -t output/*.bin | head -1); fi
mkdir -p "$OUT"; cp "$ROM" "$OUT/rom.bin"; cp "output/obj/nhl94 .lst" "$OUT/rom.lst"
echo "$ROM -> $OUT"
