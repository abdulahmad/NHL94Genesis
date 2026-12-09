# The expansion mod (more teams)

This mod builds a cartridge ROM whose league comes from a **roster set**, the same folders the C port plays (`teams.csv`, `players.csv`, `art/` …): for example the 32 NHL clubs of today plus national teams, 37 teams in all. `src/` stays the stock ROM; this mod is laid over a copy of it (docs/MODS.md).

## Start here

```
npm run league:new -- my-league                 # a league folder from your NHL 94 ROM: leagues/my-league
                                                # (--from segacd, 1993-94-opening, nhlpa93, nhl95: leagues/README.md)
npm run league:check -- leagues/my-league       # every rule it breaks for a cartridge
LEAGUE_SET=leagues/my-league npm run build -- --mods expansion
```

`league:new` writes a league folder (a roster set: the native port's format, its `docs/ROSTERS.md`) to edit in a
spreadsheet and a paint program, or in NHL9XStudio's League editor. `LEAGUE_SET` checks it (the same list
`league:check` prints: the build stops when a rule is broken, and says as warnings what the cartridge leaves out), has
the native port's `build/romleague` write it as the cartridge's tables, and builds `output/nhl94-expansion.bin`. Add
`,season` to the mods for a 32-team season (`--season` on the check; needs your NHL 95 Genesis ROM in the repo folder
too). [leagues/README.md](../../leagues/README.md) lists every rule.

Centre ice: each team's crest in the ROM is the folder's `art/ice/TEAM.png` (48 x 32, the home palette). A folder can also hold
`art/ice/turned/TEAM.png`, the team's logo turned the way its arena paints it. Build with `LEAGUE_CREST=turned` to use those
(teams without one keep `art/ice/`). **`LEAGUE_CREST=full`** uses `art/ice/full/` and the split loader in `league94.asm`
(`XLoadHomeTeamGfx`: tiles in the rink set plus VRAM `$6F0–$6FF` and `$7C0–$7DF`. The header and the map patches are little-endian. Play's 64-sprite table stays at `$DC00`, so `$6F0` is already free; rink tiles the crest overwrites are copied to char `$69C`, between the penalty-box men and the score-box logos. The tiles are the home palette and the loader draws them in that line, including the ring. Where the centre line crosses the crest, only the line's red marks are added, so the crest shows between them). See [docs/CENTRE_ICE_ROM.md](../../docs/CENTRE_ICE_ROM.md).
Regenerate league art with NHLClassic `classic/rosters-modern/` (`icecolours.py`, `centre.py`). The cartridge's
full circle is that same `art/ice/rgba` and `art/ice/text`, quantized by `mods/expansion/tools/composeIceFull.py`
(`python3 mods/expansion/tools/composeIceFull.py path/to/league-set --all`). A `LEAGUE_CREST=full` build runs it
again before packing, so the ROM is not left on an older `art/ice/full`. To smoke-test **`LEAGUE_CREST=full`** locally,
`mods/expansion/tools/packIceFullSmoke.sh` runs compose for every team, then `build/romleague --ice full` into a temp
folder (`mods/expansion/tools/packIceFullSmoke.sh path/to/league-set` with the NHL 94 retail ROM in the repo folder, or pass the ROM as a second argument).
**`LEAGUE_CREST=realistic`** is a picker label only: full-colour `art/ice/rgba` is not packed into ROMs; quantize to `art/ice/` first
(`icecolours.py`). A crest saved as an indexed PNG in the crowd's palette (`EE8 CCC 888 444 222 08C 06A 000
822 600 042 020 04A 006 66A 246`, the in-play palette line 1) is drawn in the crowd's colours, the same in every game, not the
home team's: the 2027 All-Star Game's centre ice of the all-star teams. romleague marks the crest (its first byte, 1) and
`XCrowdIce` (league94.asm, from the end of `dodmalist`) writes those rink cells again with line 1.

`npm run league:sample` makes a made-up 32-team league with divisions and a schedule ([sample/README.md](sample/README.md)
explains every file, line by line).

## Build by hand

1. In the native port, build its league tool and write the league folder as a cartridge league:

   ```
   make build/romleague
   build/romleague "NHL 94 (UE) [!].gen" path/to/league /tmp/league
   ```

   It builds the league exactly as the port does (its own logos, centre ice, photos and banners in the cartridge's formats, past the cartridge's 1 MB), writes every team table the cartridge's code reads after that art, reads them back as the game would, and writes `league.bin` (everything from `$100000`) and `league.inc` (each table's address, the counts).

2. Here: `LEAGUE_DIR=/tmp/league npm run build -- --mods expansion` → `output/nhl94-expansion.bin` (`,season` for the season: the mod sets `LEAGUE=32` itself). `LEAGUE_DIR` skips the checks.

The league's data is never committed: the ROM is built from it on your machine, as retail data is.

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

## Opening the ROM again

`league.bin` ends with romleague's league directory (`LgDirectory`: where its tables and pictures are, with a version
number), and `getLeague.js` writes `output/obj/league-files.bin` (`tools/league/files.js`: the league folder's
`rosters.ini` and `.csv` files, zipped), which `expansion/league_files.asm` lays after the game's code (`includeHigh`).
The native port's `romleague --export` and NHL9XStudio read a built ROM back as its league from them
([leagues/README.md](../../leagues/README.md), "Open a built ROM again"). `LEAGUE_FILES=none` leaves the files out.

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
