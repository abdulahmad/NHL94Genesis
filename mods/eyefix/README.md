# Black eyes and mouths (`eyefix`)

Abdul 2026-12-21: "on the stock Genesis sprites, we should fix the eye colors and mouth color, because we have too many
... it can be like either helmet colored, or it can be like just white, and it really should be black on console."

The cartridge draws a rink sprite's eyes (and, on a few frames, its mouth) with whatever palette index sits there:
mostly 13, the darkest shade of the jersey and helmet ramp, sometimes 11, 8 or 10. So the eyes change with the team:
light grey or near-white on a white team, dark red on Chicago's away, navy on Toronto's, and black only on the frames
that already use index 2. This mod puts every one of them in black (index 2, black in every team palette).

`pixels.txt` lists every changed pixel, one line each, as `mods/glovefix/pixels.txt` does: `tile tx ty from to`. 355
pixels in 242 sprite tiles on 234 frames (listed in its header): 286 from index 13, 67 from 11, one each from 8 and 10.

## How the pixels were found

`tools/make_pixels.py` (reads `Extracted/NHL94/Graphics`, made by any build from your cartridge) looks at every frame as
the game draws it. A face pixel is a pixel on palette line 2 that is not skin (6 light, 7 dark) and has skin on its left
and right, or skin on 3 of its 4 sides: the eyes sit in the skin with skin either side, a mouth has skin around it.
Pixels already black are left out. Each one is listed by the sprite tile pixel the frame's piece draws there. The script
stops if a tile pixel it would change is shown by another frame where it is not a face pixel; on the US cartridge none
is, so no other frame changes. Two of the pixels (frame 747's eyes, tile 7603) are also in glovefix's list, with the same
black: either mod may run first (a pixel already holding its new index counts as done).

`eyeFix.js` (the prebuild) is glovefix's patcher (`makeFix` in `mods/glovefix/gloveFix.js`) with this list: it reads the
sprite tiles `modsrc/graphics94.asm` includes after `Spritetiles` (the cartridge's, or glovefix's copy), checks every
listed pixel holds its `from` index (or black already; the build stops otherwise), writes
`output/obj/eyefix/Spritetiles.bin` and points `modsrc/graphics94.asm` at it. With `pcsprites` the players come from its
templates (their eyes are the PC's own), so nothing changes there. Data only: no code, no ROM space, no VRAM, no CPU.

In the Recommended preset (Abdul 2026-12-21: on by default; the Cartridge preset stays stock). With the PC sprites it shows only where the cartridge's frames are drawn.

Build: `npm run mods -- eyefix` (with others: `npm run build -- --mods eyefix,glovefix ...`).

The native port has the same row (Black eyes, NHL94Genesis-C-Port `mods/eyefix`), from this list.
