// nose4webgreenfan prebuild: the fan in green in the crowd beside the rink (the side-on rink picture, IceRinkHor)
// gets his arm and leg back. Two cells of the picture's map (column 2, rows 13 and 14) point at tiles of other
// fans; the cells take his own tiles from the picture (palette line 1). Reads Extracted/NHL94/Graphics/IceRinkHor.map.jim
// (from your ROM) and writes IceRinkHormod.map.jim beside it, which this mod's src.patch includes in its place.
// Our own code.
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', '..', '..', 'Extracted', 'NHL94', 'Graphics');
const d = Buffer.from(fs.readFileSync(path.join(dir, 'IceRinkHor.map.jim')));
const mo = d.readUInt32BE(4), w = d.readUInt16BE(mo);
for (const [col, row, was, now] of [[2, 13, 0x0063, 0x206A], [2, 14, 0x006E, 0x2074]]) {
    const at = mo + 4 + 2 * (row * w + col);
    if (d.readUInt16BE(at) !== was) { console.error(`nose4webgreenfan: IceRinkHor map cell ${col},${row} is not the cartridge's`); process.exit(1); }
    d.writeUInt16BE(now, at);
}
fs.writeFileSync(path.join(dir, 'IceRinkHormod.map.jim'), d);
console.log('nose4webgreenfan: the fan in green redrawn (2 map cells)');
