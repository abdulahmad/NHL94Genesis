// pcsprites: the SSF2 cartridge. Appends the SSF2 template banks (output/pcs/pcsbanks.bin, 512 KB each, banks 8 on)
// past a 4 MB pcsprites ROM. The header's ROM end stays $3FFFFF (the 4 MB the 68000 sees): BlastEm (2022+)
// turns its Sega mapper on for a file past 4 MB only when the header says 4 MB or less;
// Genesis Plus GX and PicoDrive go by the file size. Usage: node mods/pcsprites/ssf2.js in.bin out.bin [banks]
// (banks: how many to keep, to try a smaller cartridge; default all). The boot screen counts the banks it can reach.
// tools/build.js calls ssf2() after every build with pcsprites, so a build gives both cartridges:
// the 4 MB one (base templates only, any flash cart or emulator) and the SSF2 one (<name>-ssf2.bin, 10 MB).
const fs = require('fs'), path = require('path');
const BANKS = path.join(__dirname, '..', '..', 'output', 'pcs', 'pcsbanks.bin');

// rom: the built 4 MB ROM (Buffer). Returns { rom, banks } or throws with the reason.
function ssf2(rom, keep, banksFile = BANKS) {
    if (rom.length > 0x400000) throw new Error('the ROM is past 4 MB already');
    if (!fs.existsSync(banksFile)) throw new Error(`no ${path.relative(process.cwd(), banksFile)} (the SSF2 template banks)`);
    let banks = fs.readFileSync(banksFile);
    if (keep !== undefined) banks = banks.subarray(0, Number(keep) * 0x80000);
    if (!banks.length) throw new Error('no SSF2 template banks in the data');
    if (rom.length < 0x400000) rom = Buffer.concat([rom, Buffer.alloc(0x400000 - rom.length, 0xFF)]);
    const all = Buffer.concat([rom, banks]);
    all.writeUInt32BE(0x3FFFFF, 0x1A4);
    return { rom: all, banks: banks.length / 0x80000 };
}
module.exports = { ssf2, BANKS };

if (require.main === module) {
    const [inp, out, keep] = process.argv.slice(2);
    if (!inp || !out) { console.error('usage: node mods/pcsprites/ssf2.js in.bin out.bin [banks]'); process.exit(1); }
    try {
        const r = ssf2(fs.readFileSync(inp), keep);
        fs.writeFileSync(out, r.rom);
        console.log(`${out}: ${(r.rom.length / 0x100000).toFixed(1)} MB, ${r.banks} SSF2 banks`);
    } catch (e) { console.error(e.message); process.exit(1); }
}
