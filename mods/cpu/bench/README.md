# CPU opponent bench

Plays the computer against the computer on the ROM in Genesis Plus GX, headless, many games at once, and counts the
frames the game loop missed. It measures what each CPU Opponent level costs and how it plays.

Needs Linux, gcc, Python 3 and the Genesis Plus GX libretro core (Ubuntu: `apt install libretro-genesisplusgx`; another
core path in `GPGX_CORE`).

1. The probe: copy `probe/` to `mods/zprobe` (only while benching; do not commit it). It counts the game loop's idle
   spins, its loops and its late frames in RAM at `PALflag+$6E0`.
2. Build the ROMs: `node tools/build.js --mods zprobe` (the cartridge) and `node tools/build.js --mods cpu,zprobe`.
3. `gcc -O2 -o mods/cpu/bench/harness mods/cpu/bench/harness.c -ldl`
4. `python3 mods/cpu/bench/bench.py 48 stock=output/nhl94-zprobe.bin:2: original=output/nhl94-setuplines-cpu-zprobe.bin:2:0 sharp=output/nhl94-setuplines-cpu-zprobe.bin:2:1 humanlike=output/nhl94-setuplines-cpu-zprobe.bin:2:2`

Each game boots the ROM, presses through to a game with 30-second periods and makes them 300 seconds; from the first
game frame both pads give up their teams, so the computer plays both sides. `:2:` puts the away team on the level
(`CpuBench`), the home team on the cartridge's computer. A game takes about 25 seconds on one core.

How to read it:

- `lag/loop` is the share of game loops that came a frame late (the slowdown you see). Its standard error (`se`) is
  about 0.05 over 32 to 48 games, so a difference of 0.15 or more is real.
- The record and the goals need many games: 48 is the least that says anything. Compare levels inside one build only:
  the game's "random" choices read the VDP's HV counter, so moving code changes how often each comes up, and two builds
  of the same game play a little differently.
- `SHOT=frame,frame` writes `shot_N.ppm` pictures and `INPUT=frame:buttons,...` replaces the pad script (buttons: 1 A,
  2 B, 4 C, 8 Start, 16 Up, 32 Down, 64 Left, 128 Right) for looking at menus.
