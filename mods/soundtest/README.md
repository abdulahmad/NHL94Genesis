# Sound test ROM (`soundtest`)

A sound test in place of the game. After the boot screen it plays every song of the ROM, `$30`-`$7A` (the 72 in-game
organ tunes, then the title, intermission and scouting songs), through the game's own `song` call and sound driver.
Whatever sound mods the ROM has play as they would in a game: tick `organ` too to hear the Realistic organ, leave it
out to hear the cartridge's. The game itself can't be reached in this ROM, so it is not for play ROMs.

```
npm run build -- --mods organ,soundtest     -> output/nhl94-organ-soundtest.bin
npm run build -- --mods soundtest           -> output/nhl94-soundtest.bin (the cartridge's organ)
```

or tick it in `npm run mods`.

## The screen

| Row | What |
| --- | --- |
| ORGAN | `REALISTIC ORGAN MOD` (green) when FM patch 11 is the organ mod's Hammond patch (its first byte `$06`), else `CARTRIDGE PATCH` |
| SONG | the song's number and where it is in the list (`SONG $3F   16 OF 75`) |
| name | the tune, its key and the teams that play it (names as NHL9XStudio's `data/audio/nhl94.json`), two rows at most |
| status | PLAYING (a track slot of the driver still plays), ENDED, or STOPPED, and the time since it started (`m:ss.t`, the same clock as Studio's Check notes) |
| AUTO NEXT | on: 1.5 seconds after a song ends the next one starts, round to `$30` after `$7A` |

| Pad | Does |
| --- | --- |
| Left / Right | the song before / after |
| Up / Down | 10 songs back / on |
| A or C | the song again from the start |
| B | stop (`p_turnoff`) |
| Start | auto next on / off |

## How it works

From `src/soundtest/soundtest94.asm`:

```text
soundtest mod: a sound test ROM. Begin goes to SoundTest after the boot screen (bootinfo) and never on to the game:
it plays songs $30-$7A one after another through the game's own song call and sound driver (with every sound mod
of the build, e.g. organ), shows the song's number, name and time, and takes the pad: Left/Right the song before or
after, Up/Down 10 back or on, A or C the song again from the start, B stop, Start auto next on or off. With auto
next on, a song that has ended goes on to the next 1.5 seconds later. The screen is bootinfo's (BiSetup, its 8x8
font at tiles $420-$47E and its 4 colour lines). No RAM of its own: the loop keeps its state in registers.
```

A song starts the way the game starts one: `p_turnoff`, then `song` with its number. The loop waits one frame at a time
with `waitx` (the screen's vertical blank, `vb2`, runs `p_music_vblank`), so the music steps exactly as in the game. A song
has ended when every track slot of the driver (`fm_track_slots`, 8 of `SlotSize`) is free (its first word negative).

`src/soundtest/stnames94.asm` holds the songs' names as text (written once from NHL9XStudio's catalog; no game data).

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 1 hook into the stock code (below) |
| `src/soundtest/soundtest94.asm` | the sound test |
| `src/soundtest/stnames94.asm` | the songs' names |

## Hooks into the stock code

| File | Routine |
| --- | --- |
| `src/engine/hockey94.asm` | `Begin`: `jsr (SoundTest).l` after `Detect4WayPlay` (the pads are set up), before the EA logo |

## Cost

Its code (about 1.5 KB with the names) goes into the first MB's free room or after it; no RAM. The ROM is a test
ROM: the game is never reached.

## Checks (2026-12-14, Genesis Plus GX libretro, `organ,soundtest`)

- Boots through the boot screen into the sound test; song `$30` plays (PLAYING, the time counts at 60 a second).
- Down then Right x5 reaches `$3F` (16 of 75) with its name; B shows STOPPED.
- With auto next on, `$30` ends after about 21 s and `$31` starts 1.5 s later.
- The audio itself was not captured in the cloud rig (its libretro audio comes back silent for the stock ROM too); the
  driver's track slots show the songs playing.
