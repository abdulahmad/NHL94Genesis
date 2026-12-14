// pcsfaceoff prebuild: checks the face-off close-up's data (the tiles as logical colours in pcsfolog.bin, each jersey's
// table in pcsfojt.bin, Abdul's map 2026-12-13) that mods/pcsprites/tools/fo7.py made with the rest of the PC
// sprite data (output/pcs/, copied there by the pcsprites prebuild) and makes the two small tables fo94.asm walks:
//   pcsforun.bin : per set (0 = frames 1-3, 1 = frames 4-6) its runs of chars: word offset of set 1's list, then each list:
//                  word count, then per run word first cartridge tile, word tiles, word place (in a template's block)
//   pcsfologx.bin: pcsfolog.bin with the PC face (version D)
//   pcsfojts.bin : pcsfojt.bin with each slot in the high nibble (PcsFoMk)
//   pcsfoinv.bin : per place (151) the cartridge tile there (word), so a crest tile goes to faceoffvrcset + that
//   pcsfocrh.bin, pcsfocrb.bin : pcsfocr.bin split: its table (offsets now from the lists) and the lists
//   pcsforkh.bin, pcsforkb.bin : pcsforink.bin split the same way (the rink crest sprite's tiles: per jersey two longs, offset
//                  from pcsforkb.bin or $FFFFFFFF none; each 3 frames x 4 tiles). PCSFO_RINK=off (the mod's setting "Crest
//                  colours: jersey only"): no rink sprite, and the crest drawn without rink colours (pcsfocr0.bin), as before.
//                  Data made before 2026-12-14 has neither file: the crest as it was, no rink sprite.
// and checks the crest lists touch at most FO_CT tiles (fo94.asm's RAM buffers: PcsFoMaxCt).
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', '..', 'output', 'pcs');
const FILES = ['pcsfolog.bin', 'pcsfojt.bin', 'pcsfomap.bin', 'pcsfopak.bin', 'pcsfocr.bin'];
const miss = FILES.filter((f) => !fs.existsSync(path.join(dir, f)));
if (miss.length) {
    console.error(`pcsfaceoff: output/pcs/ has no ${miss.join(', ')}: the PC sprite data was made before the face-off close-up; ` +
        'make it again with npm run pcs:data (mods/pcsprites/docs/PIPELINE.md; the per-jersey tables came 2026-12-13)');
    process.exit(1);
}
const rd = (f) => fs.readFileSync(path.join(dir, f));
const FO_A = 75, FO_B = 76, BLOCK = FO_A + FO_B, TILES = 179, FO_CT = 12;
const njer = rd('pcsteams.bin').length / 68;
const RINK = (process.env.PCSFO_RINK || '') !== 'off';
const has = (f) => fs.existsSync(path.join(dir, f));
if (!has('pcsforink.bin') || !has('pcsfocr0.bin'))
    console.warn('pcsfaceoff: output/pcs/ has no rink crest data (pcsforink.bin, made from 2026-12-14): the crests in the jersey\'s colours only (npm run pcs:data again for rink colours)');
const RK = RINK && has('pcsforink.bin') && has('pcsfocr0.bin');
const log = rd('pcsfolog.bin'), jt = rd('pcsfojt.bin'), map = rd('pcsfomap.bin'), pak = rd('pcsfopak.bin');
const cr = rd(!RINK && has('pcsfocr0.bin') ? 'pcsfocr0.bin' : 'pcsfocr.bin');
const bad = (m) => { console.error('pcsfaceoff: ' + m + ' (npm run pcs:data again)'); process.exit(1); };
if (log.length !== BLOCK * 64) bad(`pcsfolog.bin is ${log.length} bytes, not ${BLOCK * 64}`);
if (log.some((x) => x > 63)) bad('pcsfolog.bin: a logical colour past 63');
if (jt.length !== njer * 128) bad(`pcsfojt.bin is ${jt.length} bytes, ${njer} jerseys want ${njer * 128}`);
if (jt.some((x) => x > 15)) bad('pcsfojt.bin: a slot past 15');
if (map.length < TILES || pak.length < 2 * TILES) bad('pcsfomap.bin / pcsfopak.bin too short');
if (cr.length < njer * 8) bad(`pcsfocr.bin has no table for ${njer} jerseys`);
// pcsfopk3.bin (fo7.py, from 2026-12-14): the visitor's whole set when both centres are of one hand. Data made before has none:
// one standing in for it, every tile $FFFF and each set needing $600 chars, so PcsFoPack keeps packing one pose at a time.
if (!has('pcsfopk3.bin')) {
    const pk3 = Buffer.alloc(2 * TILES + 4, 0xFF);
    pk3.writeUInt16BE(0x600, 2 * TILES); pk3.writeUInt16BE(0x600, 2 * TILES + 2);
    fs.writeFileSync(path.join(dir, 'pcsfopk3.bin'), pk3);
    console.warn('pcsfaceoff: output/pcs/ has no pcsfopk3.bin (made from 2026-12-14): the visitor\'s pose packed as it changes (npm run pcs:data again)');
} else if (rd('pcsfopk3.bin').length !== 2 * TILES + 4) bad('pcsfopk3.bin is not ' + (2 * TILES + 4) + ' bytes');
let most = 0;
for (let j = 0; j < njer * 2; j++) {
    let at = cr.readUInt32BE(4 * j); const seen = new Set();
    for (; at + 2 <= cr.length && cr.readUInt16BE(at) !== 0xFFFF; at += 4) seen.add(cr.readUInt16BE(at) >> 6);
    if ([...seen].some((p) => p >= FO_A)) bad('a crest pixel past frames 1-3');
    most = Math.max(most, seen.size);
}
if (most > FO_CT) bad(`a crest touches ${most} tiles: fo94.asm keeps ${FO_CT} (PcsFoMaxCt)`);
const lists = [0, 1].map((set) => {
    const p0 = set ? FO_A : 0, n = set ? FO_B : FO_A, inSet = (t) => map[t] >= p0 && map[t] < p0 + n, runs = [];
    for (let t = 0; t < TILES; t++) {
        if (!inSet(t) || (t && inSet(t - 1))) continue;
        let e = t;
        while (e + 1 < TILES && inSet(e + 1)) e++;
        runs.push([t, e - t + 1, map[t]]);
    }
    const b = Buffer.alloc(2 + 6 * runs.length);
    b.writeUInt16BE(runs.length, 0);
    runs.forEach(([t, k, p], i) => { b.writeUInt16BE(t, 2 + 6 * i); b.writeUInt16BE(k, 4 + 6 * i); b.writeUInt16BE(p, 6 + 6 * i); });
    return b;
});
const head = Buffer.alloc(2); head.writeUInt16BE(2 + lists[0].length, 0);
fs.writeFileSync(path.join(dir, 'pcsforun.bin'), Buffer.concat([head, ...lists]));
// the PC face (Abdul 2026-12-14: part of the PC sprites, no setting of its own; version D as the native port's): pcsfologx.bin, the block with the face's
// pixels from pcsfoface.bin (fo7.py: nibble number = place x 64 + row x 8 + column, k 0 light 0x85, 1 cheek 0x86, 2 neck 0x88,
// 3 jaw 0x87, 4 eye 0x8C, the PC colour numbers' logical colours), each drawn in the jersey's slot for that colour. Data with no 0x8C in the jersey tables (made before
// 2026-12-14): the cartridge's faces, and a warning.
const FACE = true;
const FACE_ID = [3, 4, 6, 5, 55];
const logx = Buffer.from(log);
if (FACE) {
    const okj = jt.length && [...Array(njer * 2).keys()].every((h) => jt[64 * h + 55] > 0);
    if (!has('pcsfoface.bin') || !okj)
        console.warn('pcsfaceoff: output/pcs/ has no PC face data (pcsfoface.bin and the eye in pcsfojt.bin, made from 2026-12-14): the cartridge\'s faces (npm run pcs:data again for the PC face)');
    else {
        const fc = rd('pcsfoface.bin'); let at = 0, n = 0;
        for (; at + 2 <= fc.length && fc.readUInt16BE(at) !== 0xFFFF; at += 4, n++) {
            const nib = fc.readUInt16BE(at), k = fc[at + 2];
            if (nib >= BLOCK * 64 || k >= FACE_ID.length) bad('pcsfoface.bin: a pixel out of place');
            if (log[nib] < 2) bad('pcsfoface.bin: a face pixel on a blank or shadow pixel');
            logx[nib] = FACE_ID[k];
        }
        if (!n) bad('pcsfoface.bin: no pixels');
    }
}
fs.writeFileSync(path.join(dir, 'pcsfologx.bin'), logx);
// each jersey's table again with its slots in the high nibble (pcsfojts.bin), so fo94.asm's PcsFoMk makes a byte of a tile
// from two table reads and an or, no shifts or masks: the visitor's packed frame is made within the frame (2026-12-14)
fs.writeFileSync(path.join(dir, 'pcsfojts.bin'), Buffer.from(jt.map((x) => x << 4)));
// the crest lists: their table (8 bytes a jersey) with the code, the lists themselves in the window data (offsets from them)
const hl = njer * 8, crh = Buffer.alloc(hl);
for (let k = 0; k < njer * 2; k++) crh.writeUInt32BE(cr.readUInt32BE(4 * k) - hl, 4 * k);
fs.writeFileSync(path.join(dir, 'pcsfocrh.bin'), crh);
fs.writeFileSync(path.join(dir, 'pcsfocrb.bin'), cr.subarray(hl));
// the rink crest sprite's tiles: the same split (none: every jersey $FFFFFFFF, one empty set of tiles so the label is there)
const rkh = Buffer.alloc(hl, 0xFF); let rkb = Buffer.alloc(0), nrk = 0;
if (RK) {
    const rk = rd('pcsforink.bin');
    if (rk.length < hl || (rk.length - hl) % 384) bad(`pcsforink.bin is ${rk.length} bytes: not ${njer} jerseys' table and 384-byte sets of tiles`);
    for (let k = 0; k < njer * 2; k++) {
        const o = rk.readUInt32BE(4 * k);
        if (o === 0xFFFFFFFF) continue;
        if (o < hl || o + 384 > rk.length || (o - hl) % 384) bad('pcsforink.bin: a jersey\'s rink tiles out of place');
        rkh.writeUInt32BE(o - hl, 4 * k); nrk++;
    }
    rkb = rk.subarray(hl);
}
fs.writeFileSync(path.join(dir, 'pcsforkh.bin'), rkh);
fs.writeFileSync(path.join(dir, 'pcsforkb.bin'), rkb.length ? rkb : Buffer.alloc(2));
if (!RK || !has('pcsforkxy.bin')) fs.writeFileSync(path.join(dir, 'pcsforkxy.bin'), Buffer.alloc(12));   // (no rink sprite: its place unused)
else if (rd('pcsforkxy.bin').length !== 12) bad('pcsforkxy.bin is not 3 places');
const inv = Buffer.alloc(2 * BLOCK);
for (let t = 0; t < TILES; t++) if (map[t] < BLOCK) inv.writeUInt16BE(t, 2 * map[t]);
fs.writeFileSync(path.join(dir, 'pcsfoinv.bin'), inv);
console.log(`pcsfaceoff: ${BLOCK} tiles as logical colours (${log.length} bytes), tables of ${njer} jerseys (${jt.length} bytes), crests (at most ${most} tiles), ` +
    (RK ? `rink colours on ${nrk} of ${njer * 2} jersey halves` : RINK ? 'no rink colour data' : 'rink colours off'));
