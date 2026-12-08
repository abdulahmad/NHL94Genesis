# Sega CD penalty-shot box (`segacd-psbox`)

While the PENALTY SHOT (or shootout) box is up, A is ignored and a d-pad press only shortens the box, as on the Sega CD; the cartridge passes the pad on to the player. A few bytes.

## How it works

The Sega CD's code for this, as `docs/segacd_differences.md` gives it (with the code in both builds), in place of the cartridge's. The whole change is below.

From `src/cdmods/psbox94.asm`:

```text
mods/segacd-psbox: doinput's penalty-shot box check as the Sega CD has it (src/segacd/hockey/logic94cd.asm,
doinput .5). Called from doinput with the pad in d0 (directions), d1 (new buttons), d2 (changed), d3 (held).
```

The whole change (`src.patch`):

```diff
diff --git a/src/engine/logic94.asm b/src/engine/logic94.asm
index a3249c5..7b40667 100644
--- a/src/engine/logic94.asm
+++ b/src/engine/logic94.asm
@@ -541,11 +541,7 @@ doinput								;process controller input: d0 = dpad, d1 = new buttons, d2 = chan
 .4									;timer set: drop the B change bit
 	bclr	#4,d2
 .5									;A+B+C cases done; in goalie mode shorten the message timer
-	btst	#7,(gmode2).w
-	beq.w	.6
-	cmp.b	#8,d0
-	beq.w	.6
-	jsr	(ShortenMsgTimer).l
+	jsr	(CdPenaltyShotBox).l	;Sega CD: the pad does nothing during the box (mods/segacd-psbox)
 .6									;keep the pad
 	move.w	d0,(TempWord1).w
 	andi.w	#$F,(TempWord1).w
```

## Build

```
npm run build -- --mods segacd-psbox
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `segacd` in the menu.
- Brought in by: `segacd`.
- Its code goes after the 1 MB fill: `cdmods/psbox94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 1 hook into the stock code (below) |
| `src/cdmods/psbox94.asm` | mods/segacd-psbox: doinput's penalty-shot box check as the Sega CD has it (src/segacd/hockey/logic94cd.asm, doinput .5). |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/logic94.asm` | `doinput` |

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): -18 bytes in the first MB, 46 after it, 0 of high data; -1.8 raster lines a game loop; missed frames [6.5, 6.2, 8.1] % against the stock game's [6.7, 6.7, 5.7] %.
