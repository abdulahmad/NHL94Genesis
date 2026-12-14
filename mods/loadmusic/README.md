# Music keeps time while screens load (`loadmusic`)

The music and sound effects step on every frame while a screen's pictures load, so a song never slows down or stops
for a moment when a picture appears. Nothing on screen changes. On in both Recommended presets and in All mods.

## Why the music slowed

The cartridge's music is played by the 68000: `p_music_vblank` (src/sound/sound94.asm) runs the 8 track slots one step
in every vertical blank, from each screen's vblank handler. Screens are built with interrupts off (`move #$2700,sr`),
so no vertical blank, and no music step, happens until the screen is done. On the cartridge that was a frame or two.
With packed pictures (`packpics`, the Deluxe title, the Sega CD screens' pages), colour photos (`colourcards`' CcInflate)
and the PC sprites' benches it became 5 to 26 frames at a time, and the song audibly stopped and carried on late.

## How

`LmRun` runs a routine with only the music's own vertical blank let in: it saves the screen's handler (`VBint`), puts
`LmVBlank` there, sets the interrupt mask to 5 (the vertical blank, level 6, only; the line interrupt stays off), runs the
routine, then puts the mask and the handler back. `LmVBlank` calls `p_music_vblank` and nothing else: no VDP access, no
Vcount, no fades, no sprites, so the screen being built and the game's frame count are exactly as before. A routine
that is called with interrupts already on runs as it is (the screen's own handler already plays the music).

| Where | Stock file / mod | Hook |
|---|---|---|
| `DecompressGraphics` (every packed picture) | src/decompress94.asm | `src.patch`: its first two lines become `jmp (LmDecompress).l` (6 bytes for 6: no room taken below 1 MB) |
| `setVram_0` (VRAM cleared by the 68000: about 8 frames with the display on) | src/engine/middle94.asm | `src.patch`: its first two lines become `jmp (LmSetVram).l` + 2 `nop` (10 bytes for 10) |
| `CcInflate` (a colour photo, about a frame each) | colourcards | `if LOADMUSIC` in colourcards94.asm; `CcLmFix` puts SSF2 windows 6 and 7 home again after the organ's stream reader (`PcsWinRe`) |
| the license page (`CdLicenseScreen`) | segacd-screens | `if LOADMUSIC`: the page is made in `CdLicensePage` under LmRun |
| `PcsBenchFix`, `PcsBenchFixHold` (the benches' men: with the rink's own pictures about 36 frames each time the rink loads) | pcsprites | `if LOADMUSIC` at their entries |

`LmJump` is LmRun for a routine whose address is pushed and then jumped to (in place of a routine's first lines);
`LmFix` (`PALflag+$9A4`, a long) names a routine LmVBlank calls after the music (0 for none): every caller sets it.

The save RAM and the ROM past 2 MB: `LmVBlank` comes in through the vector like any vertical blank, so `savemap`'s
`SaveMapVB` maps the ROM in for it and puts the save RAM back after; the organ's reader counts `MapRomWanted` as always.

## What is left

The places that still hold the music are at power-on, before any song plays: the Z80 driver load (`p_initialZ80`), the
first VRAM clear and the save RAM check (`InitSaveRAM`, about 52 frames). With `ssffs` on a Mega EverDrive Pro, a jersey
bank loaded from the SD card keeps interrupts off on purpose (the cartridge RAM can't be read while it is copied).

## Checks (2026-12-14, Genesis Plus GX)

`tools/musicstall.py` plays a pad script (`tools/stallscript.py`) and lists every run of 2 or more frames with no
`p_music_vblank`, and which routines took them (the speed rig's cycle profiler, `tools/speedrig/`).

```
tools/speedrig/build.sh /tmp/ms/rec "<mods>"          # or copy output/<rom>.bin and "output/obj/nhl94 .lst" to rom.bin / rom.lst
python3 mods/loadmusic/tools/stallscript.py 1 /tmp/ms/full.json 150000 0 0 LEFT 0.003
python3 mods/loadmusic/tools/musicstall.py /tmp/ms/rec /tmp/ms/full.json 150000 full
```

Recommended 93/94 (4 MB), 180,000 frames (boot, menus, two whole games with pauses, intermissions and the game-end
screens; `stallscript.py 3`, plus START twice every 2,400 frames), the same pads with and without this mod:

| Where | Without | With |
|---|---|---|
| Deluxe title (its song starts in it) | 52 frames | 0 |
| License page (title song playing) | 26 frames | 0 |
| Each colour photo (setup screen, team changes, matchups, game-end cards) | 5-8 frames, 14 times | 0 |
| The rink loading again (benches' men, rink pictures): after a pause, a stoppage screen, an intermission | 36 frames, 59 times | 0 |
| A VRAM clear with the display on (EA logo, boot pages, game end) | 8-15 frames | 0 |
| Power-on (Z80 driver, save RAM check), before any song | 25 + 52 frames | the same |

Menus with team changes and the pause screens (records, player cards, scoring summary, line editor): none left.
Recommended current (4 MB, built with 5-skater overtime: see below), the same 180,000 frames: 102 stops after power-on
without this mod (benches 36 frames x 54, colour photos 3-5 frames x 46, the title 51 frames), 2 with it (2 frames each,
the cartridge's own period-start screen code). On 2026-12-14 main's Recommended current did not assemble with the
Studio league's 3-on-3 overtime (`bsr.s ResetClock` out of range in StartPer), unrelated to this mod.

The screens look the same (screenshots of every screen compared with the build without it).

## Cost

About 200 bytes of code after 1 MB, 4 bytes of RAM, no room below 1 MB (the two hooks replace instructions of the same
size). The music now runs during loads, so a load takes the music's share of the frame longer (well under a frame
per load).
