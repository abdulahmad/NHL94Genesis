# fight: NHLPA Hockey '93's fights in NHL '94

NHL '94 took fighting out, but its code still has the empty places 93's fight code sat in (`checkfight`,
`fightinput`, `assfight`, `assfwatch`, all an `rts`), its frame list still has the fight frames' numbers
(`SPFfight` .. `SPFPen`), and its RAM still has `pf2fight`. This mod puts 93's fight code back there:

- `checkfight` (from `checkcx`): a hard hit between two players with high enough fight ratings can start a fight.
- `fightinput`: the two fighters' pads: high punch, low punch, grab.
- `assfight` / `assfwatch`: the fight logic (punches land by `chkhit`, energy, the loser falls) and the other
  skaters skating to a spot to watch. Both fighters go to the box for fighting (93's penalty).
- `FallDown`: a fighter is never knocked down by a check (93's test).
- The fight animations (93's `frames93.asm` tables) get SPA values from `$7000` up; `updateanim` and `doinput` read
  them through `FightSPAtable`.
- The fight frames' pictures: the prebuild `extractFight93.js` reads an NHLPA 93 Genesis ROM (`NHLPA93_ROM`, or
  one in `../NHLPA93Genesis` or the repo root) and writes `Extracted/NHL94/Fight93/fight93.asm`, its 23 fight frames
  and 222 tiles, which `addframe2` draws through `FightFrameTable`. Without a 93 ROM the fighters show 94's nearest
  frames (the C port's choice). Nothing from either ROM is committed.

The code follows `hockey93.asm` / `logic93.asm` / `collide93.asm` in
[NHLPA93Genesis](https://github.com/abdulahmad/NHLPA93Genesis) and the C port's `mods/fight.c`.

## The Fighting line

The mod adds a Fighting line (On / Off) after Line Changes on the game setup menu, through the `setuplines` mod
(shared with `msu`'s CD Music line). Off is NHL '94 as it shipped. With `season`, SEASON SETUP has a Fighting line
too, kept in the season's save (the header's pad byte after Line Changes; 0 = On), and each season game uses it.

RAM: `FightAvail` (`PALflag+$680`, nonzero once the setup menu has shown the line) and `FightOpt` (`PALflag+$682`,
0 On, 1 Off). The season mod and the C port use the same two words.

## Credits

Built on [abdulahmad](https://github.com/abdulahmad)'s disassemblies,
[NHL94Genesis](https://github.com/abdulahmad/NHL94Genesis) and
[NHLPA93Genesis](https://github.com/abdulahmad/NHLPA93Genesis). Thanks to chaos, StaticEck, McMarkis (Mhopkinsinc)
and Drezz, with special thanks to smozoma and kingraph.
