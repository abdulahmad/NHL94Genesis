# ROM mods

`src/` is the stock NHL '94 ROM and nothing else: it builds byte for byte to `nhl94retail.bin`, and it holds no
code and no switches for any mod. Every change to the game lives in its own folder under `mods/`, on `main`, and a
build lays the mods you pick over a copy of `src/`.

A mod's folder is `mods/<name>/`, except in a family: the NOSE4Web mods sit in `mods/nose4web/` and the Sega CD ones in
`mods/segacd/`, one folder each, named without the family's prefix (`mods/nose4web/weightfix/` is the mod
`nose4webweightfix`, `mods/segacd/skating/` is `segacd-skating`). A family folder has a `group.json` (its title and
the prefix its mods' names start with) and a README instead of a `mod.json`. Its `recommended/` folder is the family's
switch: the mod `nose4web` (or `segacd`), which only ticks the family's recommended mods, not all of them. Mods are
always picked by name (`--mods`, presets, `mods.config.json`, the NHL9X Studio, the native port), never by folder, so
moving a mod into or out of a family changes no ROM and no saved pick.

| Mod | What it does |
| --- | --- |
| `arenas` | The shorter rinks of 1993 for their home teams: Boston Garden, Buffalo's Memorial Auditorium and Chicago Stadium. Whole tile rows of ice are left out and play skips over them, so no game constant, tile or line moves. Not with `expansion`. About 50 KB. See "Rink" below. |
| `bootinfo` | Not in the menu: built into every ROM with at least one mod (`"always": true`; the stock ROM never has it). A page with the ROM's name (`npm run mods` N or `--name "..."`, else MODDED ROM), the league, its team count, the build date and the mods in a grid in a small 8x8 font (with `pcsprites`, its cartridge check on the same page: mapper, ROM size, templates, how many are in the 4 MB cart and how many only in the SSF2 banks), then help pages where something is missing (pcsprites: the SSF2 banks not reached, and what runs them; msu: no Mega CD found, and what CD music needs), then a page saying the ROM is free from the NHL94.com community and that anyone who paid for it was scammed. Start skips each page. The mods grid's 8x8 font is X11 misc-fixed 5x8 (public domain; `mods/bootinfo/tools/font.py`); the rest is the game's small font. Reads `output/obj/modinfo.inc`. |
| `bench-floor` | The floors of the benches, the penalty boxes and the timekeeper's stall in a near-black grey instead of clear (the ice colour). See "Rink" below. |
| `colourcards` | The player photos in colour (15 colours each) on the setup screen, matchups and player cards, in place of the grey ones (one set): the cartridge's 144 from EA-NHL-Tools' NHL94-colored-faces (`COLORED_FACES_DIR`), a league's from its `art/photos/cart`. About 45 KB more than the grey ones for the cartridge's. |
| `cpu` | A CPU Opponent line on the game setup menu: Original (the cartridge's computer) or Human-like, the C port's smarter computer: quicker decisions and steering, good shots taken at once, no early face off jumps, a late goalie pull, and the pad player's rule values for its puck carrier and goalie. Original costs nothing measurable. [mods/cpu/docs/cpu.md](../mods/cpu/docs/cpu.md) |
| `expansion` | A roster set's whole league in the ROM, for example today's 32 clubs, the all-star teams and national teams. With `season`, its schedule and divisions too. Needs `LEAGUE_SET` (a league folder: `npm run league:new` makes one, `npm run league:check` lists every rule it breaks; [leagues/README.md](../leagues/README.md)) or `LEAGUE_DIR`. Not with `teamblock`, because it loads banners per team itself. [mods/expansion/README.md](../mods/expansion/README.md) |
| `fight` | NHLPA Hockey '93's fights, with a Fighting line on the game setup menu (and on SEASON SETUP with `season`). Fighting ratings on 93's scale and 93's bleeding frames for a player out for the game. Style on the Fighting line (On / Off / NHLPA 93 / NHL 92 / Arcade; `FIGHT_STYLE` picks where it starts: **on** default, `93`, `92`, `arcade`), as the native port's Fighting row. The gloves lie on the ice after a fight (93's picture). Needs your NHLPA 93 cartridge (`NHLPA93_ROM`). [mods/fight/README.md](../mods/fight/README.md) |
| `droppass` | NHL 95's drop pass: pull the pad back and press A, and the carrier leaves the puck behind him (to a team-mate there, or loose on the ice), with no pass sound (95 Genesis code). |
| `fakeshot` | NHL 95's fake shot: let go of A in the attacking zone and the carrier swings as for a slap shot but keeps the puck (95 Genesis code). |
| `fadehold` | After a whistle the screen stays black until the face-off is fully drawn, then fades in at the cartridge's speed: no more first frames of the last play's picture, half a rink or a two-colour split. No RAM, no room below 1 MB. [mods/fadehold/README.md](../mods/fadehold/README.md) |
| `fospots` | Face-offs on the dots the rink is painted with: the cartridge's code drops the puck 2 pixels inside the end zone dots and 7 pixels inside the neutral zone dots (the lines and nets already match the paint). Faceoffs on the dots and Hybrid icing follow it. Today's rink markings (`rink-modern`) ticks it. [mods/fospots/README.md](../mods/fospots/README.md) |
| `fourlines` | NHL 95 PC's four forward lines, with a Lines line on the game setup menu: 3 lines (the cartridge) or 4 lines. With 4 lines and Line Changes On, the forward lines Ln1 to Ln4 roll on their own and the three defence pairs rotate under them (a new pair with each new forward line), the coach changes the lines' order as the clock runs down and the score changes, the line change box offers the three forward lines that are off the ice (and names the next pair), and EDIT LINES edits the four forward lines, the three defence pairs and the power play and penalty kill units each on their own. A league's `lines.csv` F4 row is the fourth line (with `expansion`); without one the build makes it from the best forwards left. |
| `eyefix` | The stock rink sprites' eyes and mouths in black: the cartridge paints them in the team's helmet / jersey shade (grey or white on white teams). 355 pixels in 242 sprite tiles on 234 frames (`mods/eyefix/pixels.txt`), each checked to hold the cartridge's colour first. Data only. Changes nothing with `pcsprites`. [mods/eyefix/README.md](../mods/eyefix/README.md) |
| `glovefix` | Abdul's hand-painted fixes to the skater sprites' gloves and jersey shades: 520 pixels in 113 sprite tiles on 71 skater frames (`mods/glovefix/pixels.txt`), each checked to hold the cartridge's colour first. Data only. Changes nothing with `pcsprites`. [mods/glovefix/README.md](../mods/glovefix/README.md) |
| `ice-white` | The ice near white instead of pale blue, with white glimmer and starbursts. Two palette words. See "Rink" below. |
| `loadmusic` | The music and sound effects keep time while screens load: only the music's own vertical blank runs while packed pictures unpack, colour photos inflate, VRAM clears and the PC sprites' benches are drawn (all with interrupts off), so songs no longer stop for 5-26 frames when a picture appears. Nothing on screen changes. [mods/loadmusic/README.md](../mods/loadmusic/README.md) |
| `matchupsync` | The matchups screen's pictures change with their own colours: the cartridge shows a new picture a few frames before its colours reach the screen (the first players in the team logos' colours; with colour photos, every page in the last photo's colours). The old picture stays until one vertical blank puts the new one's tiles, map and colours in together: no wrong colours and no black frame. [mods/matchupsync/README.md](../mods/matchupsync/README.md) |
| `nose4web` | The switch for NOSE4Web's recommended fixes (`mods/nose4web/recommended/`): fixes for the cartridge's own bugs that NOSE4Web (Tickenest) brought to NHL 94 ROMs, mostly found by the NHL94 Match Viewer project. Each is a mod of its own in `mods/nose4web/` (`nose4web...`), marked recommended or not; this ticks only the recommended ones. Our own code, credits in each mod. [docs/NOSE4WEB.md](NOSE4WEB.md) |
| `msu` | Sega CD music through MegaSD MD+ or MSU-MD (one ROM finds which at boot), with a CD Music line on the options screen. [mods/msu/docs/msu.md](../mods/msu/docs/msu.md) |
| `organ` | The in-game organ tunes on a Hammond-style FM patch with a hardware FM echo. About 66 KB. |
| `perf` | An on-screen frame stats overlay during play. [mods/perf/docs/perf.md](../mods/perf/docs/perf.md) |
| `perfprobe` | No display: records each game loop's start, logic end and finish (Vcount + HV counter) at `PALflag+$640` for `tools/perfprobe.py`, which plays games in Genesis Plus GX and reports missed frames and vertical blank time. Not with `perf`. |
| `pcsprites` | EXPERIMENTAL, off unless ticked. The players drawn with NHL 95 PC's pictures in shared jersey templates (15 colours per jersey, a crest sprite in the jersey's colours): 5 base templates on a 4 MB cartridge, more with the SSF2 mapper. Every build with it writes the ROM sizes (see ROM sizes below): `output/<name>.bin` (4 MB, base templates, runs anywhere) and `output/<name>-7mb.bin`, `-15mb.bin`, `-32mb.bin`, `-unlimited.bin` (the SSF2 banks appended; `node mods/pcsprites/ssf2.js in.bin out.bin [banks]` makes one by hand, e.g. with fewer banks). With `season`, the controller setup gets a jersey selector (Home, Away and each team's alternates, with the jersey's name and the anthem skater in it). Needs its data in `output/pcs/`, made from your NHL 95 PC disc by `mods/pcsprites/tools` (steps: [mods/pcsprites/docs/PIPELINE.md](../mods/pcsprites/docs/PIPELINE.md); the data files: [README.md](../mods/pcsprites/docs/README.md)). |
| `puckshadow` | The puck's shadow in the players' ice shadow blue instead of the cartridge's pale pink (the rink palette's colour 8, which shows on white ice and beside white jerseys). Data only: the shadow's one 8 x 8 piece takes the team palette's shadow colour (`$A84`). [mods/puckshadow/README.md](../mods/puckshadow/README.md) |
| `rink-modern` | Today's rink markings, for current rosters: the crease cut off straight beside the posts, the trapezoid, the L marks round the end zone dots; on the solid lines with `rink-solid`, on the cartridge's dithered ones without. The rink's size, the circles and the lines' places stay the cartridge's. |
| `rink-solid` | The cartridge's rink with its dithered markings in solid colours (red line with its windows and shape kept, blue lines, goal lines, circles, one crease blue). Nothing moves. |
| `shotblock` | NHL 95 PC's shot block, ported from the PC code: standing (high shot) or kneeling (low shot) when the shot comes straight at the blocker, the slide across its path otherwise, with the PC's slide speeds; a computer skater tries it where the PC does, you block with hold (A) when nobody is in reach and a shot is coming (a pad player always slides, as on the PC). The puck bounces off a blocker. Needs `pcsprites` (the PC's pictures) and your NHL 95 PC disc (`NHL95_ISO`, or NHL95.iso in the repo folder) for their hot spots: without them the build stops. |
| `scorebox92` | NHL 92's score box: the squared frame with the two teams' logos in place of their names, each score under its team's logo. 16 x 16 logos in the cartridge's colours, made at build from the NHL's 1993-94 logos, or with `expansion` from the league folder's own (`art/logos/score/TEAM.png` to draw one by hand). [mods/scorebox92/README.md](../mods/scorebox92/README.md) |
| `soundtest` | A sound test ROM instead of the game: after the boot screen it plays every song (`$30`-`$7A`) through the game's own song call and sound driver, and shows the song's number, name and time. C flips the organ tunes between the cartridge's, the Realistic organ mod's first echo fit (v1) and the mod now (v2). Left/Right a song, Up/Down 10, A again, B stop, Start auto next. Not for play ROMs. [mods/soundtest/README.md](../mods/soundtest/README.md) |
| `speed` | Faster versions of the busiest routines (sprite loop, player update, collisions, replay), same results bit for bit; hooks go in only where other mods left the stock code. [mods/speed/README.md](../mods/speed/README.md) |
| `ticker` | The score ticker's highlights from the pregame, as the native port's Ticker highlights row: the other games may already be in their 3rd period when yours starts (0-3 periods played before it, the cartridge 0-2), and one is played on to a close 3rd when none is, so the pregame always has a highlight. Changes the other games' scores. 4 bytes in the first MB. Proven against the port: 400 seeded pregames give the same games, scores and seed. |
| `season` | NHL 95's season mode, in the 94 look. Needs an NHL 95 Genesis ROM for its art: put it in the repo folder under any file name (or set `NHL95_ROM`). [mods/season/docs/](../mods/season/docs/) |
| `segacd` | The Sega CD's differences from the cartridge, each also a mod of its own in `mods/segacd/` (`segacd-...`): this switch (`mods/segacd/recommended/`) ticks every one that suits a cartridge. See "Sega CD" below. |
| `teamblock` | Team banners loaded per team instead of the whole set, which lifts the VRAM limit on teams. [mods/teamblock/docs/README.md](../mods/teamblock/docs/README.md) |

Each mod's own `mod.json` has the full description, and its folder a README (`mods/<name>/README.md`, or `docs/README.md`) that says how it works, what it reads and, for any data it makes, every step's command ("A mod's own docs" below). `setuplines` is not in the list: it is a part of `msu`, `fight`, `cpu` and `fourlines`
(their lines after Line Changes on the setup menu) and comes with any of them (`"hidden": true` in its `mod.json`). `moves` (the shared part of `fakeshot`, `droppass` and `shotblock`: 95's move flags and the moves' animations) is hidden the same way.

## Rink

The rink mods (`rink-solid`, `rink-modern`, `ice-white`, `bench-floor`, `arenas`) share one part, `rink-art` (hidden,
like `setuplines`): its `rinkArt.js` reads the rink picture from your ROM at build time, redraws it in the cartridge's
own colours and writes the copy the build uses. Nothing of the picture is in the repo. Its drawing is two pure
functions (`redraw`, `arenaMaps`), so a tool can preview a set of mods from a ROM's own rink.
The side-on rink picture (pause, the walk to the penalty box, the intermission) has one writer too, `rinkhor` (hidden):
`rink-solid` / `rink-modern` draw its red centre line without its dither and `nose4webgreenfan` fixes its fan in green, both
through `rinkhor`'s `horRink.js`, so they build together.

- `rink-solid` and `rink-modern` only change what is painted on the ice. Boards, nets, dots, circles and every line
  the rules use stay where they are, so the game plays exactly the same. Lines keep their shape and lose only their
  dithers. Redrawn tiles take the place of tiles the new picture no longer uses; what does not fit goes in before the
  centre ice crest's tiles, at most 17 more VRAM tiles with every rink mod on (the build stops past 40: the
  cartridge leaves 58 unused at its fullest). `RINK_CREASE=dark` uses the darker crease blue.
- `ice-white` changes two words of the rink's palette: the ice takes the cartridge's pale glimmer colour (`$EEC`,
  the nearest step to white that leaves a white above it) and the glimmer goes white (`$EEE`).
- `bench-floor` fills the clear floors with `$222`, the one dark grey every team palette has (the bench players are
  drawn in the teams' palette lines).
- `arenas` makes the rink shorter when Boston, Buffalo or Chicago is the home team: about 8 ft for Boston Garden
  (out of the end zones), 5 ft for the Aud and 11 ft for Chicago Stadium (out of the neutral zone). The cut is in
  whole tile rows, 2 to 4 of the rink's 85. The game's own numbers do not change: a strip of ice each side of the
  red line is left out of the picture, and anything that moves onto it lands on its far side
  (`mods/arenas/src/engine/arenas94.asm`). Known small effects: two players either side of a strip are that much
  further apart to the game than drawn, and the bench doors past a strip are drawn 8 or 16 pixels from where
  players step on.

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
npm run mods -- expansion --set LEAGUE_CREST=turned   a mod's setting (kept with the picks)
```

`npm run mods -- --web` (or `npm run mods:web`) is the same picker in your web browser (`tools/modsweb.js`): the
league, the preset row (Cartridge / Recommended / Sega CD / All mods / Custom), the ROM name and sizes along the top,
the section tree on the left, the mods of a section in the middle (each family's Tick all / Recommended / None), and the
picked mod's about text, settings, cost and before/after pictures (`output/previews/MOD/{rom,native}/`, when made) on
the right. The foot shows the ROM's file name, the picks' cost together and anything that can't be built here. Build
runs `tools/mods.js` with the picks (saving them as the menu does) and shows its output. It serves only
`http://127.0.0.1:8094` (`--port N`; `--no-open` prints the address without opening a browser).

**League.** The menu's first row picks the league the ROM is built with, in this order: **Cartridge rosters – 93–94 deadline** (the
cartridge's own rosters, no `expansion`); when your Sega CD disc image is present (`cdbin/` or `SEGACD_DIR`, the same files
as `npm run build -- --segacd`), **Sega CD rosters — 93–94 expansion draft** (ticks `segacd-rosters` only, not
`expansion`; optional cache under `leagues/segacd` from `npm run league:new -- segacd --from segacd`); each NHL9X Studio
demo set from the `studio-leagues` git submodule ([abdulahmad/nhl9xstudio](https://github.com/abdulahmad/nhl9xstudio)
`leagues/*`, or set `STUDIO_LEAGUES` to that `leagues/` path); then your own folders in `leagues/` (`npm run league:new`,
[leagues/README.md](../leagues/README.md)). Picking a roster-set folder ticks `expansion` and sets `LEAGUE_SET`; picking the
cartridge or the Sega CD roster row unticks `expansion`, and any other league unticks `segacd-rosters` so roster data is not
applied twice. NHL9X Studio's league editor saves a ROM set-up in the league's `rosters.ini`: `rom_preset`, `rom_mods`,
`rom_size`, `rom_settings`, and optional `rom_preset_<id> = Title | MB | mod ... | ENV=value ...` lines. Choosing that
league in the menu applies those mods and settings (`rom_preset = lg:<id>` picks a saved league preset). If `rom_mods` is
not set, a league's `format.ini` may name a built-in preset in `[build]` or `[mods]` (`preset = recommended`, or
`rom_preset`). Without the menu: `npm run mods -- season --league
my-league` (a folder path, `studio-leagues/leagues/current`, `__segacd__` for Sega CD rosters, or `--league cartridge` for the
stock one). The pick is kept in `mods.config.json` (`"league": "leagues/my-league"`), and `--list` shows the leagues there
are. Init Studio sets once: `git submodule update --init studio-leagues`. Every modded build writes `output/obj/modinfo.inc` for the boot
screen: `ModLeague` (the league's rosters.ini name, `NHL 94` for the cartridge's), `ModList` (one line, `X OF Y MODS INSTALLED`: hidden
parts, parents and the boot screen not counted), `ModMods` (one line a mod for the list A opens on the boot page: its
`code`, then its title, cut to 28 at a word) and `ModModsN`, `ModDate` (YYYY-MM-DD), each `dc.b 'TEXT',0` upper-case, and `ModTeams equ N` (the league's teams).

Some mods have settings (`settings` in mod.json): in the menu, Left and Right change the highlighted mod's setting,
and `--list` shows each one with its values. The expansion mod's **Centre ice crest** is Upright (`art/ice/`, the default),
Turned as arena (`LEAGUE_CREST=turned`: `art/ice/turned/`), Realistic (`LEAGUE_CREST=realistic`: `art/ice/realistic/`, the
real logo in the cartridge's ring) or Realistic + text (`LEAGUE_CREST=full`: `art/ice/full/`, logo, ring and arena text);
the last two are whole-circle pictures from Studio's centre ice converter, laid by the split VRAM loader (`docs/CENTRE_ICE_ROM.md`). A setting is kept in
`mods.config.json` with the picks and given to the build as its environment variable; one already set in the environment is
used when nothing was saved.

The ROM is `output/nhl94-<mods>.bin`, with the mods in name order, for example `output/nhl94-organ-season.bin`.
In the file name a mod drops its `segacd-` prefix and its dashes (`segacd-fourway-play-fix` is `fourwayplayfix`,
`rink-art` is `rinkart`). A pick that is a whole preset is named after it (`output/nhl94-allmods.bin`). A list that
would make a name longer than 80 characters (Windows paths stop at 260) gives `output/nhl94-<N>mods-<hash>.bin`, for
example `nhl94-24mods-911127.bin`, with the mods listed beside it in `nhl94-24mods-911127.txt`; the same mods always
give the same hash. The menu's Output line and the build's first line show the name before it builds.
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
3. The `include` files of every mod are added at the end of `modsrc/nhl94.asm`, after the 1 MB fill: the `first`
   mods, then the `saveRam` mods (savemap, season: code that runs with the save RAM mapped) with a check that they end
   below `$200000`, then every other mod's code, then the `includeHigh` data. Mods never patch `nhl94.asm` for their
   includes, so two mods never fight over the same lines there.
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
  "code": "ORGAN",
  "about": "One paragraph: what the mod does, what it needs, what it costs.",
  "include": ["sound\\organmap.asm"],
  "includeHigh": ["sound\\organ94.asm"],
  "prebuild": "organEcho.js",
  "defines": { "SEASON": 1 },
  "needs": ["other mod"]
}
```

`code`: every mod the menu shows has one, 1-8 characters of A-Z and 0-9, no two the same (`check:mods` checks): the
boot page's mods list (press A) shows it before the title. NOSE4Web fixes start with N, Sega CD ones with CD.

`title`, `about`, `section` and `source` are required (`source` may be left out when `credits` says it). `source` is one
line of at most 100 characters, with no links, that every menu shows beside the mod: where it comes from and who found
or made it ("From NHL 95 PC (EA, 1994)", "Found by the NHL94 Match Viewer project; brought to ROMs by NOSE4Web
(Tickenest)", "Our own"); `credits` keeps the long form with links. `"parent": true` makes a mod that only ticks the mods in its `needs` (its
sub-mods, which say `"group": "<parent>"`). It is not a row in the menus (Abdul 2026-12-11: every mod is its own row):
each page has Tick all / Recommended / None for the mods on it and under it instead, and `--mods segacd` or a preset
still ticks the family. A ROM with the parent is named after it (`output/nhl94-segacd.bin`, not the sub-mod names). `hidden` keeps a mod out of the menu and
out of check:mods' own combinations: it is only built as another mod's `needs`. `needs` ticks the named mods along with this one. `conflicts` names mods
that do the same job another way: the menu unticks one when you tick the other, and the build refuses both.
`section` names the mod's page (see Sections below).
`patchWith` (`{"other mod": "file"}`): with that mod in the build too (laid before this one), the mod's stock changes come
from that file instead of `src.patch`. Two mods that need the same stock lines can then go together: nose4webrocketpass's
`src.droppass.patch` takes the place of droppass's passtoa0 hooks, and its `N4WPassTime` does the drop pass's part
(`IF DROPPASS`).
`recommended`: `true` when Recommended (`mods/presets.json`, its 1993-94 rosters' extras too) ticks the
mod, left out when it doesn't (a league rule mod, ticked by a league's format.ini, may be either); `false` marks a NOSE4Web option NOSE4Web itself doesn't recommend (the "not recommended"
badge). The menus' "recommended" badge ("recommended (1993-94 rosters)" when only those rosters bring it; "league rule"
for the mods a league's format.ini ticks) and each page's Recommended action
come from the presets themselves, and `check:mods` fails when a mod.json disagrees with them (the NHL9X Studio's ROM mods
page reads the flag), so change a Recommended preset and the flags with it.
`needsEnv` names environment variables the mod's build reads (expansion: `LEAGUE_SET`). `needsData` names files the mod's build reads that never come with the repo (`[{ "anyOf": [...] or "allOf": [...], "what", "how" }]`, paths from the repo folder or `$VAR`): pcsprites' `output/pcs/`, shotblock's NHL 95 PC disc, the Sega CD disc files, the colour faces. A preset build leaves such a mod out (and every mod that needs it) with a "Left out" line saying what is missing; picks of your own stop at the mod's prebuild instead. `settings` lists choices the build reads from the environment
(`[{"env": "LEAGUE_CREST", "title": "Centre ice crest", "choices": [{"value": "", "title": "Upright"}, ...]}]`, the first
choice the default): the menu, `--set`, presets (`"settings": {...}`) and the NHL9X Studio's ROM mods page offer them. A prebuild gets the build's mods in `NHL94_MODS` (a,b,...), and its output lines that start with `warning ` are always shown. `includeTop` files go before
the stock code (expansion's `league.inc`), `first` puts the mod's include files right at `$100000`, and `relocate`
runs a script between a first assemble and the real one with the stock listing and this build's (expansion: its
league's pointers into the first 1 MB follow the code the other mods move). `includeHigh` files are data laid after
every other mod's code; they may pass 2 MB (see below).

## Sections

`mods/sections.json` lists the pages the mods are shown on, as `{"id", "title", "parent"}` (no parent: a page on the
first screen). Every mod.json names its page in `"section"`. `npm run mods` opens on the first screen (the league and
the top sections); Enter or Right opens a section, Left or Esc goes back, and each section shows how many of its mods
are on ("5 of 20"). A page with two or more mods in and under it starts with Tick all here / Recommended here / None
here. `--list` prints the same tree. The first screen's one row of presets is Cartridge, Recommended (one set for every league since
2026-12-14), Sega CD, All mods and Custom.

A page holds at most 9 mods: past that, add a sub-section (Abdul 2026-12-11, "One mod build flow" design). "Comes with
the roster" (`rosterpack`) holds the mods a league's era and format.ini `[rules]` decide: faceoffs on the dots, hybrid
icing, today's rink markings, arena rinks, four lines, 3 on 3 overtime.

A league folder built in (the expansion mod, `LEAGUE_SET`) ticks them from its `format.ini`:

```ini
[rules]
faceoff_dots = 1     ; nose4webfodots
icing = hybrid       ; nose4webhybridicing
rink = modern        ; cartridge (none), solid (rink-solid) or modern (rink-modern)
arenas = 1           ; arenas: Boston Garden, the Aud and Chicago Stadium shorter
lines = 4            ; fourlines
overtime_skaters = 3 ; nose4webovertime, the regular season's overtime only (5, 4 or 3; the playoffs' stays 5 on 5)
```

A key left out leaves the mod as picked. The native port's rows for them (Faceoffs on the dots, Icing, Rink lines, Arena
rinks, Lines) offer *League's*: the roster set playing says.

`npm run catalog` writes `output/catalog.json`: the one mod list every menu follows (sections, every shown mod with its
title, section, source, credits, recommended, needs, conflicts and settings, the families, the presets). It is made on
demand, not kept in git, so changes to mods never clash over it. The NHL9X Studio copies it, and the native port and NHL
Classic check their Mods rows against it. `npm run check:mods` fails on a mod with no known section or no source, and on
a page with more than 9 mods.

## Making or changing a mod

1. Build it once (`npm run build -- --mods <name>`), so `modsrc/` holds `src/` with only this mod in it.
2. Put new files in `mods/<name>/src/` (in a family, `mods/<family>/<folder>/src/`). Make the changes to stock files in a copy of `src/` (or in `modsrc/`), then
   write the patch from the stock file to the changed one, with paths `a/src/...` and `b/src/...`:
   `git diff --no-index --no-prefix a/src b/src > mods/<name>/src.patch`.
3. Keep hooks small: one `jsr (Routine).l` into the mod's own code is the usual shape, so the stock code moves as
   little as possible and other mods' hunks still find their lines.
4. Write or update its README (below).
5. Run `npm run check:mods`. It checks that `src/` has no mod switches, that every mod's patch applies to `src/`
   exactly, that every mod is documented, and that every combination of mods builds (`--quick`: each alone and all together).

When `src/` changes on `main` (a renamed label, a new comment), a hunk can stop matching. The `mods` GitHub
workflow runs `node tools/checkMods.js --apply-only` on every push and pull request, so that shows up on the
change that caused it. Fix the hunk in `mods/<name>/src.patch` in the same pull request.

## A mod's own docs

Every mod's folder holds a `README.md` (or `docs/README.md`) written so that someone who has never seen the mod, or
their agent, can build it, change it and make its data again:

- what it does, and how: the routines it hooks and the code it adds (a hook table by stock file and routine);
- what the build reads that is not in the repo (your cartridge, another game's ROM or disc, a folder from another repo),
  and where each is looked for;
- every script that makes data, in order, with its command, what it reads and what it writes. That covers prebuilds
  (run by the build), generators that write files in the mod (`src.patch`, `src/`, bundled pictures) and the tools behind
  them, which live in the mod's own folder (`tools/` or `make/`), never only in a private copy. A script that writes
  committed files says so, and is checked to give those files byte for byte;
- its RAM, its cost, and how it was checked.

No retail data goes in a mod's folder: scripts read the games at build time and write under `Extracted/`, `output/` or
`modsrc/`. `npm run check:mods` fails a mod with no README, or whose docs do not name every `.js`, `.py` or `.sh` in its
folder, `tools/` or `make/`. Generators kept in the mods today:

| Mod | Generator | What it writes |
| --- | --- | --- |
| `nose4web` | `python3 mods/nose4web/tools/mkmods.py [name ...]` (from `tools/modspec.py`), `tools/doc.py` | every `mods/nose4web/*/` mod's `mod.json`, `src.patch`, `src/` and prebuild; the table in docs/NOSE4WEB.md |
| `scorebox92` | `python3 mods/scorebox92/tools/fetchLogos.py OUT`, then `node mods/scorebox92/scoreBox92.js --logos OUT` | `logos/*.png` |
| `segacd-rosters` | `mods/segacd/rosters/make/genrosters.py`, `make/featured.py`, then a `git diff` | `src.patch` |
| `bootinfo` | `python3 mods/bootinfo/tools/font.py` | `src/bootinfo/bootfont94.asm` |
| `pcsprites` | the scripts in `mods/pcsprites/tools/` (its docs/) | `output/pcs/` (never committed) |

## What fits

A cartridge maps up to 4 MB of ROM. The backup RAM sits at `$200000`, so past 2 MB the Sega mapper register `$A130F1`
picks ROM or backup RAM there (bit 0 set: backup RAM; the way Phantasy Star IV, emulators, flash carts and MiSTer
do it). The `savemap` mod, built into every modded ROM, keeps the ROM mapped and maps the save RAM in only while the
save code works, so mod code and data may sit anywhere up to 4 MB:

- `SramIn` / `SramOut` (counter `SramWanted`) map the save RAM in and the ROM back. The stock save routines
  (`InitSaveRAM`, `ClearSRAM`, `WriteSRAM`, `MakeSRAMChecksum`, `ReadSRAM`) are renamed `NAME_0` by `savemap.js` and
  wrapped; the season mod's routines that read save RAM directly are wrapped the same way (`NAME` calls `NAME_0`
  between the two), and its menu loops call them around each save RAM line.
- Readers of ROM data past 2 MB (`pcsprites`, `organ`, `colourcards`) count in `MapRomWanted`, map the ROM, and at
  the end map the save RAM back only if the main code wants it (`SramWanted`) and no other reader the ROM.
- VBlank (`VBjsr` jumps to `SaveMapVB`) always runs with the ROM mapped (it counts in `MapRomWanted`) and puts back
  the save RAM on its way out if the main code had it.
- Code that runs with the save RAM mapped must sit below `$200000`: its mods say `"saveRam": true` (savemap, season)
  and go right after the `first` mods; the build stops if they pass `$200000`. Season's save windows call only
  season and stock code; a new mod whose code runs inside them must be `saveRam` too.

On a ROM of 2 MB or less (header ROM end below `$200000`) nothing touches the mapper: the save RAM is always there.

The stock code fills the first 1 MB almost to the byte (1,264 bytes free), and every hook a mod adds there pushes it
further. Expansion's league must start at `$100000` (its tables point into themselves). With it, the build moves two
stock pictures from the end of the first MB to after the save RAM code (`spillFirstMB` in `tools/mods.lib.js`: the
Player Cards screen and the NHL logo, about 14 KB, only in `modsrc/graphics94.asm`; they are read through their labels,
so the assembler repoints everything, and they stay inside one 128 KB block). Keep hooks to a `jsr` or `jmp` into the
mod's own file.

Past the code, the `includeHigh` data: the data the game reads first (organ's streams, colour cards), then
`"highAligned"` mods' (pcsprites: its tile pool starts on a 128 KB boundary and with its tables must end below `$300000`,
where the SSF2 cartridge pages its template banks), then `"includeBoot"` data read only at power-on before any
window is paged (segacd-ealogo's logo and voice), then `"includeLast"` data the game never reads (expansion's league
files for tools), which may pass `$300000`.

`"includeLowGap"` files go right after the stock code (`ModsLowEnd`), in the first MB's free room: since the drops and
the sprite trim (below) a league build has about 460 KB there. getLeague.js cuts the league's `league-photos.bin` into pieces of whole photos (about 32 KB,
`output/obj/league-photos-N.bin`); a grey piece goes low while it and every piece before it fit below `$100000`
(`league_photos_low.asm`). Colour pieces never go low: they go after the PC sprites pool (`league_photos_win.asm`,
in `"includeWindow"`), and the room goes to lowFill (below). Grey pieces that do not fit go after the code
(`league_photos.asm`, in `includeHigh`: the game's own UnpackPicture reads those). The assembler decides it, so no
second build is needed; relocLeague.js points every photo at its piece (`league-photos.json`, labels `LgPhotosN`).

`"includeWindow"` files go right after the `highAligned` data (the PC sprites pool and its tables) and may pass
`$300000`: data read only by code that pages SSF2 windows 6 and 7 home first. The colour cards' reader does that
(colourcards94.asm `CcMapRom` calls pcsprites' `PcsWinHome`, `CcMapRam` calls `PcsWinBack`, which puts back the banks
`PcsSetWin` set, kept in `PcsWinNow6/7`). With the colour photos there, the pool starts 512 KB lower, which is room for
two more base templates.

lowFill (tools/build.js, `tools/mods.lib.js` `lowFill`): after a measuring assemble (`MEASURE=1`: the room checks are
off in it), whole mod files from after `$100000` (the mods' code, save RAM code too, and their non-aligned
`"includeHigh"` data; not a `"first"` mod's, not the PC sprites pool or anything after it) move into the first MB's free
room, biggest first while they fit (1 KB margin, and an assembler check that they end below `$FFF00`). Everything after
them moves down, the PC sprites pool too: room for one more base template. It runs before a relocate mod's assemble
(expansion's relocLeague.js reads the final addresses).

Recommended current (2026-12-12, lowFill): stock code and hooks to `$8DF30`, 44 mod files (446 KB: season, savemap,
the other mods' code, organ's data) to `$FD5C4`, the league at `$100000` to `$12C6C6`, the PC sprites pool at `$140000`
(5 base templates) to about `$29F500`, its tables, the 25 colour photo pieces from about `$2CDCDA`, everything to about
`$3B8000`.

## Preview pictures

`npm run mods:preview` (tools/modpreview.js) makes each mod's before and after pictures, which NHL9X Studio's Build ROM
page shows beside the mod (its server reads them from here). What to capture is in `mods/previews.json`: an input
script from the C port's `tools/oracle/scripts/` played from power on, the frame, a line on what the picture shows,
and for the native port the rules that turn the mod on (`--rule NAME=VALUE`; before = the same rules at 0). ROM
pictures: a build with only the always-on mods (boot pages included) and a build with the mod, each in Genesis Plus GX
(the C port's oracle core, `ORACLE_DIR`); the boot pages hold the title screen back, so the script and frame move by
how much later the title screen settles than on the retail ROM (found by picture). Most mods are pictured at the
opening faceoff (frame 2590): later, even an art-only mod changes the timing enough that the two runs part ways.
native pictures: the C port's `build/nhl94` headless (`NATIVE_EXE`). Out: `output/previews/MOD/{rom,native}/before.png`,
`after.png`, `about.txt`. They are made from your own ROM, so they stay in `output/` and are never committed. A pair
that comes out the same is dropped and reported (the mod needs data you don't have here, or the frame misses it).
`--mods a,b`, `--rom-only`, `--native-only`, `--force` (make again).

A mod can also say (previews.json `setup_about`): `setup` (presses on the setup screen, such as the home team: arenas plays
at Chicago Stadium, segacd-colours with Hartford at home; the game's Start and every later press move on by `delay`),
`input` (the presses written out in place of a script: bench-floor skates the centre right to the penalty boxes),
`rom.frame` (the ROM's own frame where its camera gets there later; the players may differ between the two ROM
pictures by then) and `native.args` (the port's own switches for the after picture, as `--pc-bench-floor`).

## ROM sizes

A build with the PC sprites (`pcsprites`) writes the same game in several sizes (Abdul, 2026-12-11). Past 4 MB the
SSF2 mapper pages in one more jersey template per 512 KB bank, so a bigger ROM shows more jerseys in their own colours
and fewer fall back to the nearest base template. Every size has the same game: the same code, rosters, rules and data.
Only the jersey templates differ, so no size cuts anything that changes how the game plays.

`npm run mods` (or `--sizes default`) writes 4, 7, 15 and 32 MB and unlimited: Abdul's key sizes are 4 and 7 MB (what
most flash carts take), then 32 MB and unlimited, with 15 MB for the EverDrive X7 and the Pro without ssf-fs (2026-12-13).
`--sizes extended` adds 8 and 10 MB (optional, not built by default). A list (`--sizes 4,15,unlimited`) or `ROM_SIZES` works too. Files: `output/<name>.bin` (4 MB),
`output/<name>-<N>mb.bin` and `output/<name>-unlimited.bin`.

| Size | For | Keeps |
| --- | --- | --- |
| 4 MB | A plain cartridge with no mapper. | The base templates only (4: a league or the cartridge's rosters). |
| 7 MB | Mega EverDrive Core, X3, X5 (krikzz carts keep 1 MB for their menu). | The base templates and 6 SSF2 templates. |
| 8 MB | Terraonion MegaSD. | The base templates and 8 SSF2 templates. |
| 10 MB | Emulators and builds held to Genesis Plus GX's old 10 MB default. | The base templates and 12 SSF2 templates. |
| 15 MB | EverDrive X7, and the Mega EverDrive Pro without ssf-fs. | The base templates and 22 SSF2 templates. |
| 32 MB | Desktop emulators (RetroArch Genesis Plus GX desktop builds, BlastEm, PicoDrive, ares), and the Mega EverDrive Pro with ssf-fs. | The base templates and up to 56 SSF2 templates, plus krikzz's ssf-fs (the `ssffs` mod). |
| Unlimited | The Mega EverDrive Pro with ssf-fs only (emulators stop at 32 MB: Genesis Plus GX won't load it). | Every template the league has (2026-27: 63 SSF2 templates, 35.5 MB), plus ssf-fs. |

How many templates exist depends on the league. The 2026-27 league has 65 for its 132 jerseys, so its 32 MB ROM holds 60 (4 base, 56 SSF2).
The cartridge's rosters have 34 for their 56 jerseys, so their 32 MB ROM holds all 34 and comes out at 19.5 MB.

Which templates a size keeps: the data scripts (`gen7.py`) add SSF2 templates one at a time. Each one is the template
that most lowers the worst colour error over the league's jerseys, so every size keeps the best set for its room. Each
size's jersey tables pick only from its own templates, so a jersey never asks for a bank its ROM doesn't have. Each size
past 10 MB, and 7 and 8 MB, is assembled again with its own data, `output/pcs-<set>/ssf<banks>/`. Make that data with
`npm run pcs:data -- <set> --banks 6,8,22,56,max --reuse` (`max`: the unlimited ROM's, in `ssfmax/`) (`--reuse` skips steps 1-3 when their files are there). The size
whose banks match the set's own data (12: 10 MB) is the main build's 4 MB image with the banks appended. A size with no
data is skipped with a warning that gives the command.

The 32 MB ROM adds the hidden `ssffs` mod (mods/ssffs/README.md). On a Mega EverDrive Pro that can open its ROM file
(firmware v26.1202 or newer for ROMs past 16 MB), a bank past 8 MB is loaded from the SD card the first time it is paged
in, about 100 ms. The PC sprites page their banks only when the teams' jerseys are set (game setup, the jersey selector),
never during play. Everywhere else the plain SSF2 mapper pages it. The header stays the plain one, so the save RAM stays
the Sega mapper's (`$A130F1`) on every system. Checked in Genesis Plus GX (2026-12-11): the 32 MB Recommended current
ROM boots with 58 templates found and plays, and the 7 MB Recommended 93/94 with 9. Not run on a Mega EverDrive Pro.
Since #444 (4 base templates): 60 and 10. Since lowFill (5 base templates): 4 / 10 / 32 MB Recommended current = 5 / 17 / 61.

The 4 MB file has no SSF2 banks to page, so its pool and tables may pass `$300000` (`PCS4MB=1` turns those checks off).
`npm run pcs:data -- <set> --reuse --base4 N` makes its own data with N base templates in `output/pcs-<set>/base4/`;
when that is there, the build makes the 4 MB file again from it (`PCS_SIZE=4`, `-4mb.bin`, then put in place of the
plain one; the bigger sizes still come from the main build's base templates). 2026-12-12: Recommended current `--base4 7`
(7 templates with the packed colour photos, ROM to `$3D49F8`; 6 before), Recommended 93/94 `--base4 7` (every base pick the
tools make; its pool at `$160000` since the cartridge's colour photos are packed).

Genesis Plus GX 1.7.4 (2022, still in some RetroArch and Linux packages) puts `$200000-$3FFFFF` back to the plain ROM
when the save RAM goes out (`$A130F1` = 0), which drops windows 6 and 7. Newer versions and the hardware keep them.
So every place that maps the ROM back sets the two windows again: pcsprites' `PcsMapRom`, and `PcsWinRe` in savemap's
`SramOut` / `SaveMapVB` and organ's `OrganTracks` / `OrganFirstDelay`. Without it a jersey in an SSF2 bank read the
colour photos laid there and crashed at the opening face-off (Utah, Detroit or Edmonton at home, 10 MB and 32 MB).

## Stock data a mod replaces

A mod that replaces stock art or data lists it in mod.json `"drops"` (labels, or `/regex/`). The build takes those
blocks' bytes out of its copy of the source (modsrc/ and output/obj/teamdata94.asm; `src/` is never touched), keeping
each label at zero size so the stock tables that name it still assemble (tools/mods.lib.js `dropStock`). With a league
(expansion), whatever its tables still point to stays: `relocLeague.js --uses` reads them from the stock listing before
the drop, and a pointer of the league directory's (for tools that read the ROM back) to dropped art becomes 0.

| Mod | Drops |
|---|---|
| expansion | the 144 stock player cards, the 28 team logos, the setup screen banners (TeamBitmaps), the 28 stock team records (rosters, lines, palettes): 194 KB of the first MB with today's league |
| segacd-ealogo | the cartridge's EA SPORTS splash map (4 KB) |
| segacd-screens | the cartridge's title screen pictures (26 KB) |
| pcsprites | the cartridge's player sprite tiles (260 KB): its prebuild (spriteTrim.js) keeps only the goal nets' and the puck's frames, which are not players and still draw from the cartridge's tiles; every player frame comes from the templates |

## What a mod costs

Each mod.json carries a `cost`, measured by `python3 tools/modcost.py` (all mods, or `--mods a,b`): the mod alone
(with the mods it needs) against the stock game, both built with `perfprobe`. `npm run mods` shows it beside each
mod and adds up the picks; NHL9X Studio's ROM mods page shows the same numbers.

| Key | What |
|---|---|
| `lines` | Mean raster lines of 68000 work a game tick, frames of play only (vertical blank code + game logic, wait loops left out), more than the stock game's (262 = a whole frame; negative = faster). |
| `ownLines` | The part of that work spent in the mod's own code (its `include` files): free of the games' noise, but it leaves out what its hooks change inside stock routines. For `speed`, whose own code replaces stock routines, it is not a cost. |
| `missedPct`, `missedStockPct` | Game loops that took 2 frames or more, in percent, per scripted game (`seeds`), with the mod and in the stock game. |
| `lowBytes` | Bytes it adds to the first MB (the stock code's own, 1,264 bytes free). |
| `codeBytes` | Its code and data after the first MB (up to 4 MB; `saveRam` mods' under 2 MB). |
| `highBytes` | Its `includeHigh` data, after all the code (may pass 2 MB, up to 4 MB). |

The games are Genesis Plus GX playing `tools/perfprobe.py`'s scripted exhibition (18,000 frames, 5 minutes of play
each). A mod that changes play (fights, the CPU, rinks) plays a different game, so its missed frames carry a
point or two of noise, and `lines` up to about 15 lines either way: read `lines` under 15 as "no measurable cost"
unless `ownLines` says otherwise (`ownLines` has no such noise). Mods that change nothing in play (rink-solid,
segacd-colours) play the stock game frame for frame and show 0. Re-run the tool after changing a mod (it needs what the
mods' builds need: NHLPA93_ROM, NHL95_ROM, SEGACD_DIR, COLORED_FACES_DIR, LEAGUE_DIR or LEAGUE_SET; and the C
port's Genesis Plus GX, ORACLE_DIR, as perfprobe does). `perf` is measured for ROM space only (its overlay and
perfprobe can't share a ROM).

## Mods and RAM

The 8 KB from `PALflag` up to `Stack` is the stack, which grows down from the top. Mods keep their words at the
bottom of it: `season` from `PALflag+2` to `$E11C`, `msu` at `PALflag+$600`, `perf` at `PALflag+$640`, `fight` at `PALflag+$680`
(`FightAvail`, `FightOpt`: the season mod and the C port read them too; `FightHorn` at `PALflag+$684`), `colourcards` at `PALflag+$6A0` (8 bytes), `segacd-script` at `PALflag+$6B0` (6 bytes), `matchupsync` at `PALflag+$6B6`-`$6BF`, `cpu` from `PALflag+$700` to `PALflag+$721`, `pcsprites` at `PALflag+$6C0`-`$6FF`, `$A60`-`$C05`, `$C7C`-`$C7D` (`PcsWinNow6/7`) and `$C90`-`$D37` (the benches' men, `PcsBnRam`), `$D38`-`$D39` (`PcsBuFr`, the stand-up bench men's frame in VRAM), `ssffs` at `PALflag+$C10`-`$C7B`, `moves` at `PALflag+$890`-`$897`, `speed`'s self-check build at `PALflag+$8A0`-`$8FB`, `shotblock` at `PALflag+$900`-`$917`, `fourlines` from `PALflag+$920` to `PALflag+$93D`, `bootinfo` at `PALflag+$940`-`$99F` (boot only), `expansion` full-circle crest at `PALflag+$9A0`-`$9A3` (`XIceFirst`, `XIceExtra`), `loadmusic` at `PALflag+$9A4`-`$9A7` (`LmFix`), `nose4weborgan` at `PALflag+$A00`-`$A49`, `nose4webfightrules` (fight momentum) at `PALflag+$9B0`-`$9B5`, `benchstaff` (the coaches' looks) at `PALflag+$D40`-`$D41` and the backup goalies' pads at `PALflag+$D50`-`$EF3` (`PcsGkRam`), `pcsfaceoff` (the face-off close-up's takers) at `PALflag+$F00`-`$191F` (`PcsFoRam`); `scorebox92colours` at `PALflag+$9D0`-`$9FF`; `fadehold` has none (its hold is kept in `palcount`). A new mod
takes its own range, clear of these.

## Credits

A modded build's title screen credits the people its mods come from, then EA's own pages (and the Sega CD team, less
anyone the cartridge already credits in the same job, when a Sega CD mod is on). `mods/credits.json` holds the pages;
`tools/credits.js` works them out from the ticked mods' `source` and `credits` text (the people and games it names), so a
new mod that names someone there is credited with no other change. The same file says who built each mod ("Originally created by" someone else, re-made here, or "by" us) on its
row in `npm run mods`, its browser picker and NHL9X Studio's Build page (the people its text names, else the EA game it
comes from, else ours). `node tools/credits.js --why --current mod,mod` prints the title screen's pages.

## Presets

`mods/presets.json` names sets of mods picked together: `npm run mods -- --preset all-mods` builds one, `npm run mods -- --list`
lists them, and `npm run check:mods` checks that each names mods that can be built together (a `classic` preset with the
cartridge's and the Sega CD's rosters, a `modern` one with a league). The NHL9X Studio's ROM mods page
reads the same file and shows a picture of what the look mods change. Add a preset there when a set of mods is asked for often.

The menu's preset rows (Abdul, 2026-12-10):

- **Recommended** (`recommended`; Abdul 2026-12-14: one Recommended, the league brings its era's mods): the play, look and
  fix mods for every league (colour photos, PC sprites, 4 lines, shot block, fake shot and drop pass with the rocket pass
  fix, the smarter CPU opponent, the bench floor, the Sega CD logo, corners and fixes, NOSE4Web's recommended fixes). The
  league adds the rest: a league folder's `format.ini` `[rules]` ticks its rule mods (today's rink markings, faceoffs on the
  dots, hybrid icing, arena rinks, 4 lines, overtime: `ruleModsOf`), and the cartridge's and the Sega CD's 1993-94 rosters
  bring arena rinks and the Sega CD's opening pages, team colours and photos, the Sega CD rosters also the Ron Barr script
  (`whenLeague`). It builds with the league picked (the cartridge's when none is). The old names still build as before
  (`aliasLeague`): `recommended-classic` keeps the cartridge's or the Sega CD's rosters (else the cartridge's),
  `recommended-current` keeps a current league, else the NHL9X Studio's Current set (`git submodule update --init studio-leagues`).
- Changing the league with Recommended on keeps it on. R picks Recommended.

Preset keys: `mods`, `league` ('' the cartridge's, a league name, or `studio:ID`), `era` (`classic` / `modern`: a league
of that era is kept), `whenLeague` ({ `cartridge` | `segacd` | `modern`: [mods] } added with such a league), `aliases`,
`aliasLeague` ({ alias: { `era`, `league` } }: an old name built with its own league), `settings`.

## The all-mods ROM

"All mods" (a ROM with everything for play) means every mod that can share a ROM, except `perf` (its overlay is for
measuring, not play), `expansion` (it conflicts with `segacd-rosters` and `teamblock` and needs a league) and
`segacd-periodend`:

```
npm run build -- --mods colourcards,segacd,season,msu,organ,fight,teamblock,scorebox92
```

(or `npm run mods -- --preset all-mods`): the ROM is `output/nhl94-allmods.bin`.

## Sega CD

The NHL '94 Sega CD plays the cartridge's game with a few changes (docs/segacd_differences.md lists every one, with
the code in both builds). Each change that can live on a cartridge is a mod of its own, and `segacd` ticks them all:

| Mod | The Sega CD's way | ROM |
| --- | --- | --- |
| `segacd-rosters` | 31 players fewer, the disc's lines, goalie and forward counts, scouting bytes and featured pictures (without the disc's two picture slips: Vanbiesbrouck's card goes with him to Florida, Doug Weight keeps his). Not with `expansion`. | less |
| `segacd-skating` | `playeracc` adds the crowd meter boost twice (+4): every player accelerates 2-6% faster | 0 |
| `segacd-corners` | `checkcornercoll` radius squared `$42`: corner bounces on a checked player almost anywhere in a corner | 0 |
| `segacd-psbox` | the pad does nothing while the penalty-shot box is up (a d-pad press shortens the box) | 18 bytes less in the first MB, 46 after it |
| `segacd-colours` | HFD home and OTW away uniforms in the disc's colours | 0 |
| `segacd-photos` | the disc's photos for Rick Tocchet and Jari Kurri, who have a generic picture on the cartridge (needs your disc's GRAPH2.BIN and GTABLE.BIN in `cdbin/` or `SEGACD_DIR`) | about 2 KB |
| `segacd-ealogo` | the disc's EA SPORTS logo, built piece by piece in sprites, with its "EA Sports, it's in the game" voice on the DAC; Start skips it (needs STARTER.BIN) | about 70 KB |
| `segacd-screens` | the disc's High Score Productions page, title with the scrolling credits, and license page (needs STARTER.BIN and GRAPH2.BIN) | about 50 KB |
| `segacd-script` | the MATCHUPS screen types the disc's Ron Barr script (text only: the voice is 52 MB), and the page follows it to each home player's position; brings in `segacd-rosters` (needs GRAPH2.BIN) | about 60 KB |
| `segacd-fourway-play-fix` | 4-way play bug fix: a playoff password brings back which pads control which teams correctly without the 4-way adaptor (the cartridge turns pad layout 1 or 2 into 4) | 28 bytes less in the first MB, 44 after it |
| `segacd-settings-fix` | settings bug fix: `ClearShotData` clears only the shot chart (the cartridge clears twice its size, into the password bits and the FM driver's channel tables) | 0 |
| `segacd-periodend` | no vblank waits or `p_turnoff` at the end of a period. Not in `segacd`: on a cartridge a sound effect can play on into the intermission | less |
| `segacd-sounds` | **not recommended**: the breakaway "ding" is `SFXbeep2`; a pass always plays `SFXpass` (the disc's choices, worse than the cartridge's). Not in `segacd` | 0 |
| `segacd-songs` | **not recommended**: the home goal song and the second-half faceoff song start at once (a Sega CD-only difference). Not in `segacd` | 4 bytes less in the first MB, 16 after it |

The CD music is the `msu` mod (MSU-MD hardware). The disc's random numbers come from the main CPU's beam counter and
its frame timing from the sub CPU; those are the Sega CD's hardware, not changes to the game, and have no mod.

`segacd-rosters` is written from `src/segacd/hockey/teamdata94cd.asm` (the disc's team data, transcribed) and the
disc's featured picture lists: it keeps the cartridge's player rows (placeholders, so the build fills in the names by
placeholder number) and takes the disc's `.sr`, `.godds` and `.ls` rows.

The Sega CD hooks into stock code that other mods also move are `jsr` calls into the mod's own file, so the stock code
never grows: `logic94.asm` has `bne.w rtss2` branches to `collide94.asm` within a few bytes of the 32 KB branch limit,
and `segacd` + `season` + `perf` once pushed one 2 bytes past it.
