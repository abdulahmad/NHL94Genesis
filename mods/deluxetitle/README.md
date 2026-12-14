# NHL 94 Deluxe Edition title (`deluxetitle`)

The title screen becomes NHL 94 Deluxe Edition. With the cartridge's rosters (or any 1993-94 league) it shows a 1993-94 picture with the classic NHL shield and NHLPA logo; with a current league it shows today's picture with the current NHL shield and NHLPA logo. The logos and the NHL 94 Deluxe Edition lock-up slide in with their shadows the way the cartridge brings in its shield, NHLPA logo and title, then this ROM's credits roll under the picture: the copyright page, the Deluxe Edition's people, who made each included mod, High Score Productions and Mark Lesser, EA's own pages and, with Sega CD mods, the disc's new names (deluxeTitle.js writes deluxe/deluxecredits94.asm from tools/credits.js and mods/credits.json). The finished screen is the art pixel for pixel. On in both Recommended presets.

## How it works

The stock title's own layout (`src/front/title94.asm`, H32, 256 x 224):

- **Photo**: the window plane, rows 0-22 (low priority), and plane B rows 23-27 under the credits.
- **Logos and their shadows**: plane B rows 0-22, high priority, so they sit over the window. The line scroll table brings them in: after $50 frames, lines 0 to the split (the top logos) move 20 pixels a frame from the left, starting at -640 - (line + 1) / 2, and lines below them down to 182 (the lock-up and its shadow) move 20 a frame from the right, starting at 256 + 4 a line. Each line stops at 0. The stock table stops at line 177 and splits at line 80; here the split comes from the art and the lines go down to 182, so the lock-up's shadow comes in with it.
- **Credits**: plane A, as on the cartridge, in white with a black shadow. They use the small font's two colours, remapped to palette line 1's colours 13 and 1, because the cartridge's black text can't be read over the darker pictures.
- **Palettes**: the 4 palettes are shared by both planes, one per 8 x 8 tile of each plane. Colour 0 is the backdrop. A logo pixel of the backdrop colour either takes a slot of its own or, when the photo under it is that colour too, is left out. For the current art, 17 logo pixels are left out, so they show the backdrop through the moving logo for the second it slides.

`src.patch` makes `TitleScreen` jump to `DeluxeTitleScreen`. With `segacd-screens`, its `CdTitleScreen` runs this title in place of the disc's title page, keeping the High Score Productions and license pages.

## The art

The art is in `art/` here (Abdul 2026-12-14: it is part of the mod), made from Abdul's master PSD and his final 256 x 224 titles. The prebuild (`deluxeTitle.js`) reads it from `DELUXE_TITLE_DIR` or a `deluxe-title/` folder in the repo folder (gitignored) or beside it when one is there, else from `art/`. Each era (`1993-94/`, `current/`) has:

- `photo.png`: 256 x 224, the picture under the logos, Genesis colour levels.
- `logo.png`: 256 x 224 RGBA, the logos and shadows (alpha 255).
- `title.json`: `split` (the last line that slides from the left), plus, when the greedy packing finds no palettes, `backdrop` and `palettes` (4 lists of [r,g,b], the first with black and white) worked out ahead.

It writes `Extracted/Deluxe/` (the tiles in EA's own packing, plane B's name table packed the same way, and the window's, which that packing does not shrink, as it is: all three unpacked or DMAd by the game's DecompressGraphics) and `modsrc/deluxe/deluxedata94.asm`. The tiles take VRAM from tile 0 up to $A000, less the 94 tiles of the small font.

## Settings

- `DELUXE_ERA`: Auto (the league's era: current with a current league built in with the expansion mod, else 1993-94), `1993-94` or `current`.

## Build

```
npm run build -- --mods deluxetitle
DELUXE_ERA=current npm run build -- --mods deluxetitle
```

About 25 KB of data and 0.5 KB of code; the stock title's 4 pictures are dropped. The data is `includeBoot`: the title is shown only at power-on (Opening, from Begin), before any SSF2 window is paged, so it goes after the PC sprites pool and its tables and never takes their room below `$300000`.

The `native-*` pictures in `art/` are the native port's layers of the same title (the port reads them from a `deluxe-title/` folder beside the program).
