# Weight bug and C-then-B fix (`nose4webweightfix`)

Every bodycheck is judged from 120, as the computer's are. The cartridge starts a pad player's check from 240 and works the knockdown in one byte, which wraps when the man checked is 2+ weight steps heavier (light players flatten heavy ones: the weight bug). Pressing C then B just before contact made a pad player count as the computer (120), a much stronger check (C-then-B). From 120 nothing wraps and both are gone. Pad checks land more often than on the cartridge. In place, no ROM space.

Credits: C-then-B found by smozoma; the all-from-120 fix by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webweightfix`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/collide94.asm b/src/engine/collide94.asm
index 95bf474..9d9f116 100644
--- a/src/engine/collide94.asm
+++ b/src/engine/collide94.asm
@@ -402,9 +402,9 @@ CCStart								;Player a3 is checking player a2. Holds (SPAHold, SPAhook) go to
 									;attribute math)
 	btst	#pfjoycon,pflags(a3)	;checks if player a3 is player controlled
 	beq.w	.CheckingCalc
-.PlayerControlled					;(entry point inside CCStart). Changes d0 from 120 to 240 changes d0 from
-									;120 to 240
-	asl.w	#1,d0
+.PlayerControlled					;(entry point inside CCStart). The cartridge doubles d0 to 240 here
+									;nose4webweightfix: every check from 120, so the byte sum below never wraps
+	nop								;(was asl.w #1,d0)
 .CheckingCalc						;(a label inside CCStart)
 	sub.b	weight(a3),d0			;subtract wgt of a3 player from d0. a3 is player checking.
 	add.b	weight(a2),d0			;add wgt of a2 player to d0
```

## Build

```
npm run build -- --mods nose4webweightfix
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
| `src/engine/collide94.asm` | `CCStart` |

## Cost

Measured 2026-12-08 at `99af593` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 0 bytes in the first MB, 18 after it, 0 of high data; +0.6 raster lines a game loop; missed frames [6.7, 7.1, 6.3] % against the stock game's [7.2, 6.6, 5.7] %.
