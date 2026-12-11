# Sega CD period end (`segacd-periodend`)

PeriodOver_sp goes straight to the end-of-period song, as on the Sega CD: no two vblank waits and no p_turnoff between them. On the cartridge this can leave a sound effect playing into the intermission, so it is not in the Sega CD set by default.

## How it works

The Sega CD's code for this, as `docs/segacd_differences.md` gives it (with the code in both builds), in place of the cartridge's. The whole change is below.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/setup94.asm b/src/engine/setup94.asm
index cdbde75..2f04e98 100644
--- a/src/engine/setup94.asm
+++ b/src/engine/setup94.asm
@@ -758,18 +758,7 @@ PeriodOver_sp						;reset the clock, song $79, ticker scores, playoff stats at t
 									;(AddPOStats), Intermission, then StartPer or GameOver. Also jumped to
 									;from StartGame
 	jsr	(ResetClock).w				;period clock back to the start
-	move.w	d0,-(sp)
-	move.w	(Vcount).w,d0			;wait for the next vblank
-.loop								;loop
-	cmp.w	(Vcount).w,d0
-	beq.s	.loop
-	jsr	(p_turnoff).l				;turn off the sound
-	move.w	d0,-(sp)
-	move.w	(Vcount).w,d0			;wait for the next vblank
-.loop2								;loop
-	cmp.w	(Vcount).w,d0
-	beq.s	.loop2
-	move.w	(sp)+,d0
+									;Sega CD: no vblank waits and no p_turnoff here
 	move.w	#SngEOP,-(sp)			;end of period song
 	bsr.w	song
 	bsr.w	UpdateScores			;update the ticker scores
```

## Build

```
npm run build -- --mods segacd-periodend
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `segacd` in the menu.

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
| `src/engine/setup94.asm` | `PeriodOver_sp` |

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): -32 bytes in the first MB, 0 after it, 0 of high data; +2.4 raster lines a game loop; missed frames [6.8, 6.6, 6.3] % against the stock game's [6.7, 6.7, 5.7] %.
