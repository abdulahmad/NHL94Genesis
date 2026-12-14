// nose4webgreenfan: the fan in green in the crowd beside the rink (the side-on rink picture, IceRinkHor) gets his arm
// and leg back. Two cells of the picture's map (column 2, rows 13 and 14) point at tiles of other fans; the cells take
// his own tiles from the picture (palette line 1). Called by the rinkhor mod's prebuild (mods/rinkhor/horRink.js), the
// one writer of IceRinkHormod.map.jim, with the picture's bytes. Our own code.
module.exports = function greenfan(d) {
    const mo = d.readUInt32BE(4), w = d.readUInt16BE(mo);
    for (const [col, row, was, now] of [[2, 13, 0x0063, 0x206A], [2, 14, 0x006E, 0x2074]]) {
        const at = mo + 4 + 2 * (row * w + col);
        if (d.readUInt16BE(at) !== was) throw new Error(`nose4webgreenfan: IceRinkHor map cell ${col},${row} is not the cartridge's`);
        d.writeUInt16BE(now, at);
    }
    return d;
};
