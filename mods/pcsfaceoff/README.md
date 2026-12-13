# pcsfaceoff: the face-off close-up in PC jerseys

With the PC player sprites (`pcsprites`), the two big players in the face-off close-up wear their own jerseys as NHL 95 PC
draws them, and the front-facing one (frames 1-3) wears his jersey's crest. Abdul's design (2026-12-12): every pixel of the
cartridge's six player frames has a PC jersey part (`mods/pcsprites/tools/faceoff-parts.json`); the crest is the league's
logo for that jersey, 10 x 8, turned 40 degrees clockwise, cut where the arm, glove, stick or waist cover it.

- Data: `mods/pcsprites/tools/fo7.py` (step 5 of the PC sprite data, `mods/pcsprites/docs/PIPELINE.md`) writes `pcsfo.bin`,
  `pcsfocr.bin`, `pcsfomap.bin`, `pcsfopak.bin` into `output/pcs-<set>/`. Data made before it lacks them: the prebuild
  (`pcsfaceoff.js`) says to run `npm run pcs:data` again.
- Code: `src/pcsfaceoff/fo94.asm`. The pcsprites mod loads the close-up's tiles once in the pair's joint colours and calls
  `PcsFoInit`, which builds each taker's crest tiles in RAM; checkfo calls `PcsFoMen` before it draws: each taker's set (75 or
  76 tiles) is sent from his template's block when it changes (one set a frame), his crest tiles after it.
- Where the tiles are: a base template's block in `src/pcsfaceoff/fodata94.asm` (`"includeWindow"`: past the pool, may pass
  `$300000`; sent from the mod's own DMA list, which VBlank sends with SSF2 windows 6 and 7 home, `PcsFoDma`); an SSF2
  template's in its own bank at `$7E000` (his window holds it), sent on the frame's DMA list. The small tables sit with the code. When both takers shoot the same way
  the visitor's frame of the moment goes in the other hand's chars (no one shows them), and `PcsFoTile` points his pieces there.
  No VRAM is added: plane B's map starts right after the close-up's chars.
- RAM `PALflag+$F00`-`$1503` (docs/MODS.md "Mods and RAM").
- The native port does the same in `mods/pcsprites.c` (`pcs_fo_men`, Game row "Face-off close-up").
