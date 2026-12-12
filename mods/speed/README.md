# speed

Faster versions of NHL 94's busiest routines, so fewer frames run long on real hardware. Each gives the same
result as the stock code, register for register and RAM byte for RAM byte; only the time differs.

| Routine | What changes | Cycles (Genesis Plus GX) |
| --- | --- | --- |
| addframe2 sprite loop (`speedpieces94.asm`) | A frame that has not changed since the last call (the usual case) writes its sprite table entries in `SpeedFast`: no per-piece pushes, flips tested once per frame. | addframe2 33 -> 13 lines a frame |
| updatereplay (`replay94.asm`) | Each replay slot's long is built in a register and written once. | 5429 -> 4544 a call |
| checkcx (`collide94.asm`) | The x and distance tests run before the 12-register push; most calls end there. | 422 -> 310 a call |
| checkplcoll | The x test of each neighbour before calling checkcx. | collisions together: |
| checkcoll | A quick test for the middle of the rink (no board can be touched) before checkwallcoll; GetHot inline. | 22327 -> 15770 a game tick |
| updateplayers (written by `speedHooks.js`) | The position step (17 or 22 times d7) once a call instead of a mulu per object; updateanim and loadTeamStruct inline; one andi for two bclr; checkcoll straight to its fast copy. | 26637 -> 24429 a game tick |
| showcrowd (written by `speedHooks.js`, `crowd94.asm`) | A crowd frame's sprites (up to 80, round the whole rink) are taken 8 at a time: a group whose box (a table made at build time from the cartridge's Crowd.anim) is wholly outside the view is passed over. Same sprites, same order. With arenas: on a cartridge-length rink and in the horizontal view (where each sprite is drawn at its own y); on an arena-length rink each sprite is placed one at a time as before. | 4453 -> 3801 a call; arenas: showcrowd + ArenaCrowdY 14.2 -> 7.4 lines a frame |
| playeracc (`accel94.asm`) | A multiply by the frames elapsed (d7, nearly always 1) becomes a sign extend; getpde is inline; the speed values are kept in registers instead of read back from RAM. Proven on 3975 recorded calls (equiv) and 3000 changed-input variants that ran every instruction (pairfuzz: line changes off, crowd boost, goalie, puck carrier, fight injury, d7 2-3, energy drain). | playeracc + getpde 1174 -> 1092 a call (~1 line a frame) |
| addframe2 entry and exit (written by `speedHooks.js`, `addframe94.asm`) | `FastAddFrame2` is addframe2 up to its sprite loop and its exit, copied from the build's own addframe2 with SpeedPieces inline and the short hooks other mods put there (PC sprites' PcsFrameTable, PcsAF2Exit) written in, macros and all; a changed frame goes on in the stock loop (`SpeedAF2Loop`, an equate at its `.sloop`). Proven with pcsprites on 2000 recorded calls and 3000 changed-input variants that ran every instruction. | with pcsprites: addframe2 + its hooks 860 -> 637 cycles a call (about 4.5 lines a frame) |
| find3d, with the arenas mod (written by `speedHooks.js`, `find3d94.asm`) | find3d's `jsr (ArenaView).l` (the vertical view's path only) jumps to `FastFind3dV`: ArenaView's cartridge-rink path inline, then the rest of the build's own find3d; an arena-length rink calls ArenaView as before. The horizontal view runs the code as the arenas mod left it. Without arenas find3d is left alone. Proven on 1500 recorded calls and 2000 changed-input variants that ran every instruction. | find3d + ArenaView 246 -> 222 cycles a call (vertical view); horizontal view unchanged |

Missed frames (`mods/perfprobe` + `tools/perfprobe.py`, 18000 frames, seeds 1 and 7): stock 6.7% / 5.7%,
with this mod 1.7% / 2.0%. Heaviest set (league cart, season, organ, fight, MSU, PC sprites, shot block, fake shot,
drop pass): 14.6% / 13.1% without, 8.1% / 7.8% with.

## How the hooks go in

There is no `src.patch`. `speedHooks.js` (the prebuild) runs after every mod of the build is laid into
`modsrc/` and puts each hook in only when the routine there is still the stock code: a 6-byte `jmp (FastX).l` in
place of the routine's first instructions (nop-padded to their size, so no stock address moves). A routine
another mod changed keeps that mod's code, and the build prints a `warning speed: ...` line for it.

`FastUpdatePlayers` is not a fixed copy: `speedHooks.js` writes it from the build's own updateplayers, so the
arenas mod's y step and the fight or moves mod's updateanim are in it (on a cartridge-length rink the arenas
y step is done inline, ArenaMoveY is called only on an arena-length rink: about 1 line a frame). Each of its changes is made only where
the stock lines it expects are found. GetHot is inline in `FastCheckColl` (between the `@GetHot{` and `@GetHot}` lines) while it is the stock one, or
when another mod changed one of its lines into a jsr to a short routine of its own (shotblock's BlockHotList: written
in; with pcsprites+shotblock FastCheckColl + GetHot 1489 -> 1346 cycles a call, about 2 lines a frame); else a call. For addframe2 only the sprite loop has to be stock:
the frame list read before it (fight's 93 frames) and the tile queue of a changed frame are not in the copy.
`FastShowCrowd` is written the same way from the build's own showcrowd (pcsprites' box men frames and tiles
are in it; their frame list is not the cartridge's, so it is tested sprite by sprite). Its flags at return are not
the stock ones: the caller's next code (showref's bclr, then Crowd_Noise's btst) tests only Z, so `equiv.py
--no-flags` is its proof.

## Proving a change

`tools/speedrig` (see its README) records real calls in Genesis Plus GX and replays them through the speed
ROM in Unicorn's 68000, comparing every register, the flags and all of RAM. Record from a build without
`speed` and replay with the same mods plus `speed` (mods are laid in name order, so a mod named after `speed`
moves; record from that build's own mod set).

`test/speedpieces94.asm` is the older in-game self-check of the addframe2 hook (copy it over
`src/speed/speedpieces94.asm`, build, `python3 tools/speedselftest.py ROM FRAMES SEED`, put the file back).
