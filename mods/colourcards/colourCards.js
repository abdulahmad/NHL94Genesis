#!/usr/bin/env node
// colourCards.js: the colourcards mod's prebuild. The cartridge's 144 grey player photos in colour, from the faces in
// EA-NHL-Tools NHL94-colored-faces (faces/CardNNN_Name.png: 48 x 48, the game's own grey picture pixel for pixel with
// colour added; CardNNN is the picture's order in the ROM, the label CardNNN in src/graphics94.asm).
// Each face becomes 15 Genesis colours (3 bits a component) and 36 tiles of 4 bit pixels 1-15, in the order the
// cartridge's portraits have them (6 x 6 tiles, across then down: PicturePalette's map). The colours are found by
// k-means in RGB, each snapped to the Genesis grid, then every pixel takes its nearest.
// Faces folder: COLORED_FACES_DIR, else ../EA-NHL-Tools/NHL94-colored-faces or ../../EA-NHL-Tools/NHL94-colored-faces
// from the repo. Writes Extracted/ColourCards/ and modsrc/colour/colourcardsdata94.asm (data, includeHigh) and
// modsrc/colour/colourcardstable94.asm (which picture is which, below 2 MB).
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const ROOT = path.join(__dirname, '..', '..');
const MODSRC = path.join(ROOT, 'modsrc');
const OUTDIR = path.join(ROOT, 'Extracted', 'ColourCards');
const tries = [process.env.COLORED_FACES_DIR, path.join(ROOT, '..', 'EA-NHL-Tools', 'NHL94-colored-faces'),
    path.join(ROOT, '..', '..', 'EA-NHL-Tools', 'NHL94-colored-faces')].filter(Boolean);
const league = (process.env.NHL94_MODS || '').split(',').includes('expansion');
// the packing tables CcInflate reads (tools/photopack.js): every colour photo is a packed "CCLZ" record
const photopack = require('../../tools/photopack');
photopack.writeInc(MODSRC);
if (league) {   // a league: its own photos come in colour from romleague --photos cart (mods/expansion getLeague.js), not these
    fs.mkdirSync(path.join(MODSRC, 'colour'), { recursive: true });
    fs.writeFileSync(path.join(MODSRC, 'colour', 'colourcardsdata94.asm'), ';\tmods/colourcards: none (a league: its photos are in colour in league_photos.asm)\n', 'latin1');
    fs.writeFileSync(path.join(MODSRC, 'colour', 'colourcardstable94.asm'), 'CcTable\n\tdc.l\t0\n', 'latin1');
    console.log('colourcards: the league\'s photos in colour (romleague --photos cart); the cartridge\'s faces are not used');
    process.exit(0);
}
const dir = tries.find((d) => fs.existsSync(path.join(d, 'faces')));
if (!dir) { console.error(`colourcards: the NHL94-colored-faces folder (EA-NHL-Tools) is not at ${tries.join(' or ')}; set COLORED_FACES_DIR`); process.exit(1); }

// a non-interlaced 8 bit RGB / RGBA PNG -> {w, h, px: [r, g, b] a pixel}
function readPng(file) {
    const b = fs.readFileSync(file);
    let p = 8, w, h, bd, ct, il;
    const idat = [];
    while (p < b.length) {
        const len = b.readUInt32BE(p), type = b.toString('latin1', p + 4, p + 8), d = b.subarray(p + 8, p + 8 + len);
        if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); bd = d[8]; ct = d[9]; il = d[12]; }
        else if (type === 'IDAT') idat.push(d);
        p += 12 + len;
    }
    if (bd !== 8 || (ct !== 2 && ct !== 6) || il) throw new Error(`${file}: not an 8 bit RGB PNG`);
    const bpp = ct === 6 ? 4 : 3, raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp, out = Buffer.alloc(h * stride);
    for (let y = 0; y < h; y++) {
        const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
        for (let x = 0; x < stride; x++) {
            const a = x >= bpp ? out[y * stride + x - bpp] : 0, up = y ? out[(y - 1) * stride + x] : 0, c = x >= bpp && y ? out[(y - 1) * stride + x - bpp] : 0;
            let v = src[x];
            if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
            else if (f === 4) { const pp = a + up - c, pa = Math.abs(pp - a), pb = Math.abs(pp - up), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
            out[y * stride + x] = v & 255;
        }
    }
    const px = [];
    for (let i = 0; i < w * h; i++) px.push([out[i * bpp], out[i * bpp + 1], out[i * bpp + 2]]);
    return { w, h, px };
}

const level = (v) => Math.max(0, Math.min(7, Math.round(v / 255 * 7)));
const rgb = (l) => l * 255 / 7;
const d2 = (a, b) => (a[0] - b[0]) ** 2 * 0.30 + (a[1] - b[1]) ** 2 * 0.59 + (a[2] - b[2]) ** 2 * 0.11;
// 15 colours on the Genesis grid for the pixels px
function palette(px) {
    let cs = [];                                                // start: the pixels sorted by brightness, 15 even steps
    const s = px.slice().sort((a, b) => (a[0] * 3 + a[1] * 6 + a[2]) - (b[0] * 3 + b[1] * 6 + b[2]));
    for (let k = 0; k < 15; k++) cs.push(s[Math.floor((k + 0.5) * s.length / 15)].slice());
    for (let it = 0; it < 30; it++) {
        const sum = cs.map(() => [0, 0, 0, 0]);
        for (const p of px) { let bi = 0, bd = Infinity; cs.forEach((c, i) => { const d = d2(p, c); if (d < bd) { bd = d; bi = i; } }); const t = sum[bi]; t[0] += p[0]; t[1] += p[1]; t[2] += p[2]; t[3]++; }
        cs = cs.map((c, i) => sum[i][3] ? [sum[i][0] / sum[i][3], sum[i][1] / sum[i][3], sum[i][2] / sum[i][3]] : c);
    }
    const seen = new Set(), out = [];
    for (const c of cs) { const g = c.map(level), k = g.join(); if (!seen.has(k)) { seen.add(k); out.push(g); } }
    while (out.length < 15) out.push(out[out.length - 1]);
    return out;
}

const faces = fs.readdirSync(path.join(dir, 'faces')).filter((f) => /^Card\d{3}_.*\.png$/.test(f)).sort();
fs.mkdirSync(OUTDIR, { recursive: true });
fs.mkdirSync(path.join(MODSRC, 'colour'), { recursive: true });
// one set of photos: each card with a colour face is that face in place of its grey picture (the label CardNNN, its
// incbin in the build's graphics94.asm, now Extracted/ColourCards/CardNNN.bin: "CCLR", a 0 long, 15 colours, $24 and the 36
// tiles, what CcUnpack finds by its "CCLR"); the cards without one stay grey
const gfx = path.join(MODSRC, 'graphics94.asm');
let asm = fs.readFileSync(gfx, 'latin1');
let made = 0;
for (const f of faces) {
    const card = f.slice(0, 7), { w, h, px } = readPng(path.join(dir, 'faces', f));
    if (w !== 48 || h !== 48) throw new Error(`colourcards: ${f} is ${w} x ${h}, not 48 x 48`);
    const pal = palette(px), cols = pal.map((g) => g.map(rgb));
    const idx = px.map((p) => { let bi = 0, bd = Infinity; cols.forEach((c, i) => { const d = d2(p, c); if (d < bd) { bd = d; bi = i; } }); return bi + 1; });
    const out = Buffer.alloc(8 + 30 + 2 + 36 * 32);
    out.write('CCLR', 0, 'latin1');
    pal.forEach((g, i) => out.writeUInt16BE((g[2] << 9) | (g[1] << 5) | (g[0] << 1), 8 + 2 * i));
    out.writeUInt16BE(0x24, 8 + 30);
    for (let t = 0; t < 36; t++) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x += 2) {
        const sx = (t % 6) * 8 + x, sy = Math.floor(t / 6) * 8 + y;
        out[8 + 32 + t * 32 + y * 4 + x / 2] = (idx[sy * 48 + sx] << 4) | idx[sy * 48 + sx + 1];
    }
    fs.writeFileSync(path.join(OUTDIR, `${card}.bin`), photopack.packRecord(out));   // (packed: "CCLZ")
    const re = new RegExp(`(^${card}\\b[^\\n]*\\n(?:[ \\t]*;[^\\n]*\\n)*[ \\t]+incbin[ \\t]+)[^\\s;]+`, 'm');
    if (!re.test(asm)) throw new Error(`colourcards: no incbin after ${card} in modsrc/graphics94.asm`);
    asm = asm.replace(re, `$1..\\Extracted\\ColourCards\\${card}.bin`);
    made++;
}
fs.writeFileSync(gfx, asm, 'latin1');
fs.writeFileSync(path.join(MODSRC, 'colour', 'colourcardsdata94.asm'), ';\tmods/colourcards: none here (the colour photos are in place of the grey ones)\n', 'latin1');
fs.writeFileSync(path.join(MODSRC, 'colour', 'colourcardstable94.asm'), 'CcTable\n\tdc.l\t0\n', 'latin1');
console.log(`colourcards: ${made} colour photos in place of the grey ones, from ${dir}`);
