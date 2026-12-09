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

**Build `romleague` locally:** `git submodule update --init ext/pulseman` in the port, then `make build/romleague`. On Linux if the linker misses `-lstdc++`, link with `-L/usr/lib/gcc/$(gcc -dumpmachine)/$(gcc -dumpversion) -lstdc++` (see port `Makefile` CXXLIB).

### Cloud agent could not push the port PR

The Cursor Cloud Agent can open **NHL94Genesis** PRs, but GitHub denied **push** to **NHL94Genesis-C-Port** (`403` for `cursor[bot]`). That does not block you locally.

Apply the port side from this repo (no bot access needed):

```bash
cd ../NHL94Genesis-C-Port
git checkout -b centre-ice-rom-full
git am ../NHL94Genesis/mods/expansion/docs/c-port-ice-full-64b8591.patch
# push and merge your port PR, then build romleague
```

Or copy the same changes by hand and commit on the port.

### Pulseman vs romleague

`romleague` does **not** run the game. It links **PulseMan’s** static library `libmdrt.a` because roster building uses **`mdrt_png_read`** (league PNGs) and **`mdrt_zip_*`** (packed roster zips). The Makefile currently pulls in the whole library (VDP, FM, net, …), not just PNG/zip.

| Approach | What it means |
| --- | --- |
| **Pull PulseMan (today)** | In the port: `git submodule update --init ext/pulseman`, then `make build/romleague`. One-time per clone; same as building the native game’s dependency. |
| **Remove PulseMan later** | Possible refactor: link only `src/platform/png.c` + zip (or replace with stb_image/miniz). Would shrink romleague builds; not implemented yet. |

You cannot drop the submodule **and** keep today’s `romleague` unchanged — something must decode PNGs.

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
+2   u16  nMain   tiles loaded at EASNcset - nMain (little-endian)
+4   u16  n6F0    tiles at VRAM char $6F0 (max 16)
+6   u16  n7C0    tiles at VRAM char $7C0 (max 32)
+8   u16  nPatch  map patches for the forward rink
+10  bytes nMain*32 + n6F0*32 + n7C0*32 tile data
     then nPatch × (u16 vram address, u16 map word), both little-endian
     then u16 nPatchRev and rev patches (same pair layout), if reverse-angle patches are present
```

The vram address is `VmMAP2 + 2 * (map_y * 64 + map_x)` (`art_ice_make_full`). Plane B is 32 rows. `updatescroll` puts map row `y` on plane row `y & $1F`, so the loader folds an address past the plane the same way. A raw `map_y` of 40 is `$D430`, which is tile VRAM, not the nametable.

**Runtime:** `LoadHomeTeamGfx` (expansion build) jumps to `XLoadHomeTeamGfx` when kind = 2. The counts and the patch words are read a byte at a time (`XIceLe`); `move.w` would swap them (OTT nMain 65 becomes 16640) and the DMA runs through VRAM. Reload paths are unchanged (`setupice`, `ReloadRinkGraphics`, scoreboard paths that already call `LoadHomeTeamGfx`). After every rink-row DMA, `XIceRows` (from `XCrowdIce`) writes the patches again, because `updatescroll` copies the ROM map over them, and retargets nametable cells whose tile the crest overwrote.

The tiles are indexed for the home palette (an indexed PNG's own colours 0–15, the same order as `colours.csv` home, which `setplayercolors` copies into CRAM line 2). `art_ice_make_full` keeps each rink cell's old palette bits. The 24 centre cells are already line 2; every cell of the ring around them is line 0 (the ice). `XIcePatch` forces line 2, or line 1 when the crowd flag is set. With the PC-sprites mod the line 2 order is the selected jersey's template (base or SSF2), not the stock order, so the same load runs the tiles through that jersey's slot table (`PcsNib`).

**VRAM:** Play is 32 columns, so the sprite table is 64 entries at `$DC00`–`$DDFF` (chars `$6E0`–`$6EF`). Char `$6F0` (`$DE00`) is the next tile; the crest's 16 tiles fill `$DE00`–`$DFFF`, up to plane A at `$E000`. The table stays at `$DC00`. `$7C0–$7DF` is the gap between the window and hscroll. Tiles past the rink's own 24-tile hole are still on the rink map, so they are copied to char `$69C` (`$D380`, at most 60) before the crest DMA. That is the gap between the penalty-box men (`pcsprites`, chars `$680`–`$69B`) and the score-box logos (`scorebox92`, chars `$6D8`–`$6DF`). Crest tiles themselves stay at `$6F0` and `$7C0`. `XIceFirst` / `XIceExtra` are `PALflag+$9A0` and `+$9A2`.

## Regenerating league art (private sets)

Regeneration uses the **NHLClassic** `classic/rosters-modern/` scripts and reference pictures (public arena references and nhl.com SVGs; Abdul 2026-12-09: fine to use for ROM work).

1. `export ROSTERS_MODERN_WORK=/tmp/ci/rm` (or your cache dir).
2. `python3 centre.py …` and `python3 icecolours.py SET` for upright/turned `art/ice/` and `art/ice/turned/`.
3. **Full circle for ROM:** `mods/expansion/tools/composeIceFull.py` reads `art/ice/rgba` and `art/ice/text` (the same layers the native port draws), quantizes them to the home palette, and writes `art/ice/full/TEAM.png`. The canvas is the multiple of 8 the packer centres on the stock 48×32 box (a 116×94 circle becomes 128×96; 120×96 sits four pixels off the box). Index 0 stays clear, so a cell with no paint is left as the rink. A light face with no white in the home palette uses that palette's lightest grey, so it is not a hole. The six centre-line rows of a painted cell are copied from the retail line tile for that row and column (the centre box interrupts the line, so the tile is the one the rink uses beside the box). `XIcePatch` draws those cells on palette line 0, which is the stock line, not a home-palette stand-in. Every other cell is line 2. `LEAGUE_CREST=full` runs the script before the pack. `romleague --ice full` packs via `art_ice_make_full` (≤65 main + 16 `$6F0` + 32 `$7C0` tiles). A picture over that snaps its closest cells together.
4. Point `LEAGUE_SET` at the set folder; `LEAGUE_CREST=full` and a built port `romleague --ice full`; then `npm run league:check` and build.

One-team trial: add a single `art/ice/full/TEAM.png` (indexed, home palette, circle at cartridge size per handoff geometry) and build with `LEAGUE_CREST=full` once `romleague --ice full` is available in the port beside this repo.

## Emulator check

With a built expansion ROM and `LEAGUE_CREST=full`, start an exhibition game as the home team that has `art/ice/full/`. Confirm centre ice at opening faceoff, after pause, after instant replay, and after a stats screen (all paths that reload rink graphics). Capture before/after shots for largest-tile teams (OTT) when the full set is available.