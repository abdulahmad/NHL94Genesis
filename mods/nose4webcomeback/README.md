# Comeback bonus fix (`nose4webcomeback`)

A team tied or behind in the third period gets its comeback boost in the second half of the period, as meant. The cartridge tests the clock the wrong way round (bgt for blt), so the boost comes while more than half the period is left and goes for the rest. Overtime is not affected. In place, no ROM space.

Credits: Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webcomeback`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/collide94.asm b/src/engine/collide94.asm
index 95bf474..b093e67 100644
--- a/src/engine/collide94.asm
+++ b/src/engine/collide94.asm
@@ -2863,7 +2863,7 @@ setplayer							;bring player onto the ice and set his attributes. d3 = offset o
 	jsr	(GetPeriodTime).w
 	lsr.w	#1,d0					;divide by 2 (5 min length = 2:30)
 	cmp.w	(gameclock).w,d0		;compare to game clock
-	bgt.w	.playdatamove			;branch if d0 greater than gameclock (bug)
+	blt.w	.playdatamove			;nose4webcomeback: no bonus while more than half the period is left (was bgt)
 .chklead							;tied or trailing?
 	move.w	(HmGoals).w,d0
 	sub.w	(AwGoals).w,d0			;HmGoals-AwGoals
```

## Build

```
npm run build -- --mods nose4webcomeback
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
| `src.patch` | its 1 hook into the stock code (below) |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/collide94.asm` | `setplayer` |

## Cost

Measured 2026-12-08 at `99af593` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 0 bytes in the first MB, 18 after it, 0 of high data; +0.0 raster lines a game loop; missed frames [7.2, 6.6, 5.7] % against the stock game's [7.2, 6.6, 5.7] %.
