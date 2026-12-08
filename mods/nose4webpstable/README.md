# Penalty shot table fix (`nose4webpstable`)

A penalty shot is named and recorded for the foul that caused it. The cartridge's table sits one entry early, so charging gets slashing's penalty shot, slashing roughing's and so on. Which fouls give a penalty shot does not change. In place, no ROM space.

Credits: Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webpstable`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

The whole change (`src.patch`):

```diff
diff --git a/src/tables94.asm b/src/tables94.asm
index 56d0e44..53abbce 100644
--- a/src/tables94.asm
+++ b/src/tables94.asm
@@ -277,9 +277,12 @@ PenDataInst	dc.w	$2802			;ttmm: slow down $28, 2 minutes
 	dc.w	$0004,$0d01,$0e01,$0d01,$0e01,$0d01,$0e01,$0d01,$0e01,-$0101
 
 PenShotPenalties					;the penalty shot penalty number for penalty number d0 (word offset), -1
-									;none. Used by PenShotChk
-	dc.w	-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,$38,$3C
-	dc.w	$36,$3A,$2E,$30,$34,-1,-1,-1,-1,-1,-1,-1
+									;none. Used by PenShotChk. nose4webpstable: each foul's own penalty shot (the
+									;cartridge's entries sit one word early)
+	dc.w	-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1	;$00-$14
+	dc.w	PenChargingPS,PenSlashingPS,PenRoughingPS,PenCrossChkPS	;$16-$1C
+	dc.w	PenHookingPS,PenTrippingPS,PenInterferencePS,-1	;$1E-$24 (holding: none)
+	dc.w	-1,-1,-1,-1,-1					;$26-$2E
 
 bfasciicon							;equates to find each char definition for bigfont.map.. Indexed by ascii -
 									;$20 in PrintBigChar (called from printbig)
```

## Build

```
npm run build -- --mods nose4webpstable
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
| `src/tables94.asm` | `PenShotPenalties` |

## Cost

Measured 2026-12-08 at `99af593` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 0 bytes in the first MB, 16 after it, 0 of high data; +0.0 raster lines a game loop; missed frames [7.2, 6.6, 5.7] % against the stock game's [7.2, 6.6, 5.7] %.
