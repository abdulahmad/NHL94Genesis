# benchstaff: coach and backup goalie on the bench

Off: the benches as the other mods draw them. On: a coach stands behind each bench, and the last man on each bench is
the team's backup goalie (in the cartridge's bench art, or with the PC player sprites mod in his PC jersey template).

## Coach (any sprites)

Each bench gets one tile deeper so a coach fits behind the men, and he stands there in a suit, shirt and tie, shaded, in
the crowd's palette line (line 1: the same in every arena and for every team). Each team's coach gets one of 14 looks at
random at the start of every game (Abdul 2026-12-12: "Random each game"): black, charcoal, grey, navy, brown, maroon or
olive suit, each with two tie / hair choices. He follows AdamCatalyst's 2024 coach (7 x 34 px), who stands still in
AdamCatalyst's ROM too (checked in his 2025 Edition v3.9: his bench animation only moves the men and the goalie's pads).

| What | Where |
| --- | --- |
| The widening and the coach's tiles | `mods/rink-art/rinkArt.js` (step 0: in map rows 27-61 the three columns behind the benches move one cell out, the stands' outermost column is lost, a new column goes in behind the men; step 3b: the coach's column; `COACH`, `COACH_LOOKS`). Whole cells, so moved cells keep their tiles. Forward and reverse rink alike (the reverse from the right edge) |
| The floor | With bench-floor: the benches' floor; with PC sprites too, black lit toward the coach in the floor's ordered dither (so a black suit shows). Without bench-floor: clear, as the benches |
| The data | `Extracted/NHL94/Graphics/BenchStaff.asm` (rinkArt.js): each bench's 5 coach tiles, the coach as roles (a nibble a pixel), the looks (a crowd slot per role) |
| The code | `src/benchstaff/coach94.asm`: `BnStfNewGame` (StartGame's InitScores: picks the two looks from the seed, the frame count and the HV counter without moving the game's random numbers), `BnStfHook` (first instruction of LoadHomeTeamGfx, so every rink load: setupice, ClrHor, the stats screens; runs the rest of it, then writes the 10 tiles in the looks; with a full-circle crest to the XIceHold copies) |

VRAM: 10 tiles in the rink's set (12 without PC sprites: the goalie's row 8; MAX_GROW 58): Recommended 93/94 grows 55 / 44, Recommended current 45 / 36. With
rink-modern, bench-floor and PC sprites all on the rink would grow 67: rinkArt.js then lights the floor only round the
coach, keeps the tunnel's fade out of the new column and gives both coaches the same tiles (one look for both): 57.
RAM: `PALflag+$D40`-`$D41`. ROM: about 1 KB. Frame time: none (10 tiles written at each rink load).

## Backup goalie with the cartridge's bench men (no pcsprites)

The cartridge paints its nine men into the bench tiles, both benches from the same tiles (home in palette line 2, the
visitors in line 3). `rinkArt.js` step 2c draws the last man (bench rows 8-11) as AdamCatalyst's goalie in the jersey
palette's slots (`GOALIE_GEN`: the PC goalie through the approved PC-to-Genesis zone table: yoke 10 like the cartridge men's,
jersey 11-13, cap 12 with a 10 peak, skin 6 / 7, pants 3 / 4, pads 10 / 8 / 9, skate blades 15, the cartridge's light blue): from his row 12 down the painted men are cleared first, above it he is drawn over the
cartridge's man. Row 8 shares the middle rows' tile pair, so it gets 2 tiles of its own; rows 9-11 change in place (in the
row-11 cell drawn in the rink's own line, the bench's end, his toe stays hidden, as with the PC goalie). Static: the pads
shuffle runs with the PC sprites mod's bench animation. VRAM: 2 more tiles (12 with the coach). Checked in Genesis Plus GX
(2026-12-12, `--mods benchstaff,bench-floor`, LA bench).

## Backup goalie (with the pcsprites mod)

The pcsprites mod seats nine NHL 95 PC men on each bench (`PcsBenchComp` in `mods/pcsprites/src/pcsprites/pcs94.asm`
builds each bench tile once at rink load from the side-view box man in the team's jersey template). With this mod the
last man (man 8, the one in front at the bottom of the bench) is drawn from a second picture, the backup goalie, in the
same template: cap on, pads on, legs out in front, no stick.

The picture is AdamCatalyst's backup goalie from his NHL 94 2024 Edition rink (after slapshot67's original), pixel for
pixel, recoloured in NHL 95 PC's sprite colours so every jersey template colours him like its other bench men: jersey
A5 with shades A6 / A7, shoulders A3, skin 85 / 87, cap 92 with a B2 peak, pants B1 / B4 with a B2 stripe, pads 97 / 9B
/ 9A with 92, 9C and B4 stripes. His skate blade takes palette slot 15 of the template, the cartridge's light blue
($A84 in every team's PC palette, as the stock bench man's blade): `benchGoalie.js` checks it.

| What | Where |
| --- | --- |
| The goalie's picture and the seated man's (text grids of PC colours, facing left as stored) | `benchGoalie.js` (`GOALIE`, `MAN`) |
| Prebuild: the goalie in every template, 16 chars a template (pads pose A, then pose B) | `node mods/benchstaff/benchGoalie.js` runs pcsprites' prebuild first (prebuilds run in name order, and that one empties `output/pcs/`), reads `output/pcs/pcsbox.bin`, writes `output/obj/pcsgoal.bin`; without the pcsprites mod it does nothing |
| The data in the ROM | `src/benchstaff/goalie94.asm` (`PcsGoal`, includeHigh) |
| The switch | `if BENCHSTAFF` in pcsprites' `PcsBenchComp` (man 8 reads `PcsGoal`, found from the man's own template: `(a5 - PcsBox) / 448 * 512`) and `PcsBnMen` (the goalie's head does not turn: man 3 turns in his place; he still drinks) |

`benchGoalie.js` needs no colour table: every colour the goalie uses is one the seated man already has, so each goalie
pixel takes the palette slot the man's pixel of the same PC colour has in that template's `pcsbox.bin`. It stops if a
template's box man is not the seated man it knows (then update `MAN`: the C port's `mods/pc-sprite-gaps/XBOX.PPV`
picture 26 plus the stick `mods/pcsprites/tools/box.py` gives him; data made before the stick is accepted too).

Nothing here is read from a game: the build reads only `output/pcs/` (never committed).

## Pads shuffle

AdamCatalyst's goalie fidgets: his pads sprite flips between two poses over a cycle of 10 frames of 10 game frames
(frames 0, 3 and 8 one pose, the rest the other). Ours does the same with the goalie's own tiles: pose B is pose A with
the pads (from 17 rows down) and everything from row 22 down moved 2 pixels toward the ice and 1 down (`POSE_B` in
`benchGoalie.js`). `PcsBenchComp` builds the bench in pose A and keeps each tile of his pads (bench y 80 on, 3 a
bench) in RAM in both poses; `PcsGkAnim` (from `PcsBenchAnim`, every PC tick) sends them by the frame's DMA list when
the pose changes. Both benches move together; a stopped instant replay holds still.

RAM: `PALflag+$D50`-`$EF3` (`PcsGkRam`: pose, cycle, up to 6 tiles of 68 bytes). VRAM: none (the bench's own tiles).
ROM: 512 bytes a template (about 8 KB). Frame time: the benches are built once at rink load; a pose change queues 6
tiles (192 bytes) of DMA.

Checked in Genesis Plus GX (2026-12-12): `--mods benchstaff,bench-floor,rink-solid,ice-white` (coaches, cartridge men) and `--mods benchstaff,bench-floor,rink-solid,ice-white,pcsprites` (coaches, PC men, goalie): a random look on each bench at the opening face-off.

## Credits

slapshot67 first put a coach and a backup goalie on the benches (his 30/32-team ROM templates); AdamCatalyst redrew them
for his NHL 94 Editions (forum.nhl94.com topic 28056) and invites other ROM makers to use his mods.
