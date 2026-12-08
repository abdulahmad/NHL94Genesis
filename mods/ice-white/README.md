# White ice (`ice-white`)

The ice near white instead of the cartridge's pale blue, with white glimmer streaks and starbursts. The Genesis has one step between its pale ice blue and pure white, so the ice takes that step and the sparkles stay visible as white on it. Two palette words of the rink picture: no ROM space, no extra VRAM, and the same in every rink mod.

## How it works

No code and no patch. The rink picture is not in the repo. `mods/rink-art/rinkArt.js` (the hidden `rink-art` mod's prebuild, which every rink mod ticks) reads the cartridge's own rink from `Extracted/NHL94/Graphics/` and redraws it for the rink mods in the build (`NHL94_MODS`): see [../rink-art/README.md](../rink-art/README.md). With `ice-white` in the build it changes two words of the rink picture's palette: the ice (line 0 index 0, `$EE8`) takes `$EEC`, the cartridge's pale glimmer colour and the nearest step to white that leaves a white above it, and the glimmer (index 2) becomes `$EEE`. The game copies lines 0 and 1 from the rink picture, so every rink screen follows.

## Build

```
npm run build -- --mods ice-white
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

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 0 bytes in the first MB, 0 after it, 0 of high data; +6.6 raster lines a game loop; missed frames [6.6, 8.4, 6.3] % against the stock game's [6.7, 6.7, 5.7] %.

## Checks

The setup menu keeps blue ice (its own picture).
