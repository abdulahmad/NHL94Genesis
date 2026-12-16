// multi.js: several rosters in one ROM (the expansion mod with LEAGUE_SET=A;B;...). Each roster is tools/league/romleague.js
// output (league.bin at $100000, league.inc, league.rel, league-photos.bin). The game code reads a league's tables at the
// addresses league.inc gives, so every roster is laid out the same way here: each table (the span from one league.inc
// address to the next) starts where it does in the roster that needs it biggest, and every pointer league.rel lists is
// moved with its table. The ROM then holds roster 1 in SSF2 window 2 ($100000) and each other roster in a bank of its
// own, which the boot page pages into window 2 (the rest of that bank is window 2's other bytes, unchanged).
// The photos of all rosters are one league-photos.bin: a photo two rosters share is stored once.
//   const { layout } = require('./multi'); layout([dirA, dirB], outDir) -> { rosters: [dir...], bytes, photos }
//   node tools/league/multi.js OUT DIR_A DIR_B ...   (writes OUT/roster-1 ... OUT/roster-N)
'use strict';
const fs = require('fs');
const path = require('path');

const BASE = 0x100000, PHOTO_BASE = 0xE00000;
// tables whose end the game never reads (a count or the pointers into them say where they end): a roster may have a
// smaller one, padded with zeros. The tables sized by the team count or the schedule may differ too: the code is built for
// the most teams and reads each roster's own counts (LgFacts, below) at run time. Every other table must be the same size
// in every roster
const GROWS = new Set(['(art)', 'LgTeamblocksmap', 'LgTeamList', 'LgStandingsGroups', 'LgDirectory',
    'LgTeamPalettes', 'LgTeamLogoBitmaps', 'LgTeamGfxList', 'LgTeamSongs', 'LgTeamRatings', 'LgTeamLogoPalettes',
    'LgFeaturedPictures', 'LgPlayerRecordOffsets', 'LgOptionTeamNames', 'LgBlockRow', 'LgArtTeam', 'LgBlockTiles',
    'LgBannerTiles', 'LgSeasonSchedule', 'LgSeasonBlocks']);
// numbers league.inc gives the code (not addresses): the same in every roster
const SAME = ['LgPlayoffRows', 'LgSeason', 'LgHiScoreLogoX', 'LgHiScoreLogoY', 'LgHiScoreImgX', 'LgHiScoreImgY'];
// the code is built for the most of these (each roster's own: LgFacts)
const MOST = ['LgTeams', 'LgPlayoffTeams'];
// an address that marks a place, not a table (the schedule's end: each roster's own, LgFacts+4)
const MARKS = new Set(['LgSeasonScheduleEnd']);
// LgFacts: each roster's own numbers, at the same place in every roster's league (after its tables; window 2 follows the
// roster, so the code reads them there): +0 teams (word), +2 playoff teams (word), +4 the schedule's end (long), +8 the
// rules (6 bytes: mods.lib.js rulesBytes), +14 the arenas' home teams (3 bytes), +17 a pad byte
const FACT_RULES = 10, FACT_BYTES = 8 + FACT_RULES;

function readRoster(dir) {
    const inc = fs.readFileSync(path.join(dir, 'league.inc'), 'latin1');
    const eq = new Map();
    for (const m of inc.matchAll(/^(Lg\w+) equ (\$?)([0-9A-F]+)\s*$/gim)) eq.set(m[1], parseInt(m[3], m[2] ? 16 : 10));
    const bin = fs.readFileSync(path.join(dir, 'league.bin'));
    const rel = [];
    for (const line of fs.readFileSync(path.join(dir, 'league.rel'), 'latin1').split(/\r?\n/)) {
        const r = line.match(/^(abs|rel|own) ([0-9A-F]+)$/);
        if (r) rel.push([r[1], parseInt(r[2], 16)]);
    }
    if (!rel.some(([k]) => k === 'own')) throw new Error(`${dir}: league.rel lists none of the league's own pointers (tools/league/romleague.js is too old: rebuild the league)`);
    const pf = path.join(dir, 'league-photos.bin');
    const photos = fs.existsSync(pf) ? fs.readFileSync(pf) : Buffer.alloc(0);
    // the tables: (art) from $100000, then one a league.inc address inside league.bin, in address order
    const end = BASE + bin.length;
    // (a table at $100000 itself, the cartridge art's team blocks: (art) is then empty)
    const at = [...eq].filter(([k, v]) => k !== 'LgBytes' && !MARKS.has(k) && v >= BASE && v < end).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]));
    const starts = [['(art)', BASE], ...at];
    const tables = starts.map(([k, v], i) => ({ name: k, from: v, size: (i + 1 < starts.length ? starts[i + 1][1] : end) - v }));
    return { dir, inc, eq, bin, rel, photos, tables };
}

// each photo record of league-photos.bin: [offset, length] (romleague: "CCLR" colour ones, else grey 8 + 2 + 36 * 24)
function photoRecords(raw) {
    const out = [];
    for (let o = 0; o < raw.length; ) {
        const len = raw.toString('latin1', o, o + 4) === 'CCLR' ? 8 + 30 + 2 + 36 * 32 : 8 + 2 + 36 * 24;
        if (o + len > raw.length) throw new Error(`league-photos.bin: no photo at offset ${o}`);
        out.push([o, len]);
        o += len;
    }
    return out;
}

// rules: one array of FACT_RULES bytes a roster (getLeague.js: rulesBytes of its format.ini), else zeros
// (the teams by number, from league.inc's notes: the PC sprites mod's jerseys are roster 1's, by team number)
const abbrs = (r) => [...r.inc.matchAll(/^;\s*team\s+\d+ (\w+):/gm)].map((m) => m[1]).join(' ');
// parts: { names: [label...], bufs: [[Buffer a name] a roster], dma: [label...] }: more data each roster has its own of, after LgFacts (the
// rink pictures: getLeague.js); each part at one place in every roster (the biggest one's size), named in league.inc
function layout(dirs, outDir, rules = [], parts = null) {
    if (dirs.length < 2) throw new Error('multi.js: two rosters or more');
    const R = dirs.map(readRoster);
    const first = R[0];
    for (const r of R.slice(1)) {
        for (const k of SAME) if (first.eq.get(k) !== r.eq.get(k))
            throw new Error(`${r.dir}: ${k} ${r.eq.get(k)}, but ${first.dir} has ${first.eq.get(k)}: the rosters of one ROM need the same ${k === 'LgSeason' ? 'season (schedule.csv and divisions.csv in all, or in none)' : k}`);
        const a = first.tables.map((t) => t.name).join(' '), b = r.tables.map((t) => t.name).join(' ');
        if (a !== b) throw new Error(`${r.dir}: its tables are not those of ${first.dir} (a season league and one without?)`);
    }
    // the common layout: each table at the biggest size any roster needs, where it may grow
    const sizes = first.tables.map((t, i) => {
        const all = R.map((r) => r.tables[i].size), big = Math.max(...all);
        if (!GROWS.has(t.name) && all.some((n) => n !== big))
            throw new Error(`${t.name}: ${R.map((r, k) => `${path.basename(r.dir)} ${all[k]}`).join(', ')} bytes: the rosters of one ROM need it the same size (same teams and schedule)`);
        return big;
    });
    const newFrom = [];
    for (let i = 0, p = BASE; i < sizes.length; i++) {
        // (keep each table's start as even or odd as it was: the schedule's end mark is at an odd address)
        if ((p & 1) !== (first.tables[i].from & 1)) p++;
        if (R.some((r) => (r.tables[i].from & 1) !== (first.tables[i].from & 1))) throw new Error(`${first.tables[i].name}: odd in one roster, even in another`);
        // (a table that a VDP DMA reads must not cross a 128 KB boundary it did not cross before)
        const crosses = (f, n) => n > 0 && (f >>> 17) !== ((f + n - 1) >>> 17);
        if (crosses(p, sizes[i]) && !R.some((r) => crosses(r.tables[i].from, r.tables[i].size))) p = ((p >>> 17) + 1) << 17 | (first.tables[i].from & 1);
        newFrom.push(p);
        p += sizes[i];
    }
    const factsAt = (newFrom[newFrom.length - 1] + sizes[sizes.length - 1] + 1) & ~1;
    // (the parts: each even; those parts.dma names (the rink's tiles: the VDP's DMA reads them) cross no 128 KB boundary)
    const partAt = [];
    let pend = factsAt + FACT_BYTES;
    if (parts) parts.names.forEach((nm, j) => {
        const n = Math.max(...parts.bufs.map((b) => b[j].length));
        let p = (pend + 1) & ~1;
        if ((parts.dma || []).includes(nm) && (p >>> 17) !== ((p + n - 1) >>> 17)) p = ((p >>> 17) + 1) << 17;
        partAt.push(p);
        pend = p + n;
    });
    const bytes = pend - BASE;
    const most = Object.fromEntries(MOST.map((k) => [k, Math.max(...R.map((r) => r.eq.get(k) || 0))]));
    if (bytes > 0x80000) throw new Error(`the common layout is ${bytes} bytes: past window 2's 512 KB`);
    // the photos: every roster's records, each one stored once
    const merged = [], seen = new Map();
    let mergedLen = 0;
    const photoMaps = R.map((r) => {
        const m = new Map();
        for (const [o, len] of photoRecords(r.photos)) {
            const key = r.photos.subarray(o, o + len).toString('latin1');
            if (!seen.has(key)) { seen.set(key, mergedLen); merged.push(r.photos.subarray(o, o + len)); mergedLen += len; }
            m.set(o, seen.get(key));
        }
        return m;
    });
    const out = [];
    R.forEach((r, k) => {
        const dest = Buffer.alloc(bytes);
        const move = (p) => {   // a pointer into the roster's own league.bin, to the common layout
            const i = r.tables.findIndex((t) => p >= t.from && p < t.from + t.size);
            const last = r.tables.length - 1;
            if (i < 0 && p === r.tables[last].from + r.tables[last].size) return newFrom[last] + sizes[last];   // (one past the end)
            if (i < 0) return null;
            return newFrom[i] + (p - r.tables[i].from);
        };
        r.tables.forEach((t, i) => r.bin.copy(dest, newFrom[i] - BASE, t.from - BASE, t.from - BASE + t.size));
        // (LgFacts)
        const f = factsAt - BASE;
        dest.writeUInt16BE(r.eq.get('LgTeams') || 0, f);
        dest.writeUInt16BE(r.eq.get('LgPlayoffTeams') || 0, f + 2);
        const se = r.eq.get('LgSeasonScheduleEnd');
        dest.writeUInt32BE(se ? move(se - 1) + 1 : 0, f + 4);   // (the end of the schedule: its last byte moved, plus one)
        Buffer.from(rules[k] || []).subarray(0, 6).copy(dest, f + 8);
        // (+14: the arenas mod's home teams, Boston Garden, the Aud, Chicago Stadium: this roster's BOS, BUF, CHI, $FF none)
        if (parts) parts.names.forEach((nm, j) => parts.bufs[k][j].copy(dest, partAt[j] - BASE));
        const ab = abbrs(r).split(' ');
        ['BOS', 'BUF', 'CHI'].forEach((a, j) => { const t = ab.indexOf(a); dest[f + 14 + j] = t < 0 ? 0xFF : t; });
        const rel = [];
        for (const [kind, off] of r.rel) {
            const at = BASE + off, nat = move(at);
            if (nat === null) throw new Error(`${r.dir}: league.rel ${kind} ${off.toString(16)} is outside league.bin`);
            const v = r.bin.readUInt32BE(off);
            const p = kind === 'rel' ? (at + (v | 0)) >>> 0 : v;
            let q = p;
            if (p >= BASE && p <= BASE + r.bin.length) q = move(p);
            else if (kind === 'own') throw new Error(`${r.dir}: league.rel own ${off.toString(16)}: $${p.toString(16)} is not in league.bin`);
            else if (p >= PHOTO_BASE && p < PHOTO_BASE + 0x200000) {
                // (a pointer into a photo record: its record's place in the merged photos)
                const recs = [...photoMaps[k].keys()];
                let lo = 0, hi = recs.length - 1, j = -1;
                while (lo <= hi) { const mid = (lo + hi) >> 1; if (recs[mid] <= p - PHOTO_BASE) { j = mid; lo = mid + 1; } else hi = mid - 1; }
                if (j < 0) throw new Error(`${r.dir}: $${p.toString(16)} is no photo of league-photos.bin`);
                q = PHOTO_BASE + photoMaps[k].get(recs[j]) + (p - PHOTO_BASE - recs[j]);
            }
            dest.writeUInt32BE(kind === 'rel' ? (q - nat) >>> 0 : q >>> 0, nat - BASE);
            rel.push(`${kind} ${(nat - BASE).toString(16).toUpperCase().padStart(6, '0')}`);
        }
        // league.inc: the common addresses (roster 1's file with its addresses moved; the others' are the same)
        const inc = r.inc.split(/\r?\n/).map((line) => {
            const n = line.match(/^(Lg\w+) equ (\d+)\s*$/);
            if (n && n[1] in most) return `${n[1]} equ ${most[n[1]]}`;
            const m = line.match(/^(Lg\w+) equ \$([0-9A-F]+)\s*$/);
            if (!m) return line;
            const v = parseInt(m[2], 16);
            if (m[1] === 'LgBytes') return `LgBytes equ $${bytes.toString(16).toUpperCase()}\nLgFacts equ $${factsAt.toString(16).toUpperCase()}` +
                (parts ? parts.names.map((nm, j) => `\n${nm} equ $${partAt[j].toString(16).toUpperCase()}`).join('') : '');
            if (m[1] === 'LgEnd') return `LgEnd equ $${(BASE + bytes).toString(16).toUpperCase()}`;
            if (m[1] === 'LgPhotoBytes') return `LgPhotoBytes equ $${mergedLen.toString(16).toUpperCase().padStart(6, '0')}`;
            if (v >= BASE && v <= BASE + r.bin.length) return `${m[1]} equ $${move(v).toString(16).toUpperCase().padStart(6, '0')}`;
            return line;
        });
        const o = path.join(outDir, `roster-${k + 1}`);
        fs.mkdirSync(o, { recursive: true });
        fs.writeFileSync(path.join(o, 'league.bin'), dest);
        fs.writeFileSync(path.join(o, 'league.rel'), rel.join('\n') + '\n');
        fs.writeFileSync(path.join(o, 'league.inc'), inc.join('\n'), 'latin1');
        fs.writeFileSync(path.join(o, 'league-photos.bin'), Buffer.concat(merged));
        out.push(o);
    });
    // every roster's league.inc must now say the same (the code is built once)
    const incOf = (o) => fs.readFileSync(path.join(o, 'league.inc'), 'latin1').split(/\r?\n/).filter((l) => /^Lg\w+ equ/.test(l) && !/^(LgFirstTeam\d|LgSeasonScheduleEnd) /.test(l)).join('\n');
    for (const o of out.slice(1)) if (incOf(o) !== incOf(out[0])) {
        const a = incOf(out[0]).split('\n'), b = incOf(o).split('\n');
        const d = a.findIndex((l, i) => l !== b[i]);
        throw new Error(`${o}: league.inc differs from roster 1's: ${a[d]} / ${b[d]}`);
    }
    const differ = R.slice(1).filter((r) => abbrs(r) !== abbrs(first)).map((r) => r.dir);
    return { rosters: out, bytes, facts: factsAt, teams: R.map((r) => r.eq.get('LgTeams')), photos: mergedLen, photosEach: R.map((r) => r.photos.length), teamsDiffer: differ };
}

// the other rosters' SSF2 banks (getLeague.js: OBJ/rosters/K/league.bin, relocated): each one window 2 ($100000-$17FFFF) of the
// built ROM with that roster's league in place of roster 1's, appended past the ROM (4 MB or more: SSF2 banks from 8 on);
// expansion/rosters94.asm's table (LGROSTER) gets their count and bank numbers, and a word that keeps the 4 MB's checksum.
// Returns { rom, rosters } (rosters: the banks added; 0 and the same rom when the build has one roster)
function appendRosters(rom, objDir) {
    const rd = path.join(objDir, 'rosters');
    const ks = fs.existsSync(rd) ? fs.readdirSync(rd).filter((k) => /^\d+$/.test(k)).sort((a, b) => a - b) : [];
    if (!ks.length) return { rom, rosters: 0 };
    if (ks.length > 16) throw new Error('16 rosters past the first at most');
    if (rom.length < 0x400000) rom = Buffer.concat([rom, Buffer.alloc(0x400000 - rom.length, 0xFF)]);
    if (rom.length % 0x80000) throw new Error('the ROM is not whole 512 KB banks');
    const at = rom.indexOf('LGROSTER', 0, 'latin1');   // (anywhere in the 4 MB: patched before window 2 is copied)
    if (at < 0 || at + 8 + 2 + 16 + 2 > 0x400000) throw new Error('no LGROSTER table (mods/rosters rosters94.asm: the build ticks it with several rosters)');
    const out = Buffer.from(rom);
    const first = out.length / 0x80000;
    if (first + ks.length > 0x100) throw new Error('past 128 MB');
    out.writeUInt16BE(ks.length, at + 8);
    let sum = ks.length;
    ks.forEach((k, j) => out[at + 10 + j] = first + j);
    for (let j = 0; j < 16; j += 2) sum += out.readUInt16BE(at + 10 + j);
    out.writeUInt16BE((0x10000 - (sum & 0xFFFF)) & 0xFFFF, at + 26);
    out.writeUInt32BE(0x3FFFFF, 0x1A4);   // (the header says 4 MB: ssf2.js)
    const banks = ks.map((k) => {
        const lb = fs.readFileSync(path.join(rd, k, 'league.bin'));
        const bank = Buffer.from(out.subarray(0x100000, 0x180000));
        if (lb.length > bank.length) throw new Error(`roster ${k}: its league is past window 2`);
        lb.copy(bank, 0);
        return bank;
    });
    // (roster 1's league must be where the others' are: the same size, every table at the same place)
    const own = fs.readFileSync(path.join(objDir, 'league.bin'));
    banks.forEach((b, j) => { if (fs.statSync(path.join(rd, ks[j], 'league.bin')).size !== own.length) throw new Error(`roster ${ks[j]}: its league is not roster 1's size`); });
    let ck = 0;   // (the header's checksum, of $200 to the 4 MB end the header gives)
    for (let o = 0x200; o < 0x400000; o += 2) ck = (ck + out.readUInt16BE(o)) & 0xFFFF;
    out.writeUInt16BE(ck, 0x18E);
    return { rom: Buffer.concat([out, ...banks]), rosters: banks.length };
}
const rosterCount = (objDir) => { const rd = path.join(objDir, 'rosters'); return fs.existsSync(rd) ? fs.readdirSync(rd).filter((k) => /^\d+$/.test(k)).length : 0; };

module.exports = { FACT_RULES, layout, appendRosters, rosterCount };

if (require.main === module) {
    const [outDir, ...dirs] = process.argv.slice(2);
    if (!outDir || dirs.length < 2) { console.error('usage: node tools/league/multi.js OUT DIR_A DIR_B ...'); process.exit(2); }
    try {
        const r = layout(dirs, outDir);
        console.log(`${r.rosters.length} rosters, each ${r.bytes} bytes at $100000; photos ${r.photos} bytes (alone: ${r.photosEach.join(' + ')})`);
    } catch (e) { console.error(e.message); process.exit(1); }
}
