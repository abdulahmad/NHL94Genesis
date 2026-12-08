# Arena rinks (Boston, Buffalo, Chicago) (`arenas`)

The shorter rinks of 1993 for their home teams: Boston Garden (about 8 ft shorter, out of the end zones), Buffalo's Memorial Auditorium (5 ft, out of the neutral zone) and Chicago Stadium (11 ft, out of the neutral zone). Whole tile rows of ice are left out and play skips over them, so no game constant, tile or line moves; every other home team keeps the cartridge's rink. For the cartridge's own teams (not with the expansion mod, whose team numbers differ). About 50 KB.

## How it works

Each of the three arenas loses whole tile rows of ice next to the red line. The game's numbers never change: an
object whose move takes it onto a left-out strip lands past it (`ArenaMoveY`), the camera too (`ArenaCam`), and the picture
of that arena has the strip's rows left out, so everything drawn by its place on the rink moves with it (`ArenaView`,
`ArenaScrollY`, `ArenaCrowdView`, `ArenaCrowdY`). The arena maps and their records (`Arenas.asm`) are made at build by
`rinkArt.js` (`arenaMaps`) from the cartridge's own rink: no picture is committed.

| Arena | Home team | Rows left out (of 85) | Side stand rows |
| --- | --- | --- | --- |
| Boston Garden | BOS (stock team 1) | 34, 57, 58 | 29, 62, 63 |
| Memorial Auditorium | BUF (2) | 39, 52 | 29, 62 |
| Chicago Stadium | CHI (4) | 38, 39, 52, 53 | 28, 29, 62, 63 |

From `src/engine/arenas94.asm`:

```text
arenas mod: the shorter rinks of 1993, when the home team is Boston (Boston Garden, 191 ft), Buffalo (the Aud,
196 ft) or Chicago (Chicago Stadium, 188 ft). Every other home team plays on the cartridge's rink.

No game constant moves. A strip of ice each side of the red line is left out: an object whose move takes it
onto the strip's near edge lands past its far edge instead (ArenaMoveY), and so does the camera (ArenaCam), so
nothing ever rests on the strip. The picture closes over it: the rink map of that arena has the strip's tile
rows left out (rinkArt.js; ArenaMap / ArenaMapRev hand it to updatescroll), and everything drawn by its place
on the rink is moved by as much (ArenaView for find3d, ArenaScrollY for the scroll, ArenaCrowdY for the crowd
and arena sprites, which sit in map coordinates). The far end and the near end can lose different lengths.
The horizontal (scoreboard) view is left alone.

An arena's record (Arenas.asm, written by rinkArt.js). Each arena has two, the second for the reverse angle
replay: the game turns the rink round there (x and y negated), so its far and near strips swap.
  +0  long 0, long offset of its map (updatescroll reads the map of a .map.jim through jimdata = 4)
  +8  word cut: the game's y where the left-out strips start (y >= cut far end, y <= -cut near end)
  +10 word far: the far strip's length in pixels   +12 word near: the near strip's
  +14 word: side stands' sprites above this map y move down by `far`
  +16 word: side stands' sprites at or below this map y move up by `near`
  +18 long: the arena's reverse angle record
```

## Build

```
npm run build -- --mods arenas
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Brings in: `rink-art`.
- Not with: `expansion`.
- Its code goes after the 1 MB fill: `engine/arenas94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Data it makes, step by step

Nothing a step reads from a game is committed: it writes under `Extracted/`, `output/` or `modsrc/`, which git ignores (except where a step says it writes a committed file).

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | (automatic) `node mods/rink-art/rinkArt.js`, the rink-art prebuild, with `arenas` in `NHL94_MODS` | `Extracted/NHL94/Graphics/IceRink94.map.jim`, `IceRink94Reverse.map.jim` | `Arena<XXX>.map` and `Arena<XXX>Rev.map` (48 x 87 maps) and `Arenas.asm` beside them |

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 11 hooks into the stock code (below) |
| `src/engine/arenas94.asm` | arenas mod: the shorter rinks of 1993, when the home team is Boston (Boston Garden, 191 ft), Buffalo (the Aud, 196 ft) or Chicago (Chicago Stadium, 188 ft). |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/logic94.asm` | `updateplayers` |
| `src/engine/logic94.asm` | `checkwindow` |
| `src/engine/period94.asm` | `AddArenaAnimSprite` (2 hunks) |
| `src/engine/setup94.asm` | `setupice` |
| `src/engine/video94.asm` | `updatescroll` (2 hunks) |
| `src/engine/video94.asm` | `showcrowd` (2 hunks) |
| `src/engine/video94.asm` | `checksso` |
| `src/engine/video94.asm` | `find3d` |

## RAM

`PALflag+$8A0` (long: the arena record in use) and `+$8A4` (word). (docs/MODS.md "Mods and RAM" lists every mod's range.)

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 0 bytes in the first MB, 50848 after it, 0 of high data; +16.4 raster lines a game loop; missed frames [9.2, 10.9, 9.8] % against the stock game's [6.7, 6.7, 5.7] %.

## Checks

Keyed on the stock team numbers, so it conflicts with `expansion`. Checked in Genesis Plus GX: play, replay and reverse angle in each arena.
