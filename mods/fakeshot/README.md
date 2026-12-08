# Fake shot (NHL 95) (`fakeshot`)

NHL 95 Genesis's fake shot: let go of A with the puck in the attacking zone and the skater winds up and swings without shooting, then glides on with the puck (the goalie may bite). A again does nothing until the fake is over. Out of the zone, letting go of A passes as before. As 95G's input95.asm (doinput, SetShotMode, doshot); the C port's Fake shot option 1 is the same. No new pictures: the cartridge's own swing.

## How it works

NHL 95 Genesis's fake shot, from its `input95.asm` (`doinput`, `SetShotMode`, `doshot`). In the attacking zone (`|pucky|`
`$56` on, on his side) letting go of A starts a fake (`GameFlags` bit 0, `MovesFlags`) instead of passing: the shot animation
runs and `doshot` sends nothing, so the carrier keeps the puck; A does nothing until the fake is over. Every hook takes the
place of stock instructions of the same size.

From `src/moves/fakeshot94.asm`:

```text
mods/fakeshot: NHL 95 Genesis's fake shot (input95.asm doinput, SetShotMode, doshot; GameFlags bit 0 = MovesFlags).
Every hook takes the place of stock instructions of the same size.
```

## Build

```
npm run build -- --mods fakeshot
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Brings in: `moves`.
- Its code goes after the 1 MB fill: `moves/fakeshot94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 4 hooks into the stock code (below) |
| `src/moves/fakeshot94.asm` | mods/fakeshot: NHL 95 Genesis's fake shot (input95.asm doinput, SetShotMode, doshot; |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/logic94.asm` | `doinput_ispc` |
| `src/engine/logic94.asm` | `SetShotMode` (2 hunks) |
| `src/engine/logic94.asm` | `doshot` |
