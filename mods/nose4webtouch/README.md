# NOSE4Web assist fixes: the touch list (`nose4webtouch`)

A part of the nose4web assist fixes: a2touchpuck's and onetimershot's touch lists go through one routine (N4WTouchList) that each assist fix switches a piece of. Alone it does what the cartridge does.

Credits: Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

Hidden: the touch list that credits the scorer and the assists, shared by the assist fixes (`nose4webassist`, `nose4webregainassist`, `nose4webonetimerassist`, which set `N4W_ASSIST2`, `N4W_REGAIN`, `N4W_ONETIMER`). With none of them set it does what the cartridge does. [docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webtouch`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

From `src/n4w/touch94.asm`:

```text
nose4webtouch: the touch list that credits the scorer and the assists, shared by the nose4web assist fixes
(mods/nose4webtouch). Our own code. With none of N4W_ASSIST2, N4W_REGAIN, N4W_ONETIMER set it does what the
cartridge does. d0 = the player's roster offset (word), a0 = his team's struct.
```

The whole change (`src.patch`):

```diff
diff --git a/src/engine/logic94.asm b/src/engine/logic94.asm
index a3249c5..0875f8b 100644
--- a/src/engine/logic94.asm
+++ b/src/engine/logic94.asm
@@ -6631,17 +6631,7 @@ a2touchpuck							;player a2 touches puck. Look for penalties/offsides/other jun
 	beq.w	.checklast				;branch if not
 	bset	#7,(sflags8).w			;set if one timer
 .checklast							;last touch
-	cmp.w	tmtouch1(a0),d0			;already the last touch?
-	beq.w	.same					;branch if equal
-	bclr	#tmflast,tmflags(a0)	;clear bit 3
-	bne.w	.st						;branch if not cleared before
-	move.w	tmtouch2(a0),tmtouch3(a0)	;first assist becomes second assist
-	move.w	tmtouch1(a0),tmtouch2(a0)	;last touch becomes first assist
-.st									;scorer and assists set
-	move.w	d0,tmtouch1(a0)			;this player is the last touch
-	cmp.w	tmtouch3(a0),d0			;also the second assist?
-	bne.w	.same					;branch if not
-	st	tmtouch3(a0)				;then clear the second assist
+	jsr	(N4WTouchList).l			;nose4webtouch: the touch list (the cartridge's, unless an assist fix is picked)
 .same								;assists updated: clear the shot flag, then offside and icing checks
 	bclr	#sf2shot,(sflags2).w	;clear shot taken
 	bsr.w	a2offsides
diff --git a/src/engine/onetimer94.asm b/src/engine/onetimer94.asm
index 3b2d017..1a8af5b 100644
--- a/src/engine/onetimer94.asm
+++ b/src/engine/onetimer94.asm
@@ -452,9 +452,7 @@ onetimershot						;Do the one-timer shot (doshot), credit the last two passers a
 .home								;team struct chosen
 	clr.w	d0
 	move.b	pnum(a3),d0				;player offset in roster
-	move.w	tmtouch2(a0),tmtouch3(a0)	;move assist 1 player to assist 2
-	move.w	tmtouch1(a0),tmtouch2(a0)	;move last player to touch puck to assist 1
-	move.w	d0,tmtouch1(a0)			;move d0 into player touching puck
+	jsr	(N4WOneTimerTouch).l		;nose4webtouch: the one-timer's touch list
 	bset	#7,(sflags8).w			;set bit 7
 	addi.w	#$96,(Crowdlevel).w		;add to Crowdlevel
 	addi.w	#$A,(CwdExciteLvl).w	;add to Excite Level
```

## Build

Hidden: not in the `npm run mods` menu. It comes with `nose4webassist`, `nose4webonetimerassist`, `nose4webregainassist`.

- Shown under `nose4web` in the menu.
- Its code goes after the 1 MB fill: `n4w/touch94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 2 hooks into the stock code (below) |
| `src/n4w/touch94.asm` | nose4webtouch: the touch list that credits the scorer and the assists, shared by the nose4web assist fixes (mods/nose4webtouch). |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/logic94.asm` | `a2touchpuck` |
| `src/engine/onetimer94.asm` | `onetimershot` |
