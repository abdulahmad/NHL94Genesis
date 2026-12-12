# Bench and box floors (`bench-floor`)

The floors of the benches, the gap between them, the way out to the dressing room, the penalty boxes and the timekeeper's stall in a near-black grey instead of clear (the cartridge lets the ice colour show there). One colour, the dark grey every team palette has, so it holds for every team. The bench tiles keep their numbers. No ROM space; a few VRAM tiles at most.

## How it works

No code and no patch. The rink picture is not in the repo. `mods/rink-art/rinkArt.js` (the hidden `rink-art` mod's prebuild, which every rink mod ticks) reads the cartridge's own rink from `Extracted/NHL94/Graphics/` and redraws it for the rink mods in the build (`NHL94_MODS`): see [../rink-art/README.md](../rink-art/README.md). With `bench-floor` in the build, it fills the clear (ice colour) floor pixels of the benches, the penalty boxes and the timekeeper's stall with `$222`: slot 14 of line 0, 4 of line 1 and 1 of each team line, the one dark grey every palette the bench players are drawn in has. The bench tiles keep their numbers.

## Build

```
npm run build -- --mods bench-floor
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Brings in: `rink-art`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Data it makes, step by step

Nothing a step reads from a game is committed: it writes under `Extracted/`, `output/` or `modsrc/`, which git ignores (except where a step says it writes a committed file).

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | (automatic) the rink-art prebuild | the cartridge's rink pictures | `IceRink94mod.map.jim`, `IceRink94Reversemod.map.jim` |

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 512 bytes in the first MB, 0 after it, 0 of high data; +5.2 raster lines a game loop; missed frames [7.9, 6.2, 7.3] % against the stock game's [6.7, 6.7, 5.7] %.
