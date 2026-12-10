#!/usr/bin/env node
// savemap mod's prebuild: in modsrc/sram94.asm (after every other mod's changes) rename the stock save routines that
// touch the save RAM to NAME_0, and every call to them inside sram94.asm too (those run with the save RAM already
// mapped). savemap94.asm's wrappers take the names, so every other caller maps the save RAM in around the call.
const fs = require('fs'), path = require('path');
const NAMES = ['InitSaveRAM', 'ClearSRAM', 'WriteSRAM', 'MakeSRAMChecksum', 'ReadSRAM'];
const f = path.join(__dirname, '..', '..', 'modsrc', 'sram94.asm');
let s = fs.readFileSync(f, 'latin1');
for (const n of NAMES) {
    const def = new RegExp(`^${n}(?=[\\s;]|$)`, 'm');
    if (!def.test(s)) { console.error(`savemap: no ${n} in modsrc/sram94.asm`); process.exit(1); }
    s = s.replace(def, `${n}_0`);
    // references (bsr / jsr / bra ...) inside the file: code before the first ';' only
    s = s.split(/(\r?\n)/).map((l) => {
        const at = l.indexOf(';'), code = at < 0 ? l : l.slice(0, at), rest = at < 0 ? '' : l.slice(at);
        return code.replace(new RegExp(`(^\\s+\\S+\\s+\\(?)${n}\\b(?!_0)`), `$1${n}_0`) + rest;
    }).join('');
}
fs.writeFileSync(f, s, 'latin1');
console.log(`savemap: ${NAMES.join(', ')} in sram94.asm renamed NAME_0 (savemap94.asm maps the save RAM around them)`);
