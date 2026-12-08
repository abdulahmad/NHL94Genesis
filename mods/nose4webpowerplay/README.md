# Power play and penalty kill fix (`nose4webpowerplay`)

The cartridge's teams play with the power play and penalty kill ratings EA gave them. setplayer reads the two halves of each team's byte the wrong way round; this swaps the halves of the 28 cartridge teams' bytes so the game reads what was meant. League folders (expansion) keep their pp and pk columns as written. No code changes.

Credits: Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer) (the disassembly marks it a bug). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webpowerplay`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here. No code: the prebuild swaps the two nibbles of each cartridge team's scouting byte `srpppk` in `modsrc/teamdata94.asm` (power play high, penalty kill low, as the rosters were written; `setplayer` reads them the other way). A league folder's teams (with `expansion`) keep their `pp` and `pk` columns as written.

From the prebuild `powerplay.js`:

```text
nose4webpowerplay prebuild: the cartridge's teams play with the power play and penalty kill ratings EA gave them.
Each team's scouting byte srpppk (the second byte of its .sr ratings) holds the power play rating in its high
nibble and the penalty kill rating in its low one, as the rosters were written, but setplayer reads them the other
way round (the disassembly marks it "(bug)"). Swapping the two nibbles of each cartridge team's byte makes the
game read the ratings EA meant. League folders (the expansion mod) keep their pp and pk columns as written: those
already mean what the game reads. Our own code; NOSE4Web fixes it in the code instead.
```

## Build

```
npm run build -- --mods nose4webpowerplay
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
| `powerplay.js` | nose4webpowerplay prebuild: the cartridge's teams play with the power play and penalty kill ratings EA gave them. |

## Cost

Measured 2026-12-08 at `99af593` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 0 bytes in the first MB, 18 after it, 0 of high data; +0.0 raster lines a game loop; missed frames [7.2, 6.6, 5.7] % against the stock game's [7.2, 6.6, 5.7] %.
