// glovefix prebuild (Abdul 2026-12-16: "make a mod ... and then base the color expansion off these fixed sprites").
// Abdul's hand-painted fixes to the skater sprites' gloves and jersey shades: pixels.txt, one line a tile pixel
// (tile tx ty from to), 520 pixels in 113 sprite tiles on 71 skater frames. No tile it changes is used by a frame
// he did not paint. Every pixel is checked to hold its "from" index first; nothing else in the tiles changes.
// As a prebuild: reads the sprite tiles modsrc/graphics94.asm includes after Spritetiles (the cartridge's, or a copy
// another mod made), writes the patched copy to output/obj/glovefix/Spritetiles.bin and points modsrc/graphics94.asm
// at it. With pcsprites' trimmed tiles (player frames drawn from its templates) there is nothing to change: it says so.
// src/ and Extracted/ are not touched. Data only: no code, no ROM space, no VRAM, no CPU.
// As a module (require('./mods/glovefix/gloveFix.js')): pixels() gives the list, apply(tiles) patches a Buffer or
// Uint8Array of sprite tiles in place (tile 0 at offset 0, 32 bytes a tile) and returns how many pixels it changed.
'use strict';
const fs = require('fs'), path = require('path');

// A pixel list (tile tx ty from to) and its patcher. eyefix uses the same one (mods/eyefix/eyeFix.js) with its own list.
// A pixel that already holds its "to" index counts as done: two lists can name the same pixel (glovefix and eyefix both
// put two of frame 747's eye pixels in black), so either may run first.
function makeFix(name, list) {
    function pixels() {
        return fs.readFileSync(list, 'latin1').split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => {
            const [tile, tx, ty, from, to] = l.trim().split(/\s+/).map(Number);
            return { tile, tx, ty, from, to };
        });
    }
    function apply(tiles) {
        const px = pixels();
        const at = (p) => p.tile * 32 + p.ty * 4 + (p.tx >> 1);
        const get = (p) => (p.tx & 1 ? tiles[at(p)] & 15 : tiles[at(p)] >> 4);
        const bad = px.filter((p) => at(p) >= tiles.length || (get(p) !== p.from && get(p) !== p.to));
        if (bad.length) throw new Error(`${name}: ${bad.length} of ${px.length} pixels do not hold the cartridge's index (first: tile ${bad[0].tile} ${bad[0].tx},${bad[0].ty})`);
        for (const p of px) tiles[at(p)] = p.tx & 1 ? (tiles[at(p)] & 0xF0) | p.to : (p.to << 4) | (tiles[at(p)] & 15);
        return px.length;
    }
    // as a prebuild: patch the tiles modsrc/graphics94.asm includes after Spritetiles, write output/obj/<name>/Spritetiles.bin
    // and point modsrc/graphics94.asm at it
    function prebuild(what) {
        const ROOT = path.join(__dirname, '..', '..');
        const MODSRC = path.join(ROOT, 'modsrc');
        const OUT = path.join(ROOT, 'output', 'obj', name);
        const gfx = path.join(MODSRC, 'graphics94.asm');
        let asm = fs.readFileSync(gfx, 'latin1');
        const re = /^(Spritetiles\b[^\n]*\n(?:[ \t]*;[^\n]*\n)*[ \t]+incbin[ \t]+)([^\s;]+)/m;
        const r = re.exec(asm);
        if (!r) throw new Error(`${name}: no incbin after Spritetiles in modsrc/graphics94.asm`);
        if (/pcs-sprites/.test(r[2])) {
            console.log(`${name}: the PC sprites draw the players from their templates: no cartridge player tiles to change`);
            return;
        }
        const tiles = Buffer.from(fs.readFileSync(path.resolve(MODSRC, r[2].replace(/\\/g, '/'))));
        const n = apply(tiles);
        fs.mkdirSync(OUT, { recursive: true });
        fs.writeFileSync(path.join(OUT, 'Spritetiles.bin'), tiles);
        asm = asm.replace(re, `$1..\\output\\obj\\${name}\\Spritetiles.bin`);
        fs.writeFileSync(gfx, asm, 'latin1');
        console.log(`${name}: ${n} ${what}`);
    }
    return { pixels, apply, prebuild };
}

const fix = makeFix('glovefix', path.join(__dirname, 'pixels.txt'));
module.exports = { pixels: fix.pixels, apply: fix.apply, makeFix };

if (require.main === module) fix.prebuild('glove and jersey pixels in the skater sprites');
