# Four lines (NHL 95 PC) (`fourlines`)

NHL 95 PC's lines, on a Lines line of the game setup menu (3 lines, the cartridge's, or 4 lines): with Line Changes On or Auto a team has four forward lines and three defence pairs, and each forward line change brings the next pair on, so the pairs turn over on their own. The line change box offers the three forward lines not just on (Ln1-Ln4) and names the pair that comes next (D1-D3); the computer changes lines by NHL 95 PC's coach tables. The fourth line is the league's F4 row (lines.csv, with expansion), else the three best forwards left off lines 1-3. The line editor shows the forward lines, the pairs, the power play and the penalty kill units apart. The same as the native port's Lines row.

## How it works

See the notes from the source below; the C port's Lines row (`NHL94Genesis-C-Port` `mods/lines4.c`) is the same rules, traced from NHL 95 PC's code. A league folder's `lines.csv` F4 row (with `expansion`) reaches the game in the spare 8th byte of line sets 1-3 (the port's `romleague` writes it).

From `src/engine/fourlines94.asm`:

```text
fourlines mod: NHL 95 PC's lines, picked on the game setup menu's Lines line (setuplines): 3 lines (the
cartridge's) or 4 lines. The same as the C port's Lines row (NHL94Genesis-C-Port mods/lines4.c), which traces
NHL 95 PC's code: with Line Changes On (or Auto) a team has four forward lines and three defence pairs, and
each forward line change puts the next pair on, so the pairs turn over on their own.

The cartridge keeps its 7 line sets (tmlines: Sc1 Sc2 Chk PP1 PP2 PK1 PK2). With 4 lines:
  - forward line k (0-2) is the forwards (LW C RW) of line set k; forward line 3, the fourth line, is kept in
    the spare 8th byte of line sets 1-3 (LW, C, RW: tmlines+7, +15, +23). The team data's line sets have that
    byte too (always 0 on the cartridge), so a league folder's F4 row reaches the game there (the C port's
    romleague writes it). With none, the fourth line is the three best forwards on none of lines 1-3.
  - pair d is the defence (LD RD) of line set d; the power play and penalty kill units are the cartridge's.
  - a forward line on the ice is tmline 8 + k (the cartridge's 3-6 stay for PP1 ... PK2). SetPlList puts on
    its forwards with the pair L4Side's lcnt names (L4Line).
  - the line change box offers at even strength the three forward lines not last on (A, B, C, in order) and
    names the pair that comes on next (" D2"); the computer picks its lines by NHL 95 PC's coach tables
    (L4CompLine) and a forward line's energy is its three forwards' (L4Energy).
  - the line editor shows the forward lines Ln1-Ln4 (LW C RW), the pairs D1-D3 (LD RD), then the power play
    and penalty kill units, each group apart.
When the cartridge's lines share a man (Boston's Sc1 and Sc2), lines 1-3 and the pairs are made distinct at
the start (L4Distinct), as the C port does.

The hooks (src.patch): CopyTeamLines (L4Init), SetPlList (L4Line), getlinee (L4Getlinee), getlchoice2
(L4Choice), SetLCmode2's last print (L4Box), CompLine (L4CompLine), the line names (L4linelist in place of
linelist), TeamRosterScreen's first page (L4RosterLine), and the line editor (L4EdMove, L4EdPlace, L4EdSet,
L4EdDraw). With 3 lines every hook does the cartridge's instructions it replaced.
```

## Build

```
npm run build -- --mods fourlines
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Brings in: `setuplines`.
- Assembler defines: `FOURLINES=1` (in `modsrc/moddefs.inc`).
- Its code goes after the 1 MB fill: `engine/fourlines94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 15 hooks into the stock code (below) |
| `src/engine/fourlines94.asm` | fourlines mod: NHL 95 PC's lines, picked on the game setup menu's Lines line (setuplines): 3 lines (the cartridge's) or 4 lines. |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/collide94.asm` | `SetPlList` |
| `src/engine/logic94.asm` | `SetLCmode2` (2 hunks) |
| `src/engine/logic94.asm` | `getlchoice2` (2 hunks) |
| `src/engine/logic94.asm` | `CompLine` |
| `src/engine/logic94.asm` | `puckfaceoff2` |
| `src/engine/scoreboard94.asm` | `getlinee` |
| `src/engine/setup94.asm` | `CopyTeamLines` |
| `src/front/stats94.asm` | `LineEditorMenu` |
| `src/front/stats94.asm` | `SelectLinePlayer` (2 hunks) |
| `src/front/stats94.asm` | `DrawLineIcons` (2 hunks) |
| `src/front/stats94.asm` | `TeamRosterScreen` |

## RAM

`PALflag+$920`-`$93D`. (docs/MODS.md "Mods and RAM" lists every mod's range.)

## Cost

Measured 2026-12-08 at `f55ba4b` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 70 bytes in the first MB, 4028 after it, 0 of high data; +2.9 raster lines a game loop; missed frames [8.0, 6.6, 5.6] % against the stock game's [7.2, 6.6, 5.7] %.
