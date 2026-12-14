# The fan in green (`nose4webgreenfan`)

The fan in green in the crowd beside the rink gets his arm and leg back: two cells of the cartridge's picture show parts of other fans. Art only, from your ROM at build time; no code, no ROM space.

Credits: Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../tools/modspec.py](../tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webgreenfan`; [../README.md](../README.md)). Change the spec and run the generator, not the files here.

From `greenfan.js`:

```text
nose4webgreenfan: the fan in green in the crowd beside the rink (the side-on rink picture, IceRinkHor) gets his arm
and leg back. Two cells of the picture's map (column 2, rows 13 and 14) point at tiles of other fans; the cells take
his own tiles from the picture (palette line 1). Called by the rinkhor mod's prebuild (mods/rinkhor/horRink.js), the
one writer of IceRinkHormod.map.jim, with the picture's bytes. Our own code.
```

It needs `rinkhor` (the side-on rink's one writer, shared with the rink mods): that mod's patch points the picture's
`incbin` line at `IceRinkHormod.map.jim`.

## Build

```
npm run build -- --mods nose4webgreenfan
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `nose4web` in the menu.
- Brought in by: `nose4web`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `greenfan.js` | the two map cells, called by `mods/rinkhor/horRink.js` |
