# ROM mods

`src/` is the stock NHL '94 ROM and nothing else: it builds byte for byte to `nhl94retail.bin`, and it holds no
code and no switches for any mod. Every change to the game lives in its own folder under `mods/`, on `main`, and a
build lays the mods you pick over a copy of `src/`.

| Mod | What it does |
| --- | --- |
| `expansion` | A roster set's whole league in the ROM, for example today's 32 clubs, the all-star teams and national teams. With `season`, its schedule and divisions too. Needs `LEAGUE_DIR`. Not with `teamblock`, because it loads banners per team itself. [mods/expansion/README.md](../mods/expansion/README.md) |
| `msu` | Sega CD music through MSU-MD (MegaSD and others), with a CD Music line on the options screen. [mods/msu/docs/msu.md](../mods/msu/docs/msu.md) |
| `organ` | The in-game organ tunes on a Hammond-style FM patch with a hardware FM echo. About 66 KB. |
| `perf` | An on-screen frame stats overlay during play. [mods/perf/docs/perf.md](../mods/perf/docs/perf.md) |
| `season` | NHL 95's season mode, in the 94 look. Needs an NHL 95 Genesis ROM for its art (`NHL95_ROM`). [mods/season/docs/](../mods/season/docs/) |
| `teamblock` | Team banners loaded per team instead of the whole set, which lifts the VRAM limit on teams. [mods/teamblock/docs/README.md](../mods/teamblock/docs/README.md) |

Each mod's own `mod.json` has the full description.

## Building

```
npm run mods
```

opens a text menu of the mods: Up and Down move, Space ticks or unticks, Enter builds, S saves the picks without
building, Q quits. The picks are kept in `mods.config.json` (local, not committed), so the next `npm run mods`
starts from them. In a window that cannot send arrow keys, the menu asks for the mod numbers instead.

Without the menu:

```
npm run mods -- organ season          build these (and keep them as the picks)
npm run mods -- --saved               build the saved picks
npm run mods -- --list                list the mods and the saved picks
npm run build -- --mods organ,season  the same build, straight through tools/build.js
```

The ROM is `output/nhl94-<mods>.bin`, with the mods in name order, for example `output/nhl94-organ-season.bin`.
A set of mods always gives the same ROM, whatever order you name them in. Modded ROMs have checksum validation
off (like `build:dev`) and are not verified, because there is nothing to verify them against.
`npm run build:season` is the same as `--mods season`, and `LEAGUE=32` still makes the port's 32-team season ROM.

## How a modded build works

1. `src/` is copied to `modsrc/` (beside `src/`, so the `..\output` and `..\Extracted` paths in the sources still
   resolve). `modsrc/` is rebuilt on every modded build and is not committed. Never edit it by hand.
2. For each mod, in name order:
   - the files in `mods/<name>/src/` are copied into `modsrc/` at the same paths (its new code and data);
   - `mods/<name>/src.patch`, a unified diff against `src/`, is applied (its hooks into the stock code);
   - its `prebuild` script runs (for example the organ's `organEcho.js`, which writes the echo tunes).
3. The `include` files of every mod are added at the end of `modsrc/nhl94.asm`, after the 1 MB fill, followed by a
   check that nothing reaches the backup RAM at `$200000`. Mods never patch `nhl94.asm` for their includes, so two
   mods never fight over the same lines there.
4. The 1 MB fill only pads when there is room: the stock code fills the first megabyte almost to the byte, and the
   hooks of several mods together can pass it.
5. `modsrc/` is assembled with the defines the mods ask for (`defines` in `mod.json`, for example `SEASON=1`).

A patch hunk is found by its own lines: if an earlier mod moved them, the hunk still applies where they are now
(the same as `patch`'s offset). When a mod is laid over another mod, up to two outer context lines may be dropped
(`patch`'s fuzz). A line the hunk changes must always match exactly. The build says how many hunks needed that.

## mod.json

```json
{
  "title": "Realistic organ",
  "about": "One paragraph: what the mod does, what it needs, what it costs.",
  "include": ["sound\\organ94.asm"],
  "prebuild": "organEcho.js",
  "defines": { "SEASON": 1 },
  "needs": ["other mod"]
}
```

Only `title` and `about` are required. `needs` ticks the named mods along with this one. `conflicts` names mods
that do the same job another way: the menu unticks one when you tick the other, and the build refuses both.
`needsEnv` names environment variables the mod's build reads (expansion: `LEAGUE_DIR`). `includeTop` files go before
the stock code (expansion's `league.inc`), `first` puts the mod's include files right at `$100000`, and `relocate`
runs a script between a first assemble and the real one with the stock listing and this build's (expansion: its
league's pointers into the first 1 MB follow the code the other mods move).

## Making or changing a mod

1. Build it once (`npm run build -- --mods <name>`), so `modsrc/` holds `src/` with only this mod in it.
2. Put new files in `mods/<name>/src/`. Make the changes to stock files in a copy of `src/` (or in `modsrc/`), then
   write the patch from the stock file to the changed one, with paths `a/src/...` and `b/src/...`:
   `git diff --no-index --no-prefix a/src b/src > mods/<name>/src.patch`.
3. Keep hooks small: one `jsr (Routine).l` into the mod's own code is the usual shape, so the stock code moves as
   little as possible and other mods' hunks still find their lines.
4. Run `npm run check:mods`. It checks that `src/` has no mod switches, that every mod's patch applies to `src/`
   exactly, and that every combination of mods builds (`--quick`: each alone and all together).

When `src/` changes on `main` (a renamed label, a new comment), a hunk can stop matching. The `mods` GitHub
workflow runs `node tools/checkMods.js --apply-only` on every push and pull request, so that shows up on the
change that caused it. Fix the hunk in `mods/<name>/src.patch` in the same pull request.

## What fits

A cartridge has 2 MB below the backup RAM at `$200000` (more needs a mapper). The stock code fills the first 1 MB
almost to the byte, and every hook a mod adds there pushes it further. Expansion's league must start at `$100000`
(its tables point into themselves). So with `expansion` and `season` together, adding `msu` fills the first 1 MB,
and adding `organ` passes 2 MB. `npm run check:mods` lists those combinations as too big rather than broken. Every
other combination builds.

## Mods and RAM

The 8 KB from `PALflag` up to `Stack` is the stack, which grows down from the top. Mods keep their words at the
bottom of it: `season` from `PALflag+2` to `$E11C`, `msu` at `PALflag+$600`, `perf` at `PALflag+$640`. A new mod
takes its own range, clear of these.
