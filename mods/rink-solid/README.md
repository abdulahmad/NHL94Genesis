# Solid rink lines (`rink-solid`)

The cartridge's rink with its dithered markings drawn in solid colours: red line (its windows and shape kept), blue lines, goal lines, face-off circles, the referee's crease, and one blue for the goal crease. Nothing moves, so the game plays the same. For the 1993 rosters. No ROM space, no extra VRAM.

## How it works

No code and no patch. The rink picture is not in the repo. `mods/rink-art/rinkArt.js` (the hidden `rink-art` mod's prebuild, which every rink mod ticks) reads the cartridge's own rink from `Extracted/NHL94/Graphics/` and redraws it for the rink mods in the build (`NHL94_MODS`): see [../rink-art/README.md](../rink-art/README.md). Always (rink-solid is what rink-art draws with no other rink mod): the dithered markings drawn solid. Goal lines, blue lines and the red line keep their shape (the red line its windows and slanted ends) and lose only their dithers; the circles and the referee's crease become a clean ring with the cartridge's light red as its soft edge; the crease and the net's floor one blue (`RINK_CREASE=dark` for the darker one). Nothing that the rules use moves.

## Build

```
npm run build -- --mods rink-solid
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

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 0 bytes in the first MB, 0 after it, 0 of high data; +0.0 raster lines a game loop; missed frames [6.7, 6.7, 5.7] % against the stock game's [6.7, 6.7, 5.7] %.
