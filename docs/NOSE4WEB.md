# NOSE4Web fixes as ROM mods

[NOSE4Web](https://github.com/nhl94dotcom/NOSE4Web), by **Tickenest**, patches NHL '94 ROMs in the browser with fixes for
the cartridge's own bugs and many league options. Most of the bugs were found and written up by the
[NHL94 Match Viewer](https://github.com/nhl94dotcom/NHL94MatchViewer) project; some by smozoma, CoachMac, kingraph and others.
The `nose4web` mods bring those fixes to this build, one mod each, grouped under the `nose4web` parent (like `segacd`).

## Our own code

NOSE4Web is GPL-3.0-or-later. These mods copy none of its code or patch bytes: each one is written here, in this
repo's source, from the description of the bug (NOSE4Web's notes and the Match Viewer's write-ups, which are MIT).
NOSE4Web's bytes were used only to check that a mod changes what its fix describes. That keeps this repo, the
NHL94Genesis C port and the projects built on them free of GPL code, and it is why every mod names who found the bug
and that NOSE4Web brought the fix to NHL 94 ROMs. If you add a nose4web mod, do the same: write it from the
description, never paste NOSE4Web's hex or code, and fill in `credits` in its `mod.json`.

## Recommended and not recommended

`mod.json` `"recommended": true` marks a fix that NOSE4Web's "Recommended fixes" button turns on, as Abdul chose them
(2026-12-08); `false` marks one that is an option. `npm run mods` and the Studio's Build ROM page show the badge and the
credits line. Ticking `nose4web` ticks every recommended fix; the others are ticked one by one and are off in every
preset.

Abdul's changes to NOSE4Web's recommended set: the runaway speed fix is an option (not recommended); the one-timer open
net fix and smozoma's legacy weight fix are not built. The three stars formula is not built yet (its weights come from
smozROM, which is GPL).

| Mod | Fix | Recommended | Credits |
| --- | --- | --- | --- |
| `nose4webaggression` | Aggression bug fix | yes | Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webassist` | Second assist fix | yes | Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webawareness` | Computer forwards' awareness fix | yes | Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webbaseweight` | Base weight | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webbcheck` | B-checks with penalties off | yes | Found by CoachMac (NHL94 forums) and the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webbenchhop` | Line change freeze fix | yes | Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer) (2026-12-04). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webblindring` | Five-hole blind spot fix | no | Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code. |
| `nose4webcentredefence` | Computer centre's defence fix | no | Found by chaos (NHL94 forums); fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webchoppyice` | Choppy ice | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code. |
| `nose4webclutch` | Clutch time | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code. |
| `nose4webcomeback` | Comeback bonus fix | yes | Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webcrowd` | Crowd bonus fix | no | Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code. |
| `nose4webenergy` | Energy and skating | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webfightrules` | Fight rules | no | Options in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webfodots` | Faceoffs on the dots | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webgoalie` | Goalie limits | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webgoalieblade` | Bottom goalie's stick fix | no | Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code. |
| `nose4webgoalieturn` | Goalie turning fix | no | Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code. |
| `nose4webgreenfan` | The fan in green | yes | Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webhitenergy` | Energy lost to hits | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), amounts measured by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code. |
| `nose4webhotcold` | Hot and cold range | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webhybridicing` | Hybrid icing | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webinjuries` | Injuries | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), from chaos (NHL94 forums) and the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code. |
| `nose4webinjurynames` | Injury penalty names | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webinstigator` | Instigator minutes to the fighter | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4weblinebox` | Line change box time | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webnoicing` | No icing | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webofflinesc1` | Line changes Off: Sc1 | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webonetimerassist` | One-timer assist fix | yes | Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4weborgan` | Organ music after a pause | yes | Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webovertime` | Overtime | no | Options in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webpenaltyshot` | Penalty shot fixes | yes | Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webpenaltytime` | Penalty time | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webpowerplay` | Power play and penalty kill fix | yes | Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer) (the disassembly marks it a bug). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webpstable` | Penalty shot table fix | yes | Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webpuckfriction` | Puck friction | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), from chaos's forum post; our own code. |
| `nose4webrealtime` | Real-time clock | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), from the NHL94 forums; our own code. |
| `nose4webreferees` | Referees | no | Options in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); the delayed penalty bug found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code. |
| `nose4webregainassist` | Regained puck assist fix | yes | Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webrepeatcheck` | Repeated checks fix | yes | Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webrestedlines` | Computer's most rested line | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), from a league's report and the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code. |
| `nose4webrocketpass` | Rocket pass fix | yes | Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webrunaway` | Runaway speed fix | no | Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webshootoutinj` | Injured sit out the shootout | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webshootoutsc1` | Shootout shooters from Sc1 | no | An option in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webshorthanded` | Short-handed lineup fix | yes | Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webshotscatter` | Bottom net shot aim fix | no | Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code. |
| `nose4websniping` | Pulled-goalie sniping fix | no | Found and fixed in NOSE4Web by Tickenest (github.com/nhl94dotcom/NOSE4Web), with the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer); our own code. |
| `nose4webstickshots` | Stick saves count as shots | yes | Found by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code. |
| `nose4webweightfix` | Weight bug and C-then-B fix | yes | C-then-B found by smozoma; the all-from-120 fix by the NHL94 Match Viewer project (github.com/nhl94dotcom/NHL94MatchViewer). Brought to NHL 94 ROMs by NOSE4Web (Tickenest, github.com/nhl94dotcom/NOSE4Web); our own code. |

`nose4webtouch` (hidden) is the touch list the three assist fixes share: alone it does what the cartridge does.

## League rules

Two of them are rules of a league rather than fixes: `nose4webfodots` (faceoffs on the dots) and `nose4webhybridicing`
(hybrid icing). A league folder's `format.ini` turns them on, in its `[rules]` section (`faceoff_dots = 1`,
`icing = hybrid`), and a build with that folder (the `expansion` mod, `LEAGUE_SET`) ticks them itself
(`tools/mods.lib.js` `leagueRuleMods`). They can also be ticked by hand like any other mod. `overtime_skaters = 4` or `3`
ticks `nose4webovertime` the same way, for the regular season's overtime only (`N4W_OT_LEAGUE`: the playoffs' stays 5 on 5;
ticked by hand, its Overtime skaters setting is every overtime's).

## RAM

`nose4weborgan` keeps the organ song across a pause at `PALflag+$A00` to `PALflag+$A49`.
