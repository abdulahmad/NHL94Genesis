# Instigator minutes to the fighter (`nose4webinstigator`)

With the fight mod: the instigator's minor goes to the player who started the fight, as in today's NHL, not to a teammate who serves it (NHLPA 93's way, which the fight mod keeps).

**Not recommended**: never ticked by its parent; pick it by name.

Credits: An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code.

## How it works

[docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it. This mod is written by the nose4web generator: its `mod.json`, `src.patch` and `src/` files come from [../nose4web/tools/modspec.py](../nose4web/tools/modspec.py) (`python3 mods/nose4web/tools/mkmods.py nose4webinstigator`; [../nose4web/README.md](../nose4web/README.md)). Change the spec and run the generator, not the files here. Its prebuild edits the `fight` mod's `FightSetInst` (and `FightInst92` for the NHL 92 and hybrid fights) in `modsrc/engine/fight94.asm`: after the roll for the penalty, `AddPenalty2` `$2A` for the instigator (a3).

From the prebuild `instigator.js`:

```text
nose4webinstigator prebuild: with the fight mod, the instigator's minor goes to the player who started the fight,
not to a teammate who serves it (NHLPA 93's way, which the fight mod keeps). Edits the fight mod's FightSetInst in
modsrc/engine/fight94.asm: after its roll for the penalty, AddPenalty2 $2A for a3 (the instigator) and return.
Our own code.
```

## Build

```
npm run build -- --mods nose4webinstigator
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Brings in: `fight`.
- Shown under `nose4web` in the menu.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `instigator.js` | nose4webinstigator prebuild: with the fight mod, the instigator's minor goes to the player who started the fight, not to a teammate who serves it (NHLPA 93's way, which the fight mod keeps). |
