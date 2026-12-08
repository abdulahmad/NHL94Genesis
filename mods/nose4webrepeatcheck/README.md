# Repeated checks fix (`nose4webrepeatcheck`)

A player can knock down the same opponent again once he is back up. The cartridge ignores a checker on the player he last hit until some other pair's check lands, however long that takes. Now only while the man hit is still recovering. 8 bytes in place.

Credits: Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webrepeatcheck`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/collide94.asm b/src/engine/collide94.asm
index 95bf474..4ab1cd1 100644
--- a/src/engine/collide94.asm
+++ b/src/engine/collide94.asm
@@ -662,6 +662,8 @@ FallDown							;player a2 falls down, player a3 is the hitting player. Skips a2
 	bne.w	.cont					;branch if not the same
 	cmpa.l	(PlayerChking).w,a3		;compares a3 to previous player checking
 	bne.w	.cont					;branch if not the same
+	tst.w	nopuck(a2)				;nose4webrepeatcheck: the same pair is ignored only while the man
+	beq.w	.cont					;hit is still down or wobbling (nopuck / nopuckb counting)
 	rts								;exit if both players are the same as last Fall Down attempt
 .cont								;a2 <> PlayerChked or a3 <> PlayerChking
 	move.l	a2,(PlayerChked).w
```

## Build

```
npm run build -- --mods nose4webrepeatcheck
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
| `src/engine/collide94.asm` | `FallDown` |

## Cost

Measured 2026-12-08 at `99af593` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 8 bytes in the first MB, 20 after it, 0 of high data; +0.2 raster lines a game loop; missed frames [7.0, 6.9, 5.7] % against the stock game's [7.2, 6.6, 5.7] %.
