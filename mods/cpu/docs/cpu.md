# Smarter CPU opponent (`cpu`)

A CPU Opponent line on the game setup menu, after Line Changes (with `msu` and `fight` it comes after their lines):

| Level | What the computer does differently |
| --- | --- |
| Original | Nothing: the cartridge's computer. The default. |
| Human-like | Thinks at a human's pace (2 to 4 frames, the rating's spread kept) and steers every 3 frames. Takes a good shot at once: the open side of a goalie off his line, a goalie down or moving across, an empty net, a breakaway in close; a defender in the lane counts against it. Never jumps a face off, and aims it back to the defenceman nearest across, as a pad's direction does. Pulls its goalie 1 goal down with a minute left, or 2 down with 90 seconds (the cartridge: 2 down, a minute), with the play in its attack half. Leans its defence 16 pixels toward the side you shoot from most (once you have taken a few shots). Plays its puck carrier (and the man going for the puck) and its goalie by the values the game gives a pad player: the goalie's widest reach, the doubled check strength, the doubled penalty roll range. |

It is the smarter computer built on the C port's CPU hooks (`cpu_ext`, src/rules.h there), in 68000. Skating, shots, passes, hits,
saves and ratings stay the cartridge's: every choice is carried out by the cartridge's own routines (`CompShoot`,
`SetSPA`, `setpersonel`). A team with a pad on it keeps the cartridge's computer for its team-mates; shootouts,
penalty shots and highlights stay the cartridge's. The line's value lives in RAM (not the battery); a game that does
not pass the game setup menu plays Original.

## The hooks

Each replaces one 6-byte instruction with a 6-byte `jsr`, so `cpu` moves no address in the first megabyte and takes
none of its free space (the setup line is `setuplines`', shared with `msu` and `fight`). At Original every hook does
the instruction it replaced and returns.

| Where | In place of | Hook |
| --- | --- | --- |
| `periodicevents` | `jsr (PenaltyManager).l` | `CpuFrame`: the smarter teams this frame (the level and the pads looked at every 16 frames), the habits, then `PenaltyManager` |
| `DoGameFrame` | `jsr (setSlotBit).l` | `CpuLate`: a frame whose logic ends past line 170 holds the next 8 frames to the cartridge's pace |
| 8 decision timers (`assdefd`, `asspuckc`, ...) | `move.b aioff/aidef(a3),temp1(a3)` | `CpuAioff` / `CpuAidef` |
| `skateto` | `addi.b #$C,temp2(a3)` | `CpuSteer` (and the defence's lean) |
| `asspuckc` | `btst #pf3break,pflags3(a3)` | `CpuCarrier`: a good shot through `CompShoot`, else the cartridge's dice |
| `assfaceoffpl` | `cmpi.w #$10,(the puck's temp1).w` | `CpuFaceoff` |
| `CPgoalie` | `cmpi.w #2,(gsp).w` | `CpuPull` |
| `CCStart`, `checkagr` / `chkgoalie` | `btst #pfjoycon,pflags(a3)` / `(a2)` | `CpuPadA3` / `CpuPadA2` |

RAM: `PALflag+$700` to `PALflag+$721` (clear of `perf`'s overlay buffers, which reach `PALflag+$6CB`) (docs/MODS.md "Mods and RAM").

## What it costs

The cartridge already runs late now and then: about 7.4% of its game loops come a frame late in CPU-vs-CPU play.
Quicker thinking means more of the computer's work each frame, so the mod spends it only where there is time:

- Original costs nothing measurable (7.50% against 7.40%, within the noise of two builds).
- The faster decisions and steering run only in frames with time to spare: a frame that ends late (past line 170, or
  a loop that came a frame late) puts the computer back on the cartridge's pace for the next 8 frames.
- The shot check is cheap: a distance without a square root (max + 3/8 min, within 7%), and a box test before the
  multiplies for each defender in the lane.

Measured with the bench below, 48 games each, the away team on the level against the cartridge's computer:

| | Late loops | Goals for - against | Shots for - against | Away W-L-T |
| --- | --- | --- | --- | --- |
| Cartridge (no mod) | 7.40% | 0.83 - 1.73 | 13.4 - 13.3 | 6-25-17 |
| Original | 7.50% | 1.19 - 1.69 | 14.5 - 12.9 | 17-23-8 |
| Human-like | 8.08% | 1.46 - 1.52 | 23.0 - 14.0 | 18-19-11 |

(The standard error of the late loops is about 0.05. Compare the levels with each other, not with the cartridge row:
the game's "random" choices read the VDP's HV counter, so two builds of the same game play a little differently, as
the cartridge and Original rows show.)

So Human-like costs about two raster lines a frame on average (here one line is about 0.35% more
late loops). Part of Human-like's share is the play itself: more shots, saves and rebounds on screen. A speed-up of
the busiest routines pays it back.

What was tried and left out (on the ROM bench):

- A Sharp level (the C port's middle level: quicker thinking and steering, no face off jumps, the later goalie pull,
  no quick shots): 1.04 - 1.50 goals a game, no better than Original's 1.19 - 1.69, for about one raster line a frame.
  A level that plays no better than the cartridge's is not worth a menu choice, so the line has two.
- Sharp with the quick shots: 24 shots a game but more goals against (2.19 a game): the shots on their own gave the
  puck away. Human-like keeps them, with the pad player's goalie behind them.
- A cut-off line inside the frame for the extra thinking (only before line 80 or 120): no fewer late loops than the
  frame-to-frame hold, so the hold alone is used.
- Without the hold, Human-like ran 10.3% late loops.

## The bench

`mods/cpu/bench/` (README there): a headless Genesis Plus GX front end that plays the computer against the computer
and counts late loops through a probe mod.
