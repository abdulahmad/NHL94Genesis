# Centre ice on the expansion ROM

This document is for the **real Genesis cartridge** built with the expansion mod (`LEAGUE_SET`, `mods/expansion`). The native port and NHL Classic draw extra modes (full-colour realistic, large circle) that are **not** stored in the ROM unless noted below.

## Modes and `LEAGUE_CREST`

| `LEAGUE_CREST` | League folder art | What the cartridge draws |
| --- | --- | --- |
| *(empty)* Upright | `art/ice/TEAM.png` (48×32, home jersey palette) | Stock layout: 24 tiles before `EASNcset` |
| `turned` | `art/ice/turned/TEAM.png` where present, else `art/ice/` | Same 24-tile layout, turned crest |
| `full` | `art/ice/full/TEAM.png` | **Full circle** (logo colours + arena text): split loader — tiles in the rink set plus VRAM `$6F0–$6FF` and `$7C0–$7DF`, with per-team map patches (see format below) |
| `realistic` | *(not supported)* | Full-colour `art/ice/rgba` is never packed into a ROM. To approximate on cartridge, pre-quantize to the home palette (same rules as `icecolours.py` in NHL Classic) into `art/ice/` and build upright or turned. |

Build:

```bash
LEAGUE_SET=/path/to/league npm run build -- --mods expansion
npm run mods -- expansion --set LEAGUE_CREST=full
```

The native port must understand `romleague --ice full` (see NHL94Genesis-C-Port `docs/ROSTERS.md`). Set `PORT_DIR` if the port is not beside this repository.

## Split full-circle ROM format (`ART_ICE_FULL`)

Byte 0 of the team's `TeamGfxList` picture:

| Value | Meaning |
| --- | --- |
| `0` | Home palette line (normal crest) |
| `1` | Crowd palette line (`XCrowdIce` in `mods/expansion/src/expansion/league94.asm`) |
| `2` | Split full-circle crest |

Header for value `2` (little-endian counts, tile data uncompressed 4bpp interleaved as elsewhere in league art):

```
+0   u8   kind = 2
+1   u8   crowd flag (0 or 1, same as kind 0/1 pictures)
+2   u16  nMain   tiles loaded at EASNcset - $18
+4   u16  n6F0    tiles at VRAM char $6F0 (max 16)
+6   u16  n7C0    tiles at VRAM char $7C0 (max 32)
+8   u16  nPatch  map patches for the forward rink
+10  bytes nMain*32 + n6F0*32 + n7C0*32 tile data
     then nPatch × (u16 name_table_cell_index, u16 map_word)
     then u16 nPatchRev and rev patches (same pair layout), if reverse-angle patches are present
```

**Runtime:** `LoadHomeTeamGfx` (expansion build) calls `XLoadHomeTeamGfx` when kind = 2: DMA tile blocks, then apply patches. Reload paths are unchanged (`setupice`, `ReloadRinkGraphics`, scoreboard paths that already call `LoadHomeTeamGfx`).

**VRAM:** Do not place crest data in `$6A0–$6DF` or `$D000–$DBFF` during play; see centre-ice handoff (`NHLClassic/docs/handoff/centre-ice-logos.md`, parked ROM ideas §1).

## Regenerating league art (private sets)

Do not commit NHL IP art to public repositories. Regeneration runs in the private **NHLClassic** tree:

1. `export ROSTERS_MODERN_WORK=/tmp/ci/rm` (or your cache dir).
2. From NHLClassic: `classic/rosters-modern/` pipeline — `centre.py`, then `icecolours.py` and `turn.py` for upright/turned; full-circle sources go to **`art/ice/full/`** for ROM (`LEAGUE_CREST=full`).
3. Copy the resulting `art/ice/` tree into your league folder (or league git submodule) locally; run `npm run league:check -- FOLDER` then build.

One-team trial: add a single `art/ice/full/TEAM.png` (indexed, home palette, circle at cartridge size per handoff geometry) and build with `LEAGUE_CREST=full` once `romleague --ice full` is available in the port beside this repo.

## Emulator check

With a built expansion ROM and `LEAGUE_CREST=full`, start an exhibition game as the home team that has `art/ice/full/`. Confirm centre ice at opening faceoff, after pause, after instant replay, and after a stats screen (all paths that reload rink graphics). Capture before/after shots for largest-tile teams (OTT) when the full set is available.