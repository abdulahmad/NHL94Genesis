# Centre ice on the expansion ROM

This document is for the **real Genesis cartridge** built with the expansion mod (`LEAGUE_SET`, `mods/expansion`). The native port and NHL Classic draw extra modes (full-colour realistic, large circle) that are **not** stored in the ROM unless noted below.

## Modes and `LEAGUE_CREST`

| `LEAGUE_CREST` | League folder art | What the cartridge draws |
| --- | --- | --- |
| *(empty)* Upright | `art/ice/TEAM.png` (48×32, home jersey palette) | Stock layout: 24 tiles before `EASNcset` |
| `turned` | `art/ice/turned/TEAM.png` where present, else `art/ice/` | Same 24-tile layout, turned crest |
| `realistic` | `art/ice/realistic/TEAM.png` (128×96) | **Realistic**: the team's real centre ice logo (home palette, anti-aliased) inside the cartridge's own ring, red line and dot. Same split loader as `full` |
| `full` | `art/ice/full/TEAM.png` (128×96) | **Realistic + text** (full circle: logo, ring and arena text): split loader — tiles in the rink set plus VRAM `$6F0–$6FF` and `$7C0–$7DF`, with per-team map patches (see format below) |

Both whole-circle pictures come from the Studio centre ice converter (NHL9XStudio `node tools/ice-full.js LEAGUE` for `full`, `--realistic` for `realistic`). A team with no picture of the kind keeps its 24-tile `art/ice/` crest.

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
+1   u8   flags: bit 0 crowd (same as kind 0/1 pictures); bit 1 rink-line cells (below)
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

**Per jersey (NHL9XStudio's Generated art page):** the team has one design; whatever jersey the home team wears, the crest is drawn in that jersey's colours. `PcsNib` takes the crest's own table (`PcsILutOf`: `output/pcs/pcsilut.bin`, made at each build by `mods/pcsprites/iceLut.js`) and falls back to the jersey's `PcsLut` table when it has none. Each design colour k becomes one of the jersey's colours, then that colour's nearest slot in the jersey's template: by default the jersey colour nearest to colour k itself (also for an away jersey worn at home, whose `PcsLut` table maps from the away palette, right for the benches but not for the crest), or the league's pick in `art/ice/jersey/maps.csv` (`team,jersey,method,map`, the map 16 hex digits: design colour k -> the jersey's colour number in `colours.csv`). Only jerseys that differ from `PcsLut` get an entry (word jersey, 16 bytes SSF2 half, 16 bytes base half; `$FFFF` ends).

**Rink-line cells (bit 1):** a picture indexed in 32 colours (NHL9XStudio `tools/ice-full.js`, the Centre ice tab's Apply) has the home jersey's line in 0-15 and the rink's line 0 in 16-31, a cell all of one. Where the jersey has no red, the red line's cells over the ice are the rink's own line tiles, so the line stays red. romleague puts those cells' map words on line 0 and their tiles only in the `$7C0` band, and sets bit 1. `XIcePatch` then keeps a line 0 patch on line 0 (the others go to line 2, or 1 for a crowd crest), and the `$7C0` band goes to VRAM without the PC sprites' slot table (it is the rink's palette, not the jersey's).

**VRAM:** Play is 32 columns, so the sprite table is 64 entries at `$DC00`–`$DDFF` (chars `$6E0`–`$6EF`). Char `$6F0` (`$DE00`) is the next tile; the crest's 16 tiles fill `$DE00`–`$DFFF`, up to plane A at `$E000`. The table stays at `$DC00`. `$7C0–$7DF` is the gap between the window and hscroll. Tiles past the rink's own 24-tile hole are still on the rink map, so they are copied to char `$69C` (`$D380`, at most 60) before the crest DMA. That is the gap between the penalty-box men (`pcsprites`, chars `$680`–`$69B`) and the score-box logos (`scorebox92`, chars `$6D8`–`$6DF`). Crest tiles themselves stay at `$6F0` and `$7C0`. `XIceFirst` / `XIceExtra` are `PALflag+$9A0` and `+$9A2`.

**Reverse angle:** `ReloadRinkGraphics` loads `RevRinkTiles` (2 tiles fewer than `Rinktiles`) and then `LoadHomeTeamGfx`, so in a reverse-angle replay the crest loads 2 chars lower than `EASNcset` and the reverse map's own patches apply (romleague writes them after the forward ones; the reverse map is the forward one turned round, both flips set). `XIceFree` copies the displaced chars from the tiles actually loaded (`RevRinkTiles` when `sflags4` bit 4 is set), and `XIceFirst` comes from the load, never from `EASNcset`. Before 2026-12-12 romleague wrote 0 reverse patches and the copy came from the forward tiles: the reverse angle showed garbage at centre ice.

**Replay icon:** `ShowReplayIcon` draws the icon (8 x 4 cells at map column `$20`, row `$55`) straight from the rink map with `dobitmap`, not through the DMA list, so `XIceRows` never sees it. The expansion's `src.patch` ends it with `jmp XIceIcon`, which runs `dobitmap` and then points the icon's cells that name a displaced char at the copy at `$69C`.

The native port draws the same data the same way (NHL94Genesis-C-Port `mods/icefull.c`, the Game page's **Centre ice crest** row).

## Regenerating league art (private sets)

Regeneration uses the **NHLClassic** `classic/rosters-modern/` scripts and reference pictures (public arena references and nhl.com SVGs; Abdul 2026-12-09: fine to use for ROM work).

1. `export ROSTERS_MODERN_WORK=/tmp/ci/rm` (or your cache dir).
2. `python3 centre.py …` and `python3 icecolours.py SET` for upright/turned `art/ice/` and `art/ice/turned/`.
3. **Full circle for ROM:** `art/ice/full/TEAM.png` indexed, home palette, centred on the stock 48×32 box; **48×32 to 128×128** (multiples of 8). Smoke: `composeIceFull.py` crops rgba+text to 48×32; true circles from NHLClassic `art/ice/own/full` when available. `romleague --ice full` packs via `art_ice_make_full` (≤65 main + 16 `$6F0` + 32 `$7C0` tiles).
4. Point `LEAGUE_SET` at the set folder; `LEAGUE_CREST=full` and a built port `romleague --ice full`; then `npm run league:check` and build.

One-team trial: add a single `art/ice/full/TEAM.png` (indexed, home palette, circle at cartridge size per handoff geometry) and build with `LEAGUE_CREST=full` once `romleague --ice full` is available in the port beside this repo.

## Emulator check

With a built expansion ROM and `LEAGUE_CREST=full`, start an exhibition game as the home team that has `art/ice/full/`. Confirm centre ice at opening faceoff, after pause, after instant replay (the icon at the top left too), in the reverse angle, and after a stats screen (all paths that reload rink graphics). Capture before/after shots for largest-tile teams (OTT) when the full set is available.