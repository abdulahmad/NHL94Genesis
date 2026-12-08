# Computer forwards' awareness fix (`nose4webawareness`)

Computer wingers and centres on offence time their decisions by their Offensive Awareness, as every other offence job does. The cartridge reloads their timer from Defensive Awareness. A small change (the timer runs 7 to 15 frames). In place, no ROM space. With the cpu mod, its decision wait reads Offensive Awareness there too.

Credits: Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webawareness`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here. It is a prebuild, not a patch, because the `cpu` mod replaces the same two lines with its own wait (`jsr CpuAidef`): with `cpu`, the line becomes the `aioff` load and `jsr CpuReload`.

From the prebuild `awareness.js`:

```text
nose4webawareness prebuild: asswingo and asscentero reload their decision timer from Offensive Awareness (aioff),
not Defensive (aidef). A prebuild, not a src.patch, because the cpu mod replaces the same lines with its own wait
(jsr CpuAidef, which loads aidef and goes on to CpuReload): with it, the line becomes the aioff load and CpuReload.
Our own code.
```

## Build

```
npm run build -- --mods nose4webawareness
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `nose4web` in the menu.
- Brought in by: `nose4web`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `awareness.js` | nose4webawareness prebuild: asswingo and asscentero reload their decision timer from Offensive Awareness (aioff), not Defensive (aidef). |

## Cost

Measured 2026-12-08 at `99af593` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 0 bytes in the first MB, 18 after it, 0 of high data; +2.1 raster lines a game loop; missed frames [6.4, 7.8, 7.0] % against the stock game's [7.2, 6.6, 5.7] %.
