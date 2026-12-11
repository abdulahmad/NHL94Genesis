# Settings bug fix (`segacd-settings-fix`)

A playoff or season game's start clears the shot chart with ClearShotData, which on the cartridge clears 228 words instead of its own 114, running on into the temporary password bits (tpassbits) and the FM driver's channel tables. This clears only its own buffer, as the Sega CD does. No ROM space.

## How it works

The Sega CD's code for this, as `docs/segacd_differences.md` gives it (with the code in both builds), in place of the cartridge's. The whole change is below.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/hockey94.asm b/src/engine/hockey94.asm
index 61009d2..59f694f 100644
--- a/src/engine/hockey94.asm
+++ b/src/engine/hockey94.asm
@@ -73,7 +73,7 @@ StartGame							;reset game state for a new game, then start the first period
 	jmp	PeriodOver_sp				;on to period start
 
 ClearShotData						;Clear $E4 words of outputbuffer
-	move.w	#$E3,d0
+	move.w	#$71,d0				;Sega CD: $72 words, the buffer only (not $E4 into the FM driver's tables)
 	movea.w	#(outputbuffer-M68K_RAM),a0	;shot data buffer
 .0	clr.w	(a0)+					;clear one word
 	dbf	d0,.0
```

## Build

```
npm run build -- --mods segacd-settings-fix
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `segacd` in the menu.
- Brought in by: `segacd`.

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
| `src/engine/hockey94.asm` | `ClearShotData` |

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 0 bytes in the first MB, 0 after it, 0 of high data; +0.0 raster lines a game loop; missed frames [6.7, 6.7, 5.7] % against the stock game's [6.7, 6.7, 5.7] %.
