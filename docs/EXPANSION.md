# The expansion build (more teams)

This branch builds a cartridge ROM whose league comes from a **roster set**, the same folders the C port plays (`teams.csv`, `players.csv`, `art/` …): for example the 32 NHL clubs of today plus national teams, 37 teams in all. `main` stays the faithful retail disassembly; nothing here changes a retail build (`npm run build:retail` still prints MATCH).

## Build

1. In the C port, build its league tool and write the roster set as a cartridge league:

   ```
   make build/romleague
   build/romleague "NHL 94 (UE) [!].gen" path/to/rosters/sets/current /tmp/league
   ```

   It builds the roster set exactly as the port does (its own logos, centre ice, photos and banners in the cartridge's formats, past the cartridge's 1 MB), writes every team table the cartridge's code reads after that art, reads them back as the game would, and writes `league.bin` (everything from `$100000`) and `league.inc` (each table's address, the counts).

2. Here: `LEAGUE_DIR=/tmp/league npm run build:expansion` → `output/nhl94-expansion.bin`.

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

## Status

- Done: exhibition and playoff games with 37 teams (the 2026-27 set: 32 clubs and 5 national teams), every team's logo, banners, names, centre ice and rosters; the 32-team playoff tree.
- Next: the season with 32 teams (`SEASON=1` with the league: its save must fit the cartridge's save RAM), the setup screen's first teams from `rosters.ini`, and the season screens' banners.
- The ROM is 2 MB with the 2026-27 set (745 KB of league). A bigger league or the season assets past `$200000` need the save RAM switch (`docs/PLAN_DYNAMIC_SAVE_SRAM.md`, phase 2).
