// pcsprites: the SSF2 cartridge. Appends the SSF2 template banks (output/pcs/pcsbanks.bin, 512 KB each, banks 8 on)
// past a 4 MB pcsprites ROM and writes the header's ROM end. Usage: node mods/pcsprites/ssf2.js in.bin out.bin [banks]
// (banks: how many to keep, to try a smaller cartridge; default all). The boot screen counts the banks it can reach.
const fs = require('fs'), path = require('path');
const [inp, out, keep] = process.argv.slice(2);
if (!inp || !out) { console.error('usage: node mods/pcsprites/ssf2.js in.bin out.bin [banks]'); process.exit(1); }
let rom = fs.readFileSync(inp);
if (rom.length > 0x400000) { console.error('the ROM is past 4 MB already'); process.exit(1); }
if (rom.length < 0x400000) rom = Buffer.concat([rom, Buffer.alloc(0x400000 - rom.length, 0xFF)]);
let banks = fs.readFileSync(path.join(__dirname, '..', '..', 'output', 'pcs', 'pcsbanks.bin'));
if (keep !== undefined) banks = banks.subarray(0, Number(keep) * 0x80000);
const all = Buffer.concat([rom, banks]);
all.writeUInt32BE(all.length - 1, 0x1A4);
fs.writeFileSync(out, all);
console.log(`${out}: ${(all.length / 0x100000).toFixed(1)} MB, ${banks.length / 0x80000} SSF2 banks`);
