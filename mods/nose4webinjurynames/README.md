# Injury penalty names (`nose4webinjurynames`)

A hit that injures a player is called Elbowing, Kneeing or Boarding, at random, not always Roughing. The same 2 minutes; the statistics show the name. A few bytes of code and three penalty texts.

Credits: An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webinjurynames`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

From `src/n4w/injnames94.asm`:

```text
nose4webinjurynames (mods/nose4webinjurynames): an injuring hit's penalty gets a name of its own. Our own code.
```

The whole change (`src.patch`):

```diff
diff --git a/src/engine/collide94.asm b/src/engine/collide94.asm
index 95bf474..e39fdf1 100644
--- a/src/engine/collide94.asm
+++ b/src/engine/collide94.asm
@@ -938,7 +938,7 @@ FallDown							;player a2 falls down, player a3 is the hitting player. Skips a2
 	beq.w	AddPenalty2
 	tst.w	(OptPen).w
 	beq.w	AddPenalty2
-	move.l	#$12,d0					;Pen Roughing
+	jsr	(N4WInjuryPen).l			;nose4webinjurynames: Elbowing, Kneeing or Boarding (was Roughing, $12)
 	bsr.w	AddPenalty2
 	bra.w	Stop4Pen
 .22									;fight or injury cases done: cheer for home hits, boo for away ones
diff --git a/src/tables94.asm b/src/tables94.asm
index 56d0e44..d447e20 100644
--- a/src/tables94.asm
+++ b/src/tables94.asm
@@ -166,6 +166,12 @@ PenCrossChkPS	equ	(*-Penaltylist)	;$3A penalty shot
 	dc.w	PenDatacrossps-Penaltylist
 PenSlashingPS	equ	(*-Penaltylist)	;$3C penalty shot
 	dc.w	PenDataslashps-Penaltylist
+PenElbowing	equ	(*-Penaltylist)	;$3E nose4webinjurynames: an injuring hit
+	dc.w	PenDataelbow-Penaltylist
+PenKneeing	equ	(*-Penaltylist)	;$40
+	dc.w	PenDataknee-Penaltylist
+PenBoarding	equ	(*-Penaltylist)	;$42
+	dc.w	PenDataboard-Penaltylist
 
 ;format
 ;	dc.w	$ttmm	;tt=slow dnw time in half secs,mm=penalty min.
@@ -228,6 +234,15 @@ PenDatatripps	dc.w	$04ff		;penalty shot form of PenDatatrip: slow down 4, minute
 									;time is served
 	String	'Tripping'
 	dc.w	$0004,$0401,$0501,$0401,$0501,$0401,$0501,$0401,$0501,-$0101
+PenDataelbow	dc.w	$0a02		;nose4webinjurynames: as PenDatarough2, its own name
+	String	'Elbowing'
+	dc.w	$0004,$0d01,$0e01,$0d01,$0e01,$0d01,$0e01,$0d01,$0e01,-$0101
+PenDataknee	dc.w	$0a02
+	String	'Kneeing'
+	dc.w	$0004,$0d01,$0e01,$0d01,$0e01,$0d01,$0e01,$0d01,$0e01,-$0101
+PenDataboard	dc.w	$0a02
+	String	'Boarding'
+	dc.w	$0004,$0d01,$0e01,$0d01,$0e01,$0d01,$0e01,$0d01,$0e01,-$0101
 PenDatarough2	dc.w	$0a02		;ttmm: slow down $0a, 2 minutes
 	String	'Roughing'
 	dc.w	$0004,$0d01,$0e01,$0d01,$0e01,$0d01,$0e01,$0d01,$0e01,-$0101
```

## Build

```
npm run build -- --mods nose4webinjurynames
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
| `src/n4w/injnames94.asm` | nose4webinjurynames (mods/nose4webinjurynames): an injuring hit's penalty gets a name of its own. Our own code. |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/collide94.asm` | `FallDown` |
| `src/tables94.asm` | `PenCrossChkPS`, `PenDatatripps` |
