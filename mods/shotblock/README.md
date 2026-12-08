# Shot block (NHL 95 PC) (`shotblock`)

NHL 95 PC's shot block, ported from the PC code: three blocks (standing for a high shot straight at the blocker, kneeling for a low one, the slide across the shot's path), picked and timed as the PC picks them, with the PC's slide speeds; a computer skater tries it where the PC does (looking for a check with nobody to check, more often short-handed and with a better defence rating); you block with the cartridge's hold button (A) when nobody is in reach to hold and a shot is coming (the PC slides then, as here). The puck bounces off a blocker (never caught, no steal from him), and a sliding blocker isn't knocked over again, as on the PC. Needs pcsprites (the blocks are the PC's pictures) and your NHL 95 PC disc (NHL95_ISO, or NHL95.iso in the repo folder) for the pictures' hot spots: without them the build stops.

## How it works

See the notes from the source below. The pictures are NHL 95 PC's (pcsprites frames 857-912 = the PC's 1072-1127), so the mod needs `pcsprites`; their hot spots (where the stick is, so the puck bounces off the blocker where the PC's does) are read from your NHL 95 PC disc at build.

From `src/shotblock/shotblock94.asm`:

```text
mods/shotblock: NHL 95 PC's shot block in the 94 game, ported from the PC code (NHL95PC src/engine: checking/TryBlockShot.c,
input/CanBlockShot.c, checking/BlockShotDive.c, input/Holdplayer.c, pass/PassLaneChk.c puckstick, bodycheck.asm
FallDown; every compare as the EXE's input.asm / checking.asm / puckphys.asm). Three blocks: standing (SPAblockfrontM)
or kneeling (SPAblockkneeM) for a shot straight at the blocker, high or low, and the slide (SPAblockleftM /
SPAblockrightM) across the shot's path. A computer skater tries it where the PC does (check4check, nobody to check);
a pad player with the cartridge's button: hold (A) with nobody to hold. The pictures are the PC's (pcsprites frames
857-912), so the mod needs pcsprites; their hot spots are the PC's too (shotblock.js reads them from your NHL 95 PC
disc). Distances are exact (the PC's vecdist is a sine table's approximation of the same). Every hook takes the
place of stock instructions of the same size.
```

From the prebuild `shotblock.js`:

```text
shotblock.js: the shotblock mod's prebuild (npm run build -- --mods shotblock).
  The mod is NHL 95 PC's shot block: the PC's pictures (pcsprites draws them, frames 857-912 = the PC's 1072-1127)
  and the PC's hot spots of those frames (GetHot: where the stick is, so the puck bounces off the blocker where the
  PC's does). This reads the hot spots from your own NHL 95 PC disc: NHL95_ISO, or NHL95.iso in the repo's root or
  in ../NHL94Genesis-C-Port/build/. HOCKEY.EXE on the disc is a DOS/4G LE program; GetHot's HotList is at linear
  CC148h (NHL95PC src/include/globals.h) and indexes frames 378h-467h at frame - F4h - 46h (control.asm GetHot).
  Writes Extracted/NHL94/BlockPC/blockhot.asm (BlockHot: an x, y byte pair per frame, y the cartridge's way round,
  as GetHot negates it). No disc, no build: nothing from it is committed (Extracted/ is not in git).
```

## Build

```
npm run build -- --mods shotblock
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Brings in: `moves`, `pcsprites`.
- Its code goes after the 1 MB fill: `shotblock/shotblock94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs
- `pcsprites` and its data in `output/pcs/` ([../pcsprites/docs/README.md](../pcsprites/docs/README.md))
- your NHL 95 PC disc image: `NHL95_ISO`, else `NHL95.iso` in the repo folder or in `../NHL94Genesis-C-Port/build/`. Without it the build stops

## Data it makes, step by step

Nothing a step reads from a game is committed: it writes under `Extracted/`, `output/` or `modsrc/`, which git ignores (except where a step says it writes a committed file).

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | (automatic) `node mods/shotblock/shotblock.js` (prebuild) | `HOCKEY.EXE` on the disc (a DOS/4G LE program; GetHot's HotList at linear `CC148h`, frames `378h`-`467h` at frame - `F4h` - `46h`) | `Extracted/NHL94/BlockPC/blockhot.asm` (`BlockHot`: an x, y byte pair per frame, y the cartridge's way round) |

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 5 hooks into the stock code (below) |
| `shotblock.js` | the shotblock mod's prebuild (npm run build -- --mods shotblock). |
| `src/shotblock/shotblock94.asm` | mods/shotblock: NHL 95 PC's shot block in the 94 game, ported from the PC code (NHL95PC src/engine: checking/TryBlockShot.c, input/CanBlockShot.c, checking/BlockShotDive.c, input/Holdplayer.c, pass/PassLaneChk.c ... |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/collide94.asm` | `FallDown` |
| `src/engine/collide94.asm` | `puckstick` |
| `src/engine/logic94.asm` | `Holdplayer` |
| `src/engine/logic94.asm` | `check4check` |
| `src/engine/logic94.asm` | `GetHot` |

## RAM

`PALflag+$900`-`$917`. (docs/MODS.md "Mods and RAM" lists every mod's range.)
