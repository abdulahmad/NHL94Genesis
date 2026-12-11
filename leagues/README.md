# Leagues

Your custom league folders live here (everything in this folder but this file is ignored by git: a league is built from
your own ROMs, so it is never committed). NHL9X Studio's demo roster sets ship in the `studio-leagues` git submodule
(`git submodule update --init studio-leagues`, or set `STUDIO_LEAGUES` to that repo's `leagues/` path); the mods menu lists
them after the cartridge and Sega CD rows. The optional `leagues/segacd` cache (`npm run league:new -- segacd --from segacd`)
is ignored too. A league folder is a set of spreadsheets and pictures: who plays, their ratings, lines, colours, logos,
banners, centre ice and photos. The same folder plays in the native port (NHL94Genesis-C-Port, its `rosters/` folder) and
builds a cartridge ROM here with the `expansion` mod.

## Make one

```
npm run league:new -- my-league                      # NHL '94's teams, from your NHL 94 ROM, into leagues/my-league
npm run league:new -- sega-cd --from segacd          # NHL '94 on the Sega CD
npm run league:new -- 1993-94 --from 1993-94-opening # the 1993-94 opening night rosters (or 1993-94-deadline)
npm run league:new -- nhlpa93 --from nhlpa93         # NHLPA Hockey '93 (its ratings on NHL 94's scale)
npm run league:new -- nhl95 --from nhl95             # NHL '95
```

Put the ROMs in this repository's folder under any name (or name them: `NHL94_ROM`, `NHLPA93_ROM`, `NHL95_ROM`). They are
read by the native port (clone it beside this repository, or set `PORT_DIR`), as data, never run.

## Change it

Open the `.csv` files in any spreadsheet and the `art/` pictures in any paint program, or use NHL9XStudio's **League**
editor (add and remove teams and All-Star teams, players, ratings, lines, jerseys). Every file and column is described in
the native port's [docs/ROSTERS.md](https://github.com/abdulahmad/NHL94Genesis-C-Port/blob/main/docs/ROSTERS.md).

## Check it and build a ROM

```
npm run league:check -- leagues/my-league            # every rule it breaks for a cartridge, then what a cartridge leaves out
npm run league:check -- leagues/my-league --season   # the same with the season mod (32 teams, divisions.csv, schedule.csv)
npm run league:check -- leagues/my-league --fix      # first mend what spreadsheets do (below), then check
LEAGUE_SET=leagues/my-league npm run build -- --mods expansion          # -> output/nhl94-expansion.bin
LEAGUE_SET=leagues/my-league npm run build -- --mods expansion,season   # a 32-team season
npm run mods -- season --league my-league                                # the same through the mods menu's League row
```

`league:check` also lists what it can mend (`fixable ...`), and `--fix` mends it in the folder (`tools/league/fix.js`;
NHL9XStudio's League editor has the same fixes as buttons). Only what loses nothing you meant: file names in the wrong
case (`Teams.CSV`), semicolons or tabs between cells (a spreadsheet in a European language), Excel's byte order mark,
accents and curly quotes (the files are plain ASCII), empty rows, a row pasted twice, a team in small letters or renamed
in `teams.csv` alone (the other files and pictures follow), rows for a team the league doesn't have (not its players),
colour words that lost their leading zeros (`222` -> `0222`), odd Genesis digits (`0EE9` -> `0EE8`), a spreadsheet's dates
(`10/7/2026` -> `2026-10-07`), ratings out of range, names too long (first names to initials), lines naming a player the
team no longer has (made again from the roster's order), photos of nobody, and PC-style jersey fallbacks to a template
the ROM doesn't have. Pictures stay PNG (lossless): a JPEG is reported, never converted.

## Open a built ROM again

A ROM built with a league can be opened again as that league, by the native port (`build/romleague --export NHL94ROM
output/nhl94-expansion.bin leagues/back`, or `nhl94 --export-rosters DIR --from output/nhl94-expansion.bin`) and by
NHL9XStudio's League editor (New from: another game's ROM). romleague ends the league with a versioned directory of its
tables (the port's docs/ROSTERS.md "A league in a ROM"), and the build keeps the folder's own text files in the ROM too
(`tools/league/files.js`: about 50 KB zipped, laid after the game's code, so it may pass 2 MB), so `rosters.ini` and every
`.csv` come back word for word. `LEAGUE_FILES=none` (the League files in the ROM setting) leaves them out: the league then
comes back from the tables alone (positions F and D, no PC jerseys, divisions or schedule). Full-colour art is never in
the ROM. Each part has a version number: newer tools read every older version, and older tools refuse a newer one by name.

The build checks the folder first and stops with the list when a rule is broken. The rules a cartridge adds to the native
port's:

| Rule | Why |
|---|---|
| Two teams or more after the playoff teams | the first two take the cartridge's All-Star numbers (ASE, ASW) |
| The league fits in the ROM's second MB (it starts at $100000 and must end before $200000) | a league past 2 MB needs the save RAM switch, not built yet |
| With the season: 18 to 32 teams in the season (`playoff_teams`) | the season mod's league build (`LEAGUE=32`) plays up to 32 teams |
| With the season: `divisions.csv` puts every team of the season in a division (2 to 8 teams each) | the season's standings |
| With the season: `format.ini` (or the conferences in `divisions.csv`): 1 or 2 conferences of at most 3 divisions, names up to 20 / 14 letters, 16 playoff places, `division_spots` that fit each conference, a final of 7 games or 1, `overtime` tie or shootout | how the league's season and playoffs run (the port's docs/ROSTERS.md "divisions.csv, format.ini and schedule.csv") |
| With the season: `schedule.csv` in date order, only the 32 playoff teams, September 1 to June 30, 255 days at most, and 1 byte a day plus 2 a game within 4 KB | the season's schedule room |
| `pcsprites-templates.csv` (the PC-style jerseys mod): each `template` a team's home or away jersey (`STL away`), `bank` 0 (a base template), 8 and up (an SSF2 bank) or empty (the build picks) | the templates the mod builds |
| `pcsprites.csv`: `team`, `jersey` home or away, `base_template` empty (automatic) or a base template (bank 0) | the jersey's fallback on a cartridge without the SSF2 banks |

And what a cartridge leaves out (said as warnings, never stopping the build): the full-colour art (`art/logos/rgba`,
`art/logos/dark`, `art/ice/rgba`, `text`, `line`, `art/photos/colour`, `full48`), the PC sprites' jerseys (`pcjerseys.csv`), the
alternate jerseys (`colours.csv` alt1 ... alt8), the fourth lines (`lines.csv` F4: played with the fourlines mod), the shared art (`art/game`),
`rosters.ini`'s `team1`, `team2` and `hiscore_screen`, and `divisions.csv` / `schedule.csv` without the season.
