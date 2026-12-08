# Sega CD skating (`segacd-skating`)

playeracc adds the crowd meter boost twice, as the Sega CD does (+4, not +2): every skater and goalie accelerates a little faster (about 2-6%). No ROM space.

## How it works

The Sega CD's code for this, as `docs/segacd_differences.md` gives it (with the code in both builds), in place of the cartridge's. The whole change is below.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/logic94.asm b/src/engine/logic94.asm
index a3249c5..2740049 100644
--- a/src/engine/logic94.asm
+++ b/src/engine/logic94.asm
@@ -7515,7 +7515,7 @@ playeracc							;d2 = direction of acc
 	btst	#6,(sflags7).w			;check flag for crowd meter record
 	beq.w	.incaglg				;branch if not set
 .incagl								;crowd meter boost
-	addq.b	#2,d2					;add 2 to d2 (crowd meter boost)
+	addq.b	#4,d2					;Sega CD: the boost twice (addi.b #2 two times), +4
 .incaglg							;agility clamped
 	tst.w	position(a3)			;test for goalie
 	bne.w	.noy2
```

## Build

```
npm run build -- --mods segacd-skating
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
| `src/engine/logic94.asm` | `playeracc` |

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 0 bytes in the first MB, 0 after it, 0 of high data; +4.3 raster lines a game loop; missed frames [6.2, 6.1, 6.8] % against the stock game's [6.7, 6.7, 5.7] %.
