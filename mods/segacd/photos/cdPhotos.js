#!/usr/bin/env node
// cdPhotos.js: the segacd-photos mod's prebuild. The Sega CD has a grey 48 x 48 photo for more players than the
// cartridge has player card pictures for. This adds the disc's photo for each player the cartridge shows a generic
// picture for (or no featured entry at all), and leaves every cartridge picture as it is.
//   - The disc's photos: GTABLE.BIN record 6 + team (TeamList order) is the team's block in GRAPH2.BIN: longs (an offset
//     for each card, then four more, the high bit ends them), a word, then a word a card: the disc's roster index of
//     its player (negative: none). A photo is $0808, $24, 36 tiles of 32 bytes (6 x 6, across then down), 16 colours.
//     (PLAYER.BIN's PlDrawPicture; NHL94Genesis-C-Port native/segacd_photos.c reads them the same way.)
//   - The disc's roster index -> the cartridge's player: src/segacd/hockey/teamdata94cd.asm against src/teamdata94.asm,
//     team by team, rows matched in order by name length and ratings (the disc only drops rows).
//   - Where that player is now: modsrc/teamdata94.asm (with segacd-rosters his roster index moves).
//   - The picture: the cartridge's portrait format (a JIM with no header offsets, $24 tiles, 3 bytes a row of 8 pixels,
//     each pixel a value 0-7 that UnpackPicture turns into colour 5-12 of PicturePalette: white, black, then $CCC down
//     to $222). The disc's photo tiles already use colours 5-12 of those greys (its own 16 colour words are filler),
//     so each pixel is its colour - 5.
//   - modsrc/front/cards94.asm: in the team's FeaturedPictures list, a NoPic entry for him gets the photo; with no entry,
//     one is added before the list's end (DrawPlayerPicture looks players up in the whole list; the card screen pages
//     only the first six, so those stay the cartridge's).
// Disc files: SEGACD_DIR, else cdbin/ (GRAPH2.BIN, GTABLE.BIN from your own disc). Writes Extracted/SegaCD/Photos/ and
// modsrc/cdmods/photos94.asm.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..', '..');
const MODSRC = path.join(ROOT, 'modsrc');
const DISC = process.env.SEGACD_DIR || path.join(ROOT, 'cdbin');
const OUTDIR = path.join(ROOT, 'Extracted', 'SegaCD', 'Photos');

const need = ['GRAPH2.BIN', 'GTABLE.BIN'].filter((f) => !fs.existsSync(path.join(DISC, f)));
if (need.length) { console.error(`segacd-photos: ${need.join(', ')} not in ${DISC} (copy them from your NHL '94 Sega CD disc, or set SEGACD_DIR)`); process.exit(1); }
const g2 = fs.readFileSync(path.join(DISC, 'GRAPH2.BIN'));
const gt = fs.readFileSync(path.join(DISC, 'GTABLE.BIN'));
const read = (f) => fs.readFileSync(f, 'latin1').split(/\r?\n/);

// team records of a teamdata file: label -> [{ph: placeholder number, key}] in row order; TeamList order of labels
function teams(file) {
    const lines = read(file), order = [], abbr = {}, rec = {};
    let cur = null;
    for (const l of lines) {
        const t = /^\s*dc\.l\s+(\w+)\s*;\d+ (\w+)/.exec(l);
        if (t && !rec[t[1]]) { order.push(t[1]); abbr[t[1]] = t[2]; continue; }
        const m = /^(\w+)\s+;team record:/.exec(l);
        if (m) { cur = rec[m[1]] = []; continue; }
        const p = /^\s*Player\s+'P(\d+)(_*)',\s*(.*?)\s*(;.*)?$/.exec(l);
        if (p && cur) cur.push({ ph: Number(p[1]), key: `${p[1].length + p[2].length}|${p[3].replace(/\s+/g, '')}` });
    }
    return { order, abbr, rec };
}
const stock = teams(path.join(ROOT, 'src', 'teamdata94.asm'));
const disc = teams(path.join(ROOT, 'src', 'segacd', 'hockey', 'teamdata94cd.asm'));
const now = teams(path.join(MODSRC, 'teamdata94.asm'));
const slotOf = {};                                      // stock placeholder -> {team abbr, slot} in this build
for (const lab of now.order) (now.rec[lab] || []).forEach((r, i) => { slotOf[r.ph] = { team: now.abbr[lab], slot: i }; });

// disc roster index -> stock placeholder, per team (in order: the disc only drops rows)
function discToStock(lab) {
    const a = stock.rec[lab], b = disc.rec[lab], out = [];
    let i = 0;
    for (const r of b) {
        while (i < a.length && a[i].key !== r.key) i++;
        if (i >= a.length) throw new Error(`segacd-photos: ${lab}: a disc player the cartridge does not have`);
        out.push(a[i++].ph);
    }
    return out;
}

function portrait(ph) {                                  // a disc photo (at ph in GRAPH2) as a cartridge portrait JIM
    const to = (n) => Math.max(0, Math.min(7, n - 5));   // (the disc's photos already use colours 5-12 of the same greys)
    const out = Buffer.alloc(10 + 36 * 24);
    out.writeUInt16BE(0x24, 8);
    let o = 10;
    for (let t = 0; t < 36; t++) for (let y = 0; y < 8; y++) {
        let bits = 0;
        for (let x = 0; x < 8; x++) { const b = g2[ph + 4 + t * 32 + y * 4 + (x >> 1)]; bits = (bits << 3) | to(x & 1 ? b & 15 : b >> 4); }
        out[o++] = bits >> 16; out[o++] = (bits >> 8) & 255; out[o++] = bits & 255;
    }
    return out;
}

// the disc's photos: stock placeholder -> GRAPH2 offset of his photo
const photoOf = {};
stock.order.forEach((lab, t) => {
    const r = gt.subarray(6 * (6 + t));
    const at = r.readUInt16BE(0) * 2048, len = r.readUInt32BE(2);
    if (len < 8 || at + len > g2.length) return;
    const blk = g2.subarray(at, at + len);
    let k = 0;
    while (4 * (k + 1) <= len && !(blk[4 * k] & 0x80)) k++;
    const map = discToStock(lab);
    for (let i = 0; i < k - 4; i++) {
        const d = blk.readInt16BE(4 * k + 2 + 2 * i), off = blk.readUInt32BE(4 * i);
        if (d < 0 || d >= map.length || off + 4 + 36 * 32 + 32 > len || blk.readUInt16BE(off) !== 0x0808 || blk.readUInt16BE(off + 2) !== 0x24) continue;
        photoOf[map[d]] = at + off;
    }
});

// the disc's stand-in pictures (a skater or goalie in action) sit in many players' places: a photo whose bytes the
// disc gives two or more different players is one of those, not his photo, and is left out
const names = read(path.join(ROOT, 'Extracted', 'PlayerNames.txt'));
const whoHas = {};
for (const [ph, at] of Object.entries(photoOf)) {
    const k = g2.subarray(at, at + 4 + 36 * 32).toString('base64');
    (whoHas[k] = whoHas[k] || new Set()).add(names[ph - 1]);
}
for (const [ph, at] of Object.entries(photoOf)) if (whoHas[g2.subarray(at, at + 4 + 36 * 32).toString('base64')].size > 1) delete photoOf[ph];

// the featured lists of this build, and what to change
const cardsFile = path.join(MODSRC, 'front', 'cards94.asm');
const cl = read(cardsFile);
const lists = {};                                       // abbr -> {entries: [{pic, slot, picLine, slotLine}], end}
let team = null, last = null;
cl.forEach((l, i) => {
    const h = /^\.(\w+)\s+;\w+ featured pictures/.exec(l);
    if (h) { team = h[1]; lists[team] = { entries: [] }; return; }
    if (!team) return;
    const p = /^\s*dc\.l\s+(\w+)/.exec(l);
    if (p && p[1] === '0') { lists[team].end = i; team = null; return; }
    if (p) { last = { pic: p[1], picLine: i }; lists[team].entries.push(last); return; }
    const w = /^\s*dc\.w\s+(\d+)/.exec(l);
    if (w && last) last.slot = Number(w[1]);
});
fs.mkdirSync(OUTDIR, { recursive: true });
const labels = new Map(), asm = [], add = {}, notes = [];
for (const [ph, at] of Object.entries(photoOf)) {
    const s = slotOf[ph];
    if (!s || !lists[s.team]) continue;
    const L = lists[s.team];
    const e = L.entries.find((x) => x.slot === s.slot);
    if (e && /^Card/.test(e.pic)) continue;             // the cartridge's own picture stays
    const key = g2.subarray(at, at + 4 + 36 * 32).toString('base64');   // (an All-Star's photo is a copy of his club one)
    if (!labels.has(key)) {
        const name = `CardCD${String(labels.size + 1).padStart(3, '0')}`;
        labels.set(key, name);
        fs.writeFileSync(path.join(OUTDIR, `${name}.map.jim`), portrait(at));
        asm.push(`${name}\t\t\t\t\t\t\t\t;the Sega CD's photo (GRAPH2.BIN $${at.toString(16).toUpperCase()})`, `\tincbin\t..\\Extracted\\SegaCD\\Photos\\${name}.map.jim`, '\teven');
    }
    const name = labels.get(key);
    if (e) cl[e.picLine] = cl[e.picLine].replace(e.pic, name) + '\t;segacd-photos';
    else (add[L.end] = add[L.end] || []).push(`\tdc.l\t${name}\t\t\t\t;segacd-photos`, `\tdc.w\t${s.slot}`);
    notes.push(`${s.team} ${names[ph - 1]}`);
}
const out = [];
cl.forEach((l, i) => { if (add[i]) out.push(...add[i]); out.push(l); });
fs.writeFileSync(cardsFile, out.join('\n'), 'latin1');
fs.mkdirSync(path.join(MODSRC, 'cdmods'), { recursive: true });
fs.writeFileSync(path.join(MODSRC, 'cdmods', 'photos94.asm'), [';\tmods/segacd/photos: the Sega CD photos this build adds (written by cdPhotos.js)', ...asm, ''].join('\n'), 'latin1');
console.log(`segacd-photos: ${labels.size} photos for ${notes.length} players (${notes.join(', ')})`);
