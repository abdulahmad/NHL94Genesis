#!/usr/bin/env node
// cdPals.js: the segacd-colours mod's palettes. Copies the cartridge's HFD home and OTW visitor palettes (extracted
// from the ROM) with the colours the Sega CD changes (HOCKEY.BIN's team data; docs/segacd_differences.md "HFD and OTW
// team palettes"), as HFDh94cd.pal and OTWv94cd.pal beside them. Colours are Genesis 0BGR words, by palette index.
const fs = require('fs');
const path = require('path');
const PALS = path.join(__dirname, '..', '..', '..', 'Extracted', 'NHL94', 'Graphics', 'Pals');
const CHANGES = {
    'HFDh94': { 9: 0x264 },                                                     // lighter green stripes
    'OTWv94': { 4: 0x200, 5: 0x200, 8: 0x006, 10: 0x000, 11: 0x000, 12: 0x000 }, // black, dark-blue pants
};
for (const [name, set] of Object.entries(CHANGES)) {
    const pal = Buffer.from(fs.readFileSync(path.join(PALS, `${name}.pal`)));
    if (pal.length !== 32) throw new Error(`${name}.pal: ${pal.length} bytes, not 32`);
    for (const [i, c] of Object.entries(set)) pal.writeUInt16BE(c, 2 * Number(i));
    fs.writeFileSync(path.join(PALS, `${name}cd.pal`), pal);
}
console.log('segacd-colours: HFDh94cd.pal, OTWv94cd.pal');
