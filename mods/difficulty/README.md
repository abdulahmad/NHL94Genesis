# Difficulty ladder (`difficulty`)

A Difficulty line on the game setup menu, in place of the cpu mod's CPU Opponent line: Original (the cartridge's computer), 1 Human-like (the cpu mod's smarter computer), then steps 2 to 10 (6 Pro, 10 All-Star), and Custom. Each step adds to the computer team's ratings and takes from yours as each player comes on the ice, and leans the computer's play: from step 3 it shoots more, from 5 it reacts quicker, from 6 it hits more, at 9 and 10 it pulls its goalie 30 seconds earlier, and 10 rides its stars. A on the Difficulty line opens the Difficulty page (below), which holds the Custom values and three add-ons (Abdul 2026-12-14: no longer setup lines of their own): Catch-up (the computer's next line +2 while it is two goals or more behind), Auto Level (a win by 3 or more moves this play mode's step up one for the next game, a loss by 3 or more down one) and Ref Leans (the computer's penalties called less often, yours a little more). Every line's Original or Off is the cartridge's game.

The step is kept per play mode in the battery save: the exhibition step (Regular Season, Shootout), the playoffs' (picked when the playoffs start, kept with the playoff run) and, with the season mod, the season's (kept with the season; the standings show "Difficulty 6   Lowest played 4", the lowest step a game of that season was played on). Each user record keeps the step it was set on, and the Record Holders screen shows it after the opponent (" S6"; nothing for Original, so the cartridge's records read as before).

## The Difficulty page

A on the setup menu's Difficulty line (its value reads `... A: Edit`) opens a page in the game's own look (`DfScreen`, built the way the user records' name entry builds its screen: the EA Sports background, DIFFICULTY in the big font in a framer box, the rows in the game's small font in the stats screens' colours: labels and values cyan, headings yellow, the cursor's row yellow; the setup screen is built again on the way back, on the same line):

- **Difficulty**: the step, Original ... 10 All-Star or Custom (the same as the line).
- **Custom**: CPU Offence, Defence, Goalie, Speed; Your Offence, Defence, Goalie, Speed; CPU Shoots More, Hits More, Reacts Quicker, Rides Its Stars. Each -10 ... +10 (0 to start), added as it is to the group's ratings (AttributeCalc's 0 ... $1E scale, no curve: the C port's Custom), and used only while the step is Custom. The cursor reaches them on any step; changing one picks Custom for this play mode (not in Continue Playoffs, whose step stays).
- **Custom Scaling** (under the heading): Blended (default) or Flat. Blended: a Custom group value +v lifts the group's ratings as the steps do at strength v (`DfCusCurve` rows 1 to 10, rows 2 to 10 the steps' own lifts and cuts; defencemen and goalies change more), -v cuts them that way. Flat: the value is added as it is. The leans are plain adds either way. Battery: the add-ons' byte bit 3 (1 Flat). RAM `DfFlat` at `PALflag+$9EA`.
- **Live numbers**: on a step 2 to 10 the Custom rows show what that step is in Custom's Blended terms (the computer's groups +step, yours -step, its leans the step's own: `DfShown` / `DfEquiv`; Original and Human-like: all 0). Changing one starts Custom from those numbers (Scaling set to Blended); values that match a step again (all 0: Human-like) show that step instead of Custom (`DfMatch`).
- Catch-up, Auto Level, Ref Leans (no heading on the page): On / Off, on every step. Custom takes no Auto Level step change.
- Info lines and scrolling (Abdul 2026-12-14): two white lines (palette line 1, the title's silver) at rows 24 and 25 (`DfInfo`, 2 x 36 characters a row) say what the cursor's row does, and change as the cursor moves; the yellow Left/Right, Start/B controls line stays at row 27. To make room the rows under the heading scroll in lines 8 to 22 (`DfScroll` at `PALflag+$9EC`, 0 to 2 lines), so the cursor's row always shows; the Difficulty row and the heading stay put. Scroll marks as the setup menu's (PrintScrollMarks): a white '{' (up arrow) at x 2 on the window's top line when rows are above, a '}' (down arrow) on its bottom line when rows are below.

Up / Down a row, Left / Right change it, Start or B back. Each change goes to the battery.

Custom is step 11 everywhere a step is kept (exhibition, playoffs, season); a record set on it shows ` SC`, the standings `Difficulty Custom`, and it is not counted as the season's lowest step. Steps 9 and 10's earlier goalie pull is not part of Custom.

## How it works

From `src/engine/difficulty94.asm`: setplayer copies a player's roster ratings into his on-ice record through AttributeCalc (rating * 5 + his hot / cold form / 3, kept to 0 ... $1E). One hook there (`add.w d1,d3` -> `jsr DfAdd`, the same 6 bytes) moves the rating by this team's value for its group before the cartridge's own clamp (`DfCurve`: the computer's ratings lifted toward the top, yours dropped), so a normal frame pays nothing. The groups: Offence (offensive awareness, shot power, stickhandling, shot accuracy, passing), Defence (leg power, defensive awareness, checking), Speed (speed, endurance), Goalie (every rating of a goalie). The leans add to one rating each for the computer only: Shoots (shoot / pass odds), Hits (checking), Reacts (offensive and defensive awareness, which set how soon it thinks again), Stars (endurance). Aggression is left alone: the cartridge keeps only its low 4 bits, so more would wrap round to less.

Which team is which: a team with a pad on it against one with none: the padless team is the computer's. Two pad teams, or none: nothing changes.

Other hooks (`src.patch`): checkagr's `move.w #$28,d0 / sub.b aggress(a3),d0` -> `jsr DfRefAgr` (Ref Leans: the computer's checker's penalty range +8, yours -4); setup94's game-over compare -> `jsr DfGameEnd` (Auto Level); the user records' goals and saves pairs and the Record Holders' opponent name. The cpu mod's CpuPull asks `DfPullTime` for its clock. setuplines lists the Difficulty line; GameSetUp's `moveq #1,d2 / btst #rbut,d1` -> `jsr DfSetupKey` (A on that line opens the page; the season mod's own menu calls `DfIsLine` and `DfPage` the same way); the season mod calls `DfSeasonNew`, `DfSeasonGame` and `DfStandText`.

RAM: `PALflag+$9C0` to `PALflag+$9ED` (`DfCus` the Custom values at `$9D8`, `DfRow` the page's row at `$9E8`). Battery: `LineDataBase+$100` (`SRLineData+$100` with the season mod) +0 the exhibition step, +1 the playoffs', +2 the add-on lines' bits (+3 the C port keeps the Game page row's value there); the season's step and lowest step in the season mark's free bytes 2 and 3. The Custom values (12 bytes, `DfCusMap`): without the season mod at `LineDataBase-$10` (free bytes below the line data); with it at `DfSave+4`, the season mark's free bytes 4 to 7 and the Cup winner's free bytes 1 to 7.

## The steps

Each step lifts the computer's ratings part of the way to the top and drops yours, on a curve, so the stars stay the best players on the ice (2026-12-14, Abdul: at All-Star the old flat +20 put nearly every computer player at the cap). On the AttributeCalc scale (0 ... $1E, 30 the top): a computer lift k takes a rating v to v + (30 - v) * k / 32, so its low ratings rise most and a 30 stays 30; your drop k takes k * (5 - v / 10) / 16 off, about a quarter off the lowest ratings at k 8 and a tenth off the top. The leans still add to one rating each, as before.

| Step | Computer lift | Leans S / H / R / St | Your drop |
| --- | --- | --- | --- |
| Original | 0 | 0 | 0 |
| 1 Human-like | 0 | 0 | 0 |
| 2 | 3 | 0 | 0 |
| 3 | 5 | 2 / 0 / 0 / 0 | 1 |
| 4 | 6 | 2 / 0 / 0 / 0 | 2 |
| 5 | 8 | 2 / 0 / 2 / 0 | 3 |
| 6 Pro | 10 | 2 / 3 / 2 / 0 | 4 |
| 7 | 11 | 4 / 3 / 2 / 0 | 5 |
| 8 | 13 | 4 / 3 / 3 / 0 | 6 |
| 9 | 14 | 4 / 4 / 3 / 2 | 7 |
| 10 All-Star | 16 | 8 / 5 / 6 / 4 | 8 |

At All-Star, a computer rating of 10 becomes 20, 20 becomes 25, 25 becomes 28 and 30 stays 30; yours: 30 becomes 27, 20 becomes 16, 10 becomes 4. Checked in the emulator on 2026-12-14 (a bench build, the away team the computer's): the on-ice values moved exactly by these sums.

The bench numbers in docs/difficulty.md were measured with the old flat values.

The bench (`mods/cpu/bench`, 48 games a step) numbers are in [docs/difficulty.md](docs/difficulty.md).

The C port has the same mod (its `mods/difficulty`), as Game page rows, with a Custom choice whose rows set every group, lean and rating for each side.
