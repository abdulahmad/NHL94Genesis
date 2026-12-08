# Smarter CPU opponent (`cpu`)

A CPU Opponent line on the game setup menu: Original (the cartridge's computer) or Human-like. Human-like thinks at a human's pace (2 to 4 frames), steers every 3 frames, takes the good shots at once (the open side, a goalie down or moving across), never jumps a face off and aims it back to a defenceman, pulls its goalie 1 down late, leans its defence toward the side you shoot from most, and plays its puck carrier and goalie by the pad player's rule values. Skating, shots, hits, saves and ratings stay the cartridge's; a team with a pad on it keeps the cartridge's computer for its team-mates. The faster thinking only runs in frames with time to spare, and Original costs nothing measurable; mods/cpu/docs/cpu.md has the measurements and the bench.

## How it works

The whole design, every rule and the bench numbers are in [docs/cpu.md](docs/cpu.md). The bench in [bench/](bench/) ([bench/README.md](bench/README.md)) plays the C port's simulation with and without the rules to measure them.

From `src/engine/cpu94.asm`:

```text
cpu mod: a smarter computer opponent, picked on the game setup menu's CPU Opponent line (setuplines):
Original (the cartridge's computer) or Human-like. Only the computer's decisions change: how soon it
thinks again, where it steers, when it shoots, its face off swing and when it pulls its goalie. Each is done
through the cartridge's own routines (CompShoot, SetSPA, setpersonel), so the skating, the shots, the hits, the
saves and the rules stay the game's. Human-like also gives the computer's man on the puck and its goalie the
values the game gives a pad player (the three pfjoycon tests in collide94.asm).

Original: every hook does the cartridge's instruction it replaced and returns. A team with a pad on it keeps the
cartridge's computer for its team-mates; shootouts, penalty shots and highlights stay the cartridge's.

The hooks (src.patch) each replace one 6-byte instruction with a 6-byte jsr, so the mod moves no address in the
first megabyte and takes none of its free space (the setup line is setuplines', shared with msu and fight):
  periodicevents   jsr PenaltyManager            -> CpuFrame (then PenaltyManager)
  DoGameFrame      jsr setSlotBit                -> CpuLate (then setSlotBit)
  8 decision waits move.b aioff/aidef,temp1      -> CpuAioff / CpuAidef
  skateto          addi.b #$C,temp2               -> CpuSteer
  asspuckc         btst #pf3break (shot choice)   -> CpuCarrier
  assfaceoffpl     cmpi.w #$10,(puck temp1)       -> CpuFaceoff
  CPgoalie         cmpi.w #2,(gsp)                -> CpuPull
  CCStart, checkagr, chkgoalie  btst #pfjoycon    -> CpuPadA3 / CpuPadA2

Human-like follows the smarter computer on the C port's CPU hooks (cpu_ext): it waits 2 to 4 frames between
decisions and steers every 3 (the cartridge: 7 to 15, and 12), takes the good shots at once, never jumps a face
off and aims it back to a defenceman, pulls its goalie down 1 late, leans its defence toward the side you
shoot from most, and plays its puck carrier and goalie by the pad player's rule values. (The C port's Sharp
level, quicker decisions alone, played no better than Original on the ROM bench, so the ROM leaves it out;
CpuReact 1 is still handled.) The faster thinking only runs in frames with time to spare (CpuLate, CpuBusy): docs/cpu.md has the
measurements.
```

## Build

```
npm run build -- --mods cpu
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Brings in: `setuplines`.
- Assembler defines: `CPU=1` (in `modsrc/moddefs.inc`).
- Its code goes after the 1 MB fill: `engine/cpu94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 16 hooks into the stock code (below) |
| `bench/README.md` |  |
| `bench/bench.py` |  |
| `bench/harness.c` |  |
| `bench/probe/mod.json` |  |
| `bench/probe/src.patch` |  |
| `bench/probe/src/probe94.asm` | probe mod: idle spins (long), loops (long), lag frames (long) at PALflag+$740 |
| `docs/cpu.md` |  |
| `src/engine/cpu94.asm` | cpu mod: a smarter computer opponent, picked on the game setup menu's CPU Opponent line (setuplines): Original (the cartridge's computer) or Human-like. |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/collide94.asm` | `CCStart` |
| `src/engine/collide94.asm` | `checkagr` |
| `src/engine/collide94.asm` | `checkpuckcoll` |
| `src/engine/hockey94.asm` | `DoGameFrame` |
| `src/engine/logic94.asm` | `assfaceoffpl` |
| `src/engine/logic94.asm` | `assdefo` |
| `src/engine/logic94.asm` | `assdefd` |
| `src/engine/logic94.asm` | `asswingd` |
| `src/engine/logic94.asm` | `asswingo` |
| `src/engine/logic94.asm` | `asscenterd` |
| `src/engine/logic94.asm` | `asscentero` |
| `src/engine/logic94.asm` | `asspuckc` (2 hunks) |
| `src/engine/logic94.asm` | `assnearest` |
| `src/engine/logic94.asm` | `CPgoalie` |
| `src/engine/logic94.asm` | `skateto` |

## RAM

`PALflag+$700`-`$721`. (docs/MODS.md "Mods and RAM" lists every mod's range.)

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 44 bytes in the first MB, 2340 after it, 0 of high data; +8.0 raster lines a game loop; missed frames [6.7, 7.1, 7.4] % against the stock game's [6.7, 6.7, 5.7] %.
