# NHL 94 Genesis

> **📀 Game data is not included.** This repository has the assembly code only. The graphics, team palettes, sound samples, music, player cards and the NHLPA player names and NHL team nicknames are extracted from your own copy of the original ROM when you build, and are not in the repo. You need the NHL 94 Genesis ROM, with the file name and SHA-1 listed under [Supported ROMs](#supported-roms), or the build stops.

> **🤝 Making a mod, hack, port or other derivative work from this repo? You must credit me and everyone credited in this repo, clearly, in your own repo and in every release. See [Credits and derivative works](#credits-and-derivative-works).**

See [CONTRIBUTING.md](CONTRIBUTING.md) for how changes are made (names, comments, layout, verification).

> **Work in progress:** this disassembly is unfinished and unpolished, and is being actively worked on. Expect labels, file layout and docs to change.

## 🚧 Current Status

- The file split is the main open job; it's not decided yet whether it ends up traditional like 93 or broken out like 95.
- Labels need work too.
- All sound effects and music are now playable and we have Dieter Ruehle's list, so sound and music names can be fixed properly.
- Frame lists and animation names still need proper labels.

Reverse engineered source of NHL 94 for the Sega Genesis.

The ROM goes in the repository's root folder (it is not in the repo). `nhl94retail.bin` is the usual name, but any name works: the build finds the ROM by its SHA-1 and size (`tools/roms.js`). `.bin` and `.gen` files there are gitignored; a ROM named `.md` is not, so do not commit it. It is the reference for every verify. Do not use a different ROM. The IDA listing the segment work used (`lst/nhl94.bin.lst`) is no longer in the repo either; keep a local copy there if you have one.

## Supported ROMs
NHL 94 had one retail release; `tools/extractAssets94.js` accepts only that ROM, found by SHA-1, and refuses any other (bad dump, hack, prototype) with its SHA-1, size and header. The slices are kept as a per-version map from retail address, so a new version only needs a row with its SHA-1 and offsets.

| Version | Header | File | Size | SHA-1 |
| --- | --- | --- | --- | --- |
| Retail | `1993.JUL`, `GM T-50656 -00` | `nhl94retail.bin` (usual name) | 1 MB | `7b1489ab501258133bf03e5f0892b77d04312580` |


The listing is an IDA LST in ASM68K / MRI mode. It has no address column. `loc_` / `sub_` names are the address.

Style source for a segment is the matching file in [NHLPA93Genesis](https://github.com/abdulahmad/NHLPA93Genesis).

## Segment queue

`src/nhl94.asm` is the top level and the include list, in ROM order. Gameplay and in-game files are in `src/engine/`, the menus and screens outside a game in `src/front/`; the glue (main, ram, frames, graphics, tables, sram, teamdata, checksum, helpers, ui) stays in `src/`. There is no per-folder include list: the files of each group are not next to each other in the ROM, so `nhl94.asm` includes them one by one. `docs/RULES.md` holds the rules (the finished segment queue is in `docs/archive/SEGMENT_AGENT.md`). Placeholder files are comments only.

94-only files that 93 did not have:

- `setup94.asm` holds `EASportsScreen` with the rink setup and menu / playoff data
- `sram94.asm` starts at `InitSaveRAM`

## Build

`npm run build:retail` builds and verifies the ROM; Linux needs wine and wine32 (`tools/build.js` runs the assembler under wine), Windows runs it directly. Add `--verbose` for each step's full output. `tools/verify_all.sh -q` builds the full ROM and every segment and must end in `ALL MATCH` before every commit.

Segment checks use `npm run seg -- <name>` (`tools/build.js --seg <name>`, or `--all`): the full ROM is built, then the segment's
address range (from the build listing) is compared with `nhl94retail.bin`.

`npm run extractassets` runs `tools/extractAssets94.js` against the ROM in the repository's root folder. Builds do this automatically when `Extracted/` is missing or incomplete (below).

## Build pre-step: ROM check and automatic asset extraction
Every build entry point (`npm run build:retail`, `build:dev` and `seg`, all through `tools/build.js`) first runs `node tools/prebuild.js`. It:

1. checks that the ROM the build needs is in place and is exactly the right version (SHA-1 and size);
2. checks that `Extracted/` is complete: the extractor writes `Extracted/.extract-complete.json` last, listing every file it wrote (with its size), the ROM it read and the extractor's own SHA-1;
3. runs the extractor if `Extracted/` is missing, incomplete (no marker, a missing or resized file) or was written by an older extractor.

If the ROM is missing (or is a different dump), the build stops with the full path and file name to put it at, its SHA-1 and size, and a reminder that ROMs are not included in the repo:

| Build | ROM needed | SHA-1 | Size |
| --- | --- | --- | --- |
| every build and segment | the ROM in the repo folder | `7b1489ab501258133bf03e5f0892b77d04312580` | 1048576 bytes |

`npm run assets` runs only this step. `npm run extractassets` still forces a fresh extraction. `tools/build.js` runs it as step 1 of every build; `tools/verify_all.sh` also deletes `Extracted/` first so it is always a fresh extract.

Full ROM builds assemble `src/nhl94.asm`. The listing is `output/obj/nhl94 .lst` and the raw image `output/obj/nhl94.raw.bin`. The finished ROM is `output/nhl94.bin` (`nhl94-dev.bin` for a dev build); a segment is `output/<name>.bin`.

| Script | Flags | Result |
| --- | --- | --- |
| `npm run build:retail` | `checksum=1` | Retail, validation included, verified byte for byte against `nhl94retail.bin`. |
| `npm run build:dev` | `checksum=0` | No validation and no retail verify. Use this while editing. |

`build:dev` (`checksum=0`): `Start` skips `jsr ValidationRoutine` (3 `nop`s instead) and the header checksum at `$18E` is 0, so changed code still boots. With `checksum=1` the validation routine sums the ROM, and any change turns the screen red. `ValidationRoutine` stays in the ROM but is never called.

## Mods

`src/` is the stock ROM only. Season mode, a league from a roster set (32 teams and more), MSU-MD music, the realistic organ, the performance overlay and team banner VRAM are mods in `mods/`, on `main`: `npm run mods` opens a menu to tick the ones you want and builds them into one ROM. `npm run mods -- --web` (or `npm run mods:web`) opens the same picker in your web browser, with each mod's about text, cost and before/after pictures. How it works, and how to make a mod, is [docs/MODS.md](docs/MODS.md). `main` stays byte-identical to retail.

Leagues (your own teams, players, ratings and art, from NHL 94, the Sega CD, NHLPA 93 or NHL 95 to start from): [leagues/README.md](leagues/README.md) (`npm run league:new`, `npm run league:check`, the `expansion` mod).

## Sega CD

`npm run build:segacd` (`node tools/build.js --segacd`) assembles the 41 transcribed CD fragments in `src/segacd/` into `output/segacd/` and compares them to the six disc files in `cdbin/` (copied from your own Sega CD disc; not in the repo, see `docs/segacd.md`), on Windows or Linux with wine. It does not change the cartridge build. What the disc changed, and how far the disassembly goes, is `docs/segacd.md`. How the disc's gameplay, rosters and lines differ from the cartridge is `docs/segacd_differences.md`.

## Build steps explained

`tools/build.js` prints one line per step with a short note under it: prebuild (check the ROM, extract assets), z80 (asm80 builds the Z80 sound driver from `src/sound/z80_snd_drv93.asm` and checks it against the ROM), names (the NHLPA player names and NHL team nicknames are placeholders in `src/teamdata94.asm`; the real ones are extracted from your ROM to `Extracted/PlayerNames.txt` and `Extracted/TeamNicknames.txt`, and this step assembles a copy in `output/obj/` with them put back (the two New York full names in `src/front/optsetup94.asm` are `include`s of asm the extractor generates in `Extracted/NHL94/Text/`); a name must keep the length of its placeholder), assemble (SNASM68k), fixopcodes (patch the encodings SNASM picks differently from EA's assembler), fixrom (ROM size, header end, checksum) and verify (byte-for-byte against retail). A failing step prints `FAILED`, the relevant log lines (`output/obj/Build_nhl94.log` for the assembler) and `BUILD FAILED at <step>`, and exits 1.

## AI assistance

This project is AI-assisted. The work is directed by a strict ruleset and curated by hand, with the aim of producing correctly labelled and commented code that matches the spirit of what the original source code would have been. We can't guarantee it's perfect, and ultimately this will always be a work in progress. If you see something that needs fixing, raise an issue, or even better, raise a PR.

## Credits and derivative works

Thanks to chaos, StaticEck, McMarkis and Drezz for their help with the disassembly.

Special thanks to smozoma and kingraph, whose past contributions to the NHL modding community made this work easier.

Thanks to Tickenest, whose [NOSE4Web](https://github.com/nhl94dotcom/NOSE4Web) brought the community's bug fixes to NHL 94 ROMs, and to the [NHL94 Match Viewer](https://github.com/nhl94dotcom/NHL94MatchViewer) project, which found most of them. The `nose4web` mods are our own code written from their descriptions, and each one credits its finders ([docs/NOSE4WEB.md](docs/NOSE4WEB.md)).

And thank you to the [original developers of the game](https://www.mobygames.com/game/12399/nhl-94/credits/genesis/), and of its [Sega CD version](https://www.mobygames.com/game/12399/nhl-94/credits/sega-cd/).

These disassemblies started with a lot of manual work, especially from chaos, and have since been AI-assisted.

This project is the result of my work and the work of the people credited above. If you build anything from it, including mods, ROM or EXE hacks, ports, released forks, tools, or any other derivative work, you must credit us:

- Put the credit in your repo's README and in the notes of every release you publish, including any text file shipped inside a release archive.
- Name me and link to this repository.
- If you use the project as a whole, also name everyone credited here: chaos, StaticEck, McMarkis (Mhopkinsinc) and Drezz, with special thanks to smozoma and kingraph.
- If you only use part of this repo (docs, a tool, labels, a file format description), the credit still applies.
- If you only use one specific feature and you know for sure who built it, you can name just the people who built that feature instead of everyone. If you are not sure who built it, name everyone.

Credit is the condition for using this work. Please do not release a derivative without it.
