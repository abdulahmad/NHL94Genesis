# SD card banks (`ssffs`, the 32 MB and unlimited ROMs)

krikzz's **ssf-fs** ([mega-ed-pub/ssf-fs](https://github.com/krikzz/mega-ed-pub/tree/master/ssf-fs), MIT licence:
[LICENSE-ssf-fs.txt](LICENSE-ssf-fs.txt)), written in 68000 for this build (`src/ssffs/ssffs94.asm`: the same steps as
`ssf-fs.c` and the parts of `everdrive.c` it uses, in the same order). The build adds it to the 32 MB and unlimited ROMs only
(`tools/build.js --sizes`); it is hidden in the menu.

## What it does

The ROM is 512 KB banks; bank N sits at N x 512 KB in the file. The PC sprites mod pages a team's jersey template
bank into window 6 (`$300000`, home) or 7 (`$380000`, visitors).

- **Mega EverDrive Pro** that can open its ROM file on the SD card (firmware v26.1202 or newer boots ROMs past 16 MB):
  the first 8 MB (banks 0-15) are in the cart's PSRAM0 as always. A bank of 16 or more is loaded from the SD card into
  one of 14 cache banks (7 MB of PSRAM1) the first time it is paged in, about 100 ms; the least recently used bank gives
  way, never one that a window shows.
- **Everything else** (emulators, MiSTer, other carts): `SsfSetBank` writes the bank number to the SSF2 mapper as
  before, so the same file runs everywhere that maps 32 MB.

`SsfInit` runs once at power-on (from `PcsDetect`, interrupts off). It uses `picturebuf` for the ROM file's path (free
at boot). With the SD card, `PcsDetect` does not probe banks past 8 MB (each would load): it counts every template the
ROM was built with.

## Rules it keeps

- `SsfSetBank` and every interrupt handler sit in the first 8 MB (all of this ROM's code is below 4 MB).
- Big banks are switched only at screen changes: the PC sprites page their banks when the teams' jerseys are set
  (`PcsSetColors`, the game setup) and in the jersey selector, never during play. A bank is loaded with interrupts off,
  because PSRAM1 can't be read while it is copied.
- Save RAM: ssf-fs finds the cart's save RAM mode (`SsfBrmMode`) but this ROM keeps the plain header, so the save RAM is
  the Sega mapper's (`$A130F1`, the savemap mod) everywhere. A "SEGA SSF" header would switch Genesis Plus GX and the
  EverDrive to the extended mapper, where the game's `$A130F1` writes page bank 0 instead (Genesis Plus GX issue #381
  on save RAM past 8 MB).

RAM: `PALflag+$C10`-`$C7B`. Not tested on a Mega EverDrive Pro (no hardware here): in an emulator it takes the plain
mapper path.
