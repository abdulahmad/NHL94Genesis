# pcsprites data pipeline: from NHL 95 PC's pictures to `output/pcs/`

The frame layouts follow [SPRITE-LAYOUT.md](SPRITE-LAYOUT.md) (the owner's rules: no pixel dropped, base templates first, then the fewest hardware sprites with the room left; `--base4` data uses `PCS_MINSPLIT_TILES=auto`).

The `pcsprites` mod draws the players with NHL 95 PC's pictures on a real Genesis. Its build reads the data in
`output/pcs/`, which the scripts in [../tools/](../tools/) make. This page gives each step in order, with its command,
what it reads and what it writes, so anyone (or their agent) can make the data again or change how it is made. The
scripts are code only. Everything they read comes from your own NHL 95 PC disc and NHL 94 cartridge, and everything they
make goes into `output/` (ignored by git). None of it is ever committed.

## The idea in short

- The PC draws every player with one 256-colour palette. A Genesis sprite gets 16 colours: transparent, the shadow,
  and 14 more. Each jersey is reduced to that limit one step at a time, in Abdul's order (`sub.py` `ops_for`,
  `fam.py`): stripes go flat first, then socks and arm areas, helmet, body 3 shades to 2, pants, and skin last.
- **Templates**: Genesis tiles can't be recoloured per team, so every jersey that shares a *template* shares its
  tiles. A template decides which PC colour numbers share a palette slot, and each jersey then brings its own 15
  colours for those slots. Jerseys that fit one template exactly are grouped (`group3.py`).
- **Base and SSF2**: a 4 MB cartridge holds only a few templates (the base). With the SSF2 mapper (10 MB), there is
  one more template in each 512 KB bank. A jersey with no template of its own **falls back** to the base template that
  shows it best, by weighted colour error dE (`fallback2.py`). You can override the automatic pick per jersey
  (`PCS_CHOICES`, below; the NHL9X Studio's League editor has a Cartridge jerseys tab for this).
- The ROM data (`gen7.py` and the steps after it) is each template's tile pool and frame tables, each jersey's
  palette and slot table, the crest tables, the penalty-box men, the face-off close-up table, the jersey selector's
  names, alternates, and the anthem skater drawn through each template.

## One command

`npm run pcs:data` (`makeData.js`) makes the data for the cartridge's (and the Sega CD's) rosters in `output/pcs-93-94/`
(5 base templates, `PCS_NBASE=5`: the pool, about 290 KB a template, must end below `$300000` after a full set's code;
the build's lowFill puts the pool at `$140000`);
`npm run pcs:data -- current` makes it for a roster set (`PCS_ROSTERS/sets/current`) in `output/pcs-current/` (steps 1-5
below, with the league's palettes from the native port's romleague and option B's settings). The data is per league: the
mod's prebuild copies `output/pcs-<league>/` (93-94 for the cartridge's and the Sega CD's rosters, else the league folder's
name) to `output/pcs/` and writes `output/pcs/SET.txt`. A preset (npm run mods) leaves pcsprites and shot block out, with a
note, when the league's set is not there.

**You don't have to run it (turnkey, Abdul 2026-12-13).** Every output folder gets `INPUTS.json`, a fingerprint of what
it was made from (`freshness.js`): the disc, Abdul's jersey fixes (`PCS_PALFIX`, NHL Classic's `draw/pcpalfix.c`), the
set's roster files, every data tool and the face-off map. The ROM build's prebuild (`pcsprites.js`) checks it and remakes
the data when it is missing or older than its inputs: only step 5 (about a minute) when just `tools/faceoff-map.json` or
`tools/fo7.py` changed, the whole pipeline (about 10 minutes) otherwise. The native port and NHL Classic run
`node mods/pcsprites/ensureData.js --into <their build folder>`, which does the same and copies the 93-94 data to
`build/pcs` and each league set to `build/rosters/<set>/pcs`. With no disc, roster sets or `Extracted/` it says so and the
build keeps the data that is there; with no disc but the roster sets and `Extracted/`, it remakes the crests alone
(`python3 mods/pcsprites/tools/focrest.py`, from the jersey tables step 5 left in the folder: `meta3.pkl`, `pcsfojt.bin`), so a
new crest pick, hand-made cell or rink colour reaches the ROM; a new face-off map waits for the disc.

**The face-off crest (`crest-engine.js`, Abdul 2026-12-13).** Step 5 (`tools/fo7.py`) draws each jersey's crest with
`node mods/pcsprites/crest-engine.js` (one JSON request a line on stdin, one answer a line on stdout): the logo fit in
10 x 8, turned 40 degrees, in a 16 x 16 cell, drawn in the jersey's colours by a method (M6 point sample by default; M1
snap, M3 Floyd-Steinberg, M4 ordered, M5 majority, M7 2x then majority, `now`, `full` colour) with the rink fallback
(rink colours of the same hue for logo colours the jersey can't show). On the cartridge (Abdul 2026-12-14) the rink-coloured
pixels are a 16 x 16 sprite on palette line 0 over each taker's crest (`pcsforink.bin`, the pcsfaceoff mod), and in the
crest list itself the nearest jersey colour, which shows with the pcsfaceoff mod's Crest colours set to Jersey only
(that setting takes `pcsfocr0.bin`, the crest drawn without rink colours, as before). `FO_CREST_RINK=0` leaves rink colours
out of the data altogether.
NHL9X Studio's previews use a copy of the same file. A league picks a method per jersey in
`<crests>/faceoff/picks.csv` (`team,jersey,method,rink`) and may hand-make a cell, `<crests>/faceoff/<TEAM>_<jersey>.png`
(16 x 16, each pixel snapped to the jersey's colours at every ROM size). `<crests>` is the league's `art/logos`, or
for 1993-94 NHL Classic's `look/art/crests`. Both are in the step 5 fingerprint.

## What you need

- Python 3 with `numpy` and `pycdlib` (`pip install numpy pycdlib`).
- Your NHL 95 PC disc image (`NHL95.iso`).
- This repo, built once from your cartridge so that `Extracted/NHL94/Graphics` exists (`npm run build:retail`).
- A roster-sets folder (`PCS_ROSTERS`): `sets/<set>/` with `pcjerseys.csv` (each jersey's PC colours), `colours.csv`
  (each jersey's Genesis palette), `teams.csv` and `rosters.ini`, plus `romcrests.txt` (crest cells for Genesis-only
  crests). The PC jerseys of every set are read; `PCS_SET=current` makes the data for `sets/current`.
- The NHL 94 Genesis C port: `mods/pc-sprite-gaps/XGAP.PPV` and `XBOX.PPV` (PC-style pictures for frames the PC
  never drew).
- EA-NHL-Tools: `NHL-exclusive-sprites-PC-colors/ppv_banks/X93G.PPV` and `X94G.PPV`.
- For a league cartridge (`PCS_SET=current`), the league's romleague output folder (`league.inc` and `league.bin`, the
  expansion mod's `LEAGUE_DIR`). This repo builds it with `node tools/league/romleague.js ROM SET OUT_DIR` (or `npm run league:check`).

Paths come from the environment (`tools/paths.py`). By default they assume the other repos sit beside this one:

| Variable | Default | What |
| --- | --- | --- |
| `PCS_ROSTERS` | (required) | the roster-sets folder above |
| `PCS_PALFIX` | none | optional fixes to the PC's HOMEPALS/AWAYPALS records: a C file with `{ side, team, offset, 0xVV }` lines |
| `PCS_WORK` | `output/pcs-work` | the working files below |
| `NHL94G_DIR` | this repo | its `Extracted/` |
| `NHL94_CPORT` | `../NHL94Genesis-C-Port` | the C port |
| `EA_NHL_TOOLS` | `../EA-NHL-Tools` | EA-NHL-Tools |
| `PCS_OUT` | `output/pcs` | where the ROM data goes |
| `PCS_LEAGUE` | `$PCS_ROSTERS/sets/current` | the league folder (`teams.csv`, `colours.csv`) for `PCS_SET=current` |

## The steps, in order

Run each step from `mods/pcsprites/tools`. The times are from a cloud run.

| # | Command | Reads | Writes (in `PCS_WORK` unless said) | Time |
| --- | --- | --- | --- | --- |
| 1 | `python3 extract.py NHL95.iso ../../../output/pcs-work/pc95.pkl` | the PC disc: player frames, palette, `HOMEPALS.BIN`/`AWAYPALS.BIN` | `pc95.pkl` | 1 s |
| 2 | `python3 group3.py` | `pc95.pkl`, every set's `pcjerseys.csv`, `tdef.json` (the part map) | `groups4.pkl`: each set's exact sub-templates at each reduction cap | 4 min |
| 3 | `python3 fallback2.py 1.6` | `groups4.pkl` | `fallback2_1.6.pkl`: the base templates for 1.6 MB of pool and every jersey's fallback with its dE | 5 min |
| 4 | `python3 lgpal.py LEAGUE_DIR` (only for `PCS_SET=current`) | `league.inc`, `league.bin` (the expansion mod's `LEAGUE_DIR`; `node tools/league/romleague.js ROM SET OUT_DIR` makes them) | `lgpal.json`: each team's cartridge home and away palettes | 1 s |
| 5 | `python3 rom.py` | all of the above, the cartridge's graphics, the PPV banks, the league folder, `PCS_CHOICES` | `PCS_OUT`: the `pcs*` files below, plus `layout3_<MAXP>.pkl` (a cache) in the work folder | 1-2 min |

Step 5 runs `gen7.py`, `box.py`, `benchup.py`, `anthem7.py` and `fo7.py` in one Python (they use gen7's templates), then `geom.py`, `lut7.py` and
`folut6.py`. You can run those last three again on their own (each reads what gen7 wrote to `PCS_OUT`).

### Step 5's settings (environment)

| Variable | Option B (the league cart, 12-08) | Meaning |
| --- | --- | --- |
| `PCS_SET` | `current` | `93-94` = the cartridge's 26 teams and stock palettes; `current` = the league in `PCS_LEAGUE` |
| `PCS_ANY_SEASON` | `1` for a league set (npm run pcs:data; `0` turns it off), unset = off when the tools run by hand | other seasons' jerseys in the jersey selector: the jerseys the roster sets beside the league give its teams, as more alternates after the league's own (newest set first, never a copy of one the team has, at most 8 alternates a team), named with their season in 14 characters ("Away 2025-26", "Stadium 25-26", "Alt 25-26"). They make no templates of their own (each falls back to the league's) and take their crest from their own league's art (`base.py` other_seasons, the native port's `rosters_set_other_seasons` alike) |
| `PCS_NBASE` | `5` for 93-94, `6` for a league set (npm run pcs:data; `--base4 N`: the 4 MB file's own data, N base templates, `output/pcs-<set>/base4/`) | base templates (in the 4 MB cartridge); the rest go to SSF2 banks |
| `PCS_EXTRA` | `12` (default) | SSF2 templates, one per 512 KB bank (`npm run pcs:data -- SET --banks 6,8,22,56` makes the data for the other ROM sizes in `output/pcs-SET/ssfN/`; `--reuse` runs only step 5 when steps 1-3's files are there) |
| `PCS_TABHIGH` | `1` | the jersey tables past 2 MB, beside the pool (a league cartridge has no room below 2 MB). The prebuild splits them (`output/pcs/pcstabs1.asm`, `pcstabs2.asm`): each table that fits goes in the room the pool's 128 KB alignment leaves before it, the rest after the pool |
| `MAXP` | `6` | most sprite pieces in a frame's layout |
| `PCS_CHOICES` | a picks file (`picks.json`) | optional: `{"set", "base": [two jerseys], "choices": {"TEAM side": "template jersey"}}`; without it the base is the first `PCS_NBASE` of step 3's and each fallback is the lowest dE |
| (league) `pcsprites.csv` | in the `PCS_ROSTERS` folder | optional: `team,jersey,base_template,ssf2_template` (Studio's Cartridge jerseys tab writes it). Each jersey's fallback on a plain cartridge (a base template) and with the SSF2 banks (any of the base and SSF2 templates); wins over `PCS_CHOICES`; a name that is not one of the ROM's templates is ignored (lowest dE) |
| `PCS_YOKE1` | unset (light); `medium` for the sizes a league's `rosters.ini` `rom_yoke1_medium` names (MB, 999 = unlimited; `PCS_YOKE1_MEDIUM` for 93-94), which `makeData.js` makes from steps 2-3 run again in `output/pcs-work-<set>-yoke1medium/` | yoke line 1 (0xA2): `tools/tdef.json` gives it the light shade, as NHL 95 PC paints it (Abdul 2026-12-21, every size); `medium` = the other yoke lines' shade. On its own template a jersey pays nothing for the light (all 132 current jerseys keep their level and colour count); jerseys sharing a template match it a little worse (current set, 6 templates: mean fallback dE 5.65 -> 6.03) |
| `PCS_ALIGN`, `PCS_GREYS`, `PCS_RW`, `PCS_FIT` | `1`, `1`, `80`, `1` (defaults) | template palettes in the cartridge's slot order; greys as team colours; role weight; fit on |

Option B in full:

```sh
export PCS_ROSTERS=/path/to/rosters PCS_SET=current PCS_NBASE=5 PCS_TABHIGH=1 MAXP=6 PCS_CHOICES=/path/to/picks.json
python3 lgpal.py /path/to/league-dir
python3 rom.py
```

Then build the ROM: `npm run build -- --mods expansion,season,...,pcsprites` makes the 4 MB cartridge and the SSF2 one
(10 MB, the banks appended; `node mods/pcsprites/ssf2.js in.bin out.bin` does that step by hand). [README.md](README.md)
explains what each data file is for in the ROM.

### What step 5 writes

| File | What |
| --- | --- |
| `pcspool.bin` | the base templates' tiles (4bpp), every frame piece inside one 128 KB block |
| `pcsbanks.bin` | the SSF2 templates, one 512 KB bank each (`PCSB` header); `ssf2.js` appends them |
| `pcstbl<n>.bin`, `pcsgeom.bin`, `pcslst.bin` | per-template frame tables, one shared geometry table, per-template tile lists |
| `pcsteams.bin`, `pcstpl.bin`, `pcsnum.inc`, `pcsnames.inc` | each jersey's template and 16 colours, the template list, the base count, template names for the boot screen |
| `pcslut.bin` | cartridge slot -> template slot (centre ice, banners; the build adds `pcsilut.bin`, the centre ice crest's own tables per jersey with the league's `art/ice/jersey/maps.csv` picks: `iceLut.js`, docs/CENTRE_ICE_ROM.md) |
| `pcsclut.bin`, `pcscrest.bin` | crest cell -> colour slot per jersey, crest maps per frame |
| `pcsfold.bin`, `pcsfolut.bin` | the face-off close-up's joint home/visitor slot table (the prebuild indexes it as `pcsfoix.bin`: a byte per team pair naming one of the distinct 32-byte groups; 2026-27 Current 43,808 -> 5,626 bytes) |
| `pcsbox.bin`, `pcsboxc.bin`, `pcscrowd.bin` | the penalty box men in each template, their crest map, the box men's crowd frame table |
| `pcsbnup.bin`, `pcsbnups.bin`, `pcsbnupl.bin` | the stand-up bench men (arena animations 6 and 7, `benchup.py`): the cartridge's 50 tiles in each template, the frames' pieces (tile = load index), each frame's tile runs (side, first tile, count) |
| `pcsalts.bin`, `pcsjname.bin`, `pcsjkeys.json` | the jersey selector: alternates per team (other seasons' after the league's own, `PCS_ANY_SEASON`), names ("Remix" for Hometown Remix, "Away 2025-26"), the jersey keys |
| `pcsanthem.bin`, `pcsalut.bin`, `pcsacrest.bin` | the selector's anthem skater: NHL 95 PC's anthem frame 369 through each template (480 bytes each), per jersey its two halves' templates, and the frame's crest pixels (coloured per jersey from `pcsclut.bin`) |
| `pcsfo.bin`, `pcsfocr.bin` (`pcsfocr0.bin` without rink colours), `pcsforink.bin` and `pcsforkxy.bin` (the rink crest sprite's tiles and place), `pcsfomap.bin`, `pcsfopak.bin` | the face-off close-up (`fo7.py`, the pcsfaceoff mod): FaceOff.anim's player frames 1-6 in NHL 95 PC's jersey parts (`tools/faceoff-parts.json`, Abdul's approved map) through every template (151 tiles each), each jersey's crest pixels (the league's logo art: `art/logos/source/jersey/TEAM_<jersey>.png`, else `dark/TEAM_altN.png` for an alternate, else `rgba/` or `dark/TEAM.png` by the jersey's brightness; the 1993-94 set: the look's `art/crests/1993-94_TEAM.png`; fitted to 10 x 8, turned 40 degrees, only on jersey and yoke pixels), each tile's place in a block, and the same-hand packing |
| `pcsfocrf.bin`, `pcsfoface.bin` | the native port's extras for the close-up (`fo7.py`): each jersey's crest in the logo's own colours, and the PC face (Abdul 2026-12-13, version D: `tools/faceoff-face.json`, every face pixel of frames 1-6 as light, mid, neck, jaw or eye, one list for every jersey; the port's Close-up faces row draws it, through the Skin tones row). The ROM's tiles keep the cartridge's two face shades |
| `meta3.pkl` | gen7's choices, for the later steps |

## Checks

- With the same work files, step 5 gives the same files, byte for byte, as the data of the 2026-12-08 league
  cartridge (CGY away + OTT away base), apart from the anthem skater, which is now drawn per template.
- Steps 2 and 3 use today's rosters. Re-running them after roster changes gives new groups. The current set now has
  more jerseys than on 2026-12-07 (alternates), so it makes more sub-templates. Keep the work files of a release if
  you need to rebuild it exactly.

## Files

| File | Part |
| --- | --- |
| `paths.py` | every path (environment, defaults) |
| `extract.py` | step 1: the PC frames from the disc |
| `common.py`, `flat.py`, `base.py`, `tdef.json` | jersey loading (PC palettes with `PCS_PALFIX`'s fixes, every set's `pcjerseys.csv`), the part map, flat colours and Abdul's shading rule |
| `sub.py`, `sub2.py`, `tiles.py`, `fam.py` | the reduction steps (`ops_for`, `at_level`), team colour families, slot partitions |
| `group3.py` | step 2: exact sub-templates |
| `fallback2.py` | step 3: base choice and fallbacks |
| `lgpal.py`, `setcfg.py` | step 4 and the set's teams and cartridge palettes |
| `ppv.py`, `gen.py`, `gen2.py`, `purify.py` | PPV banks, the cartridge's frames and sprite layout, slot assignment, the template palette clean-up (yoke and pants never share a slot; stripe rows) |
| `gen7.py`, `box.py`, `benchup.py`, `anthem7.py`, `fo7.py`, `geom.py`, `lut6.py`, `lut7.py`, `folut6.py`, `names.py` | step 5 |
| `focrest.py` | the face-off crests alone (`pcsfocr.bin`, `pcsfocr0.bin`, `pcsforink.bin`, `pcsforkxy.bin`, `pcsfocrf.bin`) from step 5's jersey tables, no disc: `python3 mods/pcsprites/tools/focrest.py` (same environment as `rom.py`; `freshness.js` runs it when there is no disc) |
| `rom.py` | runs step 5 |

Still to do: read the league folder's `pcsprites-templates.csv` and `pcsprites.csv` (the NHL9X Studio's Cartridge jerseys
tab writes them) in place of `PCS_CHOICES`.
