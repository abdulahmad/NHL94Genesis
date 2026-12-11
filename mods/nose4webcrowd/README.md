# Crowd bonus fix (`nose4webcrowd`)

When the crowd meter passes its record, skaters are meant to get +2 Agility and Speed while it lasts. A flag the cartridge always sets gave the bonus all game. It now comes only while the crowd is past its record (about 3/4 of play). With Sega CD skating its doubled bonus follows the meter too. In place: no ROM space.

Credits: Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webcrowd`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

The whole change (`src.patch`):

```diff
diff --git a/src/helpers94.asm b/src/helpers94.asm
index d6752da..fd9d2eb 100644
--- a/src/helpers94.asm
+++ b/src/helpers94.asm
@@ -4,7 +4,7 @@
 
 SetSflags8Bit1						;Always sets sflags8 bit 1 (the bclr is skipped).
 									;Called from updateplayers
-	bra.w	.set					;(the bclr below is always skipped)
+	;nose4webcrowd: the bclr below runs (was bra.w .set): the bonus follows the crowd meter
 	bclr	#1,(sflags8).w
 	bra.w	.ex
 .set								;set bit 1 of sflags8
```

## Build

```
npm run build -- --mods nose4webcrowd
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
| `src.patch` | its 1 hook into the stock code (below) |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/helpers94.asm` | `(top)` |
