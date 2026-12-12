# Overtime (`nose4webovertime`)

Overtime with fewer skaters (4 on 4 or 3 on 3; a penalty takes one more off, never below 3) and how long a regular season overtime lasts (the cartridge's 10:00; playoff overtime stays a full period). Every setting's first choice is the cartridge's, and nothing changes then.

Credits: Options in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webovertime`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

From `src/n4w/overtime94.asm`:

```text
nose4webovertime (mods/nose4webovertime): overtime 4 on 4 or 3 on 3. Our own code.
The mod's values hook these in only with N4W_OT_SKATERS set. A team's skaters in overtime: the fewer, less one for
each of its players in the box, never below 3 (the cartridge's floor): a penalty in 3 on 3 sends him off with no
power play. A player out of the box comes back on only while his team is under that count.
```

From `values.js`:

```text
the nose4web values prebuild (mods/nose4web/values.js): this mod's mod.json "values". Our own code.
```

## Build

```
npm run build -- --mods nose4webovertime
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `nose4web` in the menu.
- Not recommended: `nose4web` does not tick it.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src/n4w/overtime94.asm` | nose4webovertime (mods/nose4webovertime): overtime 4 on 4 or 3 on 3. Our own code. |
| `values.js` | run by the build before assembling (mod.json "prebuild") |
