# Frame timing probe (for tools) (`perfprobe`)

No display. Stores the vertical blank count at the start and end of each game loop and the scanline it ended on, at PALflag+$640, so an emulator script can measure how long every loop took (tools/perfprobe.py). Costs about 1 scanline. Not for play ROMs.

## How it works

No display. The same hooks as `perf`, but each game loop leaves its start, logic end and finish (Vcount and the HV
counter) in RAM at `PALflag+$640` for an emulator script to read. Vcount goes up at the end of the vertical blank code, so a
loop starts when that code (sprite and tile transfers) is done, and it must end before the next blank's interrupt at line
224 to make the next frame. `tools/perfprobe.py` plays scripted games in Genesis Plus GX (the C port's oracle core) and
reports missed frames and vertical blank time; `tools/modcost.py` uses it to write each mod's `cost` in its `mod.json`
(docs/MODS.md "What a mod costs").

From `src/perfprobe94.asm`:

```text
Frame timing probe (mods/perfprobe). Same hooks as mods/perf, but nothing is drawn:
each game loop leaves its start and end in RAM for an emulator script to read
(tools/perfprobe.py). Vcount goes up at the END of the vertical blank code, so a loop starts
when that code (sprite and tile transfers) is done, and must end before the next blank's
interrupt at line 224 to make the next frame.
```

## Build

```
npm run build -- --mods perfprobe
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Not with: `perf`.
- Its code goes after the 1 MB fill: `perfprobe94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs
- for the measurements: the C port's Genesis Plus GX core (`ORACLE_DIR`, as `tools/perfprobe.py` says)

## Data it makes, step by step

Nothing a step reads from a game is committed: it writes under `Extracted/`, `output/` or `modsrc/`, which git ignores (except where a step says it writes a committed file).

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | `npm run build -- --mods perfprobe` |  | `output/nhl94-perfprobe.bin` |
| 2 | `python3 tools/perfprobe.py ROM OUTDIR FRAMES [SEED]` | the ROM | frame timing in OUTDIR |
| 3 | `python3 tools/modcost.py [--mods a,b]` | every mod's build (with `perfprobe`) and the stock one | the `cost` key of each `mod.json` |

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 7 hooks into the stock code (below) |
| `src/perfprobe94.asm` | Frame timing probe (mods/perfprobe). |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/hockey94.asm` | `StartGame` |
| `src/engine/hockey94.asm` | `StartPer` |
| `src/engine/hockey94.asm` | `DoGameFrame` (2 hunks) |
| `src/engine/hockey94.asm` | `Pausemode` |
| `src/engine/scoreboard94.asm` | `Intermission` |
| `src/engine/setup94.asm` | `Opening2` |
