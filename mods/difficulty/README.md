# Difficulty ladder (`difficulty`)

A Difficulty line on the game setup menu, in place of the cpu mod's CPU Opponent line: Original (the cartridge's computer), 1 Human-like (the cpu mod's smarter computer), then steps 2 to 10 (6 Pro, 10 All-Star). Each step adds to the computer team's ratings and takes from yours as each player comes on the ice, and leans the computer's play: from step 3 it shoots more, from 5 it reacts quicker, from 6 it hits more, at 9 and 10 it pulls its goalie 30 seconds earlier, and 10 rides its stars. Three more lines: Catch-up (the computer's next line +2 while it is two goals or more behind), Auto Level (a win by 3 or more moves this play mode's step up one for the next game, a loss by 3 or more down one) and Ref Leans (the computer's penalties called less often, yours a little more). Every line's Original or Off is the cartridge's game.

The step is kept per play mode in the battery save: the exhibition step (Regular Season, Shootout), the playoffs' (picked when the playoffs start, kept with the playoff run) and, with the season mod, the season's (kept with the season; the standings show "Difficulty 6   Lowest played 4", the lowest step a game of that season was played on). Each user record keeps the step it was set on, and the Record Holders screen shows it after the opponent (" S6"; nothing for Original, so the cartridge's records read as before).

## How it works

From `src/engine/difficulty94.asm`: setplayer copies a player's roster ratings into his on-ice record through AttributeCalc (rating * 5 + his hot / cold form / 3, kept to 0 ... $1E). One hook there (`add.w d1,d3` -> `jsr DfAdd`, the same 6 bytes) adds this team's value for the rating's group before the cartridge's own clamp, so a normal frame pays nothing. The groups: Offence (offensive awareness, shot power, stickhandling, shot accuracy, passing), Defence (leg power, defensive awareness, checking), Speed (speed, endurance), Goalie (every rating of a goalie). The leans add to one rating each for the computer only: Shoots (shoot / pass odds), Hits (checking), Reacts (offensive and defensive awareness, which set how soon it thinks again), Stars (endurance). Aggression is left alone: the cartridge keeps only its low 4 bits, so more would wrap round to less.

Which team is which: a team with a pad on it against one with none: the padless team is the computer's. Two pad teams, or none: nothing changes.

Other hooks (`src.patch`): checkagr's `move.w #$28,d0 / sub.b aggress(a3),d0` -> `jsr DfRefAgr` (Ref Leans: the computer's checker's penalty range +8, yours -4); setup94's game-over compare -> `jsr DfGameEnd` (Auto Level); the user records' goals and saves pairs and the Record Holders' opponent name. The cpu mod's CpuPull asks `DfPullTime` for its clock. setuplines lists the four lines; the season mod calls `DfSeasonNew`, `DfSeasonGame` and `DfStandText`.

RAM: `PALflag+$9C0` to `PALflag+$9D7`. Battery: `LineDataBase+$100` (`SRLineData+$100` with the season mod) +0 the exhibition step, +1 the playoffs', +2 the add-on lines' bits (+3 the C port keeps the Game page row's value there); the season's step and lowest step in the season mark's free bytes 2 and 3.

## The steps

Each step's values (AttributeCalc units, 0 ... $1E scale): the computer's Offence, Defence, Goalie and Speed groups, its leans (Shoots, Hits, Reacts, Stars), then yours.

| Step | Computer groups | Leans S / H / R / St | Yours |
| --- | --- | --- | --- |
| Original | 0 | 0 | 0 |
| 1 Human-like | 0 | 0 | 0 |
| 2 | +2 | 0 | 0 |
| 3 | +4 | 2 / 0 / 0 / 0 | -1 |
| 4 | +6 | 2 / 0 / 0 / 0 | -2 |
| 5 | +8 | 2 / 0 / 2 / 0 | -3 |
| 6 Pro | +10 | 2 / 3 / 2 / 0 | -4 |
| 7 | +12 | 4 / 3 / 2 / 0 | -5 |
| 8 | +14 | 4 / 3 / 3 / 0 | -6 |
| 9 | +16 | 4 / 4 / 3 / 2 | -7 |
| 10 All-Star | +20 | 8 / 5 / 6 / 4 | -8 |

The bench (`mods/cpu/bench`, 48 games a step) numbers are in [docs/difficulty.md](docs/difficulty.md).

The C port has the same mod (its `mods/difficulty`), as Game page rows, with a Custom choice whose rows set every group, lean and rating for each side.
