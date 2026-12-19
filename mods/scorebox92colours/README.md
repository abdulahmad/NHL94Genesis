# Score box logos in their own colours (`scorebox92colours`)

Needs `scorebox92` (NHL 92's score box). Abdul 2026-12-14, "swap 7".

`scorebox92` draws each 16 x 16 logo with one palette line per 8 x 8 tile, and no line has every team's colours
(Florida's navy and tan, Edmonton's orange). On the score box rows the crowd line's slots 5, 6, 8, 10, 11, 14 and 15
are used by nothing but the crowd (the clock box, the score box and the EA logo take 1-4, 7, 12 and 13, the star
marker 9). This mod puts the logos' own colours in those slots while the logos are drawn:

- **At build** (`scoreBox92.js` `ownColours`): the home logo gets slots 5, 6, 8 and 10, the visitors' logo 11, 14 and
  15, so each team's logo is made once whatever the other team is. Each slot in turn takes the Genesis colour (from
  those nearest the logo's own pixels) that makes the snap's error least; the other side's slots are left out of the
  snap. The 7 colours follow each team's record in `scorebox92.bin` (16 more bytes a team).
- **In play** (`sb92col94.asm`, `Sb92HInt` on the line interrupt vector): three line interrupts a frame on the rink.
  Line 90 sets the counter for the next two and reads the crowd's 7 colours from CRAM; line 181 writes the logos'
  colours; line 207 writes the crowd's back. Each colour has its own CRAM address (the auto increment may be anything).
- **Safety:** the game writes the VDP outside vblank in play (the clock, the scores). If the interrupt comes between
  the main code's address and its data, those data words would land in CRAM, so every pass leaves the control port on
  VSRAM `$50` (past the VDP's 40 scroll words): the main code's words are lost, nothing is drawn in the wrong place.
- **The game's own VDP work:** while `disflags` has `dfng` set (DoDMApro, a screen or the centre ice loading) the
  interrupt touches nothing, the same rule VBlank follows; line 181 puts the logos' colours in only after that frame's
  line 90 read the crowd's. Before this, a reload of the full-circle centre ice after a pause (ClrHor) could lose a
  DMA cut in two by the interrupt and leave a dark block at centre ice (2026-12-19). The expansion mod's crest cell
  writes (`XIcePut`) set `dfng` too.
- **Fades** follow the crowd's slot 2: fading out, each component loses what slot 2 lost; fading in, none is above
  slot 2's.
- With `deluxetitle` the vector is shared (`src-deluxe.patch`): off the rink the interrupt goes to `DeluxeHInt`.

Cost: three short interrupts a frame (about 1 to 2 scanlines). The crowd's fans in those 7 colours on rows 182-207
show the logos' colours too. RAM `PALflag+$9D0`-`$9FF`.

The native port and NHL Classic don't need this: their Score box logos row draws the logos in full colour.
