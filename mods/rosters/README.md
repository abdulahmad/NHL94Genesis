# Several rosters in one ROM (`rosters`)

A part of the league mod (`expansion`), ticked by the build when `LEAGUE_SET` names more than one league
(`LEAGUE_SET="A;B"`, or `npm run mods -- NAME --also NAME2`). ROM only: the native port keeps a save file per roster set,
so none of the save rules below apply there (Abdul 2026-12-12).

## How it works

- **Layout** (`tools/league/multi.js`): every roster's league laid out alike (each table at its largest size; photos of all
  the rosters in one deduped set). Roster 1's league sits at `$100000` (SSF2 window 2). Each other roster gets a 512 KB
  SSF2 bank past the 4 MB: the whole of window 2 with that roster's `league.bin` in place of roster 1's
  (`appendRosters`, which also fills the `LGROSTER` table: the count and the bank numbers). The rosters must have the same
  teams count, playoff teams and first team; PC jerseys, 93 fight data and score box logos are roster 1's.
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
page's B and A, boot on a saved roster 2, season menu (Trade Players with roster 2's players).
