# The sample league: a starting point for your own

The expansion mod builds a cartridge with your own league: more teams, your own names, players, divisions and schedule.
A league has two forms:

1. A **roster set**: a folder of text files you write and edit (a spreadsheet will do). It is the same format the C port
   plays ([NHL94Genesis-C-Port docs/ROSTERS.md](https://github.com/abdulahmad/NHL94Genesis-C-Port/blob/main/docs/ROSTERS.md)).
2. **`league.bin` + `league.inc`**: that set turned into the cartridge's own tables by the C port's `build/romleague`.
   The ROM build includes these two files. You never edit them by hand.

`makeSampleLeague.js` does both steps for a made-up league, so you can see every file and build a ROM straight away.

## Try it

You need your NHL 94 Genesis ROM in this repo's folder (any file name) and the C port cloned beside this repo
(`../NHL94Genesis-C-Port`; or set `PORT_DIR`).

```
npm run league:sample
LEAGUE_DIR=output/league-sample/league npm run build -- --mods expansion          # -> output/nhl94-expansion.bin
LEAGUE_DIR=output/league-sample/league npm run build -- --mods expansion,season   # -> a 32-team season
```

The season build also needs your NHL 95 Genesis ROM in the repo folder (any file name), for the season screens' art.

The script writes:

```
output/league-sample/
  set/                 the roster set (step 1): edit these
    rosters.ini        the league's name, how many teams play for the Cup (32), the setup screen's first two teams
    teams.csv          34 teams: 32 clubs, then the two all-star teams
    goalies.csv        2 goalies a team
    players.csv        19 skaters a team (4 C, 4 LW, 4 RW, 3 LD, 4 RD)
    divisions.csv      which division and conference each club plays in (the season)
    schedule.csv       84 games a club, from October 1 (the season)
  league/              the cartridge's tables (step 2): do not edit
    league.bin         the data, placed at $100000 (right after the cartridge's own 1 MB)
    league.inc         where each table is in it, for the assembler
    league.rel         the pointers into the cartridge's first 1 MB (moved when the season mod moves that code)
```

## The roster set, file by file

**teams.csv**: one row a team, in the order the game lists them. The first 32 (`playoff_teams` in rosters.ini) are
the league's clubs; the next two get the cartridge's two all-star numbers (East and West all-stars), so keep two there.

```
team,city,nickname,arena,conference,art,rating,offense,defense,pp,pk,home,away,songs,banner
HBR,Harbor City,Gulls,Gull Pier Arena,west,SJ,62,,,,,,,,
```

- `team` is the abbreviation the other files use.
- `art` names a cartridge team (`ANH BOS BUF CGY CHI DAL DET EDM FLA HFD LA MTL NJ NYI NYR OTW PHI PIT QUE SJ STL TB TOR
  VAN WSH WPG ASE ASW`). Your team shows that team's logo, colours and songs until you give it art of its own (the port's
  ROSTERS.md, "The art": logos, banners and photos go in `set/art/`). The sample uses only the cartridge's art, so
  Harbor City wears San Jose's logo.
- Empty numbers (offense, defense, power play ...) take the art team's.

**goalies.csv / players.csv**: one row a player: team, number, name and the 14 ratings (0-15; the cartridge's players are
mostly 1-6). Skaters also have `pos` (C, LW, RW, LD, RD, or F / D). A team needs 2-4 goalies, 9-15 forwards and 6-15
defensemen, 26 players at most. `handed_fighting` packs two things: bit 0 = right handed, bits 1-3 = fighting.

**divisions.csv** (season only): the 32 clubs in four divisions of eight, named `Pacific`, `Central` (west), `Atlantic`
and `Metropolitan` (east). The season's standings screens are built for those four.

**schedule.csv** (season only): `date,away,home`, one game a row, in date order. Every club needs 84 games (the season's
`LeagueGames`); the season must fit in 255 days from September to June, and the whole schedule in 4 KB on the cartridge
(about 1,900 games: plenty for 1,344).

## league.inc, line by line

romleague writes it, and the expansion mod's code reads only these names. A few, from the sample:

```
LgBytes equ $1A3FC            ; size of league.bin
LgEnd equ $11A3FC             ; where it ends in the ROM ($100000 + LgBytes)
LgTeams equ 34                ; teams in the set (32 clubs + 2 all-star teams)
LgPlayoffTeams equ 32         ; clubs that play for the Cup (rosters.ini playoff_teams)
LgTeamList equ $10C934        ; the team records (names, players, lines): the cartridge's TeamList, bigger
LgTeamPalettes equ $111FD4    ; ... one Lg name for each of the cartridge's per-team tables
LgSeason equ 1                ; 1: the set has a schedule and divisions, so the season tables below exist
LgSeasonSchedule equ $113548  ; the schedule in the cartridge's format (a day count, then each day's games)
LgStandingsGroups equ $114072 ; the four divisions' teams
LgFirstTeam1 equ 1            ; the setup screen's first teams (rosters.ini team1 / team2)
LgArtTitleScreenImg equ $000000  ; Lg Art names: shared art the set replaces; 0 = the cartridge's own
```

## Your own league

1. Copy `output/league-sample/set/` somewhere and change it: names, players, ratings, divisions, schedule. Add more
   teams if you like: past the 32 clubs and the two all-star teams, more teams play exhibitions (the 2026-27 set has
   five national teams there).
2. Turn it into a league: `node mods/expansion/sample/makeSampleLeague.js --set path/to/your/set`
   (it writes `output/league-sample/league/` and prints the build command).
3. Build with `LEAGUE_DIR=output/league-sample/league npm run build -- --mods expansion` (`,season` for the season).

If something is wrong in the set, romleague says which file and line. The port can check a set on its own:
`build/nhl94 --rom "NHL 94.gen" --check-rosters path/to/your/set`.

Keep your league out of this repository: a set made from real teams and players, and every `league.bin`, stay on your
machine (`output/` is not committed).
