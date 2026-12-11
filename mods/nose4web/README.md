# NOSE4Web fixes (`nose4web`)

Ticks every fix NOSE4Web's "recommended fixes" button turns on that is built here: bugs in the cartridge's own code, mostly found by the NHL94 Match Viewer project. Each one is also a mod of its own (nose4web...), so you can pick only some. NOSE4Web's options that are not recommended are separate mods marked "not recommended" and are never ticked by this. Our own code, written from the bug descriptions; credit to Tickenest (NOSE4Web) and each fix's finders (docs/NOSE4WEB.md).

Credits: NOSE4Web by Tickenest; fixes found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer), smozoma, CoachMac and others (docs/NOSE4WEB.md).

## How it works

A parent: it only ticks the recommended fixes (`needs`). Each fix is a mod of its own (`nose4web<name>`), so you can
pick only some; the not-recommended ones are never ticked by it. [docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web fix, who found it and which mod builds it.

All the nose4web mods are our own code, written from the bug descriptions (NOSE4Web is GPL-3.0, the NHL94 Match Viewer
project MIT): none of NOSE4Web's bytes or code is copied. They are written by a generator, kept in [tools/](tools/): the steps are below.

## Build

```
npm run build -- --mods nose4web
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- A parent: it ticks `nose4webaggression`, `nose4webassist`, `nose4webawareness`, `nose4webbcheck`, `nose4webbenchhop`, `nose4webcomeback`, `nose4webonetimerassist`, `nose4webpenaltyshot`, `nose4webpowerplay`, `nose4webpstable`, `nose4webregainassist`, `nose4webrepeatcheck`, `nose4webrocketpass`, `nose4webshorthanded`, `nose4webstickshots`, `nose4webweightfix`.

## Data it makes, step by step

Nothing a step reads from a game is committed: it writes under `Extracted/`, `output/` or `modsrc/`, which git ignores (except where a step says it writes a committed file).

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | `python3 mods/nose4web/tools/mkmods.py [name ...]` | `tools/modspec.py` (every fix: its title, about, credits, its edits to `src/` as file, lines, an anchor the lines must hold and the new text, and its new files) and `src/` | each `mods/nose4web*/`: `mod.json` (its `cost` and a `section` set by hand kept), `src.patch` (made by editing `src/`, `git diff`, then `git checkout -- src`), `src/` files and prebuild scripts; and this parent's `mod.json` |
| 2 | `python3 mods/nose4web/tools/doc.py` | the mods' `mod.json` | the table in `docs/NOSE4WEB.md` |
| 3 | `python3 mods/nose4web/tools/readme.py name [...]` | a mod's `mod.json`, `src.patch`, `src/` and prebuild script | its `README.md` (committed) |

`mkmods.py` stops if `src/` has uncommitted changes (it restores `src/` with `git checkout` after each mod). An edit
names its lines by number and the text they must hold, so when `src/` moves, the generator stops at the edit to fix rather
than writing a wrong patch. Run from today's `main`, it gives every nose4web mod byte for byte (checked 2026-12-08).
To change a fix: change its entry in `modspec.py`, run `mkmods.py <name>`, then `npm run check:mods`.
`NHL94G_DIR` points the scripts at another clone.

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `tools/doc.py` | the table of mods in `docs/NOSE4WEB.md` |
| `tools/mkmods.py` | writes the nose4web mods from `modspec.py` |
| `tools/readme.py` | writes a nose4web mod's `README.md` |
| `values.js` | the prebuild of the nose4web mods that change numbers: puts each setting's value (mod.json `settings`) in the cartridge's instruction (mod.json `values`: file, the line, its new text) |
| `tools/modspec.py` | The nose4web mods: our own source changes for the fixes NOSE4Web carries, written from the bug descriptions. |

## Cost

Measured 2026-12-08 at `99af593` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): -86 bytes in the first MB, 394 after it, 0 of high data; +7.4 raster lines a game loop; missed frames [8.0, 6.1, 7.7] % against the stock game's [7.2, 6.6, 5.7] %.
