# Puck shadow in the players' shadow colour (`puckshadow`)

Abdul 2026-12-15: the puck's shadow should match the players' shadow colour.

The cartridge draws the puck's shadow (frame 394, `SPFpuck`, one 8 x 8 sprite piece) in palette line 0, the rink's,
colour 8: a pale pink (216,180,180). On the cartridge's pale blue ice it reads as a faint smudge, but on white ice
(`ice-white`) and next to white jerseys it shows as pink. The players' ice shadows are colour 15 of the team palette
lines 2 and 3, `$A84` (a mid blue) in every team's palette and in the PC sprites' jersey palettes.

`puckShadow.js` (a prebuild that runs after every other mod's) gives the shadow's piece palette line 2 and turns its
colour 8 pixels into 15, in copies of the frame data and sprite tiles that the build's `modsrc/graphics94.asm`
includes (the cartridge's, or another mod's copies such as `pcsprites`'). The tile is the shadow's own; the puck
itself and every other frame stay the same. Data only: no code, no ROM space, no VRAM, no CPU.

Native port: the same change is its own row there (after the ROM).
