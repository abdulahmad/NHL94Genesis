# Sega CD opening pages (`segacd-screens`)

The Sega CD's opening pages in place of the cartridge's: the High Score Productions page, the title page with the disc's credits rolling up under it (its own timing and font), then the license page over the goalie before the menus (10 s or a button). The title song is the cartridge's. Needs STARTER.BIN and GRAPH2.BIN from your own disc in cdbin/ (or SEGACD_DIR). About 47 KB.

## How it works

From `src/cdmods/screens94.asm`:

```text
mods/segacd-screens: the Sega CD's opening pages in place of the cartridge's.
- High Score Productions: the disc's page (STARTER.BIN) in HiScoreScreen, on the cartridge's timing.
- The title: the disc's ScreenSetupC (src/segacd/starter/starterscreen94cd.asm) in place of TitleScreen. The
  TitleCredits picture whole on the window plane, which covers rows 0-18; its rows 19-27 again on plane B; the
  credits on plane A in BootFont, centred on column 16 as the disc has them, each page brought up from below by
  plane A's vertical scroll. The first page stays 241 frames, then each page of the list comes up 64 lines, a line
  every 2 frames, and stays 121 frames, until two page ends in a row. Start ends it, as on the cartridge.
- Then the license page over the goalie (GRAPH2.BIN), as the disc shows it before the menus: 10 s or a button.
Data: cdmods/screensdata94.asm (cdScreens.js).
```

From the prebuild `cdScreens.js`:

```text
cdScreens.js: the segacd-screens mod's prebuild. Takes the Sega CD's opening pages out of the user's own disc files:
  - the High Score Productions page: STARTER.BIN $A942 (4896 bytes), a .map.jim (palette offset, map offset, tile word
    with bit 15 = packed, tiles, the 64 colours, then width, height and the name table)
  - the title page: STARTER.BIN $5BD8 (18030 bytes, TitleCredits), a .map.jim; its credits text, STARTER.BIN $1AF0E
    (the first page) and $1AF36 (the list) up to $1B400: Strings (a length word counting itself, the text), a page ends
    at one whose text starts with $FF; the font, BootFont (STARTER.BIN $A246, a .map.jim whose 32 x 4 map is the tile
    for each character code)
  - the license page over the goalie: GRAPH2.BIN $DD800 (23496 bytes): $0808, the tile count, the tiles, 128 bytes of
    colours, width, height, the name table
(NHL94Genesis-C-Port native/segacd_pics.c reads them the same way.) Writes Extracted/SegaCD/Screens/ and
modsrc/cdmods/screensdata94.asm: per page its colours, its tiles (packed for DecompressGraphics) and its name table.
```

## Build

```
npm run build -- --mods segacd-screens
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `segacd` in the menu.
- Brought in by: `segacd`.
- Disc files it needs: `STARTER.BIN`, `GRAPH2.BIN`.
- Its code goes after the 1 MB fill: `cdmods/screens94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs
- your own Sega CD disc's data files in `SEGACD_DIR` (or `cdbin/` in the repo folder): `STARTER.BIN` and `GRAPH2.BIN`. Nothing from the disc is committed: the prebuild writes under `Extracted/` and `modsrc/`, which git ignores

## Data it makes, step by step

Nothing a step reads from a game is committed: it writes under `Extracted/`, `output/` or `modsrc/`, which git ignores (except where a step says it writes a committed file).

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | (automatic) `node mods/segacd-screens/cdScreens.js` (prebuild) | `STARTER.BIN` `$A942` (High Score Productions page, 4896 bytes), `$5BD8` (title, 18030 bytes), `$1AF0E`/`$1AF36` (credits text), `$A246` (BootFont); `GRAPH2.BIN` `$DD800` (license page, 23496 bytes) | `Extracted/SegaCD/Screens/` and `modsrc/cdmods/screensdata94.asm`: each page's colours, tiles (packed with EA's tile bytecode, tools/eapack.js: the cartridge's DecompressGraphics unpacks them, 43 KB -> 25 KB) and name table |

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 2 hooks into the stock code (below) |
| `cdScreens.js` | the segacd-screens mod's prebuild. |
| `src/cdmods/screens94.asm` | mods/segacd-screens: the Sega CD's opening pages in place of the cartridge's. |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/setup94.asm` | `Opening` |
| `src/ui94.asm` | `HiScoreScreen` |

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): -84 bytes in the first MB, 53342 after it, 0 of high data; +3.9 raster lines a game loop; missed frames [6.3, 6.6, 7.3] % against the stock game's [6.7, 6.7, 5.7] %.
