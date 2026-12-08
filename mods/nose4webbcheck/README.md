# B-checks with penalties off (`nose4webbcheck`)

With penalties off, a pad player's B-check (the sweep) trips as it does with penalties on. The cartridge's Penalties Off adds an extra roll that makes most of them do nothing. Nothing changes with penalties on. In place, no ROM space.

Credits: Found by CoachMac (NHL94 forums) and the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webbcheck`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/collide94.asm b/src/engine/collide94.asm
index 95bf474..71d83d7 100644
--- a/src/engine/collide94.asm
+++ b/src/engine/collide94.asm
@@ -596,7 +596,7 @@ Bcheck								;a2 = player that is B checking, a3 = player being checked. Entere
 	btst	#pf2fight,pflags2(a3)	;is player fighting?
 	bne.w	rtss2					;exit if fighting
 	tst.w	(OptPen).w
-	bne.w	.checkdir
+	bra.w	.checkdir				;nose4webbcheck: penalties off plays as penalties on (was bne)
 	btst	#pfjoycon,pflags(a2)	;check if player controlled
 	beq.w	.checkdir
 	move.w	#$20,d0					;20 hex starting value
```

## Build

```
npm run build -- --mods nose4webbcheck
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
| `src/engine/collide94.asm` | `Bcheck` |

## Cost

Measured 2026-12-08 at `99af593` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 0 bytes in the first MB, 16 after it, 0 of high data; +9.0 raster lines a game loop; missed frames [6.6, 6.6, 7.4] % against the stock game's [7.2, 6.6, 5.7] %.
