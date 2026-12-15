# Realistic organ (`organ`)

In-game organ tunes on a Hammond-style FM patch with a hardware FM echo (each note again 18 frames later at 45% velocity, only on a free FM voice). About 66 KB of new sound data. The streams go after every other mod and may pass 2 MB (up to 4 MB, through the Sega mapper).

## How it works

Two changes to the sound data, both made at build from the cartridge's own sound (`organEcho.js`), and the mod's code
reads them:

- FM patch 11, the arena organ every in-game tune (`$30`-`$77`) plays, becomes a Hammond-style patch: algorithm 7 with 16',
  8', 5 1/3' and a 2 2/3' percussion operator, light vibrato and tremolo from the game's 6 Hz LFO, and release rate 8 so
  short notes don't click. The 30 register bytes are `HAMMOND` in `organEcho.js`.
- Each organ tune gets a hardware echo: every organ note again 18 frames later at 45% velocity on a free MIDI channel (6),
  patch 11. The driver has 5 FM voices: an echo note only starts when a voice is free and is keyed off when a real note
  needs its voice. Then every echo note is checked on a copy of the driver's voice choice (`voiceSim`: which voice a
  key-on takes, the ageing, and the driver's habit of taking voice 0 when the oldest voice already has the patch): it
  stays only if the tune's own notes hold their voices exactly as on the cartridge, frame by frame, else it is cut
  where it would first change them, or dropped. Channel 7 (PCM drums in some tunes) is left alone.
- Notes louder by pitch: the Hammond reads as loud as the cartridge's patch 11 on a level meter, but the cartridge patch is
  bright (one operator modulating the others) and the Hammond is close to pure tones, so to the ear (A-weighted level of a
  held note on the YM2612) it is quieter, more so for lower notes: 1.5 dB from C6 up, 3 dB at C5, 6 dB at C4, 10.5 dB at C3.
  `louder` keys each organ note on that much louder (`LOUDER_STEPS`, steps of the driver's 0.75 dB attenuation), all the
  way (`LOUDEST_ATT` 0): `$3F`'s low C3 / C#3 notes (the ones Abdul heard too quiet) match the cartridge. Below attenuation
  `$0A` the Hammond's four carriers clip the chip's channel output a little on the lowest loud notes; Abdul compared a
  clean cap at `$0A` (3.5 dB short at C3) and picked full bass (2026-12-14).
- v2 (2026-12-14): the first fit only counted the tune's notes, so it missed tunes that key a frame's new notes on
  before the old ones off, and which voice a 6-note chord steals. 32 of the 72 tunes lost or swapped notes of their
  own (Abdul heard `$3F`'s quiet octaves at 4.1 s and 7.1 s; NHL9XStudio's Check notes lists them). With v2 none do
  (Check notes on all 72 on the retail driver). The sound test ROM (`mods/soundtest`) plays v1 and v2 side by side.

The tunes are `includeHigh` data (they may pass 2 MB): `OrganTracks` (the music slots in vblank, the ROM mapped once around all of them) and `OrganFirstDelay` (a
song's first delay byte, interrupts off) switch `$A130F1` to 0 to read them and back to 1. On a ROM of 2 MB or less they never
touch it.

From `src/sound/organ94.asm`:

```text
The organ mod (mods/organ, npm run build -- --mods organ): the in-game organ tunes $30-$77 with a hardware
echo (mods/organ/organEcho.js writes them to Extracted/NHL94/Sound/organ/), and copies of songs $78-$7A, so
every song stream is past the first song (stop_current_song compares stream pointers with it).
```

The stock songs $78-$7A are then never read (SoundStreamTable points at the copies), so mod.json "drops" takes them out
of the build's source: 25 KB more room below 1 MB (2026-12-12).

From `src/sound/organmap.asm`:

```text
The organ mod's stream readers. Its streams (organ94.asm, an includeHigh file) are laid after every other
mod, so with big mods (expansion and season) they pass 2 MB. Past 2 MB the cartridge holds both ROM and the
backup RAM: the Sega mapper register $A130F1 picks one (bit 0 set: backup RAM at $200000, writable while bit 1
is clear). A ROM over 2 MB starts with the ROM mapped, so the first p_music_vblank (Begin, before InitSaveRAM)
maps the backup RAM in, and the game keeps it mapped as on a 2 MB cartridge. Only the song events (vblank)
and a song's first delay byte (play_sfx_or_music_track) are read with the ROM mapped. On a 1.5 or 2 MB ROM
(header ROM end below $200000) nothing touches the mapper.
```

From the prebuild `organEcho.js`:

```text
organEcho.js: the organ mod's sound data (mods/organ; npm run build -- --mods organ).
  - FM patch 11 (the arena organ every in-game tune $30-$77 plays) becomes a Hammond-style patch:
    algorithm 7 with 16', 8', 5 1/3' and a 2 2/3' percussion operator, light vibrato/tremolo from the
    game's 6 Hz LFO, and release rate 8 (the cartridge patch's own range) so short notes don't click.
  - Each organ tune gets a hardware echo: every organ note again 18 frames later at 45% velocity on
    a free midi channel (6), patch 11. The driver has 5 FM voices: an echo note only starts when a
    voice is free and is cut (keyed off) when a real note needs its voice. Then every echo note is
    checked on a copy of the driver's voice choice (voiceSim): it stays only if the tune's own notes
    hold voices exactly as on the cartridge, frame by frame; otherwise it ends where it would first
    change them, or goes. So echoes never steal or move the tune's own notes (v2, 2026-12-14: the
    first fit lost notes in 32 of the 72 tunes, e.g. the quiet octaves of $3F at 4.1 s).
    Channel 7 (PCM drums in some tunes) is left alone.
Reads Extracted/NHL94/Sound/{fm_instrument_patches,fmtune_id_XX_cmdstream}.bin, writes the same names
to Extracted/NHL94/Sound/organ/. Stream format: a delay byte, then 4-byte events
[status, d1, d2, delay to the next event]; status $8x key off, $9x key on (d2 = velocity, 0 = off),
$Cx program, $FF skipped (filler for delays over 255 frames), 0 = end.
```

## Build

```
npm run build -- --mods organ
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Its code goes after the 1 MB fill: `sound/organmap.asm`.
- Data after all code (may pass 2 MB): `sound/organ94.asm`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Data it makes, step by step

Nothing a step reads from a game is committed: it writes under `Extracted/`, `output/` or `modsrc/`, which git ignores (except where a step says it writes a committed file).

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | (automatic) `node mods/organ/organEcho.js` (prebuild) | `Extracted/NHL94/Sound/fm_instrument_patches.bin` and `fmtune_id_XX_cmdstream.bin` (extracted from your ROM) | the same names in `Extracted/NHL94/Sound/organ/` |

Stream format the script reads and writes: a delay byte, then 4-byte events `[status, d1, d2, delay to the next event]`; status `$8x` key off, `$9x` key on (d2 = velocity, 0 = off), `$Cx` program, `$FF` skipped (filler for delays over 255 frames), 0 = end. The native port plays the same streams (its Rink organ choice "Genesis, Hammond" uses a byte-identical copy).

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 4 hooks into the stock code (below) |
| `organEcho.js` | the organ mod's sound data (mods/organ; |
| `src/sound/organ94.asm` | The organ mod (mods/organ, npm run build -- --mods organ): the in-game organ tunes $30-$77 with a hardware echo (mods/organ/organEcho.js writes them to Extracted/NHL94/Sound/organ/), and copies of songs $78-$7A, so ... |
| `src/sound/organmap.asm` | The organ mod's stream readers. |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/sound/sound94.asm` | `play_sfx_or_music_track` |
| `src/sound/sound94.asm` | `p_music_vblank` |
| `src/sound/sound94.asm` | `fm_instrument_patches` |
| `src/sound/sound94.asm` | `SongPointerTable` |

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): 4 bytes in the first MB, 86 after it, 192246 of high data; -5.7 raster lines a game loop; missed frames [6.7, 6.7, 5.8] % against the stock game's [6.7, 6.7, 5.7] %.
