#!/usr/bin/env node
// stVariants.js: the sound test's prebuild (mods/soundtest). The sound test ROM plays the in-game organ tunes $30-$77
// three ways, C flips between them: the cartridge's (its own streams and patch table), the organ mod's first echo
// fit (Organ v1, organV1.js) and the organ mod as it is now (Organ v2, mods/organ/organEcho.js), both on the Hammond
// patch. Writes Extracted/NHL94/Sound/soundtest/{v1,v2}/fmtune_id_XX_cmdstream.bin and fm_instrument_patches_hammond.bin
// (src/soundtest/stsongs94.asm includes them with the cartridge's own files).
const fs = require('fs');
const path = require('path');
const organ = require('../organ/organEcho.js');
const v1 = require('./organV1.js');
const SND = path.join(__dirname, '..', '..', 'Extracted', 'NHL94', 'Sound');
const OUT = path.join(SND, 'soundtest');

for (const v of ['v1', 'v2']) fs.mkdirSync(path.join(OUT, v), { recursive: true });
const patches = Buffer.from(fs.readFileSync(path.join(SND, 'fm_instrument_patches.bin')));
Buffer.from(organ.HAMMOND, 'hex').copy(patches, organ.ORGAN_PATCH * 32);
fs.writeFileSync(path.join(OUT, 'fm_instrument_patches_hammond.bin'), patches);
const bytes = { v1: 0, v2: 0 };
for (let id = 0x30; id <= 0x77; id++) {
    const name = `fmtune_id_${id.toString(16).toUpperCase()}_cmdstream.bin`;
    const buf = fs.readFileSync(path.join(SND, name));
    for (const [v, fit] of [['v1', v1.addEcho], ['v2', organ.addEcho]]) {
        const out = organ.write(fit(organ.parse(buf)).out, organ.endDelayOf(buf));
        fs.writeFileSync(path.join(OUT, v, name), out);
        bytes[v] += out.length;
    }
}
console.log(`soundtest: organ tunes $30-$77 as Organ v1 (${bytes.v1} bytes) and Organ v2 (${bytes.v2} bytes)`);
