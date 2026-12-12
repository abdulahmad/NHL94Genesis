# Several rosters in one ROM (`rosters`)

A part of the league mod (`expansion`), ticked by the build when `LEAGUE_SET` names more than one league
(`LEAGUE_SET="A;B"`, or `npm run mods -- NAME --also NAME2`). ROM only: the native port keeps a save file per roster set,
so none of the save rules below apply there (Abdul 2026-12-12).

## How it works

- **Layout** (`tools/league/multi.js`): every roster's league laid out alike (each table at its largest size; photos of all
  the rosters in one deduped set). Roster 1's league sits at `$100000` (SSF2 window 2). Each other roster gets a 512 KB
  SSF2 bank past the 4 MB: the whole of window 2 with that roster's `league.bin` in place of roster 1's
  (`appendRosters`, which also fills the `LGROSTER` table: the count and the bank numbers). PC jerseys, 93 fight data and
  score box logos are roster 1's; the rosters must all have a season (schedule.csv, divisions.csv) or none.
- **Team counts** (Abdul 2026-12-12, e.g. 2026-27's 32 + 5 and 1993-94's 26 + 2): the code is built for the most teams of any
  roster; the per-team tables and the schedule of a smaller roster are padded. `LgFacts`, after each roster's tables at
  the same address, holds that roster's own teams and playoff teams (the setup menu's team lines, Team 1 in the playoffs,
  NewPO, the random teams, the crowd record read them), its schedule's end (the season's `SeasonScheduleEndAt`) and its
  rules. The season code already reads the league's own `SeasonFormat` (teams, divisions, playoffs, overtime).
- **Rules per roster** (format.ini `[rules]`): the build ticks a rule's mod when any roster asks for it
  (`mods.lib.js leagueRuleMods`), and with several rosters the mod follows each roster's own byte (`LgFacts+8`:
  `rulesBytes`): hybrid icing (`N4WHybridIcing`), faceoff dots (`N4WFoDots`), the Lines line's value (4 lines,
  `LgRosterRules` on a switch and at power on), the arena rinks (`ArenaSetup`: the roster's own BOS, BUF and CHI, `LgFacts+14`), the regular season's overtime
  skaters (`N4WOtFewer`: `LgRuleOT`, `LgFacts+13`).
  Rink markings: with `rink-art`, each roster's league carries its own two rink pictures (cartridge, solid or modern:
  `getLeague.js rosterRinks`, `LgRinkPic` / `LgRinkRev`, which `graphics94.asm`'s `Rinktilelist` / `RevRinkTilelist`
  become) and, with `arenas`, its arena rinks drawn from them (`LgArenaData`, `league_arenas.asm`). The arenas mod
  clashes with expansion only without this mod (`conflictsUnless`).
- **Roster line**: in the season mod's menu (the Recommended presets) right above Team 1, in every Play Mode (`SMKey`
  orders it; Abdul 2026-12-12); in the cartridge's own menu (no season mod) the last line (`setuplines`, `ROSTERS`). Left / right writes the roster's bank to `$A130F5`, reads the lines and playoffs it may use and redraws the team
  blocks.
- **The save's roster**: two bytes before the save checksum (`SaveMirrorBytes-4`: `$A5`, the roster). The game boots on it
  (`LgRosterBoot`, after `InitSaveRAM`); an old save or a new one is roster 1's.
- **Another roster than the save's** plays without the save's lines and playoffs (`ReadLineData` gives zeros, a new save's)
  and never writes them (`WriteLineData` skips). Before a game that writes the save (User Records On, the playoffs, the
  season's modes) `SetupStart` shows a pop-up over the setup screen (a `Framer` box filled with the setup font's blank cells, the menu
  panel's look): **A** erases the save's player records, lines, playoffs and season (as a new
  save: the season's default rosters and lines for this roster) and makes the save this roster's, then starts; **B** goes
  back to the menu; in a Regular Game, where only User Records would write the save, **C** plays it with User Records
  Off and leaves the save alone. Team records, crowd records and the name log stay.

| Piece | Where |
| --- | --- |
| `LgRosterBoot`, `LgRosterChange`, `LgSaveAsk`, `LgSaveErase`, the `LGROSTER` table | `src/rosters/rosters94.asm` |
| `LgRostersBuilt`, `LgRosterNames`, `LgRosterStrings` (20-character line values), `LgRosterTitles` (the pop-up's) | `modsrc/expansion/league_rosters.asm` (`mods/expansion/getLeague.js`) |
| Hooks: `Begin` after `InitSaveRAM`, `ReadLineData`, `WriteLineData`, `SetupStart` | `src.patch` |

RAM: `LgRosterNow` `PALflag+$C80` (word, the Roster line's value), `LgRosterSave` `PALflag+$C82`.

## Build

Hidden: not in the `npm run mods` menu; `tools/build.js` adds it to a build with `expansion` and several `LEAGUE_SET`
entries. `"saveRam": true` (its erase runs with the save RAM mapped). Tested in Genesis Plus GX: Roster line both ways, the
page's B and A, boot on a saved roster 2, season menu (Trade Players with roster 2's players). 2026-27 (37 teams, modern rink,
hybrid icing, 4 lines) with 1993-94 (28 teams, cartridge rink, arenas, 3 lines): the team lines wrap at each roster's own
last team, Boston plays in Boston Garden only in 1993-94, each roster's season standings are pixel for pixel its own
single-roster ROM's.
