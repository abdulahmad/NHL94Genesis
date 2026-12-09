# pcsprites (experimental)

NHL 95 PC's player pictures on the cartridge, in shared jersey templates.

## Data (never committed)

`output/pcs/` is made by the scripts in [../tools/](../tools/) from your NHL 95 PC disc, the PC-style gap pictures and the
cartridge's own sprites. [PIPELINE.md](PIPELINE.md) gives every step with its command:

| file | what |
| --- | --- |
| pcspool.bin | the base templates' tiles (deduplicated, pieces never cross a 128 KB boundary; must end below $300000) |
| pcsgeom.bin | one frame table for all base templates (cartridge format); tile word = 16 x the piece's place in its frame, or $C000 + crest map |
| pcslst.bin | per base template: one pool tile number per piece |
| pcsbanks.bin | SSF2 templates, 512 KB each: 'PCSB', bank word, 8, full frame table, tiles counted from the bank's start |
| pcsteams.bin | per jersey (teams x home, away, then every team's alternates): SSF2 template (-1 none) + 16 colours, base template + 16 colours |
| pcsalts.bin | per team: the jersey number of its first alternate, how many (words) |
| pcsjname.bin | per jersey: its name for the jersey selector (length byte + 15; Home, Away, the league's name or Alternate / Alternate 2) |
| pcsalut.bin | per jersey: two words, the anthem skater of its SSF2 half's template and of its base half's |
| pcsacrest.bin | the anthem skater's crest pixels: nibble number word, crest cell + 1, 0; nibble order, $FFFF ends. The selector puts each jersey's crest colours (pcsclut.bin) in as it writes the tiles |
| pcsanthem.bin | the anthem skater per template (TPL order), 24 x 40 (3 x 4 tiles + 3 x 1, column order): NHL 95 PC's anthem frame 369 through the template, as in-game frames |
| pcstpl.bin | per template: its bank (0 = base) |
| pcslut.bin | per jersey: stock palette slot -> template slot (SSF2, base), for the centre ice crest tiles |
| pcsfolut.bin | per home team x visitors x (SSF2/base each): the joint nibble table the bench tiles still use (one copy of those tiles) |
| pcsfo.bin | the face-off close-up's 179 tiles, decompressed from the retail ROM by the prebuild. Not from the PC pipeline |
| pcsclut.bin, pcscrest.bin | crest: per jersey cell -> slot tables; 8x8 crest maps (cell + 1 a pixel) |

## Jersey selector

With the season mod (its controller setup screen) each team picks its jersey: Up / Down on a pad that is on a team
steps through Home, Away and the team's alternates. The screen moves for it: banners a row up and in, each side's
skater (NHL 95 PC's anthem frame 369 drawn in the jersey's template, as its in-game sprites: pcsanthem.bin, picked by pcsalut.bin) at the screen edge in palette line 2 (home) / 3 (visitors), the jersey's name on
row 9 under the banner, pads stacked in their column from row 11. Lines 2 and 3 hold the skaters, so the pads and
numbers are loaded through remaps into colours the screen leaves free in lines 0 and 1. The season file tests the
`PCSPR` define (SNASM /e names are at most 8 letters). The choice is kept with its team and side (PcsJTeam/PcsJSel);
PcsPick uses it everywhere (players, box men, crest, centre ice colours, the face-off close-up). The bench tiles
keep the home/away pair's joint table (pcsfolut.bin): one copy of those tiles is drawn in both team lines. Without
the season mod there is no selector (each side wears its own jersey).

## Frames

1-844 the cartridge's frames, 845-856 NHLPA 93's bleeding frames (fight mod), 857-912 NHL 95 PC's shot blocks.
With the fight mod its own frame numbers (1-23 fights, 24+ bleeding) are turned back into these.

## SSF2

`npm run build` with pcsprites writes both cartridges: the 4 MB ROM and `<same name>-ssf2.bin` (the banks appended after the 4 MB; no banks in `output/pcs/` = a warning and the 4 MB ROM only). `node mods/pcsprites/ssf2.js output/nhl94-pcsprites.bin out.bin [banks]` does it by hand (banks: keep fewer).
At boot (PcsDetect) window 7 ($A130FF) is set to bank 1: if $380000 then reads as $080000 (and as bank 7 again after
setting it back) the mapper answered. Then banks 8, 9, ... are paged in while each starts with 'PCSB' and its own
number. ROM reachable = banks / 2 MB. A jersey uses its SSF2 template only if that bank was found, else its base
template. In play the home team's bank sits in window 6 ($300000), the visitors' in window 7 ($380000).

## Known

Face-off close-up: each side's current frame is copied into its own chars at `faceoffvrcset` (32 for home, 32 for the visitors, 16 for the referee) and remapped with that jersey's own slot table (`pcslut.bin`). One shared copy cannot show two templates at once: the joint table's single slot is white when both jerseys are white, which is the wrong pants and the white splotch. The referee is palette line 1, so his tiles are copied with their stock indices. The bench tiles still share one copy and the joint table. Shot blocks are in the data, no game code uses them yet. Real carts that mirror backup RAM up to $3FFFFF would hide the banks while backup RAM is mapped.

## The prebuild

`pcsprites.js` (the prebuild) decompresses the retail ROM's face-off picture into `output/pcs/pcsfo.bin` (`tools/fotiles.py`;
the ROM is the file in the repo folder, found by its SHA-1). It then checks that `output/pcs/` holds every other data
file above and stops the build, naming what is missing, when it does not. Those other files still come from the pipeline.
