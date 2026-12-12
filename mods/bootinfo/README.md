# Boot screen (any modded ROM) (`bootinfo`)

Built into every ROM with at least one mod (not the stock ROM): after the cartridge check (pcsprites' SSF2 screen, when that mod is in), a page with the league, its team count, the build date and the mods built in, then the notice that the ROM is made freely available in the NHL94.com community and that anyone who paid for it was scammed. Start skips each page. Reads output/obj/modinfo.inc (tools/build.js).

## How it works

Built into every ROM that has at least one mod (`"always": true`); the stock ROM never has it. `Begin` calls it after
`KillCrowd` (and after pcsprites' cartridge check): a page with the ROM's name, the league, its team count, the build date
and the mods in a grid, help pages where something is missing (pcsprites' SSF2 banks not reached, msu with no Mega CD),
then the notice that the ROM is free from the NHL94.com community. Start skips each page.

The text comes from `output/obj/modinfo.inc`, which every modded build writes (`tools/mods.lib.js` `modInfo`):
`ModName`, `ModLeague` (the league's rosters.ini name, `NHL 94` for the cartridge's), `ModList` (one line, `X OF Y MODS
INSTALLED`: mods ticked of all mods, hidden parts, a parent and the boot screen not counted), `ModMods` (the list A opens: one line a mod, its mod.json `code` then its title) and `ModModsN`, `ModDate` (YYYY-MM-DD), each `dc.b 'TEXT',0` upper case, and `ModTeams equ N`.
Page 1 says PRESS A TO SEE THE MODS: A opens the list (`BiList`, 22 rows, Up/Down a line, held repeats, Left/Right a
page, Start or B goes on to the next page).
The mods line and list use their own 8x8 font (X11 misc-fixed 5x8, public domain) at VRAM tiles `$420`-`$47E` (`$400` + the ASCII
code); the rest is the game's small font.

From `src/bootinfo/bootinfo94.asm`:

```text
bootinfo mod: the boot screen every modded ROM shows (Begin, after KillCrowd and the pcsprites cartridge check):
the league, team count, build date and mods (output/obj/modinfo.inc, written by tools/build.js), then the NHL94.com
notice. Start skips a page. The mods list uses its own 8x8 font (bootfont94.asm, X11 misc-fixed 5x8, public
domain) at VRAM tiles $420-$47E (= $400 + the ASCII code). RAM: PALflag+$940-$99F (a String built for printsmall)
```

## Build

Hidden: not in the `npm run mods` menu. It comes with other mods (every modded build: `"always": true`).

- Its code goes after the 1 MB fill: `bootinfo/bootinfo94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs
- for `tools/font.py` only: Python 3 with Pillow and the font file (Debian/Ubuntu: `apt install xfonts-cyrillic`)

## Data it makes, step by step

Nothing a step reads from a game is committed: it writes under `Extracted/`, `output/` or `modsrc/`, which git ignores (except where a step says it writes a committed file).

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | (automatic) `tools/build.js` writes `output/obj/modinfo.inc` on every modded build | the build's mods, league and `--name` | `output/obj/modinfo.inc` |
| 2 | (once, committed) `python3 mods/bootinfo/tools/font.py [koi5x8.pcf.gz]` | `/usr/share/fonts/X11/cyrillic/koi5x8.pcf.gz` | `mods/bootinfo/src/bootinfo/bootfont94.asm` |

`font.py` gives today's `bootfont94.asm` byte for byte (checked 2026-12-08). It draws `.` and `,` as plain 2x2 dots (the font's are diamonds in this cell).

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 1 hook into the stock code (below) |
| `src/bootinfo/bootfont94.asm` | written by mods/bootinfo/tools/font.py. |
| `src/bootinfo/bootinfo94.asm` | bootinfo mod: the boot screen every modded ROM shows (Begin, after KillCrowd and the pcsprites cartridge check): the league, team count, build date and mods (output/obj/modinfo.inc, written by tools/build.js), then ... |
| `tools/font.py` | Writes src/bootinfo/bootfont94.asm: the boot screen's 8x8 font (ASCII $20-$7E, one tile a character, pixels in colour 1), from the X11 "misc-fixed" 5x8 font (koi5x8.pcf: "Public domain font. |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/hockey94.asm` | `Begin` |

## RAM

`PALflag+$940`-`$99F` (a String built for printsmall; boot only). (docs/MODS.md "Mods and RAM" lists every mod's range.)
