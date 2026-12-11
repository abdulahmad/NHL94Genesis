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
2. Each 8 x 8 tile then takes the palette line that draws it best: the team's own colours (palette line 2 for the home
   team's home colours, line 3 for the visitors' away colours; greys never take the skin colours 6, 7 and 14), the
   crowd's line 1 or the rink's line 0 (not its glimmer colour, which `ice-white` changes). Each pixel takes the
   nearest colour of that line. No palette changes during play, so nothing costs time.

Where the full-colour logos come from:

| League | Logo |
| --- | --- |
| The cartridge's | `logos/TEAM.png` here: the NHL's 1993-94 logos, already made 16 x 16 (step 1). The all-star teams (ASE, ASW) from the cartridge's own setup screen logo. |
| A league folder (`expansion`, `LEAGUE_SET`) | `art/logos/score/TEAM.png`: a logo drawn for the box (16 x 16 is used pixel for pixel; any other size is made small). Else `art/logos/dark/TEAM.png` or `art/logos/rgba/TEAM.png` (full colour). Else this folder's logo when the team is the cartridge team of the same name. Else `art/logos/TEAM.png`. Else its art team's. |

The build lists, as warnings, teams that have no logo of their own.

## Making the logos again

The 26 files in `logos/` are made in two steps. Nothing but the 16 x 16 results is committed.

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | `python3 mods/scorebox92/tools/fetchLogos.py OUT` (needs `pip install cairosvg pillow numpy` and network access) | nhl.com's standings of 1994-03-01 (`api-web.nhle.com`), which name each team's logo that season, and those SVGs (`assets.nhle.com`; the dark-background one where nhl.com has one in more than one colour) | `OUT/1993-94_TEAM.png`: each logo full colour, 96 x 96, clear round it (rendered 1024 wide, the trademark marks cleared, fitted into 92 x 92 at 8 times the size, averaged 8 x 8 in linear light); `OUT/svg/` caches the downloads |
| 2 | `node mods/scorebox92/scoreBox92.js --logos OUT` | `OUT/1993-94_TEAM.png` (or `OUT/TEAM.png`; any size, transparent background) | `logos/TEAM.png`: `crestShrink` (step 1 above), opaque over black, 16 x 16 RGBA, written by `png.js` `writePng` |

Checked 2026-12-08: step 1 gives the same 96 x 96 PNGs byte for byte as the ones the logos were first made from, and step 2
gives today's 26 `logos/*.png` byte for byte. The all-star teams' logos are not in `logos/`: the build takes them from the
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
pause menu's stats screens and the instant replay (the box comes back after each).
