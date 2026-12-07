# pcsprites (experimental)

The players drawn with NHL 95 PC's pictures on a real cartridge, in shared jersey templates.

## How it works

- **Templates.** A template is one set of sprite tiles in which every pixel holds a palette slot (0 transparent,
  15 the ice shadow, the cartridge's fixed slots kept: 1 dark grey, 2 black, 6 skin, 7 skin dark). Many jerseys
  share a template and differ only in their 16 colours. Experiment 1 has the 7 base-cart templates of the 1993-94
  jerseys; every jersey uses the template that shows it best.
- **Frames.** Every cartridge frame with an NHL 95 PC picture (the port's `pc_frame` map: 589 frames) is cut into
  at most 8 sprite pieces and 20 tiles (the VRAM each player has). Frames the PC has no picture of keep the
  cartridge's drawing, its colours moved to the template's slots.
- **Tables.** Each template has a frame table in the cartridge's own format whose tile numbers index one shared
  tile pool (`PcsPool`, about 2 MB, 128 KB aligned, no piece crosses a 128 KB block: a VDP DMA cannot).
- **Hooks** (`src.patch`): `setplayercolors` puts each team's palette in lines 2 and 3 and picks its table;
  `addframe2` reads a player's frame (sort objects 0-11) from his team's table and the tile from the pool;
  `dodmalist` maps the ROM past 2 MB in (the Sega mapper) while it runs.

## Data

The data comes from NHL 95 PC's pictures and the cartridge's sprites, so it is never committed. It is made by the
jersey-templates scripts (`gen.py`, `gen2.py`) into `output/pcs/`: `pcspool.bin`, `pcstbl0..6.bin`,
`pcsteams.bin` (28 teams x home, away: template word, 16 colours).

## Known problems (experiment 1)

- The centre ice crest, the face-off close-up and the bench doors use the team palette lines with the cartridge's
  colour order, so their colours are wrong.
- No crest sprite on the jersey yet, no shot blocks.
- Saves past 2 MB: like the other big mods, the backup RAM is mapped in after the first sprite DMA.
