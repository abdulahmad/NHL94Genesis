# Glove and jersey pixel fixes (`glovefix`)

Abdul 2026-12-16: his hand-painted fixes to the skater sprites, as a mod (off unless ticked), and the sprites the
colour work starts from.

`pixels.txt` lists every changed pixel, one line each: `tile tx ty from to`. `tile` is the sprite tile number (the
tile at `Spritetiles + tile * 32`, the number `frameSprData` pieces use), `tx ty` the pixel in the 8 x 8 tile (`tx` 0
is the high nibble of the tile row's first byte), `from` the cartridge's palette index there and `to` the new one.
520 pixels in 113 tiles on 71 skater frames (the frames are listed in its header): 379 dark jersey shade pixels (13)
of gloves put in black (2), 109 black pixels on the dark jersey put back to its shade (13), and 32 black pixels put in
colours 3, 9 and 10. The list was made by script from the edits Abdul painted in his glove painter (each pixel of
each frame he edited, merged per tile pixel; frames that share a tile all had the same edit). Nothing is drawn by
hand here and nothing outside the list changes: no black is added anywhere else.

`gloveFix.js` (the prebuild) reads the sprite tiles the build's `modsrc/graphics94.asm` includes after
`Spritetiles`, checks that every listed pixel holds its `from` index (the build stops if one does not), sets it to
`to`, writes `output/obj/glovefix/Spritetiles.bin` and points `modsrc/graphics94.asm` at it. `src/` and
`Extracted/` are not touched. With `pcsprites` the players are drawn from its templates and its trimmed tiles hold
no player frames, so the mod changes nothing there. Data only: no code, no ROM space, no VRAM, no CPU.

Build: `npm run mods -- glovefix` (with others: `npm run mods -- glovefix puckshadow ...`).

Other tools can start from the same fixed tiles: `require('./mods/glovefix/gloveFix.js')` gives `pixels()` (the list)
and `apply(tiles)`, which patches a Buffer or Uint8Array of the sprite tiles (`Extracted/NHL94/Graphics/Spritetiles.bin`,
tile 0 at offset 0) in place and returns the pixel count, or throws if a pixel does not hold its `from` index.
