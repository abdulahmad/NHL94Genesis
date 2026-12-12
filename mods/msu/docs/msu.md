# CD music on the cartridge: MD+ and MSU-MD

The msu mod (`mods/msu`; tick it in `npm run mods`, or `npm run build -- --mods msu`) assembles a cartridge ROM that plays Sega CD audio through the [MSU-MD](https://github.com/krikzz/msu-md) registers. `src/` does not hold any of it, and the retail ROM stays byte-identical to `nhl94retail.bin`.

On Windows, or on Linux with wine:

```
npm run build -- --mods msu
```

The ROM is `output/nhl94-msu.bin` (intermediates in `output/obj/`). It is not verified (there is no reference ROM). `fixrom` pads it and writes the header ROM end. Checksum validation is off, the same as `build:dev`, so the expanded ROM boots.

Boot can sit on a black screen for a few seconds while the driver looks for the Mega CD and reads the track list. The title screen asks for the CD song before it draws the pictures, so the seek runs during that work and the track is going when the image fades in. The FM arrangement still starts at the later song call, the same moment as the retail ROM, and that call does not restart a loop that is already playing. If the track list is still being read, the FM arrangement stays silent and the CD track starts when the list is done. The same track keeps playing into the main menu. If CD Music is still Off after the title has been up for a while, the cue's `FILE` lines do not match the bin filenames in that folder. Renaming the cue does not rename the files it points at.

The options screen has a **CD Music** line under Line Changes (scroll down; Shootout jumps there from Goalies). **On** plays the disc. **Off** is the cartridge FM. The choice is kept for the session. If the driver does not find a Mega CD, the line stays Off and FM plays.

## What plays

The hook is `play_sfx_or_music_track`. Sound effects stay on the FM driver. A song (`$30`–`$7A`) still runs its event stream, so the cartridge arrangement ends on its own, but while CD Music is On those events do not key the FM chip.

| Song | Where | Track | How |
| --- | --- | --- | --- |
| `$30`–`$77` | in-game organ, from `ChooseSong` | `id - $29` (7–78) | play once. Same numbers `cdrequest.asm` stores, and the same `MSCPLAY1` the disc uses |
| `$78` | title | 4 | loop. Asked for before the pictures are drawn, so the seek overlaps that work. Splash and main menu. VLC lists this recording as track 3 |
| `$79` | intermission / end of game | 5 | loop. VLC lists this recording as track 4 |
| `$7A` | scouting report | 3 | loop. The disc ignores `$7A`. Track 3 is the second music track; track 1 is data |

The opening faceoff and the goal song are in `$30`–`$77`. Leaving the pre-game screen pauses its song, and the period organ is requested before the rink is drawn, so that seek runs while the screen fades and the crowd bed does not play in the gap. The later song call still starts the FM arrangement and does not start the CD track again. The whistle (`Stop4Pen`) and the goal's `stop_current_song` do not pause them, and the FM arrangement ending does not start the crowd over them. Each of those songs plays for the USA redump length of its disc track, one second short, and the next `updatesound` then starts track 2, looped. Another song, or `p_turnoff` (pause and the other full silences), still takes the voice. Title, intermission, and scouting still loop, and `stop_current_song` still pauses those.

Track 2 is the crowd bed, the same track `cdtrack.asm` forces when the drive is no longer on a track at or above 7. `updatesound` still writes the PSG noise channel on every call, whether CD Music is On or Off. While an organ song owns the CD voice, the PSG crowd is the one underneath it. When the timed song ends, the game starts track 2 and the two crowds play together. The CD voice stays at volume 255, the top of the 0–255 range, for the song and for the bed. MSU-MD has one CD-DA voice, so a song replaces the bed.

Those lengths are the USA redump (serial T-50015, 79 tracks). The time is `sectors * 60 / 75` NTSC frames, minus 60 frames so the switch happens about one second before the next disc track. BlastEm does not let the cartridge read the CD position, which is why the earlier end-of-track flag never started the crowd. Counting frames does not need that position, and it does not ask the CD interrupt to start the next track. The same numbers are reliable for that disc and that 60 Hz clock. A different pressing, or a 50 Hz machine, runs long or short by however much its track lengths or frame rate differ. Looping tracks still use the driver's own end check. If the voice is free and track 2 is not already playing, `updatesound` starts it. That is also what happens after pause. The PSG crowd has been running the whole time.

`p_turnoff` pauses the CD voice, including a play-once track. The bed starts again from `updatesound` once play resumes and no song is running.

## MD+ (MegaSD, no Mega CD)

The same ROM also plays the disc through a MegaSD's own CD audio (Terraonion calls it MD+), with no Mega CD attached. `MsuInit` asks for it first: it writes `$CD54` to `$03F7FA` to open the MegaSD overlay, sends GET_SERIAL (`$1000`) to the command port `$03F7FE`, and looks for `MEGASD` at `$03F800`. If it is there, `MsuKind` (`PALflag+$610`) is 1, the MSU-MD driver is not loaded, and CD Music starts On. If not, the two ROM words under the ports are written back (in case a flash cart's ROM area is writable) and the MSU-MD driver loads as before.

MD+ uses the same command words as MSU-MD (`$11xx` play once, `$12xx` loop, `$13xx` pause, `$15xx` volume), so everything above (track numbers, timed organ songs, the crowd bed) is the same. Only `MsuCmd` differs: with interrupts off it opens the overlay, writes the command to `$03F7FE`, waits for that port to read 0, and closes the overlay again. The overlay hides the ROM from `$03F7F6` to `$03FFFF` while it is open, so nothing may run or read there during a command. The spec is the MegaSD dev manual (Terraonion) as Genesis Plus GX implements it (`core/cart_hw/megasd.c`).

To set it up, put the ROM next to the disc's bin files and make its cue:

```
npm run msu:cue -- "NHL Hockey 94 (USA).cue" nhl94-msu.bin
```

That writes `nhl94-msu.cue` next to the disc cue: the disc's own lines, so the same track numbers, with `REM LOOP` on tracks 2-5 and `REM NOLOOP` on the organ songs 7-78 (the MegaSD loop marks; they agree with the play commands the game sends). Copy the ROM into that folder under the same name.

In Genesis Plus GX (RetroArch), those marks are what turn on its MegaSD mode when "CD add-on" is Auto (or set it to MegaSD). Without them it loads the cue as a Mega CD disc, which is the MSU-MD path and needs a Sega CD BIOS.

MD+ is for ROM files up to 8 MB (the MegaSD's own limit, and Genesis Plus GX turns its MegaSD mode on only up to there), so the 4 and 7 MB files. The bigger SSF2 files still play the CD through MSU-MD.

Tested 2026-12-12 in Genesis Plus GX 1.7.4 (libretro, MegaSD mode) with a test disc whose tracks are tones: title track 4, scouting 3, intermission 5, a play-once organ song, then the crowd bed track 2 looping, each heard in the audio, in the msu-only ROM and in the Recommended (current) 4 MB file. Not yet run on a real MegaSD.

## Disc layout

The play argument is the cue track number, decimal, the same numbering as the Sega CD: track 1 is the data track and is never played. Point the MegaSD MSU cue at that disc (or a cue with the same track numbers). The driver binary is `mods/msu/src/msu/msu-drv.bin` from krikzz/msu-md, MIT, included in the ROM and called from `Begin`.
