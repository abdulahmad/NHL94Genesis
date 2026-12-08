# Sega CD sound choices (`segacd-sounds`)

The disc's sound ids: the breakaway "ding" is SFXbeep2 (not SFXbeep1) in breakaway, asspuckc and assnearest, and a pass always plays SFXpass (not one of four by the puck's height). No ROM space. Not recommended (Abdul 2026-12-07: the disc's sound choices are inferior to the cartridge's); kept for completeness, off unless you pick it, and not ticked by the segacd mod.

**Not recommended**: never ticked by its parent; pick it by name.

## How it works

The Sega CD's code for this, as `docs/segacd_differences.md` gives it (with the code in both builds), in place of the cartridge's. The whole change is below.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/logic94.asm b/src/engine/logic94.asm
index a3249c5..b3e6068 100644
--- a/src/engine/logic94.asm
+++ b/src/engine/logic94.asm
@@ -1498,7 +1498,7 @@ dopass								;pass the puck in passdir, to the best teammate there if any
 	sub.b	(puckvz).w,d0
 	lsr.w	#2,d0
 	andi.w	#3,d0
-	addi.w	#$10,d0
+	move.w	#$10,d0				;Sega CD: always SFXpass (move, not addi)
 	move.w	d0,-(sp)				;#SFXpass
 	bsr.w	sfx
 	movem.l	(sp)+,d0-d5/a0-a1
@@ -3985,7 +3985,7 @@ breakaway							;puck carrier a3 on a breakaway: beep on a new assignment and ch
 	bset	#2,(sflags5).w
 	bclr	#pfna,pflags(a3)		;pfna - clear new assignment
 	beq.w	.nna					;jump if no new assignment
-	move.w	#SFXbeep1,-(sp)			;ding SFX
+	move.w	#SFXbeep2,-(sp)			;ding SFX (Sega CD: SFXbeep2)
 	jsr	(sfx).l
 	movem.l	a2,-(sp)				;push a2 on stack
 	movea.l	#tmstruct,a2			;move Home Team Struct into a2
@@ -4122,7 +4122,7 @@ asspuckc							;player a3 is puck handler
 	beq.w	.7
 	btst	#pf3break,pflags3(a3)
 	beq.w	.4
-	move.w	#SFXbeep1,-(sp)
+	move.w	#SFXbeep2,-(sp)			;Sega CD: SFXbeep2
 	jsr	(sfx).l
 .4									;breakaway crowd
 	btst	#pf3break,pflags3(a3)
@@ -4728,7 +4728,7 @@ assnearest							;this is a special assignment used for the player who is neares
 	beq.w	.nna
 	btst	#pf3break,pflags3(a3)	;check if breakaway
 	beq.w	.chkbreak2				;jump if not
-	move.w	#SFXbeep1,-(sp)			;ding SFX
+	move.w	#SFXbeep2,-(sp)			;ding SFX (Sega CD: SFXbeep2)
 	jsr	(sfx).l
 .chkbreak2							;breakaway crowd
 	btst	#pf3break,pflags3(a3)	;check if breakaway
```

## Build

```
npm run build -- --mods segacd-sounds
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `segacd` in the menu.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 4 hooks into the stock code (below) |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/logic94.asm` | `dopass` |
| `src/engine/logic94.asm` | `breakaway` |
| `src/engine/logic94.asm` | `asspuckc` |
| `src/engine/logic94.asm` | `assnearest` |
