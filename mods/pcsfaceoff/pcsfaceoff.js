// pcsfaceoff prebuild: checks the face-off close-up's data (the tiles as logical colours in pcsfolog.bin, each jersey's
// table in pcsfojt.bin, Abdul's map 2026-12-13) that mods/pcsprites/tools/fo7.py made with the rest of the PC
// sprite data (output/pcs/, copied there by the pcsprites prebuild) and makes the two small tables fo94.asm walks:
//   pcsforun.bin : per set (0 = frames 1-3, 1 = frames 4-6) its runs of chars: word offset of set 1's list, then each list:
//                  word count, then per run word first cartridge tile, word tiles, word place (in a template's block)
//   pcsfoinv.bin : per place (151) the cartridge tile there (word), so a crest tile goes to faceoffvrcset + that
//   pcsfocrh.bin, pcsfocrb.bin : pcsfocr.bin split: its table (offsets now from the lists) and the lists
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
const log = rd('pcsfolog.bin'), jt = rd('pcsfojt.bin'), map = rd('pcsfomap.bin'), cr = rd('pcsfocr.bin'), pak = rd('pcsfopak.bin');
const bad = (m) => { console.error('pcsfaceoff: ' + m + ' (npm run pcs:data again)'); process.exit(1); };
if (log.length !== BLOCK * 64) bad(`pcsfolog.bin is ${log.length} bytes, not ${BLOCK * 64}`);
if (log.some((x) => x > 63)) bad('pcsfolog.bin: a logical colour past 63');
if (jt.length !== njer * 128) bad(`pcsfojt.bin is ${jt.length} bytes, ${njer} jerseys want ${njer * 128}`);
if (jt.some((x) => x > 15)) bad('pcsfojt.bin: a slot past 15');
if (map.length < TILES || pak.length < 2 * TILES) bad('pcsfomap.bin / pcsfopak.bin too short');
if (cr.length < njer * 8) bad(`pcsfocr.bin has no table for ${njer} jerseys`);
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
// the crest lists: their table (8 bytes a jersey) with the code, the lists themselves in the window data (offsets from them)
const hl = njer * 8, crh = Buffer.alloc(hl);
for (let k = 0; k < njer * 2; k++) crh.writeUInt32BE(cr.readUInt32BE(4 * k) - hl, 4 * k);
fs.writeFileSync(path.join(dir, 'pcsfocrh.bin'), crh);
fs.writeFileSync(path.join(dir, 'pcsfocrb.bin'), cr.subarray(hl));
const inv = Buffer.alloc(2 * BLOCK);
for (let t = 0; t < TILES; t++) if (map[t] < BLOCK) inv.writeUInt16BE(t, 2 * map[t]);
fs.writeFileSync(path.join(dir, 'pcsfoinv.bin'), inv);
console.log(`pcsfaceoff: ${BLOCK} tiles as logical colours (${log.length} bytes), tables of ${njer} jerseys (${jt.length} bytes), crests (at most ${most} tiles)`);
