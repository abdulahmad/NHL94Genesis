#!/usr/bin/env node
// shotblock.js: the shotblock mod's prebuild (npm run build -- --mods shotblock).
//   The mod is NHL 95 PC's shot block: the PC's pictures (pcsprites draws them, frames 857-912 = the PC's 1072-1127)
//   and the PC's hot spots of those frames (GetHot: where the stick is, so the puck bounces off the blocker where the
//   PC's does). This reads the hot spots from your own NHL 95 PC disc: NHL95_ISO, or NHL95.iso in the repo's root or
//   in ../NHL94Genesis-C-Port/build/. HOCKEY.EXE on the disc is a DOS/4G LE program; GetHot's HotList is at linear
//   CC148h (NHL95PC src/include/globals.h) and indexes frames 378h-467h at frame - F4h - 46h (control.asm GetHot).
//   Writes Extracted/NHL94/BlockPC/blockhot.asm (BlockHot: an x, y byte pair per frame, y the cartridge's way round,
//   as GetHot negates it). No disc, no build: nothing from it is committed (Extracted/ is not in git).
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'Extracted', 'NHL94', 'BlockPC');
const HOTLIST = 0xCC148, FIRST = 1072, N = 56;

function iso() {
    const c = [process.env.NHL95_ISO, path.join(ROOT, 'NHL95.iso'), path.join(ROOT, '..', 'NHL94Genesis-C-Port', 'build', 'NHL95.iso')];
    return c.find((p) => p && fs.existsSync(p));
}

// ISO 9660: the first file called name, any folder
function isoFile(fd, name) {
    const rd = (pos, n) => { const b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, pos); return b; };
    const pvd = rd(16 * 2048, 2048);
    const walk = (lba, size) => {
        const d = rd(lba * 2048, size);
        for (let i = 0; i < d.length;) {
            const n = d[i];
            if (n === 0) { i = (Math.floor(i / 2048) + 1) * 2048; continue; }
            const l = d.readUInt32LE(i + 2), s = d.readUInt32LE(i + 10), fl = d[i + 25], nl = d[i + 32];
            const nm = d.toString('latin1', i + 33, i + 33 + nl).split(';')[0];
            if (nm !== '\x00' && nm !== '\x01') {
                if (fl & 2) { const r = walk(l, s); if (r) return r; } else if (nm.toUpperCase() === name) return rd(l * 2048, s);
            }
            i += n;
        }
        return null;
    };
    return walk(pvd.readUInt32LE(156 + 2), pvd.readUInt32LE(156 + 10));
}

// LE: linear address -> file offset (the bound MZ whose e_lfanew points at 'LE')
function leOffset(d, lin) {
    let mz = -1, le = -1;
    for (let i = d.indexOf('MZ'); i >= 0; i = d.indexOf('MZ', i + 1)) {
        const lf = d.readUInt32LE(i + 0x3C);
        if (i + lf + 2 <= d.length && d.toString('latin1', i + lf, i + lf + 2) === 'LE') { mz = i; le = i + lf; break; }
    }
    if (le < 0) return -1;
    const pageSize = d.readUInt32LE(le + 0x28), objTab = le + d.readUInt32LE(le + 0x40), nObj = d.readUInt32LE(le + 0x44);
    const pageMap = le + d.readUInt32LE(le + 0x48), dataPages = mz + d.readUInt32LE(le + 0x80);
    for (let o = 0; o < nObj; o++) {
        const e = objTab + 24 * o, base = d.readUInt32LE(e + 4), pmi = d.readUInt32LE(e + 12), pmn = d.readUInt32LE(e + 16);
        if (lin < base || lin >= base + pmn * pageSize) continue;
        const k = Math.floor((lin - base) / pageSize), m = pageMap + 4 * (pmi - 1 + k);
        const pnum = (d[m] << 16) | (d[m + 1] << 8) | d[m + 2];
        return dataPages + (pnum - 1) * pageSize + (lin - base - k * pageSize);
    }
    return -1;
}

const disc = iso();
if (!disc) {
    console.error('shotblock: the shot block is NHL 95 PC\'s and needs your NHL 95 PC disc: set NHL95_ISO to it (or put NHL95.iso in the repo folder).');
    process.exit(1);
}
const fd = fs.openSync(disc, 'r');
const exe = isoFile(fd, 'HOCKEY.EXE');
fs.closeSync(fd);
const off = exe ? leOffset(exe, HOTLIST) : -1;
if (off < 0) {
    console.error(`shotblock: ${disc} has no NHL 95 PC HOCKEY.EXE the mod knows.`);
    process.exit(1);
}
const L = ['; made by mods/shotblock/shotblock.js from your NHL 95 PC disc: not committed', 'BlockHot\t\t\t\t\t\t;NHL 95 PC\'s hot spots (x, y bytes) of its block frames 1072-1127'];
for (let f = FIRST; f < FIRST + N; f++) {
    const i = off + (f - 0xF4 - 0x46) * 2;
    L.push(`\tdc.b\t${exe.readInt8(i)},${-exe.readInt8(i + 1)}`);
}
L.push('\teven', '');
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'blockhot.asm'), L.join('\r\n'));
console.log(`shotblock: NHL 95 PC hot spots of ${N} block frames from ${path.basename(disc)}`);
