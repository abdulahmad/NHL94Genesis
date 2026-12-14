# Setup menu extra lines (`setuplines`)

A part of other mods, ticked with them: the game setup menu's lines after Line Changes, one for each mod that adds one (msu's CD Music, fight's Fighting, cpu's CPU Opponent, or difficulty's Difficulty line in its place, whose Catch-up, Auto Level and Ref Leans are on its own page), with the menu's scrolling, Shootout's skips and the values. Each line names its values' Strings (On / Off lines use User Records').

## How it works

Hidden: the game setup menu's lines after Line Changes, one for each mod that adds one (`msu`, `fight`, `cpu`,
`fourlines` tick it). `optsetup94.asm`'s hooks call `setuplines94.asm`; each line's value is a word printed from its Strings
list, and its mod's handler changes it. The mods' defines (`MSU`, `FIGHT`, `CPU`, `FOURLINES`: 1 when picked, 0 when not)
pick the lines, so a build has only the lines of its mods. Menu order: ..., Penalties, Fighting, Line Changes, CD Music,
CPU Opponent, Lines, Roster (the `rosters` mod: several rosters in one ROM). Line Changes keeps its own number (`$10`), so the option variables and the cartridge's code keep theirs.

From `src/front/setuplines94.asm`:

```text
setuplines mod: the game setup menu's lines after Line Changes ($12 on), one for each mod that adds one.
optsetup94.asm's hooks (src.patch) call these; the line names are in OptionNames (IF MSU / IF FIGHT there).
A line's value is a word printed from its Strings list (On / Off lines: 0 On, 1 Off from UserRecValues),
and its mod's handler changes it. MSU, FIGHT and CPU are the msu, fight and cpu mods' defines (1 when
picked, 0 when not); FOURLINES the fourlines mod's (Lines).
Menu order (Abdul 2026-12-08: Fighting below Penalties): ..., Penalties ($E), Fighting, Line Changes, CD
Music, CPU Opponent, Lines. Menu line d7 -> the line's own number (SXReal): Line Changes stays $10, CD Music $12, Fighting
$12+2*MSU, so the option variables, SXLines and the cartridge's code keep their numbers.
```

## Build

Hidden: not in the `npm run mods` menu. It comes with `cpu`, `fight`, `fourlines`, `msu`, `rosters`.

- Its code goes after the 1 MB fill: `front/setuplines94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 10 hooks into the stock code (below) |
| `src/front/setuplines94.asm` | setuplines mod: the game setup menu's lines after Line Changes ($12 on), one for each mod that adds one. |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/front/optsetup94.asm` | `GameSetUp` (3 hunks) |
| `src/front/optsetup94.asm` | `MoveMenuFrame` (2 hunks) |
| `src/front/optsetup94.asm` | `ChangeOption` |
| `src/front/optsetup94.asm` | `PrintOptions` |
| `src/front/optsetup94.asm` | `PrintOptionValue` |
| `src/front/optsetup94.asm` | `PrintScrollMarks` |
| `src/front/optsetup94.asm` | `OptionNames` |
