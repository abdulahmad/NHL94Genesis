# Real-time clock (`nose4webrealtime`)

The game clock, the penalty clocks and the shootout clock count true seconds (60 frames a second), not the cartridge's 2.5 times as fast: a 20-minute period takes 20 minutes. Numbers only, in place.

Credits: An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), from the NHL94 forums; our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webrealtime`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/penalty94.asm b/src/engine/penalty94.asm
index 842569f..0932c30 100644
--- a/src/engine/penalty94.asm
+++ b/src/engine/penalty94.asm
@@ -771,7 +771,7 @@ updatepentime						;update the time remaining on all penalized players, once a s
 	bne.w	rtss2
 	sub.w	d7,(Penaltytimer).w
 	bpl.w	rtss2
-	addi.w	#jps,(Penaltytimer).w	;jps
+	addi.w	#60,(Penaltytimer).w	;nose4webrealtime: 60 a second (was #jps, 24)
 	bset	#sf3icetime,(sflags3).w	;one second tick
 	bsr.w	chkatop					;attack time stat
 	jsr	(updatePPTeamTime).l
diff --git a/src/engine/video94.asm b/src/engine/video94.asm
index dfad2b7..7149ace 100644
--- a/src/engine/video94.asm
+++ b/src/engine/video94.asm
@@ -28,7 +28,7 @@ VBlank								;Main vblank code for game play (VBint target, set by setupice and
 	bne.w	.soclock
 	tst.w	(gameclock).w
 	beq.w	.c
-	subi.w	#jiffy,(gameclock+2).w	;jiffy. gameclock+2 = gameclock+2
+	subi.w	#$444,(gameclock+2).w	;nose4webrealtime: 1/60 s a frame (was #jiffy, 1/24 s)
 	bcc.w	.c
 	bset	#dfclock,(disflags).w	;dfclock
 	subq.w	#1,(gameclock).w
@@ -46,7 +46,7 @@ VBlank								;Main vblank code for game play (VBint target, set by setupice and
 .soclock							;bit 1 of gmode2 set
 	tst.w	(shootoutclock).w
 	beq.s	.c
-	subi.w	#$AAA,(shootoutjiffy).w
+	subi.w	#$444,(shootoutjiffy).w	;nose4webrealtime: 1/60 s a frame (was #$AAA)
 	bcc.s	.c
 	bset	#dfclock,(disflags).w
 	btst	#7,(gmode2).w
```

## Build

```
npm run build -- --mods nose4webrealtime
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `nose4web` in the menu.
- Not recommended: `nose4web` does not tick it.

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
| `src/engine/penalty94.asm` | `updatepentime` |
| `src/engine/video94.asm` | `VBlank` (2 hunks) |
