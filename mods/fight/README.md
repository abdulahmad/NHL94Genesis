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
- The pictures: the prebuild `extractFight93.js` reads your NHLPA 93 Genesis cartridge (`NHLPA93_ROM`, or one in
  `../NHLPA93Genesis` or the repo root; the build stops without one) and writes `Extracted/NHL94/Fight93/fight93.asm`:
  its gloves-on-the-ice frame, its 23 fight frames and its 12 injured-on-the-ice frames (321 tiles), which `addframe2` draws through
  `FightFrameTable`. Their tile words start at `$4000` and `FightTileAddr` points them at `Fight93Tiles`, so they work
  wherever the mod's code lands (with `expansion`, past `$1C0000`). Nothing from either ROM is committed.
- Out for the game: 94 lays a player hurt for the game on his back (`SPAinjuryfall`); with Fighting On he lies
  bleeding instead, with 93's injury animation and frames (`FightGameInjury` marks him `pf2inj`, `FightSPAtable` gives
  him `SPAbleedMtab`). Fight injuries keep 93's fight injury frames. Injuries for the period stay as 94 has them.
- Fighting ratings: 94's own values (bits 1-3 of the Chk/Hnd byte) are a squeezed copy of 93's, so only 19 of its 619
  skaters can start a fight against 83 in NHLPA 93. With Fighting On, `FightRating` (setplayer) gives each player his
  NHLPA 93 rating, matched by name at build time as the C port's Fight ratings row does (`native/fightrate.c`: loose
  name matching, then 1992-93 penalty minutes from `pim.inc`, then the cartridge's value mapped onto 93's scale; the
  port's NHL 96 PC source is not used here). The build keeps a table of name hashes for the players whose rating
  differs; at run time the name is the String before the player's ratings. With `expansion` the league's players
  (`LEAGUE_SET` or `LEAGUE_DIR`) are matched too.

The code follows `hockey93.asm` / `logic93.asm` / `collide93.asm` in
[NHLPA93Genesis](https://github.com/abdulahmad/NHLPA93Genesis) and the C port's `mods/fight.c`.

## When no fight starts

In every style, `FightCheck` starts no fight with a player out of play (`pf2unav`: an injured player, or the skaters
kept off a penalty shot), from a penalty shot's call to its end (`BA_PS_flags` bits 3 and 2), or in a shootout
(`gmode2` bit 0). A fight there sent the puck to `pnothing`, off its penalty shot job, so play never came back (the
players piled up at the boards), and the penalty shot's mark that keeps the clock running (`gmode2` bit 2) could stay
on, so the clock then ran through face-offs. NHL 92's roll also let a player who had just been hurt get up and fight.
`proof.py --rom ... --lst ...` checks each case (below). The native port has the same tests (`mods/fight/fight.c`).

## Who plays a fighter (2 to 4 players)

`FightSetPlayer` (Abdul 2026-12-15): a pad that already plays a fighter keeps him (pads 3 and 4 too, so in EA's 4 Way Play
the player who started the fight fights it). A fighter no pad plays goes to a pad on his team: every pad on that team
(1 to 4) is a candidate, pads not playing their goalie first, and `randomd0` picks one when there are several. NHLPA 93's
`setd0player` gave him only to pad 1 or 2, so a team played only from pad 3 or 4 fought as the computer's (NHL 96 Genesis
gives fighters to all four pads). With one candidate no number is drawn, so a 2-player game with one pad a team goes as
before. The native port's `fight_give_pad` does the same.

## After the final horn

NHL 92's way (the NHL 92, On and Arcade styles) lets two players start a fight after the game is over (`gmeog`), while the
Stars of the Game box is up. That fight is kept (Abdul 2026-12-15: "you can get into a fight after the game, its
actually fun and i want to leave it in, but the 3 stars banner has to disappear or be out of the way, and there should
be no penalty called"), with:

- no penalty call: no fighting major (`.sf`), no instigator minor (`FightSetInst`, `FightInst92`), so no referee, box or
  penalty screen. In a season game (`GameFlags` bit 3, with the season mod) or a playoff game (Play Mode 1-3) the penalties
  are still tracked (Abdul 2026-12-15: "in season/playoff mode for end of game fights the penalties should be tracked, but
  again shouldn't have the penalty scene play out"): `FightPen` writes them to the penalty summary (`PenSum`), the team's
  penalties and minutes and the player's PIM, as `InProgress` logs a penalty. In any other game nothing is recorded;
- no injury: the loser falls;
- the game waits for the fight (`PenCntDwn` held at `$7FFF` until the loser falls, then the 60 frames), then ends as before
  (a fight that starts right at the horn is held too, though the game's own end of game call sets `PenCntDwn` after it);
- `FightStarsBox` (from `FightAss`): the Stars of the Game box comes off (blank tiles where `ShowThreeStars` drew it)
  while the two fight, and goes back up, with the same three stars and without the home win song, once the fight is
  over. If the box was not up yet when the fight started, it is taken off the frame after `ShowThreeStars` draws it.
  `FightHorn` (`PALflag+$684`): bit 0 while the box is off, bit 1 while a fight that started after the horn has no loser.

The native port does the same (`mods/fight/fight.c`, `stars_box`).

## Style (the Fighting line, FIGHT_STYLE)

The game setup menu's Fighting line picks how a fight starts for each game (On, NHLPA 93, NHL 92, Arcade), as the C
port's Fighting row's choices (`mods/fight.c` checkfight). The build setting `FIGHT_STYLE` only picks the line's first value:

- unset or `on` (default; `hybrid`, the old name, is On too): either game's way starts a fight. NHL 93's (below) first;
  if that does not start one, NHL 92's (below), each with its own game's tests, but a won NHL 92 roll starts a fight only
  one time in three (`FightRoll92`: `randomd0(3)` = 0). Abdul 2026-12-15 played Hybrid: the fights after the whistle
  came far too easily and NHLPA 93's during play hardly at all ("maybe reduce 92 fights to about 1/3rd as often").
- `arcade`: what Hybrid was: either game's way in full, every won NHL 92 roll a fight. A fight NHL 92's way does not
  reset NHLPA 93's check counts (`ChkCnt`, `pchecks`), so 93's fights during play still build up (Abdul 2026-12-15: "in
  Arcade, 92 fights shouldn't reset the 93 check count"). Every other fight resets them, as in NHLPA 93.
- `93`: NHLPA 93's (`hockey93.asm` checkfight): no one knocked down, no goalie, the clock running, a hit of 10 or more
  on both, then `SetInst`: the ratings against the checks so far.
- `92`: NHL 92's (`hockey.asm` checkfight): its only test is the two players' positions ANDed (0 for a goalie, and also
  for 92's pairs such as a centre and a defenceman), so a knocked down player can fight, and so can two players after
  the whistle, when 92's (and 93's) `checkcheck` makes each check's impact $100. `FightRoll92` rolls
  random((40 - both aggressions) * 128) + 64 and the two start fighting when the roll is no more than their two impacts
  added. A player in a shoulder check who started it sends the first free teammate to the box for instigating
  (`FightInst92`, with penalties on).

Fights per game, measured in GPGX (2026-12-11, Chicago at Pittsburgh, 5-minute periods, about 25 games a row;
"idle" = pad 1 does nothing, "active" = pad 1 skates and checks at random):

| Game / style            | idle | active |
|-------------------------|------|--------|
| NHL Hockey (92) cart    | 1.6  | 1.2    |
| NHLPA 93 cart           | 0.5  | 1.0    |
| this mod, style 92      | 1.3  | 2.3    |
| this mod, style 93      | 1.0  | 1.6    |
| this mod, Arcade (then Hybrid) | 1.8  | 3.1    |

The same rules give somewhat more fights in 94's play than in the original carts (counts vary about 25% run to run).
Tools: mods/fight/tools (proof.py proves the ROM code = fight_ref.py in 6000 cases per style).

Why Arcade's (then Hybrid's) fights are mostly NHL 92's: after the whistle 94's `CCStart` makes both impacts $100 on
any burst check, so the 92 roll (512 against random(range) + 64) wins about 12-30% of such checks, and the impacts fade
only 2 at a time, so bumps roll again. NHLPA 93's needs the clock running and, for a rating 14 starter, 24 knockdown
checks since the last fight, and every fight reset that count.

The fight itself (pad, punches, box) is 93's in every style. With `nose4webinstigator` the starter serves the
instigator's minor in every style.

## The Fighting line

The mod adds a Fighting line (On / Off / NHLPA 93 / NHL 92 / Arcade) below Penalties on the game setup menu, through the
`setuplines` mod (shared with `msu`'s CD Music line). Off is NHL '94 as it shipped. With `season`, SEASON SETUP has a
Fighting line too, with the same five values, kept in the season's save (the header's pad byte after Line Changes;
0 = On, 1 = Off, so older saves keep On), and each season game uses it.

RAM: `FightAvail` (`PALflag+$680`, nonzero once the setup menu has shown the line) and `FightOpt` (`PALflag+$682`,
0 On, 1 Off, 2 NHLPA 93, 3 NHL 92, 4 Arcade; 0 was Hybrid until 2026-12-15). The season mod and the C port use the same two words.

## The gloves on the ice

When a fighter drops his gloves, his gloves and stick lie on the ice where the fight started until play moves on, as in
NHLPA 93 (and NHL 92). NHL '94 kept 93's glove object (`glovestruct`, drawn by `uppads` / `setffo` at `glovecords`) but
its picture, `SPFgloves`, is a blank tile like the fight frames: `extractFight93.js` takes it from your NHLPA 93
cartridge with them (frame 1 of `Fight93Frames`).

## Tools (`mods/fight/tools/`)

| Script | Command | What it does |
| --- | --- | --- |
| `extractFight93.js` | (prebuild; `mod.json`) | Reads your NHLPA 93 cartridge and writes `Extracted/.../fight93.asm` (frames, tiles, ratings, `FightStyle`). |
| `fight_ref.py` | (imported by `proof.py`) | Python copy of the native port's `checkfight` start decision (`mods/fight.c`). |
| `fight_unicorn.py` | (imported by `proof.py`) | Runs `FightRoll92` / `FightSetInst` from a built ROM listing in Unicorn (`pip install unicorn`). |
| `proof.py` | `python3 mods/fight/tools/proof.py --ref-only` or `npm run fight:proof` | Random cases: ref smoke always; with `--rom` and `--lst` after a fight build, compares ROM to the ref (6000 cases, `--style on\|arcade\|92\|93`), then runs `FightCheck` on a hard check that is plain, with an injured player, in a penalty shot (called, attempt) and in a shootout: only the plain one may go on to the fight tests. |

Full ROM proof needs Wine/SNASM plus `NHLPA93_ROM` and the retail NHL 94 ROM (`npm run build -- --mods fight`, then pass `output/nhl94-fight.bin` and `output/obj/nhl94 .lst`); one build has all four styles (`--style on|arcade|92|93`). `fight` + `nose4webinstigator`: build all four styles and playtest the instigator hook separately.

## Credits

Built on [abdulahmad](https://github.com/abdulahmad)'s disassemblies,
[NHL94Genesis](https://github.com/abdulahmad/NHL94Genesis) and
[NHLPA93Genesis](https://github.com/abdulahmad/NHLPA93Genesis). Thanks to chaos, StaticEck, McMarkis (Mhopkinsinc)
and Drezz, with special thanks to smozoma and kingraph.
