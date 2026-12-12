# Rink art (part of the rink mods) (`rink-art`)

Redraws the cartridge's rink picture from your ROM at build time (rinkArt.js) for the rink-solid and rink-modern mods. The rink's size and every line's place stay the cartridge's. A few bytes of ROM, no code.

## How it works

The shared part of the rink mods (hidden: ticked by `rink-solid`, `rink-modern`, `ice-white`, `bench-floor`, `arenas` and `pcsprites`).
Its patch points the two `incbin` lines of the rink pictures in `graphics94.asm` at `IceRink94mod.map.jim` and
`IceRink94Reversemod.map.jim`, and its prebuild `rinkArt.js` writes those from the cartridge's own pictures. The drawing is two
pure functions, `redraw(jimBytes, name, {mods, crease})` and `arenaMaps(pictures)`, so NHL9X Studio's ROM mods page runs the same
file in the browser to preview a set of mods (`tools/sync-rom-mods.js` there copies it whole).

How the redraw works: it works in colour words, not pixels, so a marking changes colour and shape but no tile is added unless
the new picture needs one. Redrawn tiles take the place of tiles the new picture no longer uses; what does not fit goes in
before the centre ice crest's last 24 tiles, at most 40 (the face-off close-up leaves 58 VRAM tiles free; the build stops
past 40). Facts about the cartridge's picture it relies on: the ice is index 0 of line 0 (`$EE8`); line 0 is `eee eec ccc
aaa aac 88e 64c c86 ea8 ec8`; the red line's map y is 367.5 and the centre x 191.5; the dots are centred on x 119.5 / 263.5,
y 159.5 / 575.5; goal line rows 104-106, blue lines 280-284, red line 365-370 (mirrored: 735 - y).

From the prebuild `rinkArt.js`:

```text
rinkArt.js: the rink the rink-solid, rink-modern, ice-white and arenas mods show. Reads the cartridge's two rink pictures
(Extracted/NHL94/Graphics/IceRink94.map.jim and IceRink94Reverse.map.jim, from your ROM), redraws their markings
and writes IceRink94mod.map.jim / IceRink94Reversemod.map.jim beside them (rink-art's patch points the two incbin
lines at these). The rink itself does not change: boards, goal lines, blue lines, red line, nets and face-off dots
stay where the cartridge has them, so the game plays the same.

Always (rink-solid): the cartridge's dithered markings drawn solid. Goal lines, blue lines and the red line keep
their shape and lose only their dithers (two colours alternating become one), the circles and the referee's crease a clean ring with the cartridge's light red as
its soft edge, the crease and the net's floor one blue.
With rink-modern (NHL94_MODS names the build's mods), the markings of today as well:
  - goal crease: the cartridge's arc, cut off straight a foot outside each post (the cartridge's posts: its net is
    45 px wide, so a crease to real scale would be far too small for it); plain ice outside the cut
  - trapezoid behind each net: from 8 ft outside each post at the goal line, widening to the end boards
  - the four L marks round each end zone face-off dot (the circles stay the cartridge's size)
RINK_CREASE=dark fills the crease with the darker of the cartridge's two crease blues.

A .map.jim: long palette offset, long map offset, word tile count, the tiles (32 bytes each, 4 bits a pixel), four
16-colour palettes, then the map: word columns, word rows, one word a cell (tile | $800 flip x | $1000 flip y |
palette line << 13 | $8000 priority). The game DMAs map rows straight to the plane and loads the tiles at VRAM 0,
so a cell's tile number is its VRAM tile, and the last 24 tiles are where the home team's centre ice crest is
loaded. New tiles first take the place of tiles the redrawn rink no longer uses; the rest go in before the crest.
```

## Build

Hidden: not in the `npm run mods` menu. It comes with `arenas`, `bench-floor`, `ice-white`, `rink-modern`, `rink-solid`, `pcsprites`.

With `pcsprites`, the benches' painted men are cleared from their tiles (seat end and boards' edge kept) and each bench
gets its own tile per row class (rows 0-4, the repeating middle 5-7, 8, 9, 10, 11; 19 a bench, the home bench keeping
the cartridge's where it can: 26 more VRAM tiles), laid before the crest's 24; `RinkBench.asm` lists them (tile, bench y,
bench x) for pcsprites' PcsBenchFix, which puts NHL 95 PC's seated men on them in each team's template.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Data it makes, step by step

Nothing a step reads from a game is committed: it writes under `Extracted/`, `output/` or `modsrc/`, which git ignores (except where a step says it writes a committed file).

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | (automatic) `node mods/rink-art/rinkArt.js` (prebuild; reads `NHL94_MODS`) | `Extracted/NHL94/Graphics/IceRink94.map.jim`, `IceRink94Reverse.map.jim` (extracted from your ROM by `npm run build:retail` or any build) | `IceRink94mod.map.jim`, `IceRink94Reversemod.map.jim` beside them (`RINK_OUT` changes the `mod` suffix); with `arenas`, the arena maps and `Arenas.asm` |

By hand: `RINK_OPTS` (a list of rink mods, instead of `NHL94_MODS`), `RINK_CREASE=dark`, `RINK_OUT=name`. `node mods/rink-art/rinkArt.js` can be run on its own after a build has extracted the graphics.

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 5 hooks into the stock code (below) |
| `rinkArt.js` | the rink the rink-solid, rink-modern, ice-white and arenas mods show. |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/graphics94.asm` | `Rinktilelist` |
| `src/graphics94.asm` | `RevRinkTilelist` |
| `src/engine/logic94.asm` | `puckfaceoff2` (2 hunks) |
| `src/engine/setup94.asm` | `ReloadFaceOffMap` |
