# How the PC sprites are cut into hardware sprites (a decision, keep it)

Read this before changing anything that touches the PC sprite frames, their layouts, the jersey templates or the pool:
`mods/pcsprites/tools/gen7.py`, `minsplit.py`, the template choice (`fallback2.py`, `PCS_NBASE`, `--base4`), the
sprite editor's edits, or the ROM layout before the pool. Any agent (Claude, Duet, Grok, Cursor, Geoff's) follows it.
The owner chose these rules on 2026-12-20 and 2026-12-21 (sprite editor thread); they are intentional, not leftovers.

## The rules, in order

1. **Never drop frame information.** Every pixel of a frame's picture is drawn: the ice shadow, the ice chips, the
   blood, the crest (when the frame has room for its piece). A layout that leaves pixels out is never acceptable, not
   even to save room or time. `editor/cutaudit.py` must report 0 pixels left out for MAXP 4 and MAXP 6.
2. **Never more hardware sprites per frame than the original game: 3.50 on average** (NHL 94's and NHLPA 93's own
   frames, with the crest piece counted; `PCS_MAXSPF`). This is the floor on performance: the templates may not squeeze
   it. gen7.py raises the extra-tile budget to whatever this ceiling needs; if the base templates then do not fit the
   pool, rom.py exits 3 and makeData makes the data again with one base template fewer.
3. **Keep the number of base templates** (within rule 2). The base jersey templates are chosen first (they decide how close every team's
   colours are). Their count is what the room allows: 7 in the 1993-94 4 MB file (`--base4 7`, the most the template
   list holds), 6 in the data for bigger cartridges (their pool must end below $300000). Never drop a base template to
   buy fewer sprites.
4. **Then the fewest hardware sprites.** Each piece is one hardware sprite. The game's sprite routine (`addframe2`)
   costs about 0.8 raster lines per piece per player every frame (about 34 lines for 12 players at the original's 3.5
   pieces a frame); a tile costs only ROM space and about 0.16 lines when a player's frame changes. So the room the base
   templates leave in the pool is spent on splits with fewer pieces (`minsplit.py`, exact search per frame), the most
   pieces saved per extra tile first. The split may differ from the original game's where it is better.

## How the pipeline keeps them (no number to remember)

- `PCS_MINSPLIT_TILES=auto` (makeData's default for the 1993-94 4 MB file, `--base4`): gen7.py finds the most extra
  tiles that keep the chosen base templates under the pool limit (`PCS_POOLMAX`, default 1.875 MB: 16-bit tile
  numbers) and prints `minsplit auto: N base templates, X extra tiles, pool A of B MB`. If a change makes the templates
  bigger, the budget shrinks by itself; if fewer templates are chosen, the freed room goes to fewer sprites.
- Every other data set (bigger cartridges' 6-template data, league sets) uses 0 beyond the ceiling's need (the 1993-94
  6-template data needs 13 extra tiles to reach 3.50): only the splits that cost no extra tiles, because their pool must end below $300000 whatever mods the build has (a league set's ends about 16 KB short).
  If one of those gets room to spare, give it a measured `PCS_MINSPLIT_TILES` and note it here.
- If the base templates no longer fit at the ceiling, makeData drops one template and says so in its output (tested
  2026-12-21 with a 3.00 ceiling: 7 -> 6). Never lift the ceiling or rule 1 to keep a template; ask the owner.

## Numbers (1993-94 rosters, 2026-12-21, one template's table, 807 player frames)

| | Pieces per frame (with crest) | Tiles per frame | Raster lines vs original (estimate) |
|---|---|---|---|
| Original game | 3.50 | 11.5 | 0 |
| Original split, no minsplit (#616) | 3.60 | 11.6 | about +1 |
| Free splits only (0 extra tiles) | 3.54 | 11.6 | about +0.4 (over the ceiling: no longer used) |
| 6-template data at the ceiling (+13 tiles) | 3.50 | 11.6 | about 0 |
| **7 base templates, auto (the 4 MB file)**: +199 tiles, pool 1.873 of 1.875 MB | 3.22 | 11.8 | about -2.5 |

Fewest possible: 2.01 pieces a frame, but 14.3 tiles a frame and a pool over 2 MB (does not fit).
