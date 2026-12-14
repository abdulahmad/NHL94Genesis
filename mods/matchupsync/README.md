# Matchup pictures without colour flashes (`matchupsync`)

On the scouting report's matchups screen each new picture (a team logo, a player's photo) shows only in its own colours.
Off, the screen draws its pictures as the cartridge does. On in all three presets.

## What it fixes

`DrawMatchupBitmap` (src/front/scout94.asm) draws a side's picture with `dobitmap`: the map and the tiles go to video
memory at once, while the colours go to `palfadenew` and reach colour RAM only in a later vertical blank (`palcount` $64,
after both sides are drawn). The tiles also take longer than a frame to go in. So a new picture shows half loaded and in
the old picture's colours for a few frames:

- on the cartridge, from the team logos to the first players: the visitors' photo in the home logo's colours, about 3
  frames, then the home photo's;
- with `colourcards` (each photo has its own colours), at every page: the new photos in the last photos' colours, about
  5 frames a page.

## How

`MsBitmap` takes the place of `DrawMatchupBitmap`'s `jsr (dobitmap).l`. For that side it:

1. gets the new tiles ready in RAM while the old picture still shows: a photo's are already unpacked in `picturebuf`
   (`UnpackPicture`); a packed team logo is unpacked into `picturebuf` too (`MsUnpack`: the cartridge's own
   `DecompressBytecode` loop, with its ring buffer flushed to RAM by `MsToRam` in place of video memory); a logo stored
   unpacked is sent straight from ROM;
2. puts `MsVb` in front of the screen's own `VBint` routine and waits;
3. in the next vertical blank (`MsDraw`): `dobitmap` sends the tiles (one DMA, at most 36 tiles = 1152 bytes) and the
   map, then the colours go into `palfadenew` (with `colourcards`, the photo's own: `CcLoadPal`) and colour RAM
   (`CopyPaletteToCRAM`, unless a fade is running).

When the visitors' new colours land on the palette line the home picture is on (team logos to photos and back), the
home picture moves, in the same vertical blank, to the visitors' old line with its own colours (`MsReline` rewrites its
36 map words), so it stays whole until it is drawn next. Only if neither is possible (a logo over 36 tiles, a cartridge
whose `DecompressBytecode` isn't this one's, or no free line) is a box blanked for those frames, as the first version
of this mod did at every page (Abdul 2026-12-14: "one frame of black before the image for the player card shows").
With interrupts off (`ScoutingReport`'s first draw, before the screen fades in) it is the cartridge's `dobitmap`.

| Where | Stock file | Hook |
|---|---|---|
| `DrawMatchupBitmap` | src/front/scout94.asm | `src.patch`: `jsr (dobitmap).l` becomes `jsr (MsBitmap).l` (6 bytes for 6) |

`colourcards` defines `COLOURCARDS` (mod.json `defines`), so this mod loads the photo's own colours only when it is
there.

## RAM and cost

10 bytes of RAM at `PALflag+$6B6`-`$6BF` (`MsJob`, `MsChain`, `MsLines`). About 400 bytes of code after the first MB; no
bytes below 1 MB.

## Checked

Frame by frame in Genesis Plus GX (Edmonton at Florida), cartridge alone and with `colourcards`: from the logos to the
last page, no frame shows a picture in another picture's colours. `npm run check:mods`, `tools/verify_all.sh -q`.
