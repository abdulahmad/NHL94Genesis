# CD music (MSU-MD or MD+) (`msu`)

Plays the Sega CD's audio tracks in place of the FM songs: in-game organ, title, intermission, scouting, and the crowd bed. One ROM does both kinds of CD audio: at boot it asks for a MegaSD in MD+ mode (no Mega CD needed) and, if none answers, loads the MSU-MD driver (a Mega CD with a MegaSD or Mega EverDrive Pro). A CD Music line on the options screen switches between CD and FM. Needs the NHL '94 Sega CD disc image next to the ROM under the ROM's name; `npm run msu:cue` makes the MD+ cue. MSU-MD driver: krikzz's msu-md (MIT).

## How it works

Everything (what plays, the disc layout, the driver) is in [docs/msu.md](docs/msu.md). The driver `src/msu/msu-drv.bin` is krikzz's MSU-MD driver (https://github.com/krikzz/msu-md, MIT: `src/msu/LICENSE`), included as it is.

From `src/msu94.asm`:

```text
MSU-MD playback for the cartridge ROM: the msu mod (mods/msu; npm run build -- --mods msu).
The driver is krikzz's msu-drv.bin (MIT, src/msu/LICENSE): jsr it once, 0 in d0 if a
Mega CD was found. Commands are a word at $A12010 (command, then argument) and a bump
of the clock at $A1201F. Status $A12020 is 0 ready, 1 init, 2 busy.

Song ids $30-$77 use the disc's own numbers, track = id - $29 (tracks 7-$4E), the
same window cdrequest.asm writes, and they play once ($11), the way MSCPLAY1 does.
The faceoff whistle and the goal's stop_current_song do not pause that recording,
and the FM stream ending does not hand the voice to the crowd. It plays out until
a later song replaces it or p_turnoff pauses it. $78 (title) loops track 4, the
splash and main menu song. newTitleScreen asks for it before the pictures are
drawn, so the seek overlaps that work and the track is going when the fade
starts. The later song call still starts the FM arrangement then, and does not
restart a loop that is already playing. VLC lists that recording as track 3
because track 1 is data. $79 (end of game) loops track 5, the intermission. The menu MSCPLAYR
stores 5 and cdstart stores 4; on this disc those two recordings are the other
way around. $7A (scouting) loops track 3: the disc ignores $7A, and track 3 is
the second music track.
Track 2 is the crowd bed. It loops while no song owns the CD voice. A play-once
song keeps the voice through the whistle and the FM stream. BlastEm does not
let the cartridge read the CD position, so the game times the song from the
USA redump length (NTSC frames, one second short) and then sends a normal
play-loop of track 2. That is the handoff cdtrack.asm makes after MSCPLAY1.
Looping songs are not on that timer and keep the driver's own end check. The
PSG crowd in updatesound is never removed. One CD-DA voice cannot play the
bed under a song.
```

## Build

```
npm run build -- --mods msu
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Brings in: `setuplines`.
- Assembler defines: `MSU=1` (in `modsrc/moddefs.inc`).
- Its code goes after the 1 MB fill: `msu94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs
- to hear it: an NHL '94 Sega CD cue/bin set and one of: a MegaSD (MD+, the cue from `npm run msu:cue`), a Mega CD with a MegaSD or Mega EverDrive Pro (MSU-MD, the disc's own cue), or Genesis Plus GX (RetroArch; the MD+ cue, or the disc cue plus a Sega CD BIOS). The play argument is the cue's track number either way

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 11 hooks into the stock code (below) |
| `docs/msu.md` | what plays, MD+ and MSU-MD, the disc layout |
| `mdpluscue.js` | `npm run msu:cue`: the MD+ cue from the disc's cue |
| `src/msu/LICENSE` |  |
| `src/msu/msu-drv.bin` |  |
| `src/msu94.asm` | MSU-MD playback for the cartridge ROM: the msu mod (mods/msu; |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/engine/hockey94.asm` | `Begin` |
| `src/engine/hockey94.asm` | `StartPer` (2 hunks) |
| `src/engine/video94.asm` | `updatesound` |
| `src/front/title94.asm` | `TitleScreen` |
| `src/ram94.asm` | `PALflag` |
| `src/sound/sound94.asm` | `p_turnoff` |
| `src/sound/sound94.asm` | `play_sfx_or_music_track` |
| `src/sound/sound94.asm` | `stop_current_song` |
| `src/sound/sound94.asm` | `p_music_vblank` |
| `src/sound/sound94.asm` | `ProcessOneMusicTrack` |

## RAM

`PALflag+$600`. (docs/MODS.md "Mods and RAM" lists every mod's range.)

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 112 bytes in the first MB, 3762 after it, 0 of high data; -0.8 raster lines a game loop; missed frames [7.2, 7.0, 6.7] % against the stock game's [6.7, 6.7, 5.7] %.
