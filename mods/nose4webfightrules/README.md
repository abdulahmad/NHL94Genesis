# Fight rules (`nose4webfightrules`)

With the fight mod: who gets the instigator's minor, how many fights a player may have in a game, how often the loser is hurt, how long fighters sit, whether fights leave the teams 4 on 4, and a lift for the winner's team. Every setting's first choice is the fight mod's own, and nothing changes then.

Credits: Options in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webfightrules`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

From `src/n4w/fightrules94.asm`:

```text
nose4webfightrules (mods/nose4webfightrules): fight options for the fight mod. Our own code.
The mod's values (mod.json "values") hook these in only for the settings that are not the fight mod's own.
```

From `values.js`:

```text
the nose4web values prebuild (mods/nose4web/values.js): this mod's mod.json "values". Our own code.
```

## Build

```
npm run build -- --mods nose4webfightrules
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

Needs: `fight`.

- Shown under `nose4web` in the menu.
- Not recommended: `nose4web` does not tick it.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src/n4w/fightrules94.asm` | nose4webfightrules (mods/nose4webfightrules): fight options for the fight mod. Our own code. |
| `values.js` | run by the build before assembling (mod.json "prebuild") |
