# Sega CD team colours (`segacd-colours`)

Hartford's home uniform and Ottawa's away uniform in the Sega CD's colours: lighter green stripes for HFD, black with dark-blue pants for OTW (the cartridge's grey with dark-red pants). No ROM space.

## How it works

No code. The patch points `teamdata94.asm`'s HFD home and OTW visitor palettes at `HFDh94cd.pal` and `OTWv94cd.pal`, which the prebuild writes: the cartridge's own palettes (extracted from your ROM) with the colours the Sega CD changes (HOCKEY.BIN's team data; docs/segacd_differences.md "HFD and OTW team palettes"). The changed colours are written in the script, so it needs no disc.

From the prebuild `cdPals.js`:

```text
cdPals.js: the segacd-colours mod's palettes. Copies the cartridge's HFD home and OTW visitor palettes (extracted
from the ROM) with the colours the Sega CD changes (HOCKEY.BIN's team data; docs/segacd_differences.md "HFD and OTW
team palettes"), as HFDh94cd.pal and OTWv94cd.pal beside them. Colours are Genesis 0BGR words, by palette index.
```

## Build

```
npm run build -- --mods segacd-colours
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `segacd` in the menu.
- Brought in by: `segacd`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Data it makes, step by step

Nothing a step reads from a game is committed: it writes under `Extracted/`, `output/` or `modsrc/`, which git ignores (except where a step says it writes a committed file).

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | (automatic) `node mods/segacd-colours/cdPals.js` (prebuild) | `Extracted/NHL94/Graphics/Pals/HFDh*.pal`, `OTWv*.pal` | `HFDh94cd.pal`, `OTWv94cd.pal` beside them |

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 2 hooks into the stock code (below) |
| `cdPals.js` | the segacd-colours mod's palettes. |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/teamdata94.asm` | `Hartford` |
| `src/teamdata94.asm` | `Ottawa` |

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 0 bytes in the first MB, 0 after it, 0 of high data; +0.0 raster lines a game loop; missed frames [6.7, 6.7, 5.7] % against the stock game's [6.7, 6.7, 5.7] %.
