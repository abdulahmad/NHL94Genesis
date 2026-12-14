# Side-on rink picture (part of the rink mods) (`rinkhor`)

Writes the side-on rink picture (the pause, the walk to the penalty box, the intermission) from your ROM at build time for
the mods that change it. Art only: no code, no ROM space, no tiles added.

## How it works

Hidden: ticked by `nose4webgreenfan`, `rink-solid` and `rink-modern`. Its patch points the `incbin` line of the side-on
rink (`IceRinkHorMap` in `graphics94.asm`) at `IceRinkHormod.map.jim`, and its prebuild `horRink.js` writes that file from
the cartridge's `Extracted/NHL94/Graphics/IceRinkHor.map.jim`. One writer for the picture, so the mods that change it build
together:

- `nose4webgreenfan`: the fan in green's two map cells (`mods/nose4web/greenfan/greenfan.js`).
- `rink-solid` / `rink-modern`: the red centre line without its dither. The line is columns 125-130 of the picture, in three
  tiles of its own (map column 15, rows 22-27; column 16 is the same tiles flipped). Rows 182-188 (between the kick plate's
  reflection and the centre circle) and 192-223: the edge (125/130) one pink, the sides (126/129) the light red, the middle
  (127/128) the red. The ice and grey windows, the centre circle's arc and the line's reflection stay the cartridge's.
  The tiles change in place: no tile is added.

Run by hand: `RINK_OPTS=rink-solid,nose4webgreenfan RINK_OUT=/tmp node mods/rinkhor/horRink.js`.

The native port's Rink lines option draws the same side-on line (NHL94Genesis-C-Port `mods/rink-art/host/rinklines.c`).

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | the side-on rink's `incbin` line |
| `horRink.js` | run by the build before assembling (mod.json "prebuild") |
