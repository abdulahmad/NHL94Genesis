# Short-handed lineup fix (`nose4webshorthanded`)

A team always keeps at least three skaters, however many of its players go to the box. When no player on the ice was free for a change, setpersonel's search ran on through memory (its count wrapped) and put the player on a random object, and a penalty ending with six already on the ice searched past the team. Both searches now stop where they should.

Credits: Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webshorthanded`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/collide94.asm b/src/engine/collide94.asm
index 95bf474..a2a49f7 100644
--- a/src/engine/collide94.asm
+++ b/src/engine/collide94.asm
@@ -2558,15 +2558,16 @@ setpersonel							;set personnel on team a2 from its registers (SetPlList), keep
 	moveq	#5,d3
 	movea.w	tmsort(a2),a3
 	suba.w	#SCstruct,a3
-.4									;first one without a position wins; the player goes there
-	adda.w	#SCstruct,a3			;next sort obj
+.4									;nose4webshorthanded: the first sort obj with no requested player and a
+	adda.w	#SCstruct,a3			;position wins; the count can no longer wrap
 	tst.b	newpnum(a3)
-	dbmi	d3,.4					;find a sort obj with no requested player
-	bpl.w	.0
+	bpl.s	.n4wnext
 	movea.w	a3,a0
-.0									;free slot found
-	tst.w	position(a3)			;does this obj have a position yet?
-	dbpl	d3,.4					;keep looking while that obj has no position
+	tst.w	position(a3)
+	bpl.s	.n4wfound
+.n4wnext
+	dbf	d3,.4
+.n4wfound
 	move.b	plpos(a4,d4.w),newpos(a0)
 	move.b	d5,newpnum(a0)
 	clr.b	0(a4,d4.w)
diff --git a/src/engine/penalty94.asm b/src/engine/penalty94.asm
index 842569f..12e6019 100644
--- a/src/engine/penalty94.asm
+++ b/src/engine/penalty94.asm
@@ -865,6 +865,8 @@ chkatop								;attack time of possession stat update. Called once a second from
 releasepl							;player's penalty time is up so let him out (if appropriate). a2 = team,
 									;d0 = player*2. Called from updatepentime_ut
 	movem.l	d0-d3/a0-a3,-(sp)
+	cmpi.w	#6,tmap(a2)			;nose4webshorthanded: six on the ice already? then no one is let out
+	bge.w	.n4wfull
 	movea.w	tmsort(a2),a3			;tmsort
 	suba.w	#SCstruct,a3
 .0									;loop
@@ -887,6 +889,7 @@ releasepl							;player's penalty time is up so let him out (if appropriate). a2
 	bsr.w	Setplass				;initial assignment
 	bsr.w	setplayer				;bring him onto the ice
 	bset	#pf2unav,pflags2(a3)	;pflags2 bit 2
+.n4wfull
 	movem.l	(sp)+,d0-d3/a0-a3
 	rts
 GetLowestPen						;a2 = shorthanded team, a3 = team on the power play. Return d0 = power
```

## Build

```
npm run build -- --mods nose4webshorthanded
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
| `src.patch` | its 3 hooks into the stock code (below) |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/collide94.asm` | `setpersonel` |
| `src/engine/penalty94.asm` | `releasepl` (2 hunks) |

## Cost

Measured 2026-12-08 at `99af593` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 6 bytes in the first MB, 20 after it, 0 of high data; +0.6 raster lines a game loop; missed frames [7.0, 6.6, 5.8] % against the stock game's [7.2, 6.6, 5.7] %.
