# Difficulty ladder: bench numbers

The cartridge, measured with the cpu mod's bench (`mods/cpu/bench`, `README.md` there): 48 games a step, 5-minute periods,
the computer plays both teams. The away team is the boosted computer (the `CpuBench` mask 2), the home team the cartridge's
computer with "your" takes. A build of `cpu,difficulty` with the bench probe; the step poked at `PALflag+$9C4`
(`9C4=NN00,9C2=D1F5`; Catch-up, Auto Level and Ref Leans off). "Bad" games are ones the bench could not read to the end.

| Step | Games | Away W-L-T | Goals home-away | Shots home-away |
| --- | --- | --- | --- | --- |
| Original | 48 | 14-21-13 | 1.35-0.88 | 13.0-12.9 |
| 1 Human-like | 48 | 22-8-18 | 0.90-1.40 | 12.9-21.2 |
| 2 | 45 | 19-12-14 | 1.11-1.22 | 13.2-21.9 |
| 3 | 44 | 20-14-10 | 1.05-1.18 | 12.5-22.7 |
| 4 | 45 | 16-16-13 | 1.11-0.91 | 11.7-23.8 |
| 5 | 47 | 22-12-13 | 1.02-1.36 | 11.4-22.7 |
| 6 Pro | 48 | 18-15-15 | 0.75-0.77 | 11.8-22.7 |
| 7 | 48 | 18-14-16 | 1.10-1.12 | 10.6-25.2 |
| 8 | 48 | 25-10-13 | 0.94-1.42 | 10.0-24.2 |
| 9 | 48 | 27-7-14 | 0.73-1.88 | 9.6-24.2 |
| 10 All-Star | 47 | 29-5-13 | 0.45-1.74 | 8.4-25.8 |

What it shows: the shots climb steadily (the home team's from 13 to 8, the computer's from 21 to 26), but the score stays
about where Human-like has it from step 2 to step 7 and climbs only from step 8. Over 48 games a goal average moves about
0.2 by chance, so steps 2 to 7 are not told apart by the score. A RAM read at step 10 shows the steps do reach the players:
the computer's ratings at the $1E top, yours 8 lower than the cartridge's.

Retuning: the values are in `DfTable` (`src/engine/difficulty94.asm`) and the C port's `df_table` (its
`mods/difficulty/difficulty.c`); keep the two the same.

The C port (its `--cpu-bench`, 10 games a step, the away team the computer): Original 1.40-1.10 goals, 14.1-14.5 shots;
step 6 3.20-1.10, 27.0-11.3; step 10 4.40-0.60, 33.9-9.6.
