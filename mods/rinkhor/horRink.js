// rinkhor prebuild: the side-on rink picture (IceRinkHor: pause, the walk to the penalty box, the intermission) for the
// mods that change it. Reads Extracted/NHL94/Graphics/IceRinkHor.map.jim (from your ROM) and writes IceRinkHormod.map.jim
// beside it, which this mod's src.patch includes in its place. One writer for the picture, so the mods that change it
// build together:
//   nose4webgreenfan  the fan in green's two map cells (mods/nose4web/greenfan/greenfan.js)
//   rink-solid / rink-modern  the red centre line without its dither: its edges one pink, its sides the light red, its
//       middle the red; the windows (ice and grey) where the cartridge has them. Only the line's own 3 tiles change
//       (the right half is the left half flipped), so no tile is added. The arc of the centre circle and the line's
//       reflection in the kick plate stay the cartridge's (they are drawn, not dithered).
// NHL94_MODS names the build's mods (RINK_OPTS when run by hand). Our own code.
const fs = require('fs');
const path = require('path');

const PINK = 8, LRED = 9, RED = 10, LGREY = 3;

// the side-on red line: columns 125-130, rows 182-188 (between the kick plate's reflection and the circle) and 192-223
function solidLine(d) {
    const mo = d.readUInt32BE(4), w = d.readUInt16BE(mo), n = d.readUInt16BE(8) & 0x7FFF;
    const cell = (x, y) => d.readUInt16BE(mo + 4 + 2 * ((y >> 3) * w + (x >> 3)));
    // the line's tiles are its own (every map cell that uses them is in columns 15-16)
    const own = new Set();
    for (let y = 176; y < 224; y += 8) own.add(cell(120, y) & 0x7FF);
    for (let r = 0; r < d.readUInt16BE(mo + 2); r++)
        for (let c = 0; c < w; c++) {
            const t = d.readUInt16BE(mo + 4 + 2 * (r * w + c)) & 0x7FF;
            if (own.has(t) && c !== 15 && c !== 16) throw new Error(`rinkhor: red line tile ${t} is also at cell ${c},${r}`);
        }
    const at = (x, y) => {
        const v = cell(x, y), t = v & 0x7FF;
        if (t >= n) throw new Error('rinkhor: map cell past the tiles');
        const sx = v & 0x800 ? 7 - (x & 7) : x & 7, sy = v & 0x1000 ? 7 - (y & 7) : y & 7;
        return { i: 10 + t * 32 + sy * 4 + (sx >> 1), hi: !(sx & 1) };
    };
    const get = (x, y) => { const a = at(x, y); return a.hi ? d[a.i] >> 4 : d[a.i] & 15; };
    const set = (x, y, c) => { const a = at(x, y); d[a.i] = a.hi ? (d[a.i] & 15) | c << 4 : (d[a.i] & 0xF0) | c; };
    const rows = [];
    for (let y = 182; y <= 188; y++) rows.push(y);
    for (let y = 192; y <= 223; y++) rows.push(y);
    let changed = 0;
    for (const y of rows)
        for (let x = 125; x <= 128; x++) {           // the left half; the right half is its tiles flipped
            const c = get(x, y);
            let to = c;
            if (x === 125 && (c === PINK || c === LGREY)) to = PINK;
            else if (x === 126 && (c === LRED || c === RED)) to = LRED;
            else if (x >= 127 && (c === LRED || c === RED)) to = RED;
            if (to !== c) { set(x, y, to); changed++; }
        }
    return changed;
}

function redraw(src, mods) {
    const d = Buffer.from(src);
    const notes = [];
    if (mods.includes('nose4webgreenfan')) { require('../nose4web/greenfan/greenfan.js')(d); notes.push('the fan in green (2 map cells)'); }
    if (mods.includes('rink-solid') || mods.includes('rink-modern')) notes.push(`the red line solid (${solidLine(d)} px)`);
    return { d, notes };
}
module.exports = { redraw, solidLine };

if (require.main === module) {
    const dir = path.join(__dirname, '..', '..', 'Extracted', 'NHL94', 'Graphics');
    const mods = (process.env.RINK_OPTS || process.env.NHL94_MODS || '').split(',');
    try {
        const { d, notes } = redraw(fs.readFileSync(path.join(dir, 'IceRinkHor.map.jim')), mods);
        fs.writeFileSync(path.join(process.env.RINK_OUT || dir, 'IceRinkHormod.map.jim'), d);
        console.log(`rinkhor: side-on rink${notes.length ? ': ' + notes.join(', ') : ' as the cartridge has it'}`);
    } catch (e) { console.error(e.message); process.exit(1); }
}
