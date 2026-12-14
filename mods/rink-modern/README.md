# Today's rink markings (`rink-modern`)

The rink painted as it is today, for current rosters: the goal crease cut off straight beside the posts, the trapezoid behind each net, the L marks round each end zone face-off dot, drawn on solid lines with rink-solid or on the cartridge's dithered ones without. The rink's size, the circles, the lines' places and the rules stay the cartridge's. About 20 more VRAM tiles than the cartridge's rink.

## How it works

No code and no patch. The rink picture is not in the repo. `mods/rink-art/rinkArt.js` (the hidden `rink-art` mod's prebuild, which every rink mod ticks) reads the cartridge's own rink from `Extracted/NHL94/Graphics/` and redraws it for the rink mods in the build (`NHL94_MODS`): see [../rink-art/README.md](../rink-art/README.md). With `rink-modern` it also draws today's markings: the crease is the cartridge's arc cut off straight a foot outside each post (22.5 + 3 px from the centre: the cartridge's net is 45 px wide), the trapezoid behind each net (to the boards: through the far boards' reflection to the yellow kick plate, under the near glass), and the four L marks round each end zone dot. The circles stay the cartridge's size. Without `rink-solid` they go on the cartridge's own dithered lines and crease; with it, on the solid ones (a league's `rink = modern` ticks both). Glimmer streaks run straight through them. Extra tiles go before the centre ice crest's (about 20 more VRAM tiles). With every bench mod as well (Recommended current) the rink would pass the VRAM room, so the near end's trapezoid then stops at the glass (rinkArt.js `rinkLevel`).

## Build

```
npm run build -- --mods rink-modern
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

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 320 bytes in the first MB, 0 after it, 0 of high data; +5.3 raster lines a game loop; missed frames [7.2, 7.5, 6.7] % against the stock game's [6.7, 6.7, 5.7] %.
