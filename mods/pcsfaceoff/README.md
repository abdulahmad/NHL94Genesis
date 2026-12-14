# pcsfaceoff: the face-off close-up in PC jerseys

With the PC player sprites (`pcsprites`), the two big players in the face-off close-up wear their own jerseys as NHL 95 PC
draws them, and the front-facing one (frames 1-3) wears his jersey's crest. Abdul's design (2026-12-12; his hand-painted map
2026-12-13): every pixel of the cartridge's six player frames is an NHL 95 PC colour number (`mods/pcsprites/tools/faceoff-map.json`),
drawn in the nearest of the taker's own jersey's 16 colours; the crest is the league's
logo for that jersey, 10 x 8, turned 40 degrees clockwise, cut where the arm, glove, stick or waist cover it.

- Data: `mods/pcsprites/tools/fo7.py` (step 5 of the PC sprite data, `mods/pcsprites/docs/PIPELINE.md`) writes `pcsfolog.bin`
  (the 151 tiles as logical colours, a byte a pixel), `pcsfojt.bin` (per jersey, logical colour -> slot for his SSF2 and his base
  template), `pcsfocr.bin`, `pcsfomap.bin`, `pcsfopak.bin` into `output/pcs-<set>/`. Data made before 2026-12-13 lacks the first
  two: the prebuild (`pcsfaceoff.js`) says to run `npm run pcs:data` again.
- Code: `src/pcsfaceoff/fo94.asm`. The pcsprites mod loads the close-up's tiles once in the pair's joint colours and calls
  `PcsFoInit`, which finds each taker's jersey table and makes his crest tiles in RAM; checkfo calls `PcsFoMen` before it
  draws: each taker's set (75 or 76 tiles) is made through his table and written to VRAM a tile at a time (interrupts off for
  each, `PcsFoQs` / `PcsFoMk`) when it changes, his crest tiles after it. The tables are in `src/pcsfaceoff/fodata94.asm`
  (`"includeWindow"`: past the pool, may pass `$300000`; read with SSF2 windows 6 and 7 home). When both takers shoot the same
  way the visitor's frame of the moment goes in the other hand's chars (no one shows them), and `PcsFoTile` points his pieces
  there. No VRAM is added: plane B's map starts right after the close-up's chars.
- Rink colours (setting "Crest colours", Abdul 2026-12-14; Jersey and rink in the Recommended presets): logo colours the
  jersey has nothing close to are drawn in the rink's own colours (palette line 0), as the Studio's Generated art page shows
  them. fo7 writes those pixels per jersey half (`pcsforink.bin`, 384 bytes a half, 3 frames of 4 tiles) and where they go
  (`pcsforkxy.bin`); `PcsFoRink` sends the taker's frame to chars `$7C0`-`$7C3` (home) / `$7C4`-`$7C7` (visitor) at `$F800`
  (past the window map, free in the close-up) and `PcsFoRkSpr` draws one 16 x 16 sprite over his crest, following his frame
  and flip. Jersey only = the crest as before (`pcsfocr0.bin`). With the PC disc missing, the build remakes just the crests
  (`tools/focrest.py`) from the step-5 data already there.
- RAM `PALflag+$F00`-`$191F` (docs/MODS.md "Mods and RAM").
- The native port does the same in `mods/pcsprites.c` (`pcs_fo_men`, Game row "Face-off close-up").
- Faces (Abdul 2026-12-14: part of the PC sprites, no setting of its own): the faces shaded as the native
  port's version D (`pcsfoface.bin`, fo7.py: light front, cheek, neck, jaw, eye), put into the block by the prebuild
  (`pcsfologx.bin`, which `PcsFoLog` reads). Each goes to the jersey's slot for that PC colour (fo7.py `_jt`, the eye 0x8C last
  in `_PCV`). The cartridge's jersey palettes keep two skin shades (slots 6 and 7) and no dark red, so on the ROM the cheek
  draws in the light shade, the neck in the dark one and the eye stays black: the face's light and dark fall where the PC's do.
- Speed: a taker's tiles are made with `PcsFoMk` from two tables a jersey (`pcsfojt.bin`, and `pcsfojts.bin` with the slots in
  the high nibble), so the visitor's packed frame is made within the frame his pose changes in (2026-12-14: it took two).
- Both centres of one hand (2026-12-14, Abdul's idea): the visitor's whole set (all three poses) is made once as the close-up
  opens, in the other hand's chars and the 32 chars after the face-off tiles (free up to plane B's map in the pcsprites layout;
  `pcsfopk3.bin`): his pose of the moment first, then 4 tiles a frame. His pose changes then only point his sprites elsewhere.
  Where that room isn't there the old way (one pose packed as it changes, `pcsfopak.bin`) still runs.
