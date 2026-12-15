# NHL 92 score box (`scorebox92`)

NHL 92's score box in NHL 94: the cartridge's squared frame stays, and inside it the two teams' logos take the place
of their names, each team's score under its logo. Visitors on the left, the home team on the right, as in NHL 92 and
the native port's NHL 92 score box.

## The logos

Each logo is 16 x 16 pixels (4 tiles), made at build by `scoreBox92.js`:

1. The full-colour logo is made 16 x 16 the way the native port makes its score box logos (`crestShrink`: the logo
   fitted by its outline, 8 x 8 samples a pixel in linear light, a grey rim when its edge is mostly dark, a little
   sharpening). The logo fills 15 of the 16 pixels; one that gets the rim fills 14, so the rim stays round (the
   1993-94 Bruins and today's Kraken). The all-star teams' boxy shields get no rim.
2. A league's full-colour logo is then made firmer (`boxLogo`, 2026-12-14: Edmonton's came out grey). The average of
   step 1 turns a thin navy line on white into lavender grey. So the logo's own colours are found first
   (`keyColours`: its opaque pixels' colours, near ones joined in CIE Lab, under 1% of the logo or an anti-aliased
   blend of two others left out), and each averaged pixel is moved onto the nearest blend of two of them and pushed
   toward the blend's stronger end (`firmUp`). A blend with black keeps its in-between grey, which is what draws a
   thin light outline on the black box. The cartridge's 1993-94 logos in `logos/` stay as they are.
3. Each 8 x 8 tile then takes the palette line that draws it best: the team's own colours (palette line 2 for the home
   team's home colours, line 3 for the visitors' away colours; greys never take the skin colours 6, 7 and 14), the
   crowd's line 1 or the rink's line 0 (not its glimmer colour, which `ice-white` changes). Each pixel takes the
   nearest colour of that line by CIE Lab distance (2026-12-14; it was "redmean", which let a light grey stand in for a
   pale colour, so tiles took the rink's greys), and a dark logo colour does not take black, the box's own colour. The
   tile's line is the one with the least summed distance. No palette changes during play, so nothing costs time.
4. With the PC-style jerseys mod (`pcsprites`), the team's palette lines hold its jersey template's 16 colours, not
   the team's own colours the logo was drawn in (Florida's came out red and pink, 2026-12-14). So `Sb92Load` maps each
   pixel of a tile on the team's line through that jersey's slot table (`PcsLutOf`, the table the centre ice crest is
   drawn through: each team colour to the template's nearest) into a buffer on the stack and DMAs the buffer. Without
   `pcsprites` (`PCSPR` = 0) the tiles go straight from the ROM, as before.
5. With `pcsprites` the build also snaps the team's tiles against what that table really shows (`pcsShown`, from the
   pcsprites prebuild's `output/pcs/pcsjkeys.json`, `pcsteams.bin` and `pcslut.bin`: each slot through the jersey's slot
   table to its template's colour, for its SSF2 and its base template). Before (2026-12-14), the logo was snapped against
   the team's own colours and only then mapped, and where the jersey's template lacks a logo colour the box showed
   another: Calgary's visitors' C orange and white, Buffalo's and St. Louis's white, Montreal's home C white, Sweden's
   flag with red dashes. Now a pixel takes the slot that looks nearest in play, and a tile the jersey cannot draw takes
   the crowd's or the rink's line. Checked in play on a recommended current build, every team as visitors and at home.

Where the full-colour logos come from:

| League | Logo |
| --- | --- |
| The cartridge's | `logos/TEAM.png` here: the NHL's 1993-94 logos, already made 16 x 16 (step 1). The all-star teams (ASE, ASW) from the cartridge's own setup screen logo. |
| A league folder (`expansion`, `LEAGUE_SET`) | `art/logos/score/TEAM.png`: a logo drawn for the box (16 x 16 is used pixel for pixel; any other size is made small). Else `art/logos/dark/TEAM.png` (the logo for black; Toronto's is the all-white leaf, kept as it is: Abdul 2026-12-14) or `art/logos/rgba/TEAM.png` (full colour). Else this folder's logo when the team is the cartridge team of the same name. Else `art/logos/TEAM.png`. Else its art team's. |

The build lists, as warnings, teams that have no logo of their own.

## Making the logos again

The 26 files in `logos/` are made in two steps. Nothing but the 16 x 16 results is committed.

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | `python3 mods/scorebox92/tools/fetchLogos.py OUT` (needs `pip install cairosvg pillow numpy` and network access) | nhl.com's standings of 1994-03-01 (`api-web.nhle.com`), which name each team's logo that season, and those SVGs (`assets.nhle.com`; the dark-background one where nhl.com has one in more than one colour) | `OUT/1993-94_TEAM.png`: each logo full colour, 96 x 96, clear round it (rendered 1024 wide, the trademark marks cleared, fitted into 92 x 92 at 8 times the size, averaged 8 x 8 in linear light); `OUT/svg/` caches the downloads |
| 2 | `node mods/scorebox92/scoreBox92.js --logos OUT` | `OUT/1993-94_TEAM.png` (or `OUT/TEAM.png`; any size, transparent background) | `logos/TEAM.png`: `boxLogo` (`crestShrink` then `firmUp`, as every league logo; since 2026-12-15, was `crestShrink` alone), opaque over black, 16 x 16 RGBA, written by `png.js` `writePng` |

Checked 2026-12-08: step 1 gives the same 96 x 96 PNGs byte for byte as the ones the logos were first made from, and step 2
gave the 26 `logos/*.png` of then byte for byte. 2026-12-15 (Abdul: the 1993-94 logos looked muddy next to the current
league's) they were made again with `boxLogo` from the same 96 x 96 PNGs (NHLClassic `classic/look/art/crests/1993-94_TEAM.png`
are those files). The all-star teams' logos are not in `logos/`: the build takes them from the
cartridge's own setup screen logo (`cartLogo`, no rim).

## In the ROM

- `printscores1`: after the score box's frame, `Sb92Draw` DMAs the logos of the two teams on the ice now (8 tiles) to
  VRAM tiles `$6D8`-`$6DF` ($DB00-$DBFF), then writes their map cells and the two scores in place of the names.
  Plane B ends at $D000 and the sprite table starts at $DC00. A full-circle crest copies displaced rink tiles to
  `$69C`-`$6D7`; the logos stay at `$6D8`, past that copy and past the penalty-box men at `$680`. Loading the
  tiles at each draw keeps a highlight from another game (`StartHL2` sets other teams) and any screen that used that
  VRAM in between right.
- The logos are not put after the team blocks: that pushes `ExtraChars` up, and the face-off close-up already runs to
  tile $5FF, the last before plane B, so its last tiles landed in plane B and showed as garbage on the players.
- Data: 272 bytes a team (map attributes and tiles of the home and the away logo), about 8 KB for 28 teams, 10 KB
  for 37.

Checked in Genesis Plus GX: the cartridge's league, today's 37-team league with `expansion`, the all-mods ROM, the
pause menu's stats screens and the instant replay (the box comes back after each). 2026-12-14: Recommended current
(4 MB, with `pcsprites`), every one of its 37 teams' home and away logos in a game.
