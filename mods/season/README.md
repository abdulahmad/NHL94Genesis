# Season mode (`season`)

NHL 95's season mode in NHL 94: New Season and Continue Season, a saved campaign in battery RAM, schedule, standings, stats, playoffs, awards, trades, create and sign players, in the 94 look. Needs an NHL 95 Genesis ROM for its art: in the repo folder under any file name (or NHL95_ROM, or ../NHL95Genesis/lst/nhl95.bin). LEAGUE=32 makes the league build (up to 32 teams; the league's format.ini sets its conferences, divisions, games and playoffs).

## How it works

NHL 95's season mode in the 94 look. The design and its checks are in [docs/](docs/): [season_mode_port_plan.md](docs/season_mode_port_plan.md), [SEASON_LARGE_LEAGUE.md](docs/SEASON_LARGE_LEAGUE.md) (32+ teams), [PLAN_DYNAMIC_SAVE_SRAM.md](docs/PLAN_DYNAMIC_SAVE_SRAM.md) (the save) and [SEASON_SMOKE.md](docs/SEASON_SMOKE.md) (how to smoke-test a build).

From `src/season/controller94.asm`:

```text
Controller setup before name entry and the scouting report. Ported from NHL 95 goal95.asm (new in 95).
Runs from Opening2 when SEASON=1. Practice Mode UI only appears when sflags9 bit 7 is set (never in this port).
Pad 1 starts on home, or in the playoffs on the user's playoff team (NHL 96 Genesis's SetContTeams).
```

From `src/season/create94.asm`:

```text
New in 95: Create Player. The list, the letter grid, the rating pool and the save
into the created-player records.
```

From `src/season/look94.asm`:

```text
The 94 look for the season screens: the EA SPORTS background of the matchups and playoff screens,
a framed title box and a framed panel behind the text, the 94 frame and fonts.
Palette lines: 0 = the background's first line (black, greys, white, yellow, cyan, blues: fonts,
frames, titles), 1 = its second line (team blocks); 2 and 3 are left to the screen (logos).
```

From `src/season/schedule94.asm`:

```text
New in 95: the season schedule, one record for each day of the season with the games played
on it.
```

From `src/season/season94.asm`:

```text
New in 95: season setup, the season header, games today and a simulated day. New Season
shows the setup screen, stores the header, and leaves the traded rosters and created
players in the battery. Continue Season opens on the saved day.
```

From `src/season/setupmenu94.asm`:

```text
Season mod: the game setup menu as NHL 95 shows it (setup95.asm FixModeOptions: setuplines /
setupshown). Each Play Mode shows only the lines it uses, and the Players line is gone: the
Controller Setup after the menu (SetContTeams, controller94.asm) picks every pad's side, so OptNOP
stays One - Home (1), never Demo. From GameSetUpSeason in place of the cartridge's GameSetUpMenu,
whose routines it calls (ChangeOption, PrintOptionValue, SetFrameRect ...). Line d7 = 2 * the line,
the offset from OptPlayMode, as in optsetup94.asm; the menu's row of a line = the shown lines before
it. The lines (the extra ones from $12 are the msu / fight / cpu mods', setuplines94.asm):
  Trade Players (8): Play Mode, Team 1, Team 2.
  New / Continue Season, Create, Sign, Release (6, 7, 9, $A, $B): Play Mode alone.
  Shootout (4): no Per. Length, User Records, Penalties, Line Changes or Fighting.
  With the fight mod, Fighting is the line below Penalties (setuplines94.asm SXReal).
  No save RAM: no User Records.
The cursor also skips the lines a mode shows but does not let you change, as the cartridge does:
Continue Playoffs' teams, Team 2 in new playoffs (Team 1's frame holds both).
```

From `src/season/ticker94.asm`:

```text
Season mod: the out-of-town scores of a human season game are today's other games with their real
results. When a human game is picked (SeasonMain .play) the day's computer games are simulated first
(SimDayGames), so their results are in when the game starts; the ticker (scoreboard94.asm) shows
those games, one period at a time, and ends each on its real score. A one-goal game reaches the end
of the 3rd tied, without the winner's last goal, and asks for a highlight as the cartridge's close
games do; after the highlight (or Start skipping it) the game ends on its real score.
gstruct for these games: gst1 / gst2 home / away, gspotwins / gspobwins the real home / away goals
(series wins: there are no cartridge playoffs in a season game), gsflags bit 7 set.
```

From `src/season/trade94.asm`:

```text
New in 95: rosters and trades. Season rosters live in save RAM. The Trade Players
screen checks a trade against the rules, asks the general manager, then makes the trade.
```

From the prebuild `extractSeasonAssets.js`:

```text
Season-image graphics, copied out of the NHL 95 ROM. The retail prebuild does not run this.
Looks for the ROM at NHL95_ROM, then in the repo's root folder by its content (any file name: tools/roms.js), then in
an NHL95Genesis clone beside this repo.
```

## Build

```
npm run build -- --mods season
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Assembler defines: `SEASON=1` (in `modsrc/moddefs.inc`).
- Its code goes after the 1 MB fill: `season/schedule94.asm`, `season/create94.asm`, `season/injury94.asm`, `season/highlights94.asm`, `season/trade94.asm`, `season/season94.asm`, `season/controller94.asm`, `season/playoff94.asm`, `season/awards94.asm`, `season/cup94.asm`, `season/look94.asm`, `season/setupmenu94.asm`, `season/ticker94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs
- your NHL 95 Genesis ROM in the repo folder under any file name (`tools/roms.js` `nhl95`), or `NHL95_ROM`, or an NHL95Genesis clone beside this repo (`lst/nhl95.bin`)

## Data it makes, step by step

Nothing a step reads from a game is committed: it writes under `Extracted/`, `output/` or `modsrc/`, which git ignores (except where a step says it writes a committed file).

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | (automatic) `node mods/season/extractSeasonAssets.js` (prebuild) | the NHL 95 ROM's season screens | the season pictures under `Extracted/`, and the GM Decision picture through `seasonGMCutout.js` (`GMCutoutMap.map.jim`: the general manager cut out of 95's Create Player room) |
| 2 | (check) `node mods/season/checkSaveLayout.js [--season] [teams ...]` | `equals.inc`'s save rules | exit 1 when the save band does not fit (default 28 and 34 teams) |

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 71 hooks into the stock code (below) |
| `checkSaveLayout.js` | checkSaveLayout.js â retail save band math from equals.inc rules (no assembler). |
| `docs/PLAN_DYNAMIC_SAVE_SRAM.md` |  |
| `docs/SEASON_LARGE_LEAGUE.md` |  |
| `docs/SEASON_SMOKE.md` |  |
| `docs/season_mode_port_plan.md` |  |
| `extractSeasonAssets.js` | Season-image graphics, copied out of the NHL 95 ROM. |
| `seasonGMCutout.js` | GM Decision picture for the season build: the general manager at his desk from the 95 Create Player background (CreateBgMap), cut out of his room so he stands on the 94 EA SPORTS background. |
| `src/season/awards94.asm` | End-of-season awards. |
| `src/season/controller94.asm` | Controller setup before name entry and the scouting report. |
| `src/season/create94.asm` | New in 95: Create Player. |
| `src/season/cup94.asm` | Stanley Cup celebration screen. |
| `src/season/highlights94.asm` | Season game highlights save and NHL HIGHLIGHTS screen (ported from NHL 95 stats95.asm). |
| `src/season/injury94.asm` | Multi-game season injuries (ported from NHL 95 injury95.asm). |
| `src/season/look94.asm` | The 94 look for the season screens: the EA SPORTS background of the matchups and playoff screens, a framed title box and a framed panel behind the text, the 94 frame and fonts. |
| `src/season/playoff94.asm` | Playoff seeding, schedule, series tracking, and PlayoffTreeScreen. |
| `src/season/schedule94.asm` | New in 95: the season schedule, one record for each day of the season with the games played on it. |
| `src/season/season94.asm` | New in 95: season setup, the season header, games today and a simulated day. |
| `src/season/season_divisions.inc` |  |
| `src/season/season_save_layout.inc` |  |
| `src/season/season_work_ram.inc` |  |
| `src/season/seasonstandcal94.asm` | Standings and team schedule calendar (ported from NHL 95 season95.asm). |
| `src/season/seasonstats94.asm` | Season player and team stats screens and league leaders (ported from NHL 95). |
| `src/season/setupmenu94.asm` | Season mod: the game setup menu as NHL 95 shows it (setup95.asm FixModeOptions: setuplines / setupshown). |
| `src/season/sim_team_scoring_extra.inc` |  |
| `src/season/simgame94.asm` | Simulated game player stats (ported from NHL 95 season95.asm). |
| `src/season/ticker94.asm` | Season mod: the out-of-town scores of a human season game are today's other games with their real results. |
| `src/season/trade94.asm` | New in 95: rosters and trades. |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/collide94.asm` | `setInjuryType` (3 hunks) |
| `src/engine/collide94.asm` | `setplayer` (3 hunks) |
| `src/engine/hockey94.asm` | `Begin` |
| `src/engine/hockey94.asm` | `restoreteams` |
| `src/engine/hockey94.asm` | `ResetClock` |
| `src/engine/hockey94.asm` | `CheckInjury` |
| `src/engine/hockey94.asm` | `clockcont_0` |
| `src/engine/scoreboard94.asm` | `SetScore` |
| `src/engine/scoreboard94.asm` | `StartHL2` (2 hunks) |
| `src/engine/setup94.asm` | `InitTeamStructure` |
| `src/engine/setup94.asm` | `GameOver` |
| `src/engine/setup94.asm` | `Opening2` (2 hunks) |
| `src/engine/setup94.asm` | `UpdateScoutingDisplay` |
| `src/engine/setup94.asm` | `UpdatePlayoffLevel` |
| `src/engine/setup94.asm` | `TeamIcons` |
| `src/engine/setup94.asm` | `FigureJoy` |
| `src/engine/setup94.asm` | `getname` |
| `src/engine/setup94.asm` | `FormatPlayerNumInitial` (2 hunks) |
| `src/engine/setup94.asm` | `FormatPlayerName` |
| `src/engine/setup94.asm` | `GetPlayerNamePointer` |
| `src/engine/shootoutpath94.asm` | `ReadLineData` |
| `src/engine/shootoutpath94.asm` | `WriteLineData` |
| `src/front/cards94.asm` | `PrintOverallRating` |
| `src/front/cards94.asm` | `CalcAttrib` |
| `src/front/cards94.asm` | `GetJerseyString` |
| `src/front/cards94.asm` | `DrawPlayerPicture` |
| `src/front/cards94.asm` | `BuildCardPlayerList` |
| `src/front/crowd94.asm` | `SortHotColdStarters` |
| `src/front/optsetup94.asm` | `GameSetUp` (3 hunks) |
| `src/front/optsetup94.asm` | `MoveMenuFrame` |
| `src/front/optsetup94.asm` | `SetFrameRectUnused` |
| `src/front/optsetup94.asm` | `SetFrameRect` |
| `src/front/optsetup94.asm` | `OptionLimits` |
| `src/front/optsetup94.asm` | `ChangeOption` (5 hunks) |
| `src/front/optsetup94.asm` | `PlayModeValues` |
| `src/front/optsetup94.asm` | `SetupStart` |
| `src/front/scout94.asm` | `ScoutingReport` |
| `src/front/scout94.asm` | `PrintMatchupRatings` (2 hunks) |
| `src/front/scout94.asm` | `GetMatchupPlayer` |
| `src/front/shootout94.asm` | `CountShootoutGoals` |
| `src/front/stats94.asm` | `AttribRating` |
| `src/front/stats94.asm` | `DrawStatsList` |
| `src/front/stats94.asm` | `PrintCrowdMeter` |
| `src/front/stats94.asm` | `Pausemode_gnum` |
| `src/front/stats94.asm` | `GetGoalieCount` |
| `src/front/stats94.asm` | `GetDefenseStart` |
| `src/front/stats94.asm` | `GetForwardCount` |
| `src/front/stats94.asm` | `GetPlayerCount` |
| `src/print94.asm` | `Framer` |
| `src/ram94.asm` | `RosterSlots` |
| `src/ram94.asm` | `LineDataBase` |
| `src/ram94.asm` | `PALflag` |
| `src/sega/SegaIDTable94.asm` | `(top of file)` |
| `src/sram94.asm` | `InitSaveRAM` |
| `src/sram94.asm` | `ClearSRAM` |
| `src/sram94.asm` | `WriteSRAM` |
| `src/sram94.asm` | `ReadSRAM` |

## RAM

`PALflag+2` to `$E11C`. (docs/MODS.md "Mods and RAM" lists every mod's range.)

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 922 bytes in the first MB, 205252 after it, 0 of high data; +3.3 raster lines a game loop; missed frames [6.9, 6.9, 7.3] % against the stock game's [6.7, 6.7, 5.7] %.

## Save RAM on a ROM over 2 MB

The save RAM is mapped in only while the save code works (the savemap mod, built into every modded ROM): each
routine here that reads save RAM directly is wrapped (`NAME` calls `NAME_0` between `SramIn` and `SramOut`), and
the menu loops (`SeasonMain`, `FreeAgentLoop`, `ReleaseLoop`, `PlayoffTreeScreen` ...) call them around each save RAM
line. `mod.json` `"saveRam": true` keeps this mod's code below `$200000`. New code that touches `SaveRAM` must do
the same (docs/MODS.md, "What fits").
