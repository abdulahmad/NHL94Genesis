# savemap (built into every modded ROM)

Keeps the ROM mapped at `$200000` on a cartridge over 2 MB and maps the battery save RAM in only while the save code
works, so every mod's code and data may sit anywhere up to 4 MB. Hidden and `always`: it is in every ROM with at
least one mod, and in no ROM name.

## How it works

The Sega mapper register `$A130F1` picks ROM (0) or save RAM (1) for `$200000` and up. Two byte counters in the unused
stock `lognametext` (cleared at `Begin`):

| Counter | Address | Who counts |
| --- | --- | --- |
| `MapRomWanted` | `lognametext` | readers of ROM data past 2 MB (pcsprites, organ, colourcards) and VBlank |
| `SramWanted` | `lognametext+2` | `SramIn` / `SramOut`: the save code |

The save RAM is mapped only while `SramWanted` is set and `MapRomWanted` is 0.

| Piece | Where | What |
| --- | --- | --- |
| `SramIn`, `SramOut` | `src/savemap/savemap94.asm` | map the save RAM in / the ROM back; keep every register and the flags |
| `SaveMapVB`, `SaveMapVBExit` | `src/savemap/savemap94.asm` | `VBjsr` (vector `$78`) jumps here: the handler runs with the ROM mapped, returns through an exception frame to `SaveMapVBExit`, which puts the save RAM back if the main code had it |
| wrappers `InitSaveRAM` ... `ReadSRAM` | `src/savemap/savemap94.asm` | each stock save routine between `SramIn` and `SramOut` |
| `savemap.js` (prebuild) | this folder | renames `InitSaveRAM`, `ClearSRAM`, `WriteSRAM`, `MakeSRAMChecksum`, `ReadSRAM` to `NAME_0` in `modsrc/sram94.asm`, and the calls inside that file |

Hooks (`src.patch`):

| Stock file | Routine | Change |
| --- | --- | --- |
| `src/engine/hockey94.asm` | `VBjsr` | `jmp (SaveMapVB).l` in place of its two lines (same 6 bytes: nothing moves in the first MB) |

`mod.json` `"saveRam": true`: its code goes right after the `first` mods, with the season mod's, and the build stops if
that code passes `$200000` (it runs with the save RAM mapped). On a ROM of 2 MB or less nothing touches the mapper.

## Inputs

None: no data, no settings. See [docs/MODS.md](../../docs/MODS.md), "What fits".
