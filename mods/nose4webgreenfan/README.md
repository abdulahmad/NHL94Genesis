# The fan in green (`nose4webgreenfan`)

The fan in green in the crowd beside the rink gets his arm and leg back: two cells of the cartridge's picture show parts of other fans. Art only, from your ROM at build time; no code, no ROM space.

Credits: Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webgreenfan`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

From `greenfan.js`:

```text
nose4webgreenfan prebuild: the fan in green in the crowd beside the rink (the side-on rink picture, IceRinkHor)
gets his arm and leg back. Two cells of the picture's map (column 2, rows 13 and 14) point at tiles of other
fans; the cells take his own tiles from the picture (palette line 1). Reads Extracted/NHL94/Graphics/IceRinkHor.map.jim
(from your ROM) and writes IceRinkHormod.map.jim beside it, which this mod's src.patch includes in its place.
Our own code.
```

The whole change (`src.patch`):

```diff
diff --git a/src/graphics94.asm b/src/graphics94.asm
index 66adabf..61ec357 100644
--- a/src/graphics94.asm
+++ b/src/graphics94.asm
@@ -127,7 +127,7 @@ ReplayMap							;the replay map ShowReplayBanner shows at 0,0 (16 x 11)
 	even
 ;ReplayMap+8: the tiles (ReplayMode)
 IceRinkHorMap						;SetHor
-	incbin	..\Extracted\NHL94\Graphics\IceRinkHor.map.jim
+	incbin	..\Extracted\NHL94\Graphics\IceRinkHormod.map.jim	;nose4webgreenfan
 	even
 IceRinkHorTiles	equ	IceRinkHorMap+8	;the tiles (SetHor)
 PrintFont2Map						;the second print font (print, printsmall)
```

## Build

```
npm run build -- --mods nose4webgreenfan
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
| `greenfan.js` | run by the build before assembling (mod.json "prebuild") |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/graphics94.asm` | `ReplayMap` |
