# Sega CD rosters (`segacd-rosters`)

The Sega CD's rosters: 31 players fewer (28 the cartridge also lists on Florida or Anaheim, plus Bobby Smith, Dan Marois and Rick Wamsley), with the disc's lines, goalie counts, forward counts and scouting bytes, and the disc's featured player pictures. Two of the disc's picture slips are not copied: John Vanbiesbrouck's card goes with him to Florida (the disc put a generic picture in the Rangers' list), and Doug Weight keeps his card (the disc left it on Todd Elik). Every other player and rating is the same. Saves a little ROM. Not with expansion, which brings its own league.

## How it works

The disc's rosters: 31 players fewer, the disc's lines, goalie and forward counts, scouting bytes and featured pictures. The cartridge's player rows are kept (placeholders, so the build fills the names in by number) and the disc's `.sr`, `.godds` and `.ls` rows taken. Its `src.patch` is generated, not written by hand: see the steps.

## Build

```
npm run build -- --mods segacd-rosters
```

or tick it in `npm run mods` (docs/MODS.md "Building" gives the ROM's name in `output/`).

- Shown under `segacd` in the menu.
- Not with: `expansion`.
- Brought in by: `segacd`, `segacd-script`.

What the build reads:

- your NHL '94 cartridge ROM in the repo folder (any file name: `tools/roms.js` finds it by its content), as every build needs
- to make `src.patch` again only: the disc's `GRAPH2.BIN`

## Data it makes, step by step

Nothing a step reads from a game is committed: it writes under `Extracted/`, `output/` or `modsrc/`, which git ignores (except where a step says it writes a committed file).

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | `python3 mods/segacd-rosters/make/genrosters.py src/teamdata94.asm src/segacd/hockey/teamdata94cd.asm B/src/teamdata94.asm` | the stock team data and the disc's, transcribed in `src/segacd/hockey/teamdata94cd.asm` | the changed `teamdata94.asm` (prints the 31 roster numbers it removes) |
| 2 | `python3 mods/segacd-rosters/make/featured.py GRAPH2.BIN src/front/cards94.asm B/src/front/cards94.asm` | the disc's featured picture lists (GRAPH2.BIN chunk 0, third long) | the changed `cards94.asm` |
| 3 | copy the two stock files to `A/src/` (same paths) and run `git diff --no-index --no-prefix A/src B/src > mods/segacd-rosters/src.patch` from the folder that holds `A` and `B`, named `a` and `b` |  | `src.patch` |

Run from the repo, these steps give today's `src.patch` byte for byte (checked 2026-12-08). [make/README.md](make/README.md) has the choices the scripts make (Vanbiesbrouck's and Doug Weight's cards).

## Files

| File | What |
| --- | --- |
| `mod.json` | title, about, and how the build treats it (docs/MODS.md "mod.json") |
| `src.patch` | its 52 hooks into the stock code (below) |
| `make/README.md` |  |
| `make/featured.py` | The Sega CD's featured pictures (GRAPH2.BIN chunk 0, third long) in the cartridge's labels: src/front/cards94.asm's lists with the disc's pairs. |
| `make/genrosters.py` | Writes the Sega CD rosters as a change to src/teamdata94.asm: per team, the cartridge's player rows the disc keeps (matched by name length and ratings, in order), and the disc's .sr, .godds and .ls rows. |

## Hooks into the stock code

Each hunk of `src.patch`, by the stock file and the routine it lands in (`npm run check:mods` checks that every hunk still applies to `src/`):

| File | Routine |
| --- | --- |
| `src/front/cards94.asm` | `FeaturedPictures` (8 hunks) |
| `src/teamdata94.asm` | `Boston` (3 hunks) |
| `src/teamdata94.asm` | `Buffalo` (2 hunks) |
| `src/teamdata94.asm` | `Calgary` (3 hunks) |
| `src/teamdata94.asm` | `Chicago` (2 hunks) |
| `src/teamdata94.asm` | `Edmonton` (2 hunks) |
| `src/teamdata94.asm` | `Hartford` (2 hunks) |
| `src/teamdata94.asm` | `LosAngeles` (2 hunks) |
| `src/teamdata94.asm` | `Dallas` (2 hunks) |
| `src/teamdata94.asm` | `Montreal` (2 hunks) |
| `src/teamdata94.asm` | `NewJersey` (2 hunks) |
| `src/teamdata94.asm` | `NewYorkI` (2 hunks) |
| `src/teamdata94.asm` | `NewYorkR` (3 hunks) |
| `src/teamdata94.asm` | `Ottawa` |
| `src/teamdata94.asm` | `Philadelphia` (3 hunks) |
| `src/teamdata94.asm` | `Pittsburgh` (2 hunks) |
| `src/teamdata94.asm` | `Quebec` (2 hunks) |
| `src/teamdata94.asm` | `SanJose` (3 hunks) |
| `src/teamdata94.asm` | `StLouis` (2 hunks) |
| `src/teamdata94.asm` | `TampaBay` (2 hunks) |
| `src/teamdata94.asm` | `Toronto` |
| `src/teamdata94.asm` | `Vancouver` |

## Cost

Measured 2026-12-08 at `cf1786a` (`tools/modcost.py`, docs/MODS.md "What a mod costs"): -702 bytes in the first MB, 0 after it, 0 of high data; +6.9 raster lines a game loop; missed frames [7.9, 7.9, 5.2] % against the stock game's [6.7, 6.7, 5.7] %.
