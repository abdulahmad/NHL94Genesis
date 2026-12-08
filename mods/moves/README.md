# NHL 95 moves (shared part) (`moves`)

The part the fake shot, drop pass and shot block mods share: NHL 95 Genesis's GameFlags bits for the fake shot and drop pass (cleared whenever someone else gets the puck, as 95's CheckNewCarrier) and the moves' animations (95G's fake shot and drop pass, NHL 95 PC's four shot blocks; SPA values from MOVESPA, read through MovesSPAfixU and MovesSPAfixH after the cartridge's or the fight mod's table).

## How it works

The shared part of `fakeshot`, `droppass` and `shotblock` (hidden: ticked by them). It gives NHL 95 Genesis's `GameFlags`
bits 0 (fake shot) and 1 (drop pass), cleared whenever the puck changes carrier (`DoGameFrame`, as 95's `CheckNewCarrier`),
and the moves' animations: 95G's fake shot and drop pass and NHL 95 PC's four shot blocks, with SPA values from `MOVESPA` up.
`updateanim` reads a move's SPA (and its attributes) through `MovesSPAfixU` / `MovesSPAfixH`, after the cartridge's table or
the fight mod's: a 94 SPA (below `MOVESPA`) costs one compare.

From `src/moves/moves94.asm`:

```text
mods/moves: the moves' shared part (the fakeshot, droppass and shotblock mods need it). NHL 95 Genesis (NHL95Genesis
src/engine): GameFlags bits 0 (a fake shot) and 1 (a drop pass), cleared by middle95.asm CheckNewCarrier whenever puckc
changes (the C port's mods/moves.c moves_frame). The animations: 95G's fake shot and drop pass, NHL 95 PC's shot blocks.
```

## Build

Hidden: not in the `npm run mods` menu. It comes with `droppass`, `fakeshot`, `shotblock`.

- Its code goes after the 1 MB fill: `moves/moves94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 3 hooks into the stock code (below) |
| `src/moves/moves94.asm` | mods/moves: the moves' shared part (the fakeshot, droppass and shotblock mods need it). |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/hockey94.asm` | `DoGameFrame` |
| `src/engine/logic94.asm` | `updateanim` |
| `src/engine/logic94.asm` | `doinput_cbut` |

## RAM

`PALflag+$890`-`$897`. (docs/MODS.md "Mods and RAM" lists every mod's range.)
