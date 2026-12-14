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

1. blanks the box (`eraser`, the blank char $7FF) and sends the new tiles (`DecompressGraphicsPlain`: a photo's from
   `picturebuf`, a logo's packed ones), with `dfng` set as `dobitmap` sets it, so the vertical blank leaves the VDP alone;
2. puts `MsVb` in front of the screen's own `VBint` routine and waits;
3. in the next vertical blank (`MsDraw`): writes the map (`dobitmap` with `sflags6` bit 0: map only), the colours into
   `palfadenew` (with `colourcards`, the photo's own: `CcLoadPal`) and colour RAM (`CopyPaletteToCRAM`, unless a fade is
   running). When the visitors' new colours change the palette line the home picture is on (the cartridge's logo to
   photo page), the home box is blanked in the same vertical blank: it is drawn next.

So a box is black for a frame or two (longer for the home box on the first players' page, while its photo unpacks) in
place of the wrong colours. With interrupts off (`ScoutingReport`'s first draw, before the screen fades in) it is the
cartridge's `dobitmap`.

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
