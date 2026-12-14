# Black until the face-off is drawn (`fadehold`)

After a whistle the screen stays black until the face-off is set (drawn, the camera still, the players in their poses),
then fades in at the cartridge's own speed.
Off, the game fades in as the cartridge does. On in both Recommended presets and in All mods.

## What it fixes

`puckfaceoff2` (src/engine/logic94.asm) fades the screen to black, sets up the face-off (the rink at the new spot, the
players, the close-up box) and starts the fade-in (`palcount` $18) at once. None of the new picture has reached video
memory yet, and the game loop is still busy with the first frame, so the first frames of the fade show the last play's
picture, a rink without players, or tiles still loading, and the colour RAM writes that land in the middle of a frame
split the screen into two colours. On the cartridge that lasts about 4 frames. With the Recommended mods (the PC sprites'
face-off close-up, the arena rinks) the first frame takes longer to build and it lasts about 8. Then, through the whole
fade, the camera pans about 50 pixels, a pixel a frame (`puckfaceoff2` settles it with 101 `checkwindow` calls and only
then sets `yleader` to $3C), and in the first frames a winger or two change pose (their first animation step).

## How

`FadeHold` runs `checkwindow` on, in the black, until the camera stops (64 at most: nobody carries the puck, so it moves
only the view), and puts the fade on hold in place of starting it. `FadeHoldVB`, at the top of the game's vertical blank,
starts it once six finished frames (`dfok`) have gone to video memory. The fade's first step comes a vertical blank after
the sixth, so the fade shows a picture already set: nothing loads, pans or changes pose while it fades in. With
`pcsfaceoff`, the visitor's whole set of close-up tiles is made at once while the fade is held (no one sees the frame it
takes), not 4 tiles a frame through the fade. If no frame comes for 63 vertical blanks (about a
second) the fade starts anyway.

The hold is kept in `palcount` itself: `$8xxx`, negative, which `cramfade` and every wait for the end of a fade take as
"no fade". Bits 8-11 hold the frames still to send and bits 0-7 the vertical blanks left. No code of the
cartridge or of another mod writes `$8xxx`; anything that writes `palcount` during the hold (a new fade, `forceblack`,
`StartPer`'s `$FFFF`) ends it, as it would have ended the cartridge's fade.

| Where | Stock file | Hook |
|---|---|---|
| `puckfaceoff2` `.time` | src/engine/logic94.asm | `src.patch`: `move.w #$18,(palcount).w` becomes `jsr (FadeHold).l` (6 bytes for 6) |
| `puckfaceoff2` `.restorestate` | src/engine/logic94.asm | the same |
| `VBlank` | src/engine/video94.asm | `src.patch`: `bclr #dfok,(disflags).w` becomes `jsr (FadeHoldVB).l` (6 bytes for 6); FadeHoldVB ends with that `bclr`, so the `beq` after it sees the same Z flag |

`setupice_highlight` (after a replay) already waits: it starts its fade at `palcount` $1C, 4 vertical blanks before the
first step, and is left as it is.

## RAM and cost

No RAM of its own (the hold is in `palcount`). 72 bytes of code after the first MB; no bytes below 1 MB (each hook
replaces an instruction of the same size). The fade starts 2 to 3 frames later than the cartridge's on the cartridge's
own face-off, about 7 frames later with the Recommended mods: the frames that were half drawn are black instead.

## Checks (2026-12-14, Genesis Plus GX)

The C port's oracle core (`tools/oracle/retro.py`) played `full_game_30s.txt` (moved for the boot pages) and every frame
from the fade to black to the end of the fade-in was saved, with `palcount` and `disflags` each frame.

- Cartridge, opening face-off (frame 2494): the fade starts while the screen still holds the matchups' picture; the
  first 3 frames of colour show the old picture, then a rink with no players split into a blue top and a green bottom.
  With `fadehold` the screen is black for 3 more frames and the first colour frame is the whole face-off.
- Recommended 93/94 (4 MB, `rom-builds/latest`, 1396b76) with the three hooks and `FadeHold` patched into the built ROM:
  4 frames of tiles still loading, then 3 frames of the close-up box with no players, before the picture is whole. With
  the hooks the screen is black through all 7 and the first colour frame is the whole face-off.
- Every hold in a 30-second-period game ended in a fade (none waited for the 63 vertical blank limit).
- `tools/verify_all.sh -q`: ALL MATCH (the stock ROMs are untouched). `npm run check:mods`: OK.
