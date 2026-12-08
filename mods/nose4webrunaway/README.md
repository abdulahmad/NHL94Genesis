# Runaway speed fix (`nose4webrunaway`)

A skater no longer shoots off at up to twice top speed. The glide flag (pfdoff) that lets a pass receiver or a falling player slide is left on in three ways: a pad player taking over a pass receiver, getting up from a fall, and a one-timer that misses. Each now clears it. 22 bytes after the first MB.

**Not recommended**: never ticked by its parent; pick it by name.

Credits: Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webrunaway`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

From `src/n4w/runaway94.asm`:

```text
nose4webrunaway: the runaway speed fix (mods/nose4webrunaway). Our own code.
pfdoff (pflags bit 0) makes a skater slow by 1/512 of his speed a frame instead of 1/64. These clear it where the
cartridge forgets to: at the end of a fall, and when a one-timer ends (hit or miss).
```

The whole change (`src.patch`):

```diff
diff --git a/src/engine/logic94.asm b/src/engine/logic94.asm
index a3249c5..fb5c9b8 100644
--- a/src/engine/logic94.asm
+++ b/src/engine/logic94.asm
@@ -397,7 +397,7 @@ updateanim							;frame switch control on struct a3
 	clr.w	SPAnum(a3)
 	bclr	#pfalock,pflags(a3)
 	bclr	#pf2aip,pflags2(a3)		;clear animation in progress
-	bclr	#pf3fall,pflags3(a3)	;clear fall down flag
+	jsr	(N4WFallEnd).l			;nose4webrunaway: clear the fall flag, and pfdoff when a fall ends
 	btst	#0,d1					;check if anim attribute loops
 	bne.w	.1
 	clr.w	SPA(a3)
@@ -5050,7 +5050,7 @@ asspassrec							;assignment for catching a pass (apassrec)
 	btst	#gmclock,(gmode).w		;gmclock - check if clock running
 	bne.w	donothing				;exit if clock stopped
 	btst	#pfjoycon,pflags(a3)	;pfjoycon - joystick controlled?
-	bne.w	assexit					;exit if controlled
+	bne.w	.exit					;nose4webrunaway: via the exit that clears pfdoff (was bne.w assexit)
 	bclr	#pfna,pflags(a3)		;#pfna - clear new assignment
 	beq.w	.nna
 	bset	#pfdoff,pflags(a3)		;#pfdoff - set decceleration off
diff --git a/src/helpers94.asm b/src/helpers94.asm
index d6752da..d14e4e0 100644
--- a/src/helpers94.asm
+++ b/src/helpers94.asm
@@ -55,7 +55,7 @@ EndOneTimer							;End a one-timer for a3: bits cleared, onetimerplayer = -1, Se
 									;SPAglide, then assexit (goalie) or Setplass. Called from assonetimer and
 									;checkgoal (.setass)
 	movem.l	d0/a0,-(sp)
-	bclr	#pf3onetimer,pflags3(a3)
+	jsr	(N4WEndOneTimer).l		;nose4webrunaway: clear pf3onetimer and pfdoff
 	bclr	#pfalock,pflags(a3)		;clear the a lock
 	bclr	#pf2aip,pflags2(a3)		;clear the AI flag
 	clr.w	(onetimerflags).w		;clear the one-timer flags
```

## Build

```
npm run build -- --mods nose4webrunaway
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `nose4web` in the menu.
- Its code goes after the 1 MB fill: `n4w/runaway94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 3 hooks into the stock code (below) |
| `src/n4w/runaway94.asm` | nose4webrunaway: the runaway speed fix (mods/nose4webrunaway). |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/logic94.asm` | `updateanim` |
| `src/engine/logic94.asm` | `asspassrec` |
| `src/helpers94.asm` | `EndOneTimer` |

## Cost

Measured 2026-12-08 at `99af593` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 0 bytes in the first MB, 46 after it, 0 of high data; +4.6 raster lines a game loop; missed frames [7.2, 6.2, 6.8] % against the stock game's [7.2, 6.6, 5.7] %.
