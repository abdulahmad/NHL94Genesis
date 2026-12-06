# Remaking src.patch

`src.patch` is generated, not written by hand:

```
python3 mods/segacd-rosters/make/genrosters.py src/teamdata94.asm src/segacd/hockey/teamdata94cd.asm /tmp/b/src/teamdata94.asm
python3 mods/segacd-rosters/make/featured.py <disc>/GRAPH2.BIN src/front/cards94.asm /tmp/b/src/front/cards94.asm
```

then `git diff --no-index --no-prefix a/src b/src` with `a/src` a copy of the two stock files.

- `genrosters.py` keeps the cartridge's Player rows the disc keeps (matched team by team, in order, by name length and
  ratings; it stops if the disc has a player the cartridge does not) and takes the disc's `.sr`, `.godds` and `.ls` rows.
  It prints the roster numbers it removes: 31, the list in docs/segacd_differences.md section 4.
- `featured.py` reads the disc's featured picture lists (GRAPH2.BIN chunk 0, third long: per team, picture and roster
  index pairs) and writes them into the cartridge's lists, naming each disc picture by the cartridge label at the same
  place. Only the roster indexes change, and NYR's first picture (John Vanbiesbrouck's card, whose player the disc drops)
  is Mike Richter (index 0) with the generic goalie picture, Vanbiesbrouck's card goes to FLA's goalie, and Doug Weight's card (Card035) follows him to EDM index 1 (Abdul, 2026-12-06: no generic picture in his place; the disc's slips not copied).
