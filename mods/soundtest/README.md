# Sound test ROM (`soundtest`)

A sound test in place of the game. After the boot screen it plays every song of the ROM, `$30`-`$7A` (the 72 in-game
organ tunes, then the title, intermission and scouting songs), through the game's own `song` call and sound driver.
**C** flips the 72 organ tunes between three versions in the same ROM, so they can be compared by ear:

| Organ | What plays |
| --- | --- |
| `CARTRIDGE` (white) | the cartridge's own streams and FM patch table |
| `REALISTIC MOD V1 (OLD)` (yellow) | the Realistic organ mod's first echo fit (`organV1.js`) on its Hammond patch: some tunes lose notes of their own |
| `REALISTIC MOD V2 (NEW)` (green, the start) | the Realistic organ mod as it is now (`mods/organ/organEcho.js`) |

These are the sound test's own copies, so the three are the same with or without `organ` ticked (with it, the rest of
the ROM, `$78`-`$7A` included, is as the organ build). The game itself can't be reached in this ROM, so it is not for
play ROMs.

```
npm run build -- --mods organ,soundtest     -> output/nhl94-organ-soundtest.bin
npm run build -- --mods soundtest           -> output/nhl94-soundtest.bin (the cartridge's organ)
```

or tick it in `npm run mods`.

## The screen

| Row | What |
| --- | --- |
| ORGAN | which of the three versions the organ tunes play (C: the next one, and the song again) |
| SONG | the song's number and where it is in the list (`SONG $3F   16 OF 75`) |
| name | the tune, its key and the teams that play it (names as NHL9XStudio's `data/audio/nhl94.json`), two rows at most |
| status | PLAYING (a track slot of the driver still plays), ENDED, or STOPPED, and the time since it started (`m:ss.t`, the same clock as Studio's Check notes) |
| AUTO NEXT | on: 1.5 seconds after a song ends the next one starts, round to `$30` after `$7A` |

| Pad | Does |
| --- | --- |
| Left / Right | the song before / after |
| Up / Down | 10 songs back / on |
| A | the song again from the start |
| C | the next organ version (cartridge, v1, v2) and the song again from the start |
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

The organ versions: `stVariants.js` (the mod's prebuild, run by `npm run build` with `soundtest` ticked) writes
`Extracted/NHL94/Sound/soundtest/v1/` (the tunes through `organV1.js`, a frozen copy of the organ mod's first echo fit),
`v2/` (through `mods/organ/organEcho.js`) and `fm_instrument_patches_hammond.bin`. `src/soundtest/stsongs94.asm`
(`includeHigh`) holds those with the cartridge's own tunes: two 1 KB-aligned patch tables and three tables of 72
stream pointers. A song starts with `p_turnoff`, then `StPatches` points the Z80 driver's patch bank window
(Z80 `$0278`-`$0279` window, `$027C` bank: the bytes `sound94.asm` writes from `fm_instrument_patches`) at the
version's table and clears the 5 FM channels' patch so the next note loads it, then the game's `song` call, then
`StStream` puts the version's stream into the slot that call gave the song (its pointer and first delay). Every copy
lies past the game's first song, as `stop_current_song` needs.

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 1 hook into the stock code (below) |
| `src/soundtest/soundtest94.asm` | the sound test |
| `src/soundtest/stnames94.asm` | the songs' names |
| `src/soundtest/stsongs94.asm` | the three versions of the organ tunes and the two patch tables |
| `stVariants.js` | prebuild: writes the v1 and v2 tunes and the Hammond patch table to `Extracted/NHL94/Sound/soundtest/` (`node mods/soundtest/stVariants.js`, or any `npm run build` with `soundtest`) |
| `organV1.js` | the organ mod's first echo fit (before 2026-12-14), kept only for the sound test's v1 |

## Hooks into the stock code

| File | Routine |
| --- | --- |
| `src/engine/hockey94.asm` | `Begin`: `jsr (SoundTest).l` after `Detect4WayPlay` (the pads are set up), before the EA logo |

## Cost

Its code (about 2 KB with the names) goes into the first MB's free room or after it; the three versions of the
organ tunes and the two patch tables are about 430 KB of `includeHigh` data; no RAM. The ROM is a test
ROM: the game is never reached.

## Checks (2026-12-14, Genesis Plus GX libretro, `organ,soundtest`)

- Boots through the boot screen into the sound test; song `$30` plays (PLAYING, the time counts at 60 a second).
- Down then Right x5 reaches `$3F` (16 of 75) with its name; B shows STOPPED.
- With auto next on, `$30` ends after about 21 s and `$31` starts 1.5 s later.
- The audio itself was not captured in the cloud rig (its libretro audio comes back silent for the stock ROM too); the
  driver's track slots show the songs playing.

## Checks (2026-12-14, organ versions, Genesis Plus GX libretro, `organ,soundtest` and `soundtest`)

- Starts on V2: song `$30`'s slot reads the v2 copy; the Z80 patch window points at the Hammond table.
- C: CARTRIDGE (the cartridge's stream copy, the window at the cartridge's table, patch 11 `$02...`), C: V1 (the v1
  copy, Hammond table), C: V2 again. `$3F` plays its v2 copy.
