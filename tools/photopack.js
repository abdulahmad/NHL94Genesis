// photopack.js: the colour photos' packing (mods/colourcards: a "CCLZ" record, docs in mods/colourcards/README.md).
// A photo's 36 tiles (6 x 6, 4bpp, 1,152 bytes) are read in screen order (48 rows of 24 bytes: pictures repeat along a
// row better than inside a tile), then LZ77 (matches of 3-258 bytes, up to 1,152 back, deflate's length and distance
// codes with their extra bits) and two canonical Huffman codes of at most 15 bits that every photo shares (one table in
// the ROM, mods/colourcards/photopack.json, so a photo carries no table and the 68000 builds none). The bits go out
// most significant first, in 16-bit words. colourcards94.asm CcInflate is the 68000 reader; decode() here is the same in
// JavaScript (the build checks every photo with it).
'use strict';
const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025];
const DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9];
const SIZE = 1152, MAXBITS = 15, NLIT = 256 + LB.length, NDIST = DB.length;

/** tile order (36 tiles of 32 bytes, row by row of tiles) <-> screen order (48 rows of 24 bytes): MAP[i] = tile offset of screen byte i */
const MAP = new Uint16Array(SIZE);
for (let i = 0; i < SIZE; i++) { const y = Math.floor(i / 24), xb = i % 24; MAP[i] = ((y >> 3) * 6 + (xb >> 2)) * 32 + (y & 7) * 4 + (xb & 3); }
const toScreen = (t) => { const s = Buffer.alloc(SIZE); for (let i = 0; i < SIZE; i++) s[i] = t[MAP[i]]; return s; };

const code = (tab, v) => { let i = tab.length - 1; while (v < tab[i]) i--; return i; };
/** LZ77 tokens: [byte] or [length, distance]; lazy (a longer match one byte on wins) */
function parse(b) {
    const n = b.length, out = [];
    const best = (i) => {
        let bl = 0, bd = 0;
        for (let j = i - 1; j >= 0; j--) {
            let l = 0;
            while (l < 258 && i + l < n && b[j + l] === b[i + l]) l++;
            if (l > bl) { bl = l; bd = i - j; if (l === 258) break; }
        }
        return [bl, bd];
    };
    let i = 0;
    while (i < n) {
        const [l, d] = best(i);
        if (l >= 3 && i + 1 < n && best(i + 1)[0] > l + 1) { out.push([b[i]]); i++; continue; }
        if (l >= 3) { out.push([l, d]); i += l; } else { out.push([b[i]]); i++; }
    }
    return out;
}
/** code lengths (at most MAXBITS) for these counts: Huffman, then lengths past the limit folded back (zlib's way) */
function lengths(counts) {
    const syms = counts.map((c, s) => [c, s]).filter(([c]) => c > 0);
    const len = new Array(counts.length).fill(0);
    if (syms.length === 1) { len[syms[0][1]] = 1; return len; }
    let nodes = syms.map(([c, s]) => ({ c, s }));
    while (nodes.length > 1) {
        nodes.sort((a, b) => a.c - b.c);
        const [a, b] = nodes.splice(0, 2);
        nodes.push({ c: a.c + b.c, kids: [a, b] });
    }
    const walk = (nd, d) => { if (nd.kids) { walk(nd.kids[0], d + 1); walk(nd.kids[1], d + 1); } else len[nd.s] = d; };
    walk(nodes[0], 0);
    // limit: count per length, move the overflow down (Kraft sum kept), then hand lengths out shortest to the most frequent
    const bl = new Array(64).fill(0);
    for (const l of len) if (l) bl[Math.min(l, 63)]++;
    let over = 0;
    for (let l = MAXBITS + 1; l < 64; l++) { over += bl[l]; bl[MAXBITS] += bl[l]; bl[l] = 0; }
    let kraft = 0;
    for (let l = 1; l <= MAXBITS; l++) kraft += bl[l] * 2 ** (MAXBITS - l);
    while (kraft > 2 ** MAXBITS) {   // a leaf from MAXBITS-1 or shorter one deeper
        let l = MAXBITS - 1; while (!bl[l]) l--;
        bl[l]--; bl[l + 1]++; kraft -= 2 ** (MAXBITS - l - 1);
    }
    const order = syms.slice().sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(([, s]) => s);
    const out = new Array(counts.length).fill(0);
    let k = 0;
    for (let l = 1; l <= MAXBITS; l++) for (let m = 0; m < bl[l]; m++) out[order[k++]] = l;
    void over;
    return out;
}
/** canonical codes from lengths: { codes, counts[0..15], syms (sorted by length, then symbol) } */
function canon(len) {
    const counts = new Array(MAXBITS + 1).fill(0);
    for (const l of len) if (l) counts[l]++;
    const syms = len.map((l, s) => [l, s]).filter(([l]) => l).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, s]) => s);
    const codes = new Array(len.length).fill(0);
    let c = 0, k = 0;
    for (let l = 1; l <= MAXBITS; l++) { for (let m = 0; m < counts[l]; m++) codes[syms[k++]] = c++; c <<= 1; }
    return { len, codes, counts, syms };
}
/** the shared table from a set of photos (each 1,152 bytes in tile order): { lit: [lengths], dist: [lengths] } */
function train(photos) {
    const lc = new Array(NLIT).fill(1), dc = new Array(NDIST).fill(1);   // (every symbol gets a code: any photo can be packed)
    for (const p of photos) for (const t of parse(toScreen(p))) {
        if (t.length === 1) lc[t[0]]++;
        else { lc[256 + code(LB, t[0])]++; dc[code(DB, t[1])]++; }
    }
    return { lit: lengths(lc), dist: lengths(dc) };
}
function encode(tiles, table) {
    const L = canon(table.lit), D = canon(table.dist);
    const words = [];
    let acc = 0, n = 0;
    const put = (v, bits) => { for (let b = bits - 1; b >= 0; b--) { acc = (acc << 1) | ((v >> b) & 1); if (++n === 16) { words.push(acc & 0xFFFF); acc = 0; n = 0; } } };
    for (const t of parse(toScreen(tiles))) {
        if (t.length === 1) put(L.codes[t[0]], L.len[t[0]]);
        else {
            const lc = code(LB, t[0]), dc = code(DB, t[1]);
            put(L.codes[256 + lc], L.len[256 + lc]); put(t[0] - LB[lc], LE[lc]);
            put(D.codes[dc], D.len[dc]); put(t[1] - DB[dc], DE[dc]);
        }
    }
    if (n) words.push((acc << (16 - n)) & 0xFFFF);
    const out = Buffer.alloc(words.length * 2);
    words.forEach((w, i) => out.writeUInt16BE(w, i * 2));
    return out;
}
/** the 68000 reader's steps in JavaScript: packed bytes -> 1,152 bytes in tile order */
function decode(buf, table) {
    const L = canon(table.lit), D = canon(table.dist);
    let pos = 0, bit = 0;
    const get = () => { const v = (buf[pos] >> (7 - bit)) & 1; if (++bit === 8) { bit = 0; pos++; } return v; };
    const bits = (k) => { let v = 0; while (k--) v = (v << 1) | get(); return v; };
    const sym = (C) => { let c = 0, first = 0, idx = 0; for (let l = 1; l <= MAXBITS; l++) { c = (c << 1) | get(); const cnt = C.counts[l]; if (c - first < cnt) return C.syms[idx + c - first]; idx += cnt; first = (first + cnt) << 1; } throw new Error('bad code'); };
    const out = Buffer.alloc(SIZE);
    let i = 0;
    while (i < SIZE) {
        const s = sym(L);
        if (s < 256) { out[MAP[i++]] = s; continue; }
        const lc = s - 256, len = LB[lc] + bits(LE[lc]);
        const dc = sym(D), d = DB[dc] + bits(DE[dc]);
        for (let k = 0; k < len; k++, i++) out[MAP[i]] = out[MAP[i - d]];
    }
    return out;
}
/** the table as 68000 data: counts per length 1-15 (a byte each, 16 with a pad) then the symbols (words), for both codes, and MAP */
function asm(table, eol = '\r\n') {
    const L = canon(table.lit), D = canon(table.dist);
    const rows = (a, per, f) => { const o = []; for (let i = 0; i < a.length; i += per) o.push(`\t${f}\t${a.slice(i, i + per).map((v) => '$' + v.toString(16).toUpperCase()).join(',')}`); return o; };
    return [';\tcolour photo packing tables (tools/photopack.js from mods/colourcards/photopack.json: written by the build)',
        'PzLitCnt', ...rows([0, ...L.counts.slice(1)], 16, 'dc.b'),
        'PzLitSym', ...rows(L.syms, 16, 'dc.w'),
        'PzDistCnt', ...rows([0, ...D.counts.slice(1)], 16, 'dc.b'),
        'PzDistSym', ...rows(D.syms, 16, 'dc.w'),
        'PzLenBase', ...rows(LB, 16, 'dc.w'), 'PzLenExtra', ...rows(LE, 16, 'dc.b'), '\teven',
        'PzDistBase', ...rows(DB, 16, 'dc.w'), 'PzDistExtra', ...rows(DE, 16, 'dc.b'), '\teven',
        'PzMap', ...rows([...MAP], 16, 'dc.w'), ''].join(eol);
}
/** the table the ROM carries (mods/colourcards/photopack.json) */
const TABLE_FILE = require('path').join(__dirname, '..', 'mods', 'colourcards', 'photopack.json');
const table = () => JSON.parse(require('fs').readFileSync(TABLE_FILE, 'utf8'));
/** a "CCLR" record (8 + 30 colours + $24 + 1,152 tile bytes) -> its "CCLZ" one (the same 40 bytes, "CCLZ", then the packed
 *  bits, an even length); checked by decoding it again */
function packRecord(rec, tab = table()) {
    if (rec.toString('latin1', 0, 4) !== 'CCLR' || rec.length !== 40 + SIZE) throw new Error('photopack: not a CCLR record');
    const tiles = rec.subarray(40, 40 + SIZE), bits = encode(tiles, tab);
    if (!decode(bits, tab).equals(tiles)) throw new Error('photopack: a photo does not decode back');
    const head = Buffer.from(rec.subarray(0, 40)); head.write('CCLZ', 0, 'latin1');
    return Buffer.concat([head, bits]);
}
/** modsrc/colour/photopack.inc: the tables for colourcards94.asm (CcInflate) */
function writeInc(modsrc) {
    const p = require('path'), fs = require('fs');
    fs.mkdirSync(p.join(modsrc, 'colour'), { recursive: true });
    fs.writeFileSync(p.join(modsrc, 'colour', 'photopack.inc'), asm(table()), 'latin1');
}
module.exports = { SIZE, MAP, train, encode, decode, asm, canon, table, packRecord, writeInc };
