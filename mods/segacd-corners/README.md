# Sega CD corner bounces (`segacd-corners`)

checkcornercoll's corner radius squared is $42 as on the Sega CD (the cartridge's $1000): a body-checked player near the boards gets the corner bounce almost anywhere in a corner zone. No ROM space.

## How it works

The Sega CD's code for this, as `docs/segacd_differences.md` gives it (with the code in both builds), in place of the cartridge's. The whole change is below.

The whole change (`src.patch`):

```diff
diff --git a/src/front/crowd94.asm b/src/front/crowd94.asm
index 10b71b0..7194e96 100644
--- a/src/front/crowd94.asm
+++ b/src/front/crowd94.asm
@@ -146,7 +146,7 @@ checkcornercoll						;210 = blue line to the end of the rink, corner radius 64.
 	muls.w	d3,d3
 	muls.w	d2,d2
 	add.l	d2,d3					;dist from dot
-	cmp.l	#$1000,d3				;.radius^2 = $1000
+	cmp.l	#$42,d3					;Sega CD: $42 (radius about 8), not $1000
 	bls.w	.exit					;inside the radius: no corner hit
 	exg	d0,d3						;r = sqrt(dx^2 + dy^2)
 	jsr	(Sroot).l
```

## Build

```
npm run build -- --mods segacd-corners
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
| `src/front/crowd94.asm` | `checkcornercoll` |

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 0 bytes in the first MB, 0 after it, 0 of high data; +0.2 raster lines a game loop; missed frames [6.4, 7.1, 6.7] % against the stock game's [6.7, 6.7, 5.7] %.
