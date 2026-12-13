# NOSE4Web mods

Every NOSE4Web mod is in this folder, one folder each: fixes for the cartridge's own bugs and options that NOSE4Web
(Tickenest, github.com/nhl94dotcom/NOSE4Web) brought to NHL 94 ROMs, most of them found by the NHL94 Match Viewer
project. All of them are our own code, written from the bug descriptions (NOSE4Web is GPL-3.0, the Match Viewer MIT):
none of NOSE4Web's bytes or code is copied. [docs/NOSE4WEB.md](../../docs/NOSE4WEB.md) lists every NOSE4Web item, who
found it and which mod builds it (or why none does).

- A mod's name is `nose4web` + its folder: `weightfix/` is the mod `nose4webweightfix`. Builds, presets,
  `mods.config.json`, the NHL9X Studio and the native port pick mods by that name (`npm run build -- --mods
  nose4webweightfix`), never by folder (`group.json` holds the prefix; docs/MODS.md "ROM mods").
- [recommended/](recommended/) is the mod named `nose4web`. It is **not** all of NOSE4Web: it is a switch that only
  ticks the fixes marked recommended (the "Ticked by `nose4web`" column below), as NOSE4Web's "recommended fixes" button
  does. The rest are picked one by one.
- [tools/](tools/) is the generator that writes every mod here, and [values.js](values.js) the prebuild shared by the
  mods that change a number (mod.json `settings` + `values`).

| Folder | Mod | What | Ticked by `nose4web` |
| --- | --- | --- | --- |
| [aggression/](aggression/) | `nose4webaggression` | Aggression bug fix | yes |
| [assist/](assist/) | `nose4webassist` | Second assist fix | yes |
| [awareness/](awareness/) | `nose4webawareness` | Computer forwards' awareness fix | yes |
| [baseweight/](baseweight/) | `nose4webbaseweight` | Base weight | no |
| [bcheck/](bcheck/) | `nose4webbcheck` | B-checks with penalties off | yes |
| [benchhop/](benchhop/) | `nose4webbenchhop` | Line change freeze fix | yes |
| [blindring/](blindring/) | `nose4webblindring` | Five-hole blind spot fix | no |
| [centredefence/](centredefence/) | `nose4webcentredefence` | Computer centre's defence fix | no |
| [choppyice/](choppyice/) | `nose4webchoppyice` | Choppy ice | no |
| [clutch/](clutch/) | `nose4webclutch` | Clutch time | no |
| [comeback/](comeback/) | `nose4webcomeback` | Comeback bonus fix | yes |
| [crowd/](crowd/) | `nose4webcrowd` | Crowd bonus fix | no |
| [energy/](energy/) | `nose4webenergy` | Energy and skating | no |
| [fightrules/](fightrules/) | `nose4webfightrules` | Fight rules | no |
| [fodots/](fodots/) | `nose4webfodots` | Faceoffs on the dots | no |
| [goalie/](goalie/) | `nose4webgoalie` | Goalie limits | no |
| [goalieblade/](goalieblade/) | `nose4webgoalieblade` | Bottom goalie's stick fix | no |
| [goalieturn/](goalieturn/) | `nose4webgoalieturn` | Goalie turning fix | no |
| [greenfan/](greenfan/) | `nose4webgreenfan` | The fan in green | yes |
| [hitenergy/](hitenergy/) | `nose4webhitenergy` | Energy lost to hits | no |
| [hotcold/](hotcold/) | `nose4webhotcold` | Hot and cold range | no |
| [hybridicing/](hybridicing/) | `nose4webhybridicing` | Hybrid icing | no |
| [injuries/](injuries/) | `nose4webinjuries` | Injuries | no |
| [injurynames/](injurynames/) | `nose4webinjurynames` | Injury penalty names | no |
| [instigator/](instigator/) | `nose4webinstigator` | Instigator minutes to the fighter | no |
| [linebox/](linebox/) | `nose4weblinebox` | Line change box time | no |
| [noicing/](noicing/) | `nose4webnoicing` | No icing | no |
| [offlinesc1/](offlinesc1/) | `nose4webofflinesc1` | Line changes Off: Sc1 | no |
| [onetimerassist/](onetimerassist/) | `nose4webonetimerassist` | One-timer assist fix | yes |
| [organ/](organ/) | `nose4weborgan` | Organ music after a pause | no |
| [overtime/](overtime/) | `nose4webovertime` | Overtime | no |
| [penaltyshot/](penaltyshot/) | `nose4webpenaltyshot` | Penalty shot fixes | yes |
| [penaltytime/](penaltytime/) | `nose4webpenaltytime` | Penalty time | no |
| [powerplay/](powerplay/) | `nose4webpowerplay` | Power play and penalty kill fix | yes |
| [pstable/](pstable/) | `nose4webpstable` | Penalty shot table fix | yes |
| [puckfriction/](puckfriction/) | `nose4webpuckfriction` | Puck friction | no |
| [realtime/](realtime/) | `nose4webrealtime` | Real-time clock | no |
| [referees/](referees/) | `nose4webreferees` | Referees | no |
| [regainassist/](regainassist/) | `nose4webregainassist` | Regained puck assist fix | yes |
| [repeatcheck/](repeatcheck/) | `nose4webrepeatcheck` | Repeated checks fix | yes |
| [restedlines/](restedlines/) | `nose4webrestedlines` | Computer's most rested line | no |
| [rocketpass/](rocketpass/) | `nose4webrocketpass` | Rocket pass fix | yes |
| [runaway/](runaway/) | `nose4webrunaway` | Runaway speed fix | no |
| [shootoutinj/](shootoutinj/) | `nose4webshootoutinj` | Injured sit out the shootout | no |
| [shootoutsc1/](shootoutsc1/) | `nose4webshootoutsc1` | Shootout shooters from Sc1 | no |
| [shorthanded/](shorthanded/) | `nose4webshorthanded` | Short-handed lineup fix | yes |
| [shotscatter/](shotscatter/) | `nose4webshotscatter` | Bottom net shot aim fix | no |
| [sniping/](sniping/) | `nose4websniping` | Pulled-goalie sniping fix | no |
| [stickshots/](stickshots/) | `nose4webstickshots` | Stick saves count as shots | yes |
| [touch/](touch/) | `nose4webtouch` | NOSE4Web assist fixes: the touch list | no (a part other mods bring in) |
| [weightfix/](weightfix/) | `nose4webweightfix` | Weight bug and C-then-B fix | yes |

## Data it makes, step by step

Nothing a step reads from a game is committed: it writes under `Extracted/`, `output/` or `modsrc/`, which git ignores (except where a step says it writes a committed file).

| # | Command | Reads | Writes |
| --- | --- | --- | --- |
| 1 | `python3 mods/nose4web/tools/mkmods.py [name ...]` | `tools/modspec.py` (every fix: its title, about, credits, its edits to `src/` as file, lines, an anchor the lines must hold and the new text, and its new files) and `src/` | each `mods/nose4web/<folder>/`: `mod.json` (its `cost` and a `section` set by hand kept), `src.patch` (made by editing `src/`, `git diff`, then `git checkout -- src`), `src/` files and prebuild scripts; and `recommended/mod.json` |
| 2 | `python3 mods/nose4web/tools/doc.py` | the mods' `mod.json` | the table in `docs/NOSE4WEB.md` |
| 3 | `python3 mods/nose4web/tools/readme.py name [...]` | a mod's `mod.json`, `src.patch`, `src/` and prebuild script | its `README.md` (committed) |

`mkmods.py` stops if `src/` has uncommitted changes (it restores `src/` with `git checkout` after each mod). An edit
names its lines by number and the text they must hold, so when `src/` moves, the generator stops at the edit to fix rather
than writing a wrong patch. Run from today's `main`, it gives every nose4web mod byte for byte (checked 2026-12-08).
To change a fix: change its entry in `modspec.py`, run `mkmods.py <name>`, then `npm run check:mods`.
`NHL94G_DIR` points the scripts at another clone.

## Files here

| File | What |
| --- | --- |
| `group.json` | the family: its title and the prefix of its mods' names (`nose4web`) |
| `tools/modspec.py` | the nose4web mods: our own source changes for the fixes NOSE4Web carries, written from the bug descriptions |
| `tools/mkmods.py` | writes the nose4web mods from `modspec.py` into `<folder>/` (and `recommended/mod.json`) |
| `tools/readme.py` | writes a nose4web mod's `README.md` |
| `tools/doc.py` | the table of mods in `docs/NOSE4WEB.md` |
| `values.js` | the prebuild of the nose4web mods that change numbers: puts each setting's value (mod.json `settings`) in the cartridge's instruction (mod.json `values`: file, the line, its new text); a mod's own prebuild is one line, `require('../values.js')(__dirname)` |
