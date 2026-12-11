# Referees (`nose4webreferees`)

How strict the referee is with holding, hooking, tripping, charging, roughing and goalie interference (every player's Aggression counting as before), and whether a team can be called while the other team's penalty is delayed (the cartridge never calls it: a known bug). Numbers and one branch, in place.

Credits: Options in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); the delayed penalty bug found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and other files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webreferees`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here.

From `values.js`:

```text
the nose4web values prebuild (mods/nose4web/values.js): this mod's mod.json "values". Our own code.
```

## Build

```
npm run build -- --mods nose4webreferees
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
| `values.js` | run by the build before assembling (mod.json "prebuild") |
