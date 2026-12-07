#!/usr/bin/env node
// extractBlock95.js: the shotblock mod's pictures (mods/shotblock; npm run build -- --mods shotblock).
//   NHL 95 Genesis's shot block (frames95.asm SPAblock) uses 24 frames the 94 cartridge does not have (95's SPFblock,
//   674-697: 8 directions x down, lower, held). This reads them from your own NHL 95 Genesis cartridge (NHL95_ROM, or
//   the 2 MB NHL 95 ROM in the repo's root under any name: tools/roms.js) and writes Extracted/NHL94/Block95/block95.asm:
//     BlockFrames  a frame table in 94's format (frame 0 empty, then the 24 as 1-24), each sprite entry turned from 95's
//                  layout (y, size + tile bits 11-14, flags + tile bits 0-10, x) into 94's (x, y, tile, attributes);
//                  tile words count from BlockTiles (BlockTileFix in addframe2)
//     BlockTiles   the tiles they use (block95tiles.asm, laid high by blocktiles.asm)
//     BlockHot     95's hot spot byte pairs of the 24 (GetHot: where the stick is)
//   95's sprite header is found from its addframe2 ('movea.l #Sprites,a2 / adda.l 4(a2),a2'), its HotList from GetHot
//   ('movea.l #HotList,a1 / move.w 6(a0),d0 / add.w d0,d0'). The cartridge is required: without it the build stops.
//   Nothing from the ROM is committed: Extracted/ is not in git.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'Extracted', 'NHL94', 'Block95');
const SPFblock95 = 674, N = 24;

const be16 = (b, i) => (b[i] << 8) | b[i + 1];
const be32 = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;

function candidates() {
    const out = [];
    if (process.env.NHL95_ROM) out.push(process.env.NHL95_ROM);
    try { const p = require(path.join(ROOT, 'tools', 'roms')).romPath('nhl95'); if (p) out.push(p); } catch (e) { /* none */ }
    out.push(path.join(ROOT, '..', 'NHL95Genesis', 'lst', 'nhl95.bin'));
    return out.filter((p) => p && fs.existsSync(p));
}

// -> { sprites, table, hot } (ROM offsets) or null
function find(rom) {
    let sprites = -1, hot = -1;
    for (let i = 0x200; i + 12 < rom.length && i < 0x100000; i += 2) {
        if (sprites < 0 && be16(rom, i) === 0x247C && be16(rom, i + 6) === 0xD5EA && be16(rom, i + 8) === 4) {
            const s = be32(rom, i + 2);
            if (s + 8 < rom.length && s + be32(rom, s + 4) + 2 < rom.length) sprites = s;
        }
        if (hot < 0 && be16(rom, i) === 0x227C && be16(rom, i + 6) === 0x3028 && be16(rom, i + 8) === 6 && be16(rom, i + 10) === 0xD040) {
            hot = be32(rom, i + 2);
        }
    }
    if (sprites < 0 || hot < 0) return null;
    const table = sprites + be32(rom, sprites + 4);
    if (be16(rom, table) < (SPFblock95 + N + 1) * 2) return null;
    return { sprites, table, hot };
}

function main() {
    fs.mkdirSync(OUT, { recursive: true });
    const file = path.join(OUT, 'block95.asm');
    let rom = null, from = null, at = null;
    for (const c of candidates()) {
        try { const b = fs.readFileSync(c); const f = find(b); if (f) { rom = b; from = c; at = f; break; } } catch (e) { /* next */ }
    }
    if (!rom) {
        fs.rmSync(file, { force: true });
        console.error('shotblock: the shot block mod needs your NHL 95 Genesis cartridge (set NHL95_ROM to its file, or put the 2 MB ROM in this folder under any name)');
        process.exit(1);
    }
    const frames = [];
    const runs = new Map();                            // 95 tile -> the most tiles read from it
    for (let k = 0; k < N; k++) {
        const fr = SPFblock95 + k;
        const a = at.table + be16(rom, at.table + fr * 2), b = at.table + be16(rom, at.table + fr * 2 + 2);
        if (b < a || (b - a) % 8 || b - a > 8 * 12) throw new Error(`shotblock: NHL 95 frame ${fr} does not read as a frame`);
        const ents = [];
        for (let e = a; e < b; e += 8) {
            const y = be16(rom, e), b2 = rom[e + 2], w2 = be16(rom, e + 4), x = be16(rom, e + 6);
            const size = b2 & 0xF, tiles = ((size >> 2) + 1) * ((size & 3) + 1);
            const tile = ((b2 >> 4) << 11) | (w2 & 0x7FF);
            runs.set(tile, Math.max(runs.get(tile) || 0, tiles));
            ents.push({ x, y, tile, attr: ((w2 >> 8) & 0xF8) << 8 | size });
        }
        frames.push(ents);
    }
    // copy each run of tiles once (runs that overlap are joined), in 95's order
    const sorted = [...runs.entries()].sort((p, q) => p[0] - q[0]);
    const place = new Map(), chunks = [];
    let next = 0, curFrom = -1, curEnd = -1, curAt = 0;
    const tileAt = (t) => at.sprites + 0xA + t * 32;
    for (const [t, n] of sorted) {
        if (t >= curFrom && t + n <= curEnd) { place.set(t, curAt + (t - curFrom)); continue; }
        if (t < curEnd) {
            const add = t + n - curEnd;
            chunks.push(rom.subarray(tileAt(curEnd), tileAt(curEnd + add)));
            place.set(t, curAt + (t - curFrom)); next += add; curEnd += add; continue;
        }
        chunks.push(rom.subarray(tileAt(t), tileAt(t + n)));
        place.set(t, next); curFrom = t; curEnd = t + n; curAt = next; next += n;
    }
    const tiles = Buffer.concat(chunks);
    const h = (v) => '$' + (v & 0xFFFF).toString(16).toUpperCase();
    const L = [';block95.asm: written by mods/shotblock/extractBlock95.js from your NHL 95 Genesis cartridge. Not in git.'];
    L.push(`;from ${path.basename(from)}: NHL 95 frames ${SPFblock95}-${SPFblock95 + N - 1}, ${next} tiles`);
    L.push('BlockFrames\t\t\t\t\t\t;frame 0 empty, NHL 95\'s SPFblock..+23 as 1-24 (94\'s format; tile words from BlockTiles)');
    let off = (N + 2) * 2;
    const offs = [off];
    for (const ents of frames) { offs.push(off); off += ents.length * 8; }
    offs.push(off);
    for (let i = 0; i < offs.length; i += 12) L.push('\tdc.w\t' + offs.slice(i, i + 12).map(h).join(','));
    frames.forEach((ents, k) => {
        L.push(`;frame ${SPFblock95 + k} (95's)`);
        for (const e of ents) L.push(`\tdc.w\t${h(e.x)},${h(e.y)},${h(place.get(e.tile))},${h(e.attr)}`);
    });
    L.push('BlockFramesEnd');
    L.push('BlockHot\t\t\t\t\t\t;NHL 95\'s hot spot (x, y bytes) of each');
    const hb = [];
    for (let k = 0; k < N; k++) hb.push(rom[at.hot + (SPFblock95 + k) * 2], rom[at.hot + (SPFblock95 + k) * 2 + 1]);
    for (let i = 0; i < hb.length; i += 16) L.push('\tdc.b\t' + hb.slice(i, i + 16).map((v) => '$' + v.toString(16).toUpperCase()).join(','));
    L.push('\teven');
    fs.writeFileSync(file, L.join('\r\n') + '\r\n', 'latin1');
    // the tiles: data only, laid with the mods' includeHigh data (blocktiles.asm), so they never crowd the code below 2 MB
    if (tiles.length > 0x4000) throw new Error('shotblock: more than 16 KB of tiles');
    const T = [';block95tiles.asm: written by mods/shotblock/extractBlock95.js from your NHL 95 Genesis cartridge. Not in git.'];
    for (let i = 0; i < tiles.length; i += 32) T.push('\tdc.l\t' + [0, 1, 2, 3, 4, 5, 6, 7].map((j) => '$' + tiles.readUInt32BE(i + j * 4).toString(16).toUpperCase().padStart(8, '0')).join(','));
    fs.writeFileSync(path.join(OUT, 'block95tiles.asm'), T.join('\r\n') + '\r\n', 'latin1');
    console.log(`shotblock: ${N} NHL 95 block frames, ${next} tiles, from ${path.basename(from)}`);
}
if (require.main === module) main();
module.exports = { find };
