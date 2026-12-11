# Rocket pass fix (`nose4webrocketpass`)

Passes travel at their proper speed. The cartridge works out the time to the receiver in whole eighths of a second, cut down, and then sends the puck fast enough to arrive in that time: a pass due in 1.9 eighths was sent at nearly twice its speed (the rocket pass). The time is now worked out in 1/64 s.

Credits: Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webrocketpass`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

From `src/n4w/pass94.asm`:

```text
nose4webrocketpass: the pass time in 1/64 s (mods/nose4webrocketpass). Our own code.
passtoa0 works out when the puck meets the receiver in whole 1/8 s and then sends the puck at the speed that
covers the distance in that time; cutting a time of 1.9 eighths down to 1 sends the puck at nearly twice its speed.
This works the time out in 1/64 s, the same way, and passtoa0 uses it in 1/64 s.
In: d0 = square root of the discriminant, d4 = j, d5 = k. Out: d2 = time in 1/64 s (8 to 192: 1/8 s to 3 s,
the cartridge's limits), puckvz set from it as before. d1, d3, d5 changed.
```

The whole change (`src.patch`):

```diff
diff --git a/src/engine/logic94.asm b/src/engine/logic94.asm
index a3249c5..d3a125c 100644
--- a/src/engine/logic94.asm
+++ b/src/engine/logic94.asm
@@ -1590,49 +1590,24 @@ passtoa0							;pass puck to player a0
 	muls.w	d0,d0					;j^2
 	sub.l	d3,d0					;j^2 - ((k*a^2)/4)
 	bsr.w	Sroot					;square root of d0
-	moveq	#1,d3					;limit infinite loop
-	asr.w	#2,d5					;k divide by 4
-	bne.w	.0
-	moveq	#1,d5					;no div by zero
-.0									;k at least 1
-	move.w	d0,d2					;d2 = (sqrt(disc) - j) / k = intercept time; dbpl retries with the other
-									;root (d0 negated)
-	neg.w	d0
-	sub.w	d4,d2
-	ext.l	d2
-	divs.w	d5,d2
-	dbpl	d3,.0
-	bne.w	.1
-	addq.w	#1,d2					;can't be zero
-.1									;time to the target, at least 1
-	cmp.w	#$18,d2					;limit to 3 sec.
-	bls.w	.2
-	moveq	#$18,d2					;d2 = time in 1/8 sec to intersection
-.2									;time clamped
-	move.b	d2,(puckvz).w
-	cmp.w	#$C,d2
-	blt.w	.3
-	move.b	#$C,(puckvz).w
-.3									;puckvz clamped
-	move.w	d2,d0					;d2 = time (1/8 s): receiver temp1(a0) = d2*8-10
-									;(temp1), puck lockout = that - 6
-	asl.w	#3,d0
+	jsr	(N4WPassTime).l			;nose4webrocketpass: d2 = time in 1/64 s, puckvz set
+	move.w	d2,d0					;receiver temp1(a0) = time - 10, puck lockout = that - 6
 	subi.w	#$A,d0					;only subtract #6 in NHL Hockey
 	move.b	d0,temp1(a0)			;$40 = temp1
 	subq.w	#6,d0					;sub. #10 in NHL Hockey
 	move.b	d0,(puckx_nopuck).w
 	movem.w	(sp)+,d0-d1
 	muls.w	d2,d0
-	asr.l	#1,d0
+	asr.l	#4,d0					;nose4webrocketpass: time in 1/64 s
 	add.w	(sp)+,d0				;x distance
 	move.w	(puckx).w,temp3(a0)		;receiver target x/y
 	add.w	d0,temp3(a0)			;$44 = temp3
 	muls.w	d2,d1
-	asr.l	#1,d1
+	asr.l	#4,d1					;nose4webrocketpass
 	add.w	(sp)+,d1				;y distance
 	move.w	(pucky).w,temp4(a0)
 	add.w	d1,temp4(a0)			;$46 = temp4
-	mulu.w	#$78,d2					;$78 = 60*2
+	mulu.w	#$F,d2					;nose4webrocketpass: 60*2/8 for 1/64 s
 	swap	d0
 	divs.w	d2,d0
 	move.w	d0,(puckvx).w
```

## Build

```
npm run build -- --mods nose4webrocketpass
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `nose4web` in the menu.
- Brought in by: `nose4web`.
- Its code goes after the 1 MB fill: `n4w/pass94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 1 hook into the stock code (below) |
| `src/n4w/pass94.asm` | nose4webrocketpass: the pass time in 1/64 s (mods/nose4webrocketpass). |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/logic94.asm` | `passtoa0` |

## Cost

Measured 2026-12-08 at `99af593` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): -54 bytes in the first MB, 94 after it, 0 of high data; -3.2 raster lines a game loop; missed frames [6.4, 6.7, 5.9] % against the stock game's [7.2, 6.6, 5.7] %.
