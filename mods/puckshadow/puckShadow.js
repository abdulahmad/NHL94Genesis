// puckshadow prebuild (Abdul 2026-12-15: "patch the puck shadow color to the player shadow color"). The cartridge draws
// the puck's shadow (frame 394, SPFpuck: one 8 x 8 piece) in palette line 0, the rink's, colour 8: a pale pink
// (216,180,180) that shows on white ice and beside white jerseys. The players' ice shadows are colour 15 of the team
// palette lines 2 and 3 ($A84 in every team's palette, and in the PC sprites' jersey palettes). This gives the shadow's
// piece line 2 (the puck's attribute has no team bit, so addframe2 keeps line 2) and turns its colour 8 pixels into 15:
// the puck's shadow is drawn in the players' shadow blue. Nothing else changes: the tile is the shadow's own (no other
// frame uses it), the puck itself (frames 395-404) and every other frame stay as they are.
// It runs after every other mod's prebuild ("prebuildLast"): it reads the frame data and tiles the build's
// modsrc/graphics94.asm includes (the cartridge's, or the copies another mod made, e.g. pcsprites' spriteTrim.js),
// writes patched copies to output/obj/puckshadow/ and points modsrc/graphics94.asm at them. src/ and Extracted/ are not touched.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const MODSRC = path.join(ROOT, 'modsrc');
const OUT = path.join(ROOT, 'output', 'obj', 'puckshadow');
const SHADOW = 394, FROM = 8, TO = 15;
const gfx = path.join(MODSRC, 'graphics94.asm');
let asm = fs.readFileSync(gfx, 'latin1');
const incRe = (label) => new RegExp(`^(${label}\\b[^\\n]*\\n(?:[ \\t]*;[^\\n]*\\n)*[ \\t]+incbin[ \\t]+)([^\\s;]+)`, 'm');
const inc = (label) => {
    const r = incRe(label).exec(asm);
    if (!r) throw new Error(`puckshadow: no incbin after ${label} in modsrc/graphics94.asm`);
    return r[2];
};
const file = (p) => path.resolve(MODSRC, p.replace(/\\/g, '/'));
const sd = Buffer.from(fs.readFileSync(file(inc('frameSprData'))));
const tiles = Buffer.from(fs.readFileSync(file(inc('Spritetiles'))));
const a = sd.readUInt16BE(SHADOW * 2), b = sd.readUInt16BE(SHADOW * 2 + 2);
if (b - a !== 8) throw new Error(`puckshadow: frame ${SHADOW} is not the cartridge's one-piece puck shadow`);
const attr = sd.readUInt16BE(a + 6), tile = sd.readUInt16BE(a + 4);
if ((attr & 0x6000) !== 0 || (attr & 0xFF) !== 0) throw new Error('puckshadow: the shadow piece is not an 8 x 8 piece in line 0');
sd.writeUInt16BE(attr | 0x4000, a + 6);                // line 2
let n = 0;
for (let k = tile * 32; k < tile * 32 + 32; k++) {
    let v = tiles[k];
    if ((v >> 4) === FROM) { v = (TO << 4) | (v & 15); n++; }
    if ((v & 15) === FROM) { v = (v & 0xF0) | TO; n++; }
    tiles[k] = v;
}
if (!n) throw new Error('puckshadow: the shadow tile has no colour 8');
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'frameSprData.bin'), sd);
fs.writeFileSync(path.join(OUT, 'Spritetiles.bin'), tiles);
const rel = (f) => '..\\output\\obj\\puckshadow\\' + f;
asm = asm.replace(incRe('frameSprData'), `$1${rel('frameSprData.bin')}`).replace(incRe('Spritetiles'), `$1${rel('Spritetiles.bin')}`);
fs.writeFileSync(gfx, asm, 'latin1');
console.log(`puckshadow: the puck's shadow in the players' shadow colour (${n} pixels)`);
