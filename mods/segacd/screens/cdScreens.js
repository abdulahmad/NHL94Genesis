#!/usr/bin/env node
// cdScreens.js: the segacd-screens mod's prebuild. Takes the Sega CD's opening pages out of the user's own disc files:
//   - the High Score Productions page: STARTER.BIN $A942 (4896 bytes), a .map.jim (palette offset, map offset, tile word
//     with bit 15 = packed, tiles, the 64 colours, then width, height and the name table)
//   - the title page: STARTER.BIN $5BD8 (18030 bytes, TitleCredits), a .map.jim; its credits text, STARTER.BIN $1AF0E
//     (the first page) and $1AF36 (the list) up to $1B400: Strings (a length word counting itself, the text), a page ends
//     at one whose text starts with $FF; the font, BootFont (STARTER.BIN $A246, a .map.jim whose 32 x 4 map is the tile
//     for each character code)
//   - the license page over the goalie: GRAPH2.BIN $DD800 (23496 bytes): $0808, the tile count, the tiles, 128 bytes of
//     colours, width, height, the name table
// (NHL94Genesis-C-Port native/segacd_pics.c reads them the same way.) Writes Extracted/SegaCD/Screens/ and
// modsrc/cdmods/screensdata94.asm: per page its colours, its tiles (packed for DecompressGraphics) and its name table.
const fs = require('fs');
const path = require('path');
const unpack = require('../ealogo/unpack.js');
const ROOT = path.join(__dirname, '..', '..', '..');
const MODSRC = path.join(ROOT, 'modsrc');
const DISC = process.env.SEGACD_DIR || path.join(ROOT, 'cdbin');
const OUTDIR = path.join(ROOT, 'Extracted', 'SegaCD', 'Screens');

const need = ['STARTER.BIN', 'GRAPH2.BIN'].filter((f) => !fs.existsSync(path.join(DISC, f)));
if (need.length) { console.error(`segacd-screens: ${need.join(', ')} not in ${DISC} (copy them from your NHL '94 Sega CD disc, or set SEGACD_DIR)`); process.exit(1); }
const st = fs.readFileSync(path.join(DISC, 'STARTER.BIN'));
const g2 = fs.readFileSync(path.join(DISC, 'GRAPH2.BIN'));

function jim(buf, at, len) {
    const d = buf.subarray(at, at + len);
    const pal = d.readUInt32BE(0), map = d.readUInt32BE(4), tw = d.readUInt16BE(8), n = tw & 0x7FFF;
    const tiles = tw & 0x8000 ? unpack(d, 10, n * 32) : Buffer.from(d.subarray(10, 10 + n * 32));
    const w = d.readUInt16BE(map), h = d.readUInt16BE(map + 2);
    return { n, tiles, pal: d.subarray(pal, pal + 128), w, h, names: d.subarray(map + 4, map + 4 + w * h * 2) };
}
function stored(buf, at, len) {
    const d = buf.subarray(at, at + len);
    if (d.readUInt16BE(0) !== 0x0808) throw new Error('segacd-screens: the license page is not where it should be in GRAPH2.BIN');
    const n = d.readUInt16BE(2), c = 4 + n * 32, m = c + 128, w = d.readUInt16BE(m), h = d.readUInt16BE(m + 2);
    return { n, tiles: Buffer.from(d.subarray(4, c)), pal: d.subarray(c, m), w, h, names: d.subarray(m + 4, m + 4 + w * h * 2) };
}
const pages = { Hsp: jim(st, 0xA942, 4896), Title: jim(st, 0x5BD8, 18030), License: stored(g2, 0xDD800, 23496) };
// with mods/deluxetitle the disc's High Score Productions and title pages are not built (screens94.asm IF DELUXETITLE):
// only the license page's data goes in
const DELUXE = (process.env.NHL94_MODS || '').split(',').includes('deluxetitle');
if (DELUXE) { delete pages.Hsp; delete pages.Title; }
const font = jim(st, 0xA246, 0xA942 - 0xA246);
if (font.w !== 32 || font.h !== 4) throw new Error('segacd-screens: BootFont is not the 32 x 4 map it should be');
for (const [k, p] of Object.entries(pages)) if (p.w !== 40 || p.h !== 28) throw new Error(`segacd-screens: ${k} is ${p.w} x ${p.h}, not 40 x 28`);
const text = st.subarray(0x1AF0E, 0x1B400);

fs.mkdirSync(OUTDIR, { recursive: true });
const hex = (v, n = 4) => '$' + v.toString(16).toUpperCase().padStart(n, '0');
// tiles as DecompressGraphics takes them: the count with bit 15 set, then EA's tile bytecode (tools/eapack.js: the
// cartridge's own unpacker, 43 KB -> 25 KB)
const { encode } = require('../../../tools/eapack.js');
const packTiles = (n, tiles) => { const h = Buffer.alloc(2); h.writeUInt16BE(n | 0x8000); return Buffer.concat([h, encode(tiles)]); };
const words = (b) => { const o = []; for (let i = 0; i < b.length; i += 2) o.push(hex(b.readUInt16BE(i), 3)); return o; };
const asm = [';\tmods/segacd/screens: the Sega CD\'s opening pages (written by cdScreens.js from STARTER.BIN and GRAPH2.BIN)'];
const inc = (label, file, buf, note) => { fs.writeFileSync(path.join(OUTDIR, file), buf); asm.push(`${label}\t\t\t\t\t\t\t;${note}`, `\tincbin\t..\\Extracted\\SegaCD\\Screens\\${file}`, '\teven'); };
for (const [k, p] of Object.entries(pages)) {
    asm.push(`CdPage${k}\t\t\t\t\t\t\t;tiles, tile words, name table, colours`, `\tdc.l\tCdPage${k}Tiles`, `\tdc.w\t${p.n * 16}`, `\tdc.l\tCdPage${k}Names`);
    const c = words(p.pal);
    for (let l = 0; l < 4; l++) asm.push(`\tdc.w\t${c.slice(l * 16, l * 16 + 16).join(',')}`);
    inc(`CdPage${k}Tiles`, `${k.toLowerCase()}_tiles.bin`, packTiles(p.n, p.tiles), `${p.n} tiles, packed`);
    inc(`CdPage${k}Names`, `${k.toLowerCase()}_names.bin`, Buffer.from(p.names), '40 x 28 name table');
}
if (!DELUXE) {
    asm.push(`CdTitleTiles\tequ\t${pages.Title.n}`);
    inc('CdFontTiles', 'font_tiles.bin', packTiles(font.n, font.tiles), `BootFont: ${font.n} tiles, packed`);
    asm.push(`CdFontTileWords\tequ\t${font.n * 16}`);
    inc('CdFontMap', 'font_map.bin', Buffer.from(font.names), 'BootFont: the tile of each character code 0-127');
    inc('CdCreditsText', 'credits.bin', Buffer.from(text), 'the credits: the first page, then the list ($1AF36)');
    asm.push('CdCreditsList\tequ\tCdCreditsText+$28', 'CdCreditsTextEnd\tequ\tCdCreditsText+' + text.length, '');
} else asm.push('');
fs.mkdirSync(path.join(MODSRC, 'cdmods'), { recursive: true });
fs.writeFileSync(path.join(MODSRC, 'cdmods', 'screensdata94.asm'), asm.join('\n'), 'latin1');
console.log(DELUXE ? `segacd-screens: license ${pages.License.n} tiles (with deluxetitle: no HSP or title page)` : `segacd-screens: HSP ${pages.Hsp.n}, title ${pages.Title.n}, license ${pages.License.n} tiles, font ${font.n}`);
