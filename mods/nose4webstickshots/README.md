# Stick saves count as shots (`nose4webstickshots`)

A shot the goalie's stick knocks away now counts as a shot on goal (team, shooter and goalie), as one he catches or that hits the post already does. Statistics only: the crowd is left as it was.

Credits: Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webstickshots`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/collide94.asm b/src/engine/collide94.asm
index 95bf474..b408fcf 100644
--- a/src/engine/collide94.asm
+++ b/src/engine/collide94.asm
@@ -2036,6 +2036,7 @@ puckstick							;puck collides with stick. a2 = player who collided, a3 = puck,
 .stdef								;loop
 	move.w	#SFXstdef,-(sp)
 	bsr.w	sfx
+	jsr	(N4WStickShot).l			;nose4webstickshots: a shot off the goalie's stick is a shot
 	bsr.w	a2touchpuck				;deflect
 	bra.w	deflect					;no carrier (goalie in the smaller range): one-timer check
 .nosteal							;d1 negative
```

## Build

```
npm run build -- --mods nose4webstickshots
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `nose4web` in the menu.
- Brought in by: `nose4web`.
- Its code goes after the 1 MB fill: `n4w/stickshot94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 1 hook into the stock code (below) |
| `src/n4w/stickshot94.asm` | nose4webstickshots: a shot the goalie's stick knocks away counts as a shot (mods/nose4webstickshots). |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/collide94.asm` | `puckstick` |

## Cost

Measured 2026-12-08 at `99af593` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 6 bytes in the first MB, 66 after it, 0 of high data; -2.4 raster lines a game loop; missed frames [6.9, 6.7, 4.8] % against the stock game's [7.2, 6.6, 5.7] %.
