# benchstaff: coach and backup goalie on the bench

Off: the benches as the other mods draw them. On: the last man on each bench is the team's backup goalie (and, built
in the coach's own step, a coach stands behind each bench).

## Backup goalie (with the pcsprites mod)

The pcsprites mod seats nine NHL 95 PC men on each bench (`PcsBenchComp` in `mods/pcsprites/src/pcsprites/pcs94.asm`
builds each bench tile once at rink load from the side-view box man in the team's jersey template). With this mod the
last man (man 8, the one in front at the bottom of the bench) is drawn from a second picture, the backup goalie, in the
same template: cap on, pads on, legs out in front, no stick.

The picture is AdamCatalyst's backup goalie from his NHL 94 2024 Edition rink (after slapshot67's original), pixel for
pixel, recoloured in NHL 95 PC's sprite colours so every jersey template colours him like its other bench men: jersey
A5 with shades A6 / A7, shoulders A3, skin 85 / 87, cap 92 with a B2 peak, pants B1 / B4 with a B2 stripe, pads 97 / 9B
/ 9A with 92, 9C and B4 stripes, blade 08.

| What | Where |
| --- | --- |
| The goalie's picture and the seated man's (text grids of PC colours, facing left as stored) | `benchGoalie.js` (`GOALIE`, `MAN`) |
| Prebuild: the goalie in every template, 8 chars a template | `node mods/benchstaff/benchGoalie.js` reads `output/pcs/pcsbox.bin` (the pcsprites mod's data, after its prebuild copied the league's set there), writes `output/pcs/pcsgoal.bin` |
| The data in the ROM | `src/benchstaff/goalie94.asm` (`PcsGoal`, includeHigh) |
| The switch | `if BENCHSTAFF` in pcsprites' `PcsBenchComp` (man 8 reads `PcsGoal`, found from the man's own template: `(a5 - PcsBox) / 448 * 256`) and `PcsBnMen` (the goalie's head does not turn: man 3 turns in his place; he still drinks) |

`benchGoalie.js` needs no colour table: every colour the goalie uses is one the seated man already has, so each goalie
pixel takes the palette slot the man's pixel of the same PC colour has in that template's `pcsbox.bin`. It stops if a
template's box man is not the seated man it knows (then update `MAN`: the C port's `mods/pc-sprite-gaps/XBOX.PPV`
picture 26 plus the stick `mods/pcsprites/tools/box.py` gives him; data made before the stick is accepted too).

Nothing here is read from a game: the build reads only `output/pcs/` (never committed).

RAM: none. VRAM: none (the bench's own tiles). ROM: 256 bytes a template (about 4 KB). Frame time: none (the benches are
built once at rink load).

Checked: `npm run build -- --mods benchstaff,bench-floor` runs in Genesis Plus GX with the goalie on both benches
(2026-12-12).

## Credits

slapshot67 first put a coach and a backup goalie on the benches (his 30/32-team ROM templates); AdamCatalyst redrew them
for his NHL 94 Editions (forum.nhl94.com topic 28056) and invites other ROM makers to use his mods.
