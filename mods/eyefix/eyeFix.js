// eyefix prebuild (Abdul 2026-12-21: "on the stock Genesis sprites, we should fix the eye colors and mouth color ... it
// should be black"). The cartridge paints its rink sprites' eyes and mouths in whatever colour the team's palette has at
// that index (mostly 13, the darkest jersey / helmet shade: light grey on a white team, dark red on Chicago's away).
// pixels.txt (made by tools/make_pixels.py) lists each of them as black: 355 pixels in 242 sprite tiles on 234 frames,
// no tile pixel that another frame shows as something else. Every pixel is checked to hold its "from" index (or black
// already) first; nothing else in the tiles changes.
// As a prebuild: as glovefix's (mods/glovefix/gloveFix.js makeFix): reads the sprite tiles modsrc/graphics94.asm
// includes after Spritetiles (the cartridge's, or glovefix's copy), writes output/obj/eyefix/Spritetiles.bin and points
// modsrc/graphics94.asm at it. With pcsprites there is nothing to change. Data only: no code, no ROM space, no VRAM, no CPU.
// As a module: pixels() and apply(tiles), as glovefix's.
'use strict';
const path = require('path');
const { makeFix } = require('../glovefix/gloveFix.js');

const fix = makeFix('eyefix', path.join(__dirname, 'pixels.txt'));
module.exports = { pixels: fix.pixels, apply: fix.apply };

if (require.main === module) fix.prebuild('eye and mouth pixels in the rink sprites');
