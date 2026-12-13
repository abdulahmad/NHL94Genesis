// relocLeague.js RETAIL_LST RETAIL_BIN BUILD_LST BUILD_BIN OBJ_DIR
// The expansion build's league (league.bin / league.inc / league.rel in OBJ_DIR, from the port's tools/romleague.c) points
// into the cartridge's first 1 MB at the retail addresses. A build that moves the first 1 MB (the season build adds code
// in it) needs those pointers moved with it: each one is mapped by the nearest retail label at or below it, to the same
// label in the build, and checked (the bytes there must be the retail bytes). league.bin and league.inc are rewritten.
'use strict';
const fs = require('fs');
const path = require('path');
// relocLeague.js --uses RETAIL_LST OBJ_DIR: prints (JSON) the cartridge labels the league points into, outside its
// directory, before the build drops the stock data other mods replace (mod.json "drops", tools/mods.lib.js dropStock).
// A pointer of the directory's (LgDirectory, for tools that read the ROM back) to a dropped label becomes 0.
if (process.argv[2] === '--uses') {
    const [, lstFile, objDir] = process.argv.slice(2);
    const labs = [...sourceLabels(lstFile)].filter(([, v]) => v < 0x100000).sort((a, b) => a[1] - b[1]);
    const at = (p) => { let lo = 0, hi = labs.length - 1, k = -1; while (lo <= hi) { const mid = (lo + hi) >> 1; if (labs[mid][1] <= p) { k = mid; lo = mid + 1; } else hi = mid - 1; } return k < 0 ? null : labs[k][0]; };
    const { refs, dirFrom, dirTo } = leagueRefs(objDir);
    // (several rosters: the others' pointers too, rosters/K: a roster of the cartridge's art keeps the stock art it reads)
    const rd = path.join(objDir, 'rosters');
    if (fs.existsSync(rd)) for (const k of fs.readdirSync(rd)) refs.push(...leagueRefs(objDir, path.join(rd, k)).refs);
    const uses = new Set();
    for (const [where, p] of refs) if (p < 0x100000 && !(where >= dirFrom && where < dirTo)) { const l = at(p); if (l) uses.add(l); }
    console.log(JSON.stringify([...uses]));
    process.exit(0);
}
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
// (a stock label the build made an equ of, elsewhere: the rinks with several rosters, in each roster's league. Only the
// directory may point there, as at dropped art: such a pointer becomes 0)
const GONE = new Set(['Rinktilelist', 'RevRinkTilelist']);
for (const [k, v] of R) if (v < 0x100000 && (B.has(k) || GONE.has(k))) pairs.push([v, B.has(k) ? B.get(k) : null, k]);
pairs.sort((a, b) => a[0] - b[0]);
if (pairs.length < 100) { console.error(`relocLeague: only ${pairs.length} labels in both listings`); process.exit(1); }
const MOD_DATA = new Set(['Rinktilelist', 'RevRinkTilelist', 'Sprites', 'Spritetiles', 'frameSprData']);   // (pcsprites' spriteTrim.js cuts the sprite tiles)
const rb = fs.readFileSync(retailBin), bb = fs.readFileSync(buildBin);
const droppedFile = path.join(dir, 'dropped.txt');
const dropped = new Set(fs.existsSync(droppedFile) ? fs.readFileSync(droppedFile, 'latin1').split(/\r?\n/).filter(Boolean) : []);
const { dirFrom, dirTo } = leagueRefs(dir);
// the pictures packpics packed (output/packpics/packed.txt: label, sizes, file a line)
const packedFile = path.join(dir, '..', 'packpics', 'packed.txt');
const PACKED = new Set(fs.existsSync(packedFile) ? fs.readFileSync(packedFile, 'latin1').split(/\r?\n/).filter((l) => /\t/.test(l)).map((l) => l.split('\t')[0]) : []);
let zeroed = 0;
// the photos in colour (romleague --photos cart): in league-photos.bin at LgPhotoBase, laid by the build in pieces
// (getLeague.js: league-photos.json [offset, bytes], piece k at label LgPhotosK, in the first MB or after the code)
const PHOTO_BASE = 0xE00000, photoPieces = fs.existsSync(path.join(dir, 'league-photos.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'league-photos.json'), 'utf8')) : [];
// (getLeague.js packs the colour photos: league-photos-map.json [offset in league-photos.bin, offset in the pieces] a record)
const recMapFile = path.join(dir, 'league-photos-map.json'), recMap = fs.existsSync(recMapFile) ? JSON.parse(fs.readFileSync(recMapFile, 'utf8')) : null;
const packed = (off) => {
    if (!recMap) return off;
    let lo = 0, hi = recMap.length - 1, k = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (recMap[mid][0] <= off) { k = mid; lo = mid + 1; } else hi = mid - 1; }
    return k < 0 ? off : recMap[k][1] + (off - recMap[k][0]);   // (a pointer is inside a record's unchanged 40-byte head)
};
function map(p, where = -1) {
    if (p >= PHOTO_BASE && p < PHOTO_BASE + 0x200000) {
        const off = packed(p - PHOTO_BASE), k = photoPieces.findIndex(([o, n]) => off >= o && off < o + n);
        const at = k < 0 ? undefined : B.get(`LgPhotos${k}`);
        if (at === undefined) throw new Error(`$${p.toString(16)}: a photo of league-photos.bin, but the build has no piece for it (LgPhotosK)`);
        return at + (off - photoPieces[k][0]);
    }
    let lo = 0, hi = pairs.length - 1, k = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (pairs[mid][0] <= p) { k = mid; lo = mid + 1; } else hi = mid - 1; }
    if (k < 0) throw new Error(`$${p.toString(16)}: no label below it`);
    if (dropped.has(pairs[k][2]) || pairs[k][1] === null) {
        if (where >= dirFrom && where < dirTo) { zeroed++; return 0; }   // (a tool's pointer to stock art this build dropped)
        throw new Error(`$${p.toString(16)} (${pairs[k][2]}) was dropped from the build (mod.json "drops") but the league reads it`);
    }
    const q = pairs[k][1] + (p - pairs[k][0]);
    // (inside a table a mod rewrites, the bytes differ by design: rink-art redraws the rink's tile list; and the directory's
    // pointer to the start of a picture packpics packed: a tool reading the ROM back finds it packed, as EA's own)
    const packedPic = p === pairs[k][0] && where >= dirFrom && where < dirTo && PACKED.has(pairs[k][2]);
    if (!MOD_DATA.has(pairs[k][2]) && !packedPic && !rb.subarray(p, p + 16).equals(bb.subarray(q, q + 16))) throw new Error(`$${p.toString(16)} (${pairs[k][2]}+${p - pairs[k][0]}) is not the same bytes at $${q.toString(16)} in the build`);
    return q;
}
const base = 0x100000;
let moved = 0;
// league.bin, and with several rosters (getLeague.js) each other one's in rosters/K: laid out alike, moved alike
const rosterDirs = [dir, ...(fs.existsSync(path.join(dir, 'rosters')) ? fs.readdirSync(path.join(dir, 'rosters')).map((k) => path.join(dir, 'rosters', k)) : [])];
for (const rd of rosterDirs) {
    const lb = fs.readFileSync(path.join(rd, 'league.bin'));
    for (const line of fs.readFileSync(path.join(rd, 'league.rel'), 'latin1').split(/\r?\n/)) {
        const r = line.match(/^(abs|rel) ([0-9A-F]+)$/);
        if (!r) continue;
        const off = parseInt(r[2], 16);
        const v = lb.readUInt32BE(off);
        if (r[1] === 'abs') { const q = map(v, base + off); if (q !== v) moved++; lb.writeUInt32BE(q, off); }
        else { const at = base + off, p = (at + (v | 0)) >>> 0, q = map(p, at); if (q !== p) moved++; lb.writeUInt32BE((q - at) >>> 0, off); }
    }
    fs.writeFileSync(path.join(rd, 'league.bin'), lb);
}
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
console.log(`relocLeague: ${pairs.length} labels; ${moved} of the league's cartridge addresses moved with the build` + (zeroed ? `; ${zeroed} directory entries to dropped stock art set to 0` : ''));

// every pointer of the league's into the first 1 MB: [its address in the ROM, the retail address it points to], and the
// directory's range
function leagueRefs(objDir, binDir = objDir) {
    const lb = fs.readFileSync(path.join(binDir, 'league.bin'));
    const refs = [];
    for (const line of fs.readFileSync(path.join(binDir, 'league.rel'), 'latin1').split(/\r?\n/)) {
        const r = line.match(/^(abs|rel) ([0-9A-F]+)$/);
        if (!r) continue;
        const off = parseInt(r[2], 16), v = lb.readUInt32BE(off), at = 0x100000 + off;
        refs.push([at, r[1] === 'abs' ? v : (at + (v | 0)) >>> 0]);
    }
    const inc = new Map();
    for (const line of fs.readFileSync(path.join(objDir, 'league.inc'), 'latin1').split(/\r?\n/)) {
        const r = line.match(/^(Lg[A-Za-z0-9_]+) equ \$([0-9A-F]+)$/);
        if (r && r[1] !== 'LgBytes') inc.set(r[1], parseInt(r[2], 16));
    }
    for (const [k, v] of inc) if (v && v < 0x100000) refs.push([-1, v]);
    const dirFrom = inc.get('LgDirectory') || Infinity;
    const dirTo = Math.min(...[...inc.values()].filter((v) => v > dirFrom), 0x100000 + lb.length);
    return { refs, dirFrom, dirTo };
}
