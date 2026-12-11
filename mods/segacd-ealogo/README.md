# Sega CD EA SPORTS logo and voice (`segacd-ealogo`)

The Sega CD's EA SPORTS screen in place of the cartridge's still splash: the logo goes up a piece at a time with the "EA SPORTS, it's in the game" voice, on the disc's timing (about 4 s); Start on pad 1 or 2 skips it (the disc has no skip). The voice plays through the cartridge's own sample player at the disc's rate. Needs STARTER.BIN from your own disc in cdbin/ (or SEGACD_DIR). About 70 KB.

## How it works

From `src/cdmods/ealogo94.asm`:

```text
mods/segacd-ealogo: the Sega CD's EA SPORTS screen in place of the cartridge's still splash.
The disc's ScreenSetupA (src/segacd/starter/starterscreen94cd.asm): the logo's 17 pieces go up one at a time on a
light grey backdrop, the first at frame 11 with the "EA SPORTS, it's in the game" voice, then each 31 frames twice,
then 5, then each 7; with n pieces up it shows frames n down to 1 (frame n on top). $F0 + 1 frames in all; the disc has no skip,
here Start (pad 1 or 2) ends it.
The voice plays through the cartridge's own Z80 DAC loop (z80_snd_drv93.asm) like the game's PCM samples, at its
disc rate. Data: cdmods/ealogodata94.asm (eaLogo.js).
```

From the prebuild `eaLogo.js`:

```text
eaLogo.js: the segacd-ealogo mod's prebuild. Takes the Sega CD's EA SPORTS logo and its "EA SPORTS, it's in the game"
voice out of the user's own STARTER.BIN and writes them in the cartridge's formats:
  - The logo: EaLogoSheetA (STARTER.BIN $BC62, 1952 bytes): a palette offset, a frame table offset, the tile word
    (bit 15 = packed with decompress94's bytecode), the tiles, then the frame table: frame n's sprites run from entry
    n - 1 to entry n, 8 bytes a sprite (x, y, tile, flags in the top 5 bits and the size in the low byte). The disc's
    ScreenSetupA (src/segacd/starter/starterscreen94cd.asm) draws frames n down to 1 at (128, 128), from the third on
    at (128, 136), so a sprite's VDP place is x + 128 - 128 + 128 = x + 128 and y + 128 (+ 8).
    Written: the 64 colours, the tiles unpacked, and per frame its sprites as VDP sprite table entries (the link is
    filled in at run time), plus the sprite count with n frames up.
  - The voice: the PCM bank at STARTER.BIN 50540 up to the first $FF, the Sega CD's RF5C164 sign-magnitude bytes
    (bit 7 = positive), turned into the cartridge DAC's unsigned bytes ($80 = silence, 0 never: 0 ends a sample),
    a 0 after it, then a short block of silence the Z80 loops on (z80_dac_next_addr).
Disc file: SEGACD_DIR, else cdbin/ (STARTER.BIN from your own disc). Writes Extracted/SegaCD/EALogo/ and
modsrc/cdmods/ealogodata94.asm.
```

## Build

```
npm run build -- --mods segacd-ealogo
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `segacd` in the menu.
- Brought in by: `segacd`.
- Disc files it needs: `STARTER.BIN`.
- Its code goes after the 1 MB fill: `cdmods/ealogo94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs
- your own Sega CD disc's data files in `SEGACD_DIR` (or `cdbin/` in the repo folder): `STARTER.BIN`. Nothing from the disc is committed: the prebuild writes under `Extracted/` and `modsrc/`, which git ignores

## Data it makes, step by step

Nothing a step reads from a game is committed: it writes under `Extracted/`, `output/` or `modsrc/`, which git ignores (except where a step says it writes a committed file).

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | (automatic) `node mods/segacd-ealogo/eaLogo.js` (prebuild) | `STARTER.BIN`: the logo sheet `EaLogoSheetA` at `$BC62` (1952 bytes) and the voice's PCM bank at 50540 up to the first `$FF` | `Extracted/SegaCD/EALogo/` and `modsrc/cdmods/ealogodata94.asm`: 64 colours, the tiles unpacked (`unpack.js`, decompress94's bytecode), each frame's sprites as VDP sprite table entries, and the voice as the cartridge DAC's unsigned bytes |

The disc's RF5C164 sign-magnitude bytes (bit 7 = positive) become unsigned (`$80` = silence, never 0: 0 ends a sample), then a 0 and a short block of silence the Z80 loops on. `unpack.js` is the same as the C port's `native/segacd_pics.c` `unpack()`.

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 1 hook into the stock code (below) |
| `eaLogo.js` | the segacd-ealogo mod's prebuild. |
| `src/cdmods/ealogo94.asm` | mods/segacd-ealogo: the Sega CD's EA SPORTS screen in place of the cartridge's still splash. |
| `unpack.js` | the games' packed tiles (decompress94.asm's bytecode, a 256 byte ring). |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/hockey94.asm` | `Begin` |

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 0 bytes in the first MB, 69932 after it, 0 of high data; +5.0 raster lines a game loop; missed frames [6.9, 7.9, 6.8] % against the stock game's [6.7, 6.7, 5.7] %.
