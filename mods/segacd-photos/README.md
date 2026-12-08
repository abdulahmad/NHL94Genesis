# Sega CD player photos (`segacd-photos`)

The Sega CD's photos for players the cartridge shows a generic picture for: Rick Tocchet (PIT, ASE) and Jari Kurri (LA, ASW), in the cartridge's portrait style. The disc has photos for every featured player, but the rest are the cartridge's own pictures or the disc's generic action shots, so those stay as they are. Needs GRAPH2.BIN and GTABLE.BIN from your own disc in cdbin/ (or SEGACD_DIR). About 2 KB.

## How it works

No patch: its include adds the pictures, and the prebuild gives each player the cartridge shows a generic picture for (or no featured entry) the disc's photo, in his team's FeaturedPictures list in `modsrc/front/cards94.asm`. See the prebuild's notes below.

From the prebuild `cdPhotos.js`:

```text
cdPhotos.js: the segacd-photos mod's prebuild. The Sega CD has a grey 48 x 48 photo for more players than the
cartridge has player card pictures for. This adds the disc's photo for each player the cartridge shows a generic
picture for (or no featured entry at all), and leaves every cartridge picture as it is.
  - The disc's photos: GTABLE.BIN record 6 + team (TeamList order) is the team's block in GRAPH2.BIN: longs (an offset
    for each card, then four more, the high bit ends them), a word, then a word a card: the disc's roster index of
    its player (negative: none). A photo is $0808, $24, 36 tiles of 32 bytes (6 x 6, across then down), 16 colours.
    (PLAYER.BIN's PlDrawPicture; NHL94Genesis-C-Port native/segacd_photos.c reads them the same way.)
  - The disc's roster index -> the cartridge's player: src/segacd/hockey/teamdata94cd.asm against src/teamdata94.asm,
    team by team, rows matched in order by name length and ratings (the disc only drops rows).
  - Where that player is now: modsrc/teamdata94.asm (with segacd-rosters his roster index moves).
  - The picture: the cartridge's portrait format (a JIM with no header offsets, $24 tiles, 3 bytes a row of 8 pixels,
    each pixel a value 0-7 that UnpackPicture turns into colour 5-12 of PicturePalette: white, black, then $CCC down
    to $222). The disc's photo tiles already use colours 5-12 of those greys (its own 16 colour words are filler),
    so each pixel is its colour - 5.
  - modsrc/front/cards94.asm: in the team's FeaturedPictures list, a NoPic entry for him gets the photo; with no entry,
    one is added before the list's end (DrawPlayerPicture looks players up in the whole list; the card screen pages
    only the first six, so those stay the cartridge's).
Disc files: SEGACD_DIR, else cdbin/ (GRAPH2.BIN, GTABLE.BIN from your own disc). Writes Extracted/SegaCD/Photos/ and
modsrc/cdmods/photos94.asm.
```

## Build

```
npm run build -- --mods segacd-photos
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `segacd` in the menu.
- Brought in by: `segacd`.
- Disc files it needs: `GRAPH2.BIN`, `GTABLE.BIN`.
- Its code goes after the 1 MB fill: `cdmods/photos94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs
- your own Sega CD disc's data files in `SEGACD_DIR` (or `cdbin/` in the repo folder): `GRAPH2.BIN` and `GTABLE.BIN`. Nothing from the disc is committed: the prebuild writes under `Extracted/` and `modsrc/`, which git ignores

## Data it makes, step by step

Nothing a step reads from a game is committed: it writes under `Extracted/`, `output/` or `modsrc/`, which git ignores (except where a step says it writes a committed file).

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | (automatic) `node mods/segacd-photos/cdPhotos.js` (prebuild) | `GTABLE.BIN` (record 6 + team: the team's block in `GRAPH2.BIN`), `GRAPH2.BIN` (the photos), `src/segacd/hockey/teamdata94cd.asm`, `modsrc/teamdata94.asm` | `Extracted/SegaCD/Photos/`, `modsrc/cdmods/photos94.asm` (the photos in the cartridge's portrait format) and the FeaturedPictures entries in `modsrc/front/cards94.asm` |

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `cdPhotos.js` | the segacd-photos mod's prebuild. |

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 0 bytes in the first MB, 1748 after it, 0 of high data; +0.0 raster lines a game loop; missed frames [6.7, 6.7, 5.7] % against the stock game's [6.7, 6.7, 5.7] %.
