# speed

Faster versions of NHL 94's busiest routines. Each gives the same result as the stock code, bit for bit;
only the time differs. Measured with `mods/perfprobe` + `tools/perfprobe.py` (missed frames in Genesis Plus GX).

| Routine | What changes | Effect (Genesis Plus GX, 3 ten-minute games) |
| --- | --- | --- |
| addframe2 sprite loop | A frame that has not changed since the last call (the usual case) writes its sprite table entries in `SpeedFast`: no per-piece pushes, flips tested once per frame. The hook replaces 10 stock bytes with 10 (no stock address moves). | Stock: missed frames 6.9% -> 4.4%. League cart + PC sprites: 14.1% -> 13.4%. |

## Checking a change

`test/speedpieces94.asm` is a self-check version of the hook: it runs `SpeedFast` into a scratch table, then the
stock loop's own code into the real table, and counts frames whose entries differ (`PALflag+$8F0`: frames
compared, `+$8F4`: frames that differed, `+$8F8`: pieces). Copy it over `src/speed/speedpieces94.asm`, build
with `speed` (and any other mods), then `python3 tools/speedselftest.py ROM FRAMES SEED` plays a game with
random pad input and prints the counters. Put the real file back afterwards. A deliberately broken `SpeedFast`
shows thousands of differing frames within a minute of play.

Comparing two whole ROMs frame by frame does not work for this: any mod build boots a few frames earlier than
the retail ROM (no checksum loop), and menu waits that depend on CPU time shift by frames too.
