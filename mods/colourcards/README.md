# Colour player photos (`colourcards`)

The player photos in colour (15 colours each), on the game setup screen, the matchups and the player cards, as the only set: each colour photo takes the place of its grey one in the ROM. The cartridge's 144 come from EA-NHL-Tools' NHL94-colored-faces (COLORED_FACES_DIR, or that folder beside this repo); a league's come from its art/photos/cart (the league's own grey photo where it has none). About 45 KB more than the grey ones for the cartridge's.

## One set of photos (2026-12-11)

The ROM holds one photo per player, never a grey one and a colour one (Abdul, 2026-12-11). The colour photo is a
"CCLR" record: `"CCLR"`, a 0 long, 15 Genesis colours, `$0024` and 36 tiles of 4 bit pixels 1-15 (1192 bytes; a grey
photo is 874). `CcUnpack` sees the `"CCLR"` 8 bytes before the picture it is given and unpacks it in colour; any other
picture is grey as before.

Packed (2026-12-12, Abdul "explore compression"): the build packs every colour photo into a "CCLZ" record
(`tools/photopack.js`): the same 40-byte head with `"CCLZ"`, then the 1,152 tile bytes read in screen order (48 rows of
24 bytes), LZ77 (deflate's length and distance codes) and two canonical Huffman codes (at most 15 bits) that every photo
shares: `photopack.json`, trained on the 2026-27 Current league's 699 photos, so a photo carries no table and the 68000
builds none. About 627 bytes a photo instead of 1,192 (Recommended current: 833 KB -> 447 KB). `CcInflate` reads it
straight into `picturebuf` (tables `modsrc/colour/photopack.inc`, written by colourCards.js; a 2.3 KB screen-to-tile map
saves the reorder), about a frame a photo with interrupts off (as the copy was). The build checks every photo decodes back
(photopack.js `decode`, the same steps in JavaScript); the 68000 reader was checked on all 699 league and 144 cartridge
photos in a 68000 emulator (NHL9XStudio lib/audio/m68k-cpu.js) against it. getLeague.js writes `league-photos-map.json`
(old offset -> packed offset a record) for relocLeague.js. Grey records stay as they are.

- The cartridge's rosters: `colourCards.js` writes each face as `Extracted/ColourCards/CardNNN.bin` and points the
  `CardNNN` incbin of the build's `modsrc/graphics94.asm` at it (src/ is untouched). The cards without a face stay grey.
- A league (expansion): the native port's `romleague --photos cart` writes each player that has
  `art/photos/cart/NAME.png` as a CCLR record and the rest grey, in `league-photos.bin`. getLeague.js lays it in pieces,
  as many as fit in the first MB's free room and the rest after the PC sprites pool (`includeLowGap`,
  `includeWindow`, docs/MODS.md: this mod's reader pages SSF2 windows 6 and 7 home while it reads), and
  relocLeague.js points the league's tables at them. `colourCards.js` does nothing then.

## How it works

The cartridge's 144 grey player photos in colour, 15 colours each. `UnpackPicture` (`CcUnpack`) puts a colour photo's
tiles (pixels 1-15) in `picturebuf` in place of the grey one's (5-12), and gives the caller the plain 6 x 6 map (a grey
picture's own map shares tiles, which would scramble a colour one). Each place that shows a photo gets the palette line
whose other colours are not on screen there: the game setup screen's featured player line 2 (`CcSetupBitmap`), the
matchups visitors line 1 and home line 2 (`CcMatchupPal`), the player card line 2 (`CcCardPal`). The photo data is an
`includeHigh` file, so it may sit past 2 MB: it is read with the ROM mapped (`$A130F1` = 0) and interrupts off.

From `src/colour/colourcards94.asm`:

```text
mods/colourcards: the player photos in colour, 15 colours each, in place of the grey ones (a "CCLR" record: README.md;
a league's may sit past 2 MB, so they are read with the ROM mapped through $A130F1 and interrupts off).
The three places the game shows a photo, and the palette line each colour photo gets (checked in an emulator
with every colour of every line made distinct: these lines' other colours are not on screen there):
- the game setup screen's featured player (PlayerCardScreen part, cards94.asm): line 2, not line 1, whose colours
  1-4 the screen uses (CcSetupBitmap)
- the matchups (scout94.asm): visitors on line 1, home on line 2 (it shared line 1 with the visitors': its printa
  becomes $6000, so its map's line 1 turns into line 2) (CcMatchupPal)
- the player card (DrawPictureBox): line 2, as on the cartridge (CcCardPal)
UnpackPicture (CcUnpack) puts a colour photo's tiles, pixels 1-15, in picturebuf in place of the grey one's 5-12
and keeps which one it was, and gives the caller the plain 6 x 6 map (a grey picture's own map shares tiles);
a picture with no colour one stays grey (its eight greys go to the line it is on).
```

From the prebuild `colourCards.js`:

```text
colourCards.js: the colourcards mod's prebuild. The cartridge's 144 grey player photos in colour, from the faces in
EA-NHL-Tools NHL94-colored-faces (faces/CardNNN_Name.png: 48 x 48, the game's own grey picture pixel for pixel with
colour added; CardNNN is the picture's order in the ROM, the label CardNNN in src/graphics94.asm).
Each face becomes 15 Genesis colours (3 bits a component) and 36 tiles of 4 bit pixels 1-15, in the order the
cartridge's portraits have them (6 x 6 tiles, across then down: PicturePalette's map). The colours are found by
k-means in RGB, each snapped to the Genesis grid, then every pixel takes its nearest.
Faces folder: COLORED_FACES_DIR, else ../EA-NHL-Tools/NHL94-colored-faces or ../../EA-NHL-Tools/NHL94-colored-faces
from the repo. Writes Extracted/ColourCards/ and modsrc/colour/colourcardsdata94.asm (data, includeHigh) and
modsrc/colour/colourcardstable94.asm (which picture is which, below 2 MB).
```

## Build

```
npm run build -- --mods colourcards
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Its code goes after the 1 MB fill: `colour/colourcards94.asm`.
- Data after all code (may pass 2 MB): `colour/colourcardsdata94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs
- EA-NHL-Tools' `NHL94-colored-faces` folder (public: https://github.com/abdulahmad/EA-NHL-Tools/tree/main/NHL94-colored-faces): `COLORED_FACES_DIR`, else that folder in an EA-NHL-Tools clone beside this repo

## Data it makes, step by step

Nothing a step reads from a game is committed: it writes under `Extracted/`, `output/` or `modsrc/`, which git ignores (except where a step says it writes a committed file).

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | (automatic) `node mods/colourcards/colourCards.js` (prebuild) | `faces/CardNNN_Name.png` (48 x 48: the game's grey picture pixel for pixel with colour added; `CardNNN` = the picture's label in `src/graphics94.asm`) | `Extracted/ColourCards/`, `modsrc/colour/colourcardsdata94.asm` (data, includeHigh) and `modsrc/colour/colourcardstable94.asm` (which picture is which, below 2 MB) |

Each face becomes 15 Genesis colours by k-means in RGB, each snapped to the Genesis's levels (0, 52, 87, 116, 144, 172, 206, 255), then every pixel takes the nearest. The faces themselves are made in EA-NHL-Tools (its README there).

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 4 hooks into the stock code (below) |
| `colourCards.js` | the colourcards mod's prebuild. |
| `src/colour/colourcards94.asm` | mods/colourcards: the cartridge's player photos in colour, 15 colours each (colourcardsdata94.asm, an includeHigh file, so it may sit past 2 MB: read with the ROM mapped through $A130F1 and interrupts off). |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/front/cards94.asm` | `PlayerCardScreen` |
| `src/front/cards94.asm` | `DrawPictureBox` |
| `src/front/scout94.asm` | `DrawMatchupPictures` |
| `src/ui94.asm` | `UnpackPicture` |

## RAM

`PALflag+$6A0` (8 bytes). (docs/MODS.md "Mods and RAM" lists every mod's range.)

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): -32 bytes in the first MB, 1500 after it, 170496 of high data; -5.4 raster lines a game loop; missed frames [6.7, 5.4, 7.7] % against the stock game's [6.7, 6.7, 5.7] %.
