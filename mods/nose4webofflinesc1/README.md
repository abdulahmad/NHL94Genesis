# Line changes Off: Sc1 (`nose4webofflinesc1`)

With line changes Off (or Auto), the teams play their Sc1 line all game, not the NLC (no line change) line. Six bytes more code.

Credits: An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webofflinesc1`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

The whole change (`src.patch`):

```diff
diff --git a/src/engine/setup94.asm b/src/engine/setup94.asm
index cdbde75..a6c1999 100644
--- a/src/engine/setup94.asm
+++ b/src/engine/setup94.asm
@@ -697,9 +697,9 @@ CopyTeamLines						;'Set Original lines' (line editor exit menu): copy the team
 	movea.l	tmdata(a2),a0
 	adda.w	LineSets(a0),a0
 	lea	tmlines(a2),a1
-	move.l	(a0)+,(a1)+				;line 1: the no-line-change line
-	move.l	(a0)+,(a1)+
-	addq.w	#8,a0					;skip line 2 (Sc1)
+	move.l	8(a0),(a1)+			;nose4webofflinesc1: Sc1 (line 2) in line 1's place
+	move.l	12(a0),(a1)+
+	lea	16(a0),a0				;lines 3-8 next
 	move.w	#$B,d0					;lines 3-8
 .loop								;copy the line data
 	move.l	(a0)+,(a1)+
```

## Build

```
npm run build -- --mods nose4webofflinesc1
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
| `src/engine/setup94.asm` | `CopyTeamLines` |
