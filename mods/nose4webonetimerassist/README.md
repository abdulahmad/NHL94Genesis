# One-timer assist fix (`nose4webonetimerassist`)

A one-timer goal keeps its assists when the shooter's stick touched the pass first. The one-timer moved the touch list down without looking, so the shooter, already the last touch, became his own first assist (dropped) and pushed the real passer out. Now it uses the same list rules as every other touch.

Credits: Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webonetimerassist`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here. No patch of its own: it sets a define that the hidden `nose4webtouch` mod's touch list reads.

## Build

```
npm run build -- --mods nose4webonetimerassist
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Brings in: `nose4webtouch`.
- Shown under `nose4web` in the menu.
- Brought in by: `nose4web`.
- Assembler defines: `N4W_ONETIMER=1` (in `modsrc/moddefs.inc`).

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |

## Cost

Measured 2026-12-08 at `99af593` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): -50 bytes in the first MB, 72 after it, 0 of high data; -4.5 raster lines a game loop; missed frames [6.0, 7.1, 6.5] % against the stock game's [7.2, 6.6, 5.7] %.
