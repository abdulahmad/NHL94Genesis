# pcsprites (experimental)

NHL 95 PC's player pictures on the cartridge, in shared jersey templates.

## Data (never committed)

`output/pcs/` is made outside the repo by the jersey-templates scripts (gen4.py, geom.py, lut.py), from NHL 95 PC's
sprite files, the PC-style gap pictures and the cartridge's own sprites:

| file | what |
| --- | --- |
| pcspool.bin | the base templates' tiles (deduplicated, pieces never cross a 128 KB boundary; must end below $300000) |
| pcsgeom.bin | one frame table for all base templates (cartridge format); tile word = 16 x the piece's place in its frame, or $C000 + crest map |
| pcslst.bin | per base template: one pool tile number per piece |
| pcsbanks.bin | SSF2 templates, 512 KB each: 'PCSB', bank word, 8, full frame table, tiles counted from the bank's start |
| pcsteams.bin | per jersey (28 teams x home, away): SSF2 template (-1 none) + 16 colours, base template + 16 colours |
| pcstpl.bin | per template: its bank (0 = base) |
| pcslut.bin | per jersey: stock palette slot -> template slot (SSF2, base), for the centre ice crest tiles |
| pcsfolut.bin | per home team x visitors x (SSF2/base each): nibble remap table for the face-off close-up |
| pcsclut.bin, pcscrest.bin | crest: per jersey cell -> slot tables; 8x8 crest maps (cell + 1 a pixel) |

## Frames

1-844 the cartridge's frames, 845-856 NHLPA 93's bleeding frames (fight mod), 857-912 NHL 95 PC's shot blocks.
With the fight mod its own frame numbers (1-23 fights, 24+ bleeding) are turned back into these.

## SSF2

`node mods/pcsprites/ssf2.js output/nhl94-pcsprites.bin out.bin [banks]` appends the banks after the 4 MB.
At boot (PcsDetect) window 7 ($A130FF) is set to bank 1: if $380000 then reads as $080000 (and as bank 7 again after
setting it back) the mapper answered. Then banks 8, 9, ... are paged in while each starts with 'PCSB' and its own
number. ROM reachable = banks / 2 MB. A jersey uses its SSF2 template only if that bank was found, else its base
template. In play the home team's bank sits in window 6 ($300000), the visitors' in window 7 ($380000).

## Known

Face-off close-up: one copy of its tiles serves both teams (no VRAM for a second), recoloured through a joint table per home/visitor pair (pcsfolut.bin). Bench doors still use the stock slot order. Shot blocks are in the data, no game code
uses them yet. Real carts that mirror backup RAM up to $3FFFFF would hide the banks while backup RAM is mapped.
