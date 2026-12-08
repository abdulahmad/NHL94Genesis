# Penalty shot fixes (`nose4webpenaltyshot`)

A penalty shot stopped by a whistle that is not its own (the puck over the glass, the net knocked off) is not taken all over again, and the puck can no longer float through the net and the boards (the ghost puck: a puck over the glass after the award whistle kept its no-collision mode). The stock code gets 12 bytes shorter.

Credits: Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webpenaltyshot`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/collide94.asm b/src/engine/collide94.asm
index 95bf474..885ddef 100644
--- a/src/engine/collide94.asm
+++ b/src/engine/collide94.asm
@@ -2670,6 +2670,7 @@ TryAddPlayerToList					;d0 = player number (1 based), d4 = PlList slot. Put d0 i
 SetupPenaltyShot					;Penalty shot set up for team a2 (called from puckpenshot): the shooter
 									;loop over the team: shooter plays center, goalie stays, others leave
 	movem.l	d0-d5/a0-a3,-(sp)
+	bclr	#pfnc,(SortCords+(puckscnum*SCstruct)+pflags).w	;nose4webpenaltyshot: the puck collides again (no ghost puck)
 	movea.w	tmsort(a2),a3
 	moveq	#5,d4
 .loop								;each sort object
diff --git a/src/engine/logic94.asm b/src/engine/logic94.asm
index a3249c5..e96b6c1 100644
--- a/src/engine/logic94.asm
+++ b/src/engine/logic94.asm
@@ -5153,11 +5153,8 @@ puckshootout						;puck logic for the shootout: on a new assignment clear the pa
 .countattempt						;count the attempt
 	addq.w	#1,tmPenShots(a2)
 	movea.l	(sp)+,a2
-.initflags							;attempt counted: clear the penalty shot state flags
-	bclr	#2,(BA_PS_flags).w
-	bclr	#4,(BA_PS_flags).w
-	bclr	#5,(BA_PS_flags).w
-	bclr	#6,(BA_PS_flags).w
+.initflags							;attempt counted: clear the penalty shot state flags. nose4webpenaltyshot:
+	andi.b	#%10000011,(BA_PS_flags).w	;bits 2-6, so bit 3 (pending) too: no retake after an outside whistle
 	bset	#1,(sflags6).w
 	btst	#gmpendel,(gmode).w
 	bne.w	Stop4Pen
```

## Build

```
npm run build -- --mods nose4webpenaltyshot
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
| `src.patch` | its 2 hooks into the stock code (below) |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/collide94.asm` | `SetupPenaltyShot` |
| `src/engine/logic94.asm` | `puckshootout` |

## Cost

Measured 2026-12-08 at `99af593` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): -12 bytes in the first MB, 20 after it, 0 of high data; +0.6 raster lines a game loop; missed frames [7.0, 6.6, 5.7] % against the stock game's [7.2, 6.6, 5.7] %.
