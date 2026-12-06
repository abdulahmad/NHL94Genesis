# The expansion mod (more teams)

This mod builds a cartridge ROM whose league comes from a **roster set**, the same folders the C port plays (`teams.csv`, `players.csv`, `art/` …): for example the 32 NHL clubs of today plus national teams, 37 teams in all. `src/` stays the stock ROM; this mod is laid over a copy of it (docs/MODS.md).

## Start here: the sample league

```
npm run league:sample
LEAGUE_DIR=output/league-sample/league npm run build -- --mods expansion
```

The first command writes a made-up 32-team league (plus two all-star teams) as a roster set, and turns it into `league.inc` and `league.bin` with the C port (cloned beside this repo, or `PORT_DIR`). The second builds `output/nhl94-expansion.bin` with it. Add `,season` to the mods for a 32-team season (needs your NHL 95 Genesis ROM in the repo folder too). [sample/README.md](sample/README.md) explains every file, line by line, and how to make your own league from it.

## Build

1. In the C port, build its league tool and write the roster set as a cartridge league:

   ```
   make build/romleague
   build/romleague "NHL 94 (UE) [!].gen" path/to/rosters/sets/current /tmp/league
   ```

   It builds the roster set exactly as the port does (its own logos, centre ice, photos and banners in the cartridge's formats, past the cartridge's 1 MB), writes every team table the cartridge's code reads after that art, reads them back as the game would, and writes `league.bin` (everything from `$100000`) and `league.inc` (each table's address, the counts).

2. Here: tick `expansion` in `npm run mods` with `LEAGUE_DIR=/tmp/league` set, or `LEAGUE_DIR=/tmp/league npm run build -- --mods expansion` → `output/nhl94-expansion.bin`.

   With the season: `LEAGUE_DIR=/tmp/league npm run build -- --mods expansion,season` → `output/nhl94-expansion-season32.bin`. The mod sets `LEAGUE=32` itself.

The roster set's data is never committed: the ROM is built from it on your machine, as retail data is.

## How it works

- `league.bin` is placed at `$100000`, right after the cartridge's 1 MB. The retail first 1 MB keeps every address (the build stops if `ValidationRoutine` moves), because the league's tables point into it for every picture a team keeps of the cartridge's (an art team's logo, crowd, banner letters).
- Each per-team table keeps its retail bytes under a `_cart` label; the name the code uses (`TeamList`, `TeamPalettes`, `TeamLogoBitmaps`, `TeamGfxList`, `TeamSongs`, `TeamRatings`, `TeamLogoPalettes`, `FeaturedPictures`, `playoffseats`, `PlayerRecordOffsets`, `Teamblocksmap`, `TeamBitmaps`) is an equate to the league's table. `NumTeams`, `ASE` and `ASW` come from the league (its first two teams past the playoff teams take the all-star numbers).
- Code that cannot reach the new tables as it is goes through a same-size `jmp`/`jsr` to `src/expansion/league94.asm`:
  - **Top bar banners** (`setupTeamBlocksMap`): each team's 22 chars DMA'd straight from the ROM, a char at a time, by its row in the league's banner map (`LgBlockRow`). The cartridge loaded every team's tiles into VRAM, which more teams would overrun.
  - **Playoff tree** (`PlayoffScreen_doteam`): the team's row pair in that map.
  - **Setup screen banners** (`DrawTeamBitmap`): the team's own 22 tiles (`LgBannerTiles`) into the setup screen's 22 chars, remapped for the visitors as `LoadSetupTiles` remaps.
  - **Team line names** (`PrintOptTeamName`): the league's names (`LgOptionTeamNames`), in place of the two New York special cases.
  - `movea.w #TeamList,An` (word addresses) became `movea.l (TeamList_cart).w,An`: the retail table's first long holds the league's `TeamList` address.
- **Save RAM:** the cartridge's 28 teams keep their records where they are. Teams past them keep their crowd records from `XCrowdRecBase` (after the name log, `$E20`) and their players' records after those, as the port keeps a roster set's, below the line data at `$1EF6`.

## With the season mod

- The season code moves the cartridge's first 1 MB, so the league's pointers into it move with it: the build assembles a retail reference first, then `mods/expansion/relocLeague.js` moves every pointer `league.rel` lists (romleague writes the list) to the same label in the season build, checking 16 bytes at each, before the final assemble.
- The season's tables come from the roster set (romleague's `season()`): its schedule (`LgSeasonSchedule`), calendar (first month, days per month, first column and day), the standings groups by its divisions and a banner set for the season screens (`LgSeasonBlocks`).
- **Save RAM (32 KB):** the 32-team season fits by dropping `SRSavedLines1-3` (NHL 95 only checks and fixes them; nothing writes them) and by sharing room between the regular season and the playoffs: after the playoff data come the season's game results and its highlights (4 bytes a game, which NHL 95 also keeps over its playoff data), with the playoffs' player stats over them past the playoffs' own results. `SetupPlayoffs` clears the results before the playoffs, as NHL 95 does, and no highlights are saved in the playoffs. The save ends at `$7810`.
- Roster ids for teams 30 on (main #334): a roster id's high byte `$1E` means a created player, so with more than 30 teams, teams 30 on are stored as `$1F` with the team in the slot byte's high bits.

## Status

- Done: exhibition and playoff games with 37 teams (the 2026-27 set: 32 clubs and 5 national teams), every team's logo, banners, names, centre ice and rosters; the 32-team playoff tree.
- Done: the 32-team season on the cartridge (checked in Genesis Plus GX): the set's 84-game schedule from September 29, its divisions and standings, every team's banners on the season screens, simulated to the end with every team at 84 games, then single-game and best-of-seven playoffs to the Cup, the awards and the next season.
- Next: the calendar's month art for September, May and June (NHL 95 draws October to April), the setup screen's first teams from `rosters.ini`.
- The ROM is 2 MB with the 2026-27 set (791 KB of league; the season ROM ends at `$1F7327`). With `organ` too the ROM is 4 MB: organ's streams go past 2 MB through the Sega mapper (`docs/MODS.md`, "What fits"). A league past 2 MB itself needs the save RAM switch (`mods/season/docs/PLAN_DYNAMIC_SAVE_SRAM.md`, phase 2).
