# pcsprites (experimental)

NHL 95 PC's player pictures on the cartridge, in shared jersey templates.

[SPRITE-LAYOUT.md](SPRITE-LAYOUT.md): **read first** — how frames are cut into hardware sprites and why (never drop pixels, keep the base templates, then fewest sprites; `minsplit.py`).

[EDITOR.md](EDITOR.md): the sprite editor for every player sprite (expanded, face-off close-up, NHL 95 PC, backports, cartridge), and `cutaudit.py`, which frames the ROM draws with pixels left out.

[REVIEW.md](REVIEW.md): the colour review page for every colour-expanded picture (mark correct, fix the map, export `pcs-review.json`).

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
| pcsilut.bin | made at each build (iceLut.js): the centre ice crest's own tables, per jersey that differs from pcslut.bin (an away jersey worn at home, a pick in the league's art/ice/jersey/maps.csv); PcsNib reads it first |
| pcsfolut.bin | per home team x visitors x (SSF2/base each): nibble remap table for the face-off close-up |
| pcsclut.bin, pcscrest.bin | crest: per jersey cell -> slot tables; 8x8 crest maps (cell + 1 a pixel). The build packs the maps into pcscrestsp.bin (only their non-clear bytes), which the ROM reads |

## Jersey selector

With the season mod (its controller setup screen) each team picks its jersey: Up / Down on a pad that is on a team
steps through Home, Away and the team's alternates. The screen moves for it: banners a row up and in, each side's
skater (NHL 95 PC's anthem frame 369 drawn in the jersey's template, as its in-game sprites: pcsanthem.bin, picked by pcsalut.bin) at the screen edge in palette line 2 (home) / 3 (visitors), the jersey's name on
row 9 under the banner, pads stacked in their column from row 11. Lines 2 and 3 hold the skaters, so the pads and
numbers are loaded through remaps into colours the screen leaves free in lines 0 and 1. The season file tests the
`PCSPR` define (SNASM /e names are at most 8 letters). The choice is kept with its team and side (PcsJTeam/PcsJSel) for that game only: each game's controller setup, in every Play Mode, opens on home and away again (PcsJsReset, from SetContTeams);
PcsPick uses it everywhere (players, box men, crest, centre ice colours, benches). The face-off close-up and the box
doors keep the home/away pair's joint table (pcsfolut.bin), so an alternate there is the nearest of its colours. Without the
season mod there is no selector (each side wears its own jersey).

## Frames

1-844 the cartridge's frames, 845-856 NHLPA 93's bleeding frames (fight mod), 857-912 NHL 95 PC's shot blocks.
With the fight mod its own frame numbers (1 the gloves on the ice, 2-24 fights, 25+ bleeding) are turned back into these.
Ice spray and the Stanley Cup: the cartridge draws them as pieces of their own in palette line 0 (the rink's), not in the
team's colours. The data does the same with NHL 95 PC's pictures (`gen7.py` `ICE` / `CUP`): the PC's fixed spray greys
(20-22) in the scrape stops (145-160) and the goalie's glove saves (535-538, and the goalie's ready frames that have one),
and the Cup's greys (16-22, frames 217-224), are cut into line 0 pieces in the cartridge's own spray colours (white, ice
blue, light grey) within the player's 20 chars. `PCS_RINKLAYER=0` makes the data without it.

## SSF2

`npm run build` with pcsprites writes the ROM sizes (docs/MODS.md "ROM sizes"): the 4 MB ROM and `<same name>-<N>mb.bin` (the banks appended after the 4 MB; no banks in `output/pcs/` = a warning and the 4 MB ROM only). A size other than 10 MB is assembled again with its own data (`PCS_SIZE`, `output/pcs-<set>/ssf<banks>/`, made by `npm run pcs:data -- <set> --banks <banks>`); `pcsprites.js` picks the data and writes `output/pcs/pcsextra.inc` (`PcsNumExtra`, the data's bank count). `node mods/pcsprites/ssf2.js output/nhl94-pcsprites.bin out.bin [banks]` does it by hand (banks: keep fewer).
At boot (PcsDetect) window 7 ($A130FF) is set to bank 1: if $380000 then reads as $080000 (and as bank 7 again after
setting it back) the mapper answered. Then banks 8, 9, ... are paged in while each starts with 'PCSB' and its own
number. ROM reachable = banks / 2 MB. A jersey uses its SSF2 template only if that bank was found, else its base
template. In play the home team's bank sits in window 6 ($300000), the visitors' in window 7 ($380000).

## Known

Face-off close-up: one copy of its tiles serves both teams (no VRAM for a second), recoloured through a joint table per home/visitor pair (pcsfolut.bin). Bench doors still use the stock slot order.

Benches: NHL 95 PC's seated men, as on the PC: the box man's side-view picture (pcsbox.bin, the template's first 8 chars)
in each team's own template, holding his stick as the PC's seated man 382 does (box.py adds it: up in front of him,
leaning back, so the penalty box men hold one too), nine of them 8 rows apart down each bench (the cartridge's spacing), the lower one in front,
mirrored on the forward rink to face the ice. This mod needs `rink-art`, whose `rinkArt.js` clears the cartridge's painted
men from the bench tiles (the seat's tan end and the boards' edge stay) and gives each bench its own 13 tiles by row class
(rows 0, 1, 2, the repeating middle 3-8, 9, 10, 11 and column; `Extracted/NHL94/Graphics/RinkBench.asm` lists tile, bench
y, bench x). PcsBenchFix builds each tile once at rink load (PcsBenchComp: a man's pixel, else the cleared tile's through the
team's PcsLut). The men move as NHL 95 PC's (PcsBenchAnim, from setvideo, on the vertical rink; an instant replay holds
still): every PC step (24 a second, as the PC game runs) each bench waits, then picks one of the PC's 17 objects (nothing, a drink or sip by the
last man with a bottle in the team's lightest colour, a head turned back or lowered for men 0-4 or the last); only its start
and end change a picture: that man's one tile read from VRAM, patched and sent by the frame's DMA list, then sent back.
Rows 0-4 and 8 have their own tiles (19 a bench), so one man moves alone. RAM `PALflag+$C90`-`$D37`. A full-circle centre ice (expansion)
that overwrites a copy has it redone at its XIceHold copy (PcsBenchFixHold, after XIceFree). Shot blocks are in the data, no game code
uses them yet. Real carts that mirror backup RAM up to $3FFFFF would hide the banks while backup RAM is mapped.

Stand-up bench men (arena animations 6 and 7: a face-off by the benches, a check into one): NHL 95 PC has no standing
bench men, so these are the cartridge's own 50 tiles (`NHLPALogoMap+$32DA`) with each pixel given a PC colour number by
`tools/benchup.py` (skin, helmet in the head, jersey, yoke at the neck, arm stripes, pants, stick, blade; hand fixes in
`tools/benchup-map.json`), then through every template (pcsbnup.bin, 50 tiles each). With the PC benches built
(`PcsBnOK`), PcsArenaAnim (setvideo, in place of its `jsr AddArenaAnimSprite`) points `arenaspritelist` at PcsBuJim once
RunArenaAnim has loaded the cartridge's tiles, and on each new frame puts that frame's tiles (44 at most, frame 7) on the DMA
list from the home and visitors' templates into the stock 50-char slot (pcsbnupl.bin: at most 15 runs a frame; pcsbnups.bin:
the pieces, tile = load index). The stock routine then draws them (same frames, timing and RNG; nothing in a reverse angle or
instant replay, as the cartridge). Measured: 21 DMA list entries at most (of 140) during the animation.

## The prebuild

`pcsprites.js` (the prebuild) makes nothing: it checks that `output/pcs/` holds every data file above and stops the build,
naming what is missing, when it does not.

`spriteTrim.js` (run by `pcsprites.js`, nothing to type): every player frame is drawn from a template, so the build cuts
the cartridge's sprite tiles to the frames that are not players (the goal nets, the puck and its shadow: 384-406,
563-576) and points the build's graphics94.asm at `output/obj/pcs-sprites/` (Sprites, Spritetiles, frameSprData):
260 KB out of the first MB. src/ and Extracted/ are not touched.
