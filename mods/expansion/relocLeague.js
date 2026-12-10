// relocLeague.js RETAIL_LST RETAIL_BIN BUILD_LST BUILD_BIN OBJ_DIR
// The expansion build's league (league.bin / league.inc / league.rel in OBJ_DIR, from the port's tools/romleague.c) points
// into the cartridge's first 1 MB at the retail addresses. A build that moves the first 1 MB (the season build adds code
// in it) needs those pointers moved with it: each one is mapped by the nearest retail label at or below it, to the same
// label in the build, and checked (the bytes there must be the retail bytes). league.bin and league.inc are rewritten.
'use strict';
const fs = require('fs');
const path = require('path');
const [retailLst, retailBin, buildLst, buildBin, dir] = process.argv.slice(2);
if (!dir) { console.error('usage: relocLeague.js RETAIL_LST RETAIL_BIN BUILD_LST BUILD_BIN OBJ_DIR'); process.exit(2); }

// the label part of a listing line is after the address and its code bytes: take only lines whose source starts in column 0
function sourceLabels(file) {
    const m = new Map();
    for (const line of fs.readFileSync(file, 'latin1').split(/\r?\n/)) {
        const a = line.match(/^([0-9A-F]{8}) /);
        if (!a) continue;
        const src = line.slice(36);
        const r = src.match(/^([A-Za-z_][A-Za-z0-9_]*)(?:\s|$)/);
        if (!r || /\bequ\b|=/.test(src.split(';')[0].slice(r[1].length, r[1].length + 8))) continue;
        if (!m.has(r[1])) m.set(r[1], parseInt(a[1], 16));
    }
    return m;
}
const R = sourceLabels(retailLst), B = sourceLabels(buildLst);
const pairs = [];
for (const [k, v] of R) if (B.has(k) && v < 0x100000) pairs.push([v, B.get(k), k]);
pairs.sort((a, b) => a[0] - b[0]);
if (pairs.length < 100) { console.error(`relocLeague: only ${pairs.length} labels in both listings`); process.exit(1); }
const MOD_DATA = new Set(['Rinktilelist']);
const rb = fs.readFileSync(retailBin), bb = fs.readFileSync(buildBin);
function map(p) {
    let lo = 0, hi = pairs.length - 1, k = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (pairs[mid][0] <= p) { k = mid; lo = mid + 1; } else hi = mid - 1; }
    if (k < 0) throw new Error(`$${p.toString(16)}: no label below it`);
    const q = pairs[k][1] + (p - pairs[k][0]);
    // (inside a table a mod rewrites, the bytes differ by design: rink-art redraws the rink's tile list)
    if (!MOD_DATA.has(pairs[k][2]) && !rb.subarray(p, p + 16).equals(bb.subarray(q, q + 16))) throw new Error(`$${p.toString(16)} (${pairs[k][2]}+${p - pairs[k][0]}) is not the same bytes at $${q.toString(16)} in the build`);
    return q;
}
const lb = fs.readFileSync(path.join(dir, 'league.bin'));
const base = 0x100000;
let moved = 0;
for (const line of fs.readFileSync(path.join(dir, 'league.rel'), 'latin1').split(/\r?\n/)) {
    const r = line.match(/^(abs|rel) ([0-9A-F]+)$/);
    if (!r) continue;
    const off = parseInt(r[2], 16);
    const v = lb.readUInt32BE(off);
    if (r[1] === 'abs') { const q = map(v); if (q !== v) moved++; lb.writeUInt32BE(q, off); }
    else { const at = base + off, p = (at + (v | 0)) >>> 0, q = map(p); if (q !== p) moved++; lb.writeUInt32BE((q - at) >>> 0, off); }
}
fs.writeFileSync(path.join(dir, 'league.bin'), lb);
// league.inc: a table or picture of the cartridge's own (an address below $100000, not 0)
const inc = fs.readFileSync(path.join(dir, 'league.inc'), 'latin1').split(/\r?\n/).map((line) => {
    const r = line.match(/^(Lg[A-Za-z0-9_]+) equ \$([0-9A-F]+)$/);
    if (!r || r[1] === 'LgBytes') return line;            // (league.bin's size, not an address)
    const v = parseInt(r[2], 16);
    if (!v || v >= base) return line;
    const q = map(v);
    if (q !== v) moved++;
    return `${r[1]} equ $${q.toString(16).toUpperCase().padStart(6, '0')}`;
});
fs.writeFileSync(path.join(dir, 'league.inc'), inc.join('\n'), 'latin1');
console.log(`relocLeague: ${pairs.length} labels; ${moved} of the league's cartridge addresses moved with the build`);
