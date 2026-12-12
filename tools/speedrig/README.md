# Speed rig

Tools for the `speed` mod (`mods/speed`): find where the cartridge spends its time, and prove that a
faster copy of a stock routine gives the same result as the original, bit for bit.

## Setup (Linux)

1. The C port's Genesis Plus GX with CPU hooks and its oracle (the recorder uses its capture code):
   ```
   git clone https://github.com/abdulahmad/NHL94Genesis-C-Port ../NHL94Genesis-C-Port   # next to this repo
   cd ../NHL94Genesis-C-Port && tools/fetch_refs.sh
   tools/patches/gpgx-cpuhook-extern.sh ref/gpgx
   make -C ref/gpgx -f Makefile.libretro clean && make -C ref/gpgx -f Makefile.libretro HOOK_CPU=1 -j8
   rm -f build/oracle_shim.o && make -f tools/hybrid/Makefile        # build/nhl_oracle.so
   ```
   (`NHL94_CPORT` points elsewhere if the C port is not next to this repo.)
2. `make -C tools/speedrig` builds the cycle profiler, `/tmp/speedrig/speedprof.so`.
3. `pip install unicorn numpy` (the replay runs in Unicorn's 68000).
4. Wine for the build: Ubuntu's own wine 9.0 needs `wine32-preloader`; if it still crashes
   (`free(): invalid pointer`), use a portable Wine build with its own `WINEPREFIX`.

## Tools

| Tool | What it does |
|---|---|
| `build.sh OUT [MODS]` | Builds a ROM and keeps it with its own listing: `OUT/rom.bin`, `OUT/rom.lst`. |
| `prof.py ROM LST [--hot NAME]` | Plays a game (`drive.py`) and prints where the 68000's time goes, per routine (self time) in raster lines a frame (262 = a whole frame), and the hottest instructions of a routine. |
| `record.py ROM LST --fn NAME --out FILE` | Plays a game in the stock ROM and records real calls of a routine: registers and all 64 KB of work RAM at entry and at return, and every hardware read and write in between. Calls the vertical blank interrupt broke into are kept but skipped by the replay. |
| `equiv.py ROM FILE...` | Replays every recorded call through a ROM in a 68000 interpreter (Unicorn) and compares every data and address register, the condition codes and every RAM byte (all but the dead stack below the caller's stack pointer) with what the stock routine did in Genesis Plus GX. Hardware reads are answered from the recording; writes must match it. Prints how many calls match and how much of the stock routine the calls exercised. `--missed` (with `--cover`) lists the instructions no call ran. |
| `pairfuzz.py STOCK LST FAST CAP... --set NAME:size[:values] --struct a3:N --regs d7:1,2` | For the branches the recorded games never took: runs each recorded call with changed inputs (RAM variables, random bits in the routine's object, entry registers, hardware read values) through the stock ROM and the speed ROM, both in Unicorn, and compares registers, condition codes, RAM and hardware accesses. `--cover LST --fast-name NAME` shows which instructions of the fast copy still never ran. |
| `drive.py` | The scripted play the others share: START into an exhibition game, then player 1 skates, passes and shoots at random; `--seed` gives a different game. |

## How a routine is proven

1. `equiv.py` with the **stock** ROM on the recordings: every call must match. This proves the replay
   itself (Unicorn against Genesis Plus GX).
2. `equiv.py` with the **speed** ROM: the mod turns the stock routine's first instruction into a jump to
   its fast copy, so the same entry address runs the new code. Every call must match.
3. Recordings come from several seeds and long games so the calls cover the routine: `equiv.py`
   reports the share of the stock routine's instructions the recorded calls ran.

A speed patch keeps every stock address where it was (it only overwrites code in place), so the
pointers into the ROM that the recorded RAM holds stay valid in the speed ROM.

## Notes

- A ROM with boot pages (the bootinfo mod, any league or season build) needs one more START press:
  `SPEEDRIG_PRESSES=6` for `record.py`, `prof.py` and `equiv.py` runs on it.
- Writes to the Sega mapper (`$A130F1`, ROMs past 2 MB) are not in the recording's hardware log, so a call that
  maps the ROM in or out (PC sprites, organ) shows as `extra hardware w $A130F1` with the stock ROM as well.
  Compare the speed ROM's result with the stock ROM's on the same file: the same calls must pass.
- Record from a build without `speed` and replay with the same mods plus `speed`; mods are laid in name order,
  so only the code of mods after `speed` (bootinfo) moves.

## Crests (pcsprites): crestprobe.py

`prof_shim.c` also logs the start of up to 8 watched addresses (`prof_watch`, with a2, a3 and the cycle). `crestprobe.py
ROM SEED FRAMES OUT.json` watches pcsprites' crest builder (`PcsTileFix` `.crest`, entry and `rts`) and addframe2's
`.noref`: crest builds a play frame and their raster lines, and which crest maps are built and drawn. 2026-12-11, 93-94
data, seeds 1 and 7, 18,000 frames: a crest is built only at a frame change (14% of play frames), 0.16 builds a frame;
109 of 199 maps seen, the top 20 are 89% of builds. The sparse builder took a build from 7.1 to 2.2 lines (1.09 to
0.34 lines a frame, worst frame 28.8 to about 11), pixel for pixel the same tiles (`CHECK=1`).
