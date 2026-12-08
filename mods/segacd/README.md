# Sega CD (the disc's differences) (`segacd`)

Ticks every Sega CD difference below that suits a cartridge: the EA SPORTS logo with its voice, the opening pages, the disc's rosters, skating, corner bounces, penalty-shot box, team colours, the disc's player photos, Ron Barr's script as text and the two bugs the disc fixed (4-way play and settings). Each one is also a mod of its own (segacd-...), so you can pick only some. Period end is left out because on a cartridge it can leave a sound playing. The CD music is the msu mod (MSU-MD).

## How it works

A parent: it only ticks its sub-mods (`needs`), each a Sega CD difference that suits a cartridge. docs/MODS.md "Sega CD" lists them; `docs/segacd_differences.md` lists every difference with the code in both builds. `segacd-periodend`, `segacd-sounds` and `segacd-songs` are not in it.

## Build

```
npm run build -- --mods segacd
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- A parent: it ticks `segacd-colours`, `segacd-corners`, `segacd-ealogo`, `segacd-fourway-play-fix`, `segacd-photos`, `segacd-psbox`, `segacd-rosters`, `segacd-screens`, `segacd-script`, `segacd-settings-fix`, `segacd-skating`.

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): -928 bytes in the first MB, 185040 after it, 0 of high data; +12.8 raster lines a game loop; missed frames [7.8, 7.8, 7.0] % against the stock game's [6.7, 6.7, 5.7] %.
