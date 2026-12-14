#!/usr/bin/env node
// deluxeTitle.js: the deluxetitle mod's prebuild. Turns the NHL 94 Deluxe Edition title art of one era into the
// cartridge's title planes (src/front/title94.asm's layout, H32, 256 x 224):
//   - photo.png (256 x 224): the picture under the logos. Rows 0-22 go on the window plane (low priority), rows 23-27 on
//     plane B, under the credits (plane A), as the stock title has them.
//   - logo.png (256 x 224, RGBA): the logos and their shadows, alpha 255 = logo pixel. Plane B rows 0-22, high priority
//     (over the window): the line scroll slides it in, as the stock title slides its shield, NHLPA logo and title.
//     Photo with the logo on top = the finished title, pixel for pixel.
//   - title.json: { "split": N }: lines 0-N slide in from the left (the top logos), lines N+1-182 from the right;
//     optional "backdrop" [r,g,b] and "palettes" (4 lists of [r,g,b], the first with black and white): the palettes
//     worked out ahead when the greedy packing below finds none (an exact solver did the current era's).
// The art is in this mod's art/ folder (Abdul 2026-12-14: part of the mod), each era in 1993-94/ and current/;
// DELUXE_TITLE_DIR, or a deluxe-title/ folder in the repo folder or beside it, overrides it.
// The 4 palettes are shared by both planes: one palette per 8 x 8 tile of each plane. Line 1 holds black at 1 and white
// at 13, the credits' shadow and face (TitleScreen's SmallFont remap $0D10...). Colour 0 of line 0 is the backdrop:
// a photo pixel of that colour is left at 0 (the backdrop shows), a logo pixel of it gets its own slot (0 would show
// the photo through the logo).
// Writes Extracted/Deluxe/ (tiles packed for DecompressGraphics, the two name tables) and modsrc/deluxe/deluxedata94.asm.
'use strict';
const fs = require('fs');
const path = require('path');
const { readPng } = require('../scorebox92/png.js');
const { encode } = require('../../tools/eapack.js');
const ROOT = path.join(__dirname, '..', '..');
const MODSRC = path.join(ROOT, 'modsrc');
const OUTDIR = path.join(ROOT, 'Extracted', 'Deluxe');
const LEVELS = [0, 32, 65, 98, 139, 172, 205, 238];

function artDir() {
    const c = [process.env.DELUXE_TITLE_DIR, path.join(ROOT, 'deluxe-title'), path.join(ROOT, '..', 'deluxe-title'), path.join(__dirname, 'art')].filter(Boolean);
    const d = c.find((x) => fs.existsSync(path.join(x, 'current', 'photo.png')));
    if (!d) { console.error(`deluxetitle: the title art is not in ${c.join(' or ')} (set DELUXE_TITLE_DIR)`); process.exit(1); }
    return d;
}
// the era: DELUXE_ERA (1993-94 / current), else the league's (a current league built in with the expansion mod: current)
function era() {
    const e = (process.env.DELUXE_ERA || '').trim();
    if (e) { if (!['1993-94', 'current'].includes(e)) { console.error(`deluxetitle: DELUXE_ERA '${e}' is not 1993-94 or current`); process.exit(1); } return e; }
    const mods = (process.env.NHL94_MODS || '').split(',');
    const first = (process.env.LEAGUE_SET || '').split(';').map((x) => x.trim()).filter(Boolean)[0];
    if (!mods.includes('expansion') || !first) return '1993-94';
    try { return require('../../tools/mods.lib.js').leagueIsModern(first) ? 'current' : '1993-94'; } catch (e) { return '1993-94'; }
}

const lvl = (v) => { const i = LEVELS.indexOf(v); if (i < 0) throw new Error(`deluxetitle: ${v} is not a Genesis colour level`); return i; };
const key = (r, g, b) => (lvl(r) << 6) | (lvl(g) << 3) | lvl(b);          // 9-bit colour key
const cram = (k) => (((k >> 0) & 7) << 9) | (((k >> 3) & 7) << 5) | (((k >> 6) & 7) << 1);   // 0000 BBB0 GGG0 RRR0
const BLACK = 0, WHITE = key(238, 238, 238);
const DUP = 1 << 10;                                                   // the backdrop colour as a logo pixel (a slot of its own)

function build(dir) {
    const photo = readPng(fs.readFileSync(path.join(dir, 'photo.png'))), logo = readPng(fs.readFileSync(path.join(dir, 'logo.png')));
    const meta = JSON.parse(fs.readFileSync(path.join(dir, 'title.json'), 'utf8'));
    for (const p of [photo, logo]) if (p.width !== 256 || p.height !== 224) throw new Error('deluxetitle: the art must be 256 x 224');
    const P = new Int32Array(256 * 224), L = new Int32Array(256 * 224).fill(-1);
    for (let i = 0; i < P.length; i++) {
        P[i] = key(photo.rgba[i * 4], photo.rgba[i * 4 + 1], photo.rgba[i * 4 + 2]);
        if (logo.rgba[i * 4 + 3] >= 128) {
            if ((i >> 8) >= 184) throw new Error('deluxetitle: a logo pixel below line 183 (the credits\' rows)');
            L[i] = key(logo.rgba[i * 4], logo.rgba[i * 4 + 1], logo.rgba[i * 4 + 2]);
        }
    }
    const tileSet = (A, ty, tx) => { const s = new Set(); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = A[(ty * 8 + y) * 256 + tx * 8 + x]; if (v >= 0) s.add(v); } return s; };
    const ptiles = [], ltiles = [];
    for (let ty = 0; ty < 28; ty++) for (let tx = 0; tx < 32; tx++) {
        ptiles.push({ ty, tx, set: tileSet(P, ty, tx) });
        if (ty < 23) { const s = tileSet(L, ty, tx); if (s.size) ltiles.push({ ty, tx, set: s }); }
    }
    // palettes worked out ahead (title.json "backdrop" + "palettes": 4 lists of [r,g,b], the first with black and white),
    // with an exact solver, when the greedy packing below finds none
    if (meta.palettes) {
        const bd = key(...meta.backdrop);
        const bins = meta.palettes.map((l) => new Set(l.map((c) => (c === 'dup' ? DUP : key(...c)))));
        return { P, L, ptiles, ltiles, bd, bins, split: meta.split };
    }
    // the backdrop: the colour most tiles have, that leaves a packing
    const freq = new Map();
    for (const t of ptiles) for (const c of t.set) freq.set(c, (freq.get(c) || 0) + 1);
    let seed = 1;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    // (a colour no logo has first: a logo pixel of the backdrop colour costs a slot)
    const inLogo = new Set(ltiles.flatMap((t) => [...t.set]));
    for (const bd of [...freq.keys()].sort((a, b) => (inLogo.has(a) - inLogo.has(b)) || freq.get(b) - freq.get(a))) {
        const sets = [...ptiles.map((t) => [...t.set].filter((c) => c !== bd)), ...ltiles.map((t) => [...t.set].map((c) => (c === bd ? DUP : c)))]
            .map((s) => new Set(s));
        const uniq = [...new Map(sets.map((s) => [[...s].sort().join(','), s])).values()].sort((a, b) => b.size - a.size);
        if (process.env.DELUXE_DEBUG) console.log("bd", bd.toString(8), "max", uniq[0].size, "sets", uniq.length);
        if (uniq[0].size > 15) continue;
        for (let tries = 0; tries < 400; tries++) {
            const order = tries === 0 ? uniq : [...uniq].sort((a, b) => b.size - a.size + (rnd() - 0.5) * 8);
            const bins = [];
            let ok = true;
            for (const s of order) {
                let best = -1, cost = 99;
                bins.forEach((b, j) => { let n = b.size; for (const c of s) if (!b.has(c)) n++; if (n <= 15 && n - b.size < cost) { cost = n - b.size; best = j; } });
                if (best >= 0) for (const c of s) bins[best].add(c);
                else if (bins.length < 4) bins.push(new Set(s));
                else { ok = false; break; }
            }
            // line 1 needs black and white too (the credits): a bin with room for them goes first
            const j = ok ? bins.findIndex((b) => b.size + (b.has(BLACK) ? 0 : 1) + (b.has(WHITE) ? 0 : 1) <= 15) : -1;
            if (j >= 0) { bins[j].add(BLACK); bins[j].add(WHITE); bins.unshift(...bins.splice(j, 1)); return { P, L, ptiles, ltiles, bd, bins, split: meta.split }; }
        }
    }
    throw new Error('deluxetitle: the art does not fit 4 palettes of 15 colours');
}

// a logo pixel of the backdrop colour over a photo pixel of it: left out of the logo (0: the backdrop shows, the same
// colour, and the pixel needs no slot of its own). The art's photo has the backdrop colour under such pixels.
function holes(r) {
    let n = 0;
    for (let i = 0; i < r.L.length; i++) if (r.L[i] === r.bd && r.P[i] === r.bd) { r.L[i] = -1; n++; }
    for (const t of r.ltiles) {
        t.set = new Set();
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = r.L[(t.ty * 8 + y) * 256 + t.tx * 8 + x]; if (v >= 0) t.set.add(v); }
    }
    r.ltiles = r.ltiles.filter((t) => t.set.size);
    return n;
}

// the credits this ROM rolls under the title (tools/credits.js: EA's copyright page first, then ours, the mods' makers,
// EA's own pages, the disc's for Sega CD mods) as the cartridge's Credits / CreditsPages Strings: deluxe/deluxecredits94.asm
function credits(e) {
    const C = require('../../tools/credits.js');
    const picks = (process.env.NHL94_MODS || '').split(',').filter(Boolean);
    const pages = C.compute(C.load(), picks, { modern: e === 'current' }).map((p) => p.lines.filter((l) => l !== ''));
    const str = (l) => {
        const t = l.replace(/\u00a9/g, '$');                        // (the small font's (c) is '$', as EA's page has it)
        if (t.length > 32) throw new Error(`deluxetitle: the credits line '${l}' is over 32 characters`);
        if (!/^[ -~]*$/.test(t)) throw new Error(`deluxetitle: the credits line '${l}' has a character the font lacks`);
        return `\tString\t'${t.replace(/'/g, "''")}'`;
    };
    const page = (p) => [...p.map(str), '\tString\tCC_PageEnd', ''];
    const asm = [';\tmods/deluxetitle: the credits under the title (written by deluxeTitle.js from tools/credits.js and mods/credits.json)',
        'DeluxeCredits\t\t\t\t\t\t;the first page (EA\'s copyright), then DeluxeCreditsPages', ...page(pages[0]),
        'DeluxeCreditsPages\t\t\t\t\t;the rest, ended as CreditsPages is', ...pages.slice(1).flatMap(page),
        '\tdc.w\t2', '\tString\tCC_PageEnd', '', '\tString\tCC_PageEnd', '\teven', ''];
    fs.mkdirSync(path.join(MODSRC, 'deluxe'), { recursive: true });
    fs.writeFileSync(path.join(MODSRC, 'deluxe', 'deluxecredits94.asm'), asm.join('\r\n'), 'latin1');
    console.log(`deluxetitle: ${pages.length} credits pages`);
}

function main() {
    const dir = artDir(), e = era();
    credits(e);
    const r = build(path.join(dir, e));
    const nHoles = holes(r);
    while (r.bins.length < 4) r.bins.push(new Set());
    // lines: the credits' bin is line 1 (black at 1, white at 13), the rest in order
    const lines = [r.bins[1], r.bins[0], r.bins[2], r.bins[3]];
    const slots = lines.map((b, ln) => {
        const s = new Array(16).fill(null); s[0] = r.bd;
        const rest = [...b].filter((c) => !(ln === 1 && (c === BLACK || c === WHITE))).sort((a, c) => a - c);
        if (ln === 1) { s[1] = BLACK; s[13] = WHITE; }
        for (const c of rest) s[s.indexOf(null, 1)] = c;
        return s;
    });
    const pal = slots.flatMap((s) => s.map((c) => (c === null ? 0 : cram(c === DUP ? r.bd : c))));
    const fit = (set, isLogo) => {
        for (let ln = 0; ln < 4; ln++) {
            let ok = true;
            for (const c of set) { const k = isLogo && c === r.bd ? DUP : c; if (!isLogo && c === r.bd) continue; if (!slots[ln].includes(k)) { ok = false; break; } }
            if (ok) return ln;
        }
        throw new Error('deluxetitle: a tile fits no palette');
    };
    // tiles (deduplicated): tile 0 stays blank (the planes' empty cells)
    const tiles = [Buffer.alloc(32)], index = new Map([[Buffer.alloc(32).toString('hex'), 0]]);
    const cell = (A, ty, tx, ln, isLogo) => {
        const b = Buffer.alloc(32);
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
            const v = A[(ty * 8 + y) * 256 + tx * 8 + x];
            const i = v < 0 ? 0 : !isLogo && v === r.bd ? 0 : slots[ln].indexOf(isLogo && v === r.bd ? DUP : v);
            b[y * 4 + (x >> 1)] |= x & 1 ? i : i << 4;
        }
        const h = b.toString('hex');
        if (!index.has(h)) { index.set(h, tiles.length); tiles.push(b); }
        return index.get(h);
    };
    const win = Buffer.alloc(23 * 32 * 2), planeB = Buffer.alloc(28 * 32 * 2);
    for (const t of r.ptiles) {
        const ln = fit(t.set, false), w = (ln << 13) | cell(r.P, t.ty, t.tx, ln, false);
        if (t.ty < 23) win.writeUInt16BE(w, (t.ty * 32 + t.tx) * 2); else planeB.writeUInt16BE(w, (t.ty * 32 + t.tx) * 2);
    }
    for (const t of r.ltiles) {
        const ln = fit(t.set, true);
        planeB.writeUInt16BE(0x8000 | (ln << 13) | cell(r.L, t.ty, t.tx, ln, true), (t.ty * 32 + t.tx) * 2);
    }
    // VRAM: tiles from 0 up to plane B's map at $A000 (1280), the small font (94) after them
    if (tiles.length + 94 > 1280) throw new Error(`deluxetitle: ${tiles.length} tiles + the font do not fit below $A000`);
    fs.mkdirSync(OUTDIR, { recursive: true });
    const h = Buffer.alloc(2); h.writeUInt16BE(tiles.length | 0x8000);
    const packed = Buffer.concat([h, encode(Buffer.concat(tiles))]);
    fs.writeFileSync(path.join(OUTDIR, 'tiles.bin'), packed);
    // the name tables packed too, unpacked by the same DecompressGraphics straight into VRAM: the window's rows 0-22
    // are one run at $F000 (32 cells, 64 bytes a row), plane B's rows 0-27 one run at $A000 when written whole (128
    // cells, 256 bytes a row; cells 32-127 blank, tile 0)
    // (a table EA's packing does not shrink is kept as it is, the tile count word without bit 15: DecompressGraphics
    // DMAs it from the ROM. The window's photo cells, nearly all different, are such a table)
    const pack = (b) => {
        const hh = Buffer.alloc(2), p = encode(b);
        if (p.length < b.length) { hh.writeUInt16BE((b.length / 32) | 0x8000); return Buffer.concat([hh, p]); }
        hh.writeUInt16BE(b.length / 32); return Buffer.concat([hh, b]);
    };
    const planeBRows = Buffer.alloc(28 * 256);
    for (let y = 0; y < 28; y++) planeB.copy(planeBRows, y * 256, y * 64, y * 64 + 64);
    const winPacked = pack(win), planeBPacked = pack(planeBRows);
    fs.writeFileSync(path.join(OUTDIR, 'window.bin'), winPacked);
    fs.writeFileSync(path.join(OUTDIR, 'planeb.bin'), planeBPacked);
    const hex = (v) => '$' + v.toString(16).toUpperCase().padStart(3, '0');
    const asm = [`;\tmods/deluxetitle: the ${e} Deluxe Edition title (written by deluxeTitle.js from ${path.basename(dir)}/${e})`,
        `DeluxeSplit\tequ\t${r.split}\t\t\t\t;lines 0-${r.split} slide in from the left, the rest from the right`,
        `DeluxeTileCount\tequ\t${tiles.length}`,
        'DeluxePalette\t\t\t\t\t\t\t;the 4 palette lines'];
    for (let l = 0; l < 4; l++) asm.push(`\tdc.w\t${pal.slice(l * 16, l * 16 + 16).map(hex).join(',')}`);
    // the small font's colours for the credits sprites, a byte (2 pixels) at a time: 1 (face) -> 13 (white), 2 (shadow) -> 1
    // (black), 3 -> 0, as the remap the picture loads the font with ($0D104567,$89ABCDEF)
    const nib = [0, 13, 1, 0, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
    asm.push('DxNibbles\t\t\t\t\t\t\t;the small font\'s bytes for the credits sprites (DxRender)');
    for (let r = 0; r < 16; r++) asm.push('\tdc.b\t' + Array.from({ length: 16 }, (_, c) => hex((nib[r] << 4) | nib[c]).replace('$0', '$')).join(','));
    asm.push('DeluxeTiles\t\t\t\t\t\t\t;tiles, packed (DecompressGraphics)', '\tincbin\t..\\Extracted\\Deluxe\\tiles.bin', '\teven',
        `\tif\t((*+${winPacked.length})>>17)<>(*>>17)\t;a DMA from the ROM cannot cross a 128 KB block`, '\tcnop\t0,$20000', '\tendif',
        `DeluxeWindowMap\t\t\t\t\t\t;the window: rows 0-22 (at $F000, 64 bytes a row), for DecompressGraphics (${winPacked.length < win.length + 2 ? 'packed' : 'as it is: packing does not shrink it'})`, '\tincbin\t..\\Extracted\\Deluxe\\window.bin', '\teven',
        'DeluxePlaneBMap\t\t\t\t\t\t;plane B rows 0-27 whole (at $A000, 256 bytes a row): the logos (rows 0-22, high priority), the photo (rows 23-27), packed', '\tincbin\t..\\Extracted\\Deluxe\\planeb.bin', '\teven', '');
    fs.mkdirSync(path.join(MODSRC, 'deluxe'), { recursive: true });
    // the switches deluxe94.asm's ifs test, in their own file included before it (SNASM68k needs an if's value in pass 1)
    fs.writeFileSync(path.join(MODSRC, 'deluxe', 'deluxeequ94.asm'), [`;\tmods/deluxetitle: the ${e} title's switches (written by deluxeTitle.js)`,
        `DeluxeStrip\tequ\t${e === '1993-94' ? 1 : 0}\t\t\t\t;1: the credits come up on a strip the VDP's shadow darkens, drawn as sprites (Abdul: the 1993-94 photo)`, ''].join('\r\n'), 'latin1');
    fs.writeFileSync(path.join(MODSRC, 'deluxe', 'deluxedata94.asm'), asm.join('\r\n'), 'latin1');
    console.log(`deluxetitle: ${e}, ${tiles.length} tiles (${packed.length} bytes packed; maps ${winPacked.length + planeBPacked.length} bytes packed, ${win.length + planeB.length} raw), backdrop ${hex(cram(r.bd))}${nHoles ? ` (${nHoles} logo pixels show it)` : ''}, split ${r.split}`);
    return { r, slots, pal, tiles, win, planeB, era: e };
}
if (require.main === module) main();
module.exports = { main, credits };
