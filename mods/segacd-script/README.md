# Sega CD Ron Barr script (text) (`segacd-script`)

The MATCHUPS screen types the Sega CD's own Ron Barr script in place of the cartridge's: the arena's welcome, "Let's take a look at tonight's matchups", a paragraph on each team, then one on each position's player, home then visitors, with the matchup page turning to that position as on the disc. Text only: the disc's voice (52 MB) does not fit a cartridge. The script is written for the disc's rosters, so this brings in segacd-rosters. Needs GRAPH2.BIN from your own disc in cdbin/ (or SEGACD_DIR). About 60 KB.

## How it works

From `src/cdmods/script94.asm`:

```text
mods/segacd-script: the Sega CD's Ron Barr script on the MATCHUPS screen, as text (the disc's voice is not on a
cartridge). The disc's paragraph list (scout94cd.asm ScoutingReport): Ron Barr, the arena's own welcome, "Let's take
a look at tonight's matchups", each team's paragraph, then each position's player, home then visitors (the team's
paragraphs are $26 + team * 7: the team, then +1 centre, +5, +6, +3, +2, +4), then "Hit the start button". As on
the disc, each home player's paragraph turns the matchup page to his position, and the page holds while the script
types (CdScoutTimer); A / C still page by hand. The paragraphs are written for the
disc's rosters (the segacd-rosters mod), the cartridge's own matchup pictures stay.
Data: cdmods/scriptdata94.asm (cdScript.js).
```

From the prebuild `cdScript.js`:

```text
cdScript.js: the segacd-script mod's prebuild. The Sega CD's Ron Barr script, as text (no voice): GRAPH2.BIN chunk 0
($5C-$F016, the disc's ScoutingReportText). The disc ends a paragraph at CR LF, except after a '!' (its text player
skips "!" CR LF and goes on with the same line: ScoutParaOffset, UpdateScoutingDisplay in src/segacd/hockey/). Here
"!" CR LF is taken out and CR LF becomes the cartridge's CR, so the paragraphs keep the disc's numbers and the
cartridge's text player types them. Writes Extracted/SegaCD/Script/ and modsrc/cdmods/scriptdata94.asm: the text and
a table of where each paragraph starts (the cartridge's player keeps a word offset, so it starts each paragraph from
its own address).
```

## Build

```
npm run build -- --mods segacd-script
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Brings in: `segacd-rosters`.
- Shown under `segacd` in the menu.
- Brought in by: `segacd`.
- Disc files it needs: `GRAPH2.BIN`.
- Its code goes after the 1 MB fill: `cdmods/script94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs
- your own Sega CD disc's data files in `SEGACD_DIR` (or `cdbin/` in the repo folder): `GRAPH2.BIN`. Nothing from the disc is committed: the prebuild writes under `Extracted/` and `modsrc/`, which git ignores

## Data it makes, step by step

Nothing a step reads from a game is committed: it writes under `Extracted/`, `output/` or `modsrc/`, which git ignores (except where a step says it writes a committed file).

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | (automatic) `node mods/segacd-script/cdScript.js` (prebuild) | `GRAPH2.BIN` chunk 0 (`$5C`-`$F016`, the disc's ScoutingReportText) | `Extracted/SegaCD/Script/` and `modsrc/cdmods/scriptdata94.asm`: the text ("!" CR LF taken out, CR LF made the cartridge's CR, so paragraphs keep the disc's numbers) and where each paragraph starts |

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 3 hooks into the stock code (below) |
| `cdScript.js` | the segacd-script mod's prebuild. |
| `src/cdmods/script94.asm` | mods/segacd-script: the Sega CD's Ron Barr script on the MATCHUPS screen, as text (the disc's voice is not on a cartridge). |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/setup94.asm` | `UpdateScoutingDisplay` (2 hunks) |
| `src/front/scout94.asm` | `ScoutingReport` |

## RAM

`PALflag+$6B0`-`$6B5` (`CdScoutTimer`). (docs/MODS.md "Mods and RAM" lists every mod's range.)

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): -798 bytes in the first MB, 59934 after it, 0 of high data; +2.6 raster lines a game loop; missed frames [7.5, 6.1, 6.6] % against the stock game's [6.7, 6.7, 5.7] %.
