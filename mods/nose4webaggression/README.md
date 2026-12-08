# Aggression bug fix (`nose4webaggression`)

Penalties rise with the Aggression rating, 6 taking the most and 0 the fewest. The cartridge keeps only the low 4 bits of the working value, so it wraps round and some low ratings take the most penalties. Clamped to 0-$1E and halved instead (0-15). In place, no ROM space.

Credits: Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webaggression`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/collide94.asm b/src/engine/collide94.asm
index 95bf474..2d82123 100644
--- a/src/engine/collide94.asm
+++ b/src/engine/collide94.asm
@@ -2991,8 +2991,9 @@ setplayer							;bring player onto the ice and set his attributes. d3 = offset o
 	andi.b	#$F,d3
 	move.w	#$F,(TempWord2).w
 	jsr	(AttributeCalc).l
-	move.b	d3,aggress(a3)			;Agr gets no bonus
-	andi.b	#$F,aggress(a3)			;mask Agr byte with F, so max is 15 decimal
+	bsr.w	ClampNibble				;nose4webaggression: clamp to 0-$1E and halve, so Agr rises with
+	lsr.b	#1,d3					;the rating instead of wrapping round at 16 (was move.b / andi.b #$F)
+	move.b	d3,aggress(a3)
 	rts
 ClampNibble							;Clamp byte d3 to 0-$1E (93 clamped to 0-15). Called by setplayer
 	tst.b	d3						;test if d3 is zero or higher
```

## Build

```
npm run build -- --mods nose4webaggression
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

Measured 2026-12-08 at `99af593` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 0 bytes in the first MB, 20 after it, 0 of high data; +4.6 raster lines a game loop; missed frames [6.6, 8.3, 6.1] % against the stock game's [7.2, 6.6, 5.7] %.
