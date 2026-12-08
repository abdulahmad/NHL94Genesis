# Performance overlay (`perf`)

Three lines of frame stats on the window plane at the top of the screen during play (CPU scanline percent, scanlines per loop and the period's maximum, FPS, sprite words, queued DMA, lag, stack depth). The overlay itself costs about 45 scanlines a frame. docs/perf.md in the mod has the fields.

## How it works

See [docs/perf.md](docs/perf.md): what the overlay's three lines mean and where it samples. Never in the all-mods ROM (it is for measuring, not for play). Not with `perfprobe` (same hooks).

From `src/perf94.asm`:

```text
On-screen performance overlay (mods/perf). Included after the 1MB pad in nhl94.asm so
retail ROM addresses are unchanged (docs/EXPANDING_THE_ROM.md). Call from hooks with
jsr (Perfâ¦).l only.
```

## Build

```
npm run build -- --mods perf
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Not with: `perfprobe`.
- Its code goes after the 1 MB fill: `perf94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 7 hooks into the stock code (below) |
| `docs/perf.md` |  |
| `src/perf94.asm` | On-screen performance overlay (mods/perf). |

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

## RAM

`PALflag+$640`. (docs/MODS.md "Mods and RAM" lists every mod's range.)
