# Face-offs on the painted dots (`fospots`)

Face-offs on the dots the rink is painted with. Off, the game drops the puck where the cartridge does.
Today's rink markings (`rink-modern`) ticks it; it can also be picked on its own, for the cartridge's rink.

## What it fixes

The cartridge's face-off spots (`Stop4Pen` and `limitfo`, src/engine/penalty94.asm) are not where its rink picture
paints the dots. A rink picture pixel (x, y) is game x = x - 192, game y = 368 - y (`updatescroll` and `find3d`,
src/engine/video94.asm), so the centre ice dot (picture 191.5, 367.5) is at game (-0.5, 0.5), where the opening
face-off's (0, 0) drops the puck. Measured from the dots of `Extracted/NHL94/Graphics/IceRink94.map.jim`, counted from
the centre dot:

| | the paint | the code |
|---|---|---|
| End zone dots, across | 72 | 70 (`.xspot`, `.nux`) |
| End zone dots, up and down | 208 | 206 (`.yspot`) |
| Neutral zone dots, up and down | 72 | 65 (`.nuy`) |
| Blue lines (offside) | far edge 88, puck test at the near edge 84 | `Blueline` 88, `$54` |
| Red line (icing) | 0 | 0 |
| Goal lines | 262 to 264 | 264 (`Blueline+goalline`, `$108`) |
| Nets | posts on the goal line | 268 (`$10C`) |

Only the face-off dots are off: the end zone dots by 2 pixels each way, the neutral zone dots by 7 pixels. Today's
rink markings keep the cartridge's dots and circles, so they are as far off there.

## How

`src.patch` changes the numbers in place (the same instructions, so nothing moves): `Stop4Pen`'s `.xspot` 70 -> 72 and
`.yspot` 206 -> 208, `limitfo`'s `.nux` 70 -> 72 and `.nuy` 65 -> 72. Where play stops past the cartridge's limits
(`.ygive`, 40 pixels inside the end zone dots, and 88, the blue line, for `limitfo`) is not changed.

`mod.json` defines `FOSPOTS` = 1 (0 when the mod is not picked). Two mods with their own dots read it:
`nose4webfodots` (mods/nose4web/fodots/src/n4w/fodots94.asm, the nine dots) and `nose4webhybridicing`
(mods/nose4web/hybridicing/src/n4w/hybridicing94.asm, the end zone dot the race is to).

## Build

```
npm run build -- --mods fospots
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, `defines` FOSPOTS |
| `src.patch` | the face-off spots' numbers in `Stop4Pen` and `limitfo` |

## Hooks into the stock code

| File | Routine |
| --- | --- |
| `src/engine/penalty94.asm` | `Stop4Pen`, `limitfo` |

No RAM, no code of its own, no room.
