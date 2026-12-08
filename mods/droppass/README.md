# Drop pass (NHL 95) (`droppass`)

NHL 95 Genesis's drop pass: press A while pulling the pad back (away from the goal he attacks) and the puck carrier leaves the puck behind: a soft pass along the ice, a quarter of the speed, to a team-mate trailing the play (four times as long to reach him), with a short tap of the stick and no pass sound. As 95G's input95.asm (doinput, dopass, passtoa0); the C port's Drop pass option 1 is the same. No new pictures: the cartridge's own swing. Not with nose4webrocketpass yet: both rewrite passtoa0's pass time.

## How it works

NHL 95 Genesis's drop pass, from its `input95.asm` (`doinput`, `dopass`, `passtoa0`). In `doinput`, A pressed while the
pad is pulled back (bit 1 down when the carrier attacks the top goal, bit 0 up for the bottom one) starts a drop pass:
`GameFlags` bit 1 (`MovesFlags`, from the `moves` mod) is set, and `dopass` / `passtoa0` then send a soft pass along the
ice at a quarter of the speed (four times as long to reach the man), with no pass sound. Every hook takes the place of
stock instructions of the same size. The `moves` mod clears the flag whenever someone else gets the puck.

From `src/moves/droppass94.asm`:

```text
mods/droppass: NHL 95 Genesis's drop pass (input95.asm doinput, dopass, passtoa0; GameFlags bit 1 = MovesFlags).
Every hook takes the place of stock instructions of the same size.
```

## Build

```
npm run build -- --mods droppass
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Brings in: `moves`.
- Not with: `nose4webrocketpass`.
- Its code goes after the 1 MB fill: `moves/droppass94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 6 hooks into the stock code (below) |
| `src/moves/droppass94.asm` | mods/droppass: NHL 95 Genesis's drop pass (input95.asm doinput, dopass, passtoa0; |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/logic94.asm` | `doinput_ispc` |
| `src/engine/logic94.asm` | `dopass` (4 hunks) |
| `src/engine/logic94.asm` | `passtoa0` |
