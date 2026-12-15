#!/usr/bin/env node
// extractFight93.js: the fight mod's fight frames (mods/fight; npm run build -- --mods fight).
//   The 94 cartridge kept the fight frames' numbers (SPFgloves 353 to SPFPen-1 376) but not their art: each is one 8 x 8
//   sprite of a blank tile. NHLPA Hockey 93 has them all, in a Sprites.anim of the same format as 94's ($FFFFFFFF, the
//   long offset of the frame table, the tiles from +$A, 8 byte sprite entries: x, y, tile, attributes). This reads them
//   from your own NHLPA 93 cartridge (NHLPA93_ROM, or a 512 KB *93*.bin / .md / .gen in ../NHLPA93Genesis or the repo's
//   root) and writes Extracted/NHL94/Fight93/fight93.asm: a frame table of its own (Fight93Frames, read by the mod's
//   FightFrameTable in addframe2) and the tiles those frames use (Fight93Tiles, placed so that 94's tile numbers from
//   Spritetiles reach them). Rev B numbers its frames one lower from the holding frames on: the offset is found by the
//   wall jump frame both have (SPFPen, first entry at -21, -24, size 8). The same reading as the C port's native/fight93.c.
//   The cartridge is required: without it the build stops.
//   Also: 93's injured-on-the-ice frames (SPFinjury1, 633-644, bleeding), shown for a player out for the game, and the
//   fight ratings on NHLPA 93's scale (FightRateTable, the C port's native/fightrate.c without its NHL 96 PC source).
// Nothing from the ROMs is committed: Extracted/ is not in git.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'Extracted', 'NHL94', 'Fight93');
const SPFgloves = 353, SPFfight = 354, SPFPen = 377;  // (94's numbers: frames94.asm; SPFgloves = the gloves on the ice)
const ROM93 = 0x80000;

function candidates() {
    const out = [];
    if (process.env.NHLPA93_ROM) out.push(process.env.NHLPA93_ROM);
    for (const dir of [path.join(ROOT, '..', 'NHLPA93Genesis'), ROOT]) {
        if (!fs.existsSync(dir)) continue;
        // the retail cartridge first, then any other (dev / Rev A builds), each folder in name order
        const fs93 = fs.readdirSync(dir).filter((f) => /93/.test(f) && /\.(bin|md|gen|smd)$/i.test(f)).sort();
        const rank = (f) => (/retail/i.test(f) ? 0 : /dev|rev/i.test(f) ? 2 : 1);
        for (const f of fs93.sort((a, b) => rank(a) - rank(b))) out.push(path.join(dir, f));
    }
    return out;
}

const be16 = (b, i) => (b[i] << 8) | b[i + 1];
const be32 = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
const SPFinjury1_93 = 633, SPFinjury1_94 = 641, INJ = 12;
const TILEBASE = 0x4000;                               // a sprite's tile word from here = Fight93Tiles (FightTileAddr)

// -> { anim (Buffer from the marker), table, shift } or null
function find(rom) {
    if (rom.length !== ROM93) return null;
    for (let s = 0x200; s + 12 < rom.length; s += 2) {
        if (be32(rom, s) !== 0xFFFFFFFF) continue;
        const off = be32(rom, s + 4);
        if (off < 0x10000 || off > rom.length - s || rom.length - s - off < 0x600) continue;
        const anim = rom.subarray(s);
        for (let d = -1; d <= 1; d++) {
            const f = frame(anim, off, SPFPen + d);
            if (f && be16(anim, f.at) === 0xFFEB && be16(anim, f.at + 2) === 0xFFE8 && anim[f.at + 7] === 8) return { anim, table: off, shift: d };
        }
    }
    return null;
}

function frame(anim, t, fr) {
    const i = t + fr * 2;
    if (t + 4 > anim.length || i + 4 > anim.length || fr * 2 >= be16(anim, t + 2)) return null;
    const a = t + be16(anim, i), b = t + be16(anim, i + 2);
    if (b < a || b > anim.length || (b - a) % 8) return null;
    return { at: a, n: (b - a) / 8 };
}

// ---- fight ratings (native/fightrate.c of the C port, NHLPA 93 and penalty minutes; no NHL 96 PC here) ----

// the teams of a cartridge's TeamList (long pointers to records: +0 word offset to the players, +4 to the name String);
// each player: 0, a length byte (counting itself, the name and its pad), the name, 8 rating bytes. -> [{ raw (Buffer), r4 }]
function readTeams(d) {
    for (let t = 0x200; t + 26 * 4 <= d.length && t < 0x10000; t += 2) {
        const ps = [];
        let ok = true;
        for (let i = 0; ok && i < 26; i++) {
            const p = be32(d, t + 4 * i);
            if (p < 0x100 || p + 12 > d.length) { ok = false; break; }
            const s = p + be16(d, p + 4), len = be16(d, s);
            if (len <= 2 || len >= 40 || s + len > d.length) { ok = false; break; }
            for (let k = s + 2; k < s + len; k++) if (d[k] && (d[k] < 32 || d[k] > 126)) { ok = false; break; }
            ps.push(p);
        }
        if (!ok) continue;
        for (let i = 26; i < 40; i++) {                    // (94's All-Star teams and any more after the 26)
            const p = be32(d, t + 4 * i);
            if (p < 0x100 || p + 12 > d.length) break;
            const s = p + be16(d, p + 4), len = be16(d, s);
            if (len <= 2 || len >= 40 || s + len > d.length) break;
            ps.push(p);
        }
        const out = [];
        for (const p of ps) {
            let a = p + be16(d, p);
            for (let guard = 0; guard < 40 && a + 2 <= d.length; guard++) {
                const len = d[a + 1];
                if (d[a] === 0 && len === 2) break;
                if (len < 3 || a + len + 8 > d.length) break;
                let raw = d.subarray(a + 2, a + len);
                while (raw.length && raw[raw.length - 1] === 0) raw = raw.subarray(0, raw.length - 1);
                out.push({ raw, r4: d[a + len + 4] });
                a += len + 8;
            }
        }
        return out;
    }
    return [];
}

const HI = 'aaaaaaaceeeeiiiidnooooo\0ouuuuyts' + 'aaaaaaaceeeeiiiidnooooo\0ouuuuyty';
function baseLetter(c) {
    if (c >= 65 && c <= 90) return String.fromCharCode(c + 32);
    if (c >= 97 && c <= 122) return String.fromCharCode(c);
    if (c >= 0xC0) { const x = HI[c - 0xC0]; return x === '\0' ? '' : x; }
    return '';
}
function splitName(raw) {
    let first = '', last = '', word = 0, inw = false;
    for (const c of raw) {
        if (!c) break;
        const b = baseLetter(c);
        if (b) { if (!inw) { word++; inw = true; } if (word === 1) first += b; else last += b; }
        else if (c === 32 || c === 45 || c === 46 || c === 95) inw = false;
    }
    return first && last ? { first, last } : null;
}
const subseq = (a, b) => { let j = 0; for (const ch of a) { while (j < b.length && b[j] !== ch) j++; if (j >= b.length) return false; j++; } return true; };
function lcs(a, b) {
    b = b.slice(0, 46);
    let p = new Array(b.length + 1).fill(0);
    for (const ca of a) { const q = [0]; for (let j = 0; j < b.length; j++) q.push(ca === b[j] ? p[j] + 1 : Math.max(p[j + 1], q[j])); p = q; }
    return p[b.length];
}
const alike = (a, b, pct) => { const s = a.length + b.length; return s && 200 * lcs(a, b) >= pct * s; };
const nearLen = (a, b) => 4 * Math.min(a.length, b.length) >= 3 * Math.max(a.length, b.length);
const lastScore = (a, b) => a === b ? 3 : (subseq(a, b) || subseq(b, a)) && nearLen(a, b) ? 2 : alike(a, b, 85) ? 1 : 0;
const NICK = [['mike', 'michael', 'mikael', 'mikhail'], ['matt', 'mathieu', 'matthew'], ['dan', 'daniel', 'danny'],
    ['gord', 'gordon', 'gordie'], ['slava', 'vyacheslav', 'viacheslav', 'vachslav', 'vjateslav'], ['dimitri', 'dmitri', 'dmitry'],
    ['jim', 'james', 'jimmy'], ['bob', 'robert', 'rob', 'bobby'], ['tom', 'thomas', 'tommy'],
    ['alex', 'alexander', 'alexandre', 'alexei', 'aleksei'], ['steve', 'steven', 'stephen'], ['chris', 'christopher'],
    ['greg', 'gregory', 'gregori', 'grigori'], ['joe', 'joseph', 'joey'], ['ken', 'kenneth', 'kenny'], ['andy', 'andrew'],
    ['jeff', 'jeffrey'], ['pat', 'patrick'], ['ron', 'ronald', 'ronnie'], ['doug', 'douglas'], ['dave', 'david'],
    ['tony', 'anthony'], ['bill', 'william', 'billy'], ['rick', 'richard', 'ricky', 'rich'], ['nick', 'nicholas', 'nicolas'],
    ['ed', 'edward', 'eddie'], ['sergei', 'serge', 'sergey'], ['jon', 'john', 'jonathan', 'johnny']];
function firstScore(a, b) {
    if (a === b) return 3;
    if (NICK.some((g) => g.includes(a) && g.includes(b))) return 2;
    const m = Math.min(a.length, b.length);
    if (m >= 3 && a.slice(0, m) === b.slice(0, m)) return 2;
    if ((subseq(a, b) || subseq(b, a)) && nearLen(a, b)) return 2;
    return alike(a, b, 75) ? 1 : 0;
}
function look(list, n) {                               // the entry whose name is n's, or null (none, or two as good)
    let best = null, bs = 0, two = false;
    for (const e of list) {
        const a = lastScore(n.last, e.last); if (!a) continue;
        const b = firstScore(n.first, e.first); if (!b) continue;
        const s = a * 4 + b;
        if (s > bs) { bs = s; best = e; two = false; } else if (s === bs && e.key !== best.key) two = true;
    }
    return two ? null : best;
}
const CART = [0, 2, 2, 6, 10, 12, 12, 14];             // the cartridge's value (even) on NHL 93's scale
function fromPim(gp, pim) {
    if (gp <= 0) return -1;
    const r = gp >= 20 ? Math.floor(100 * pim / gp) : Math.floor((100 * pim + 100 * (20 - gp)) / 20);
    return r < 25 ? 0 : r < 100 ? 2 : r < 150 ? 4 : r < 200 ? 6 : r < 300 ? 10 : r < 400 ? 12 : 14;
}
function pims() {
    const t = fs.readFileSync(path.join(__dirname, 'pim.inc'), 'latin1');
    const out = [];
    for (const m of t.matchAll(/\{\s*"([^"]+)",\s*(\d+),\s*(\d+)\s*\}/g)) {
        const n = splitName(Buffer.from(m[1], 'latin1'));
        if (n) out.push({ ...n, key: m[1], gp: +m[2], pim: +m[3] });
    }
    return out;
}
// the 16-bit name hash FightRating works out at run time: h = h * 31 + byte, over the name's bytes (no pad)
const hashOf = (raw) => { let h = 0; for (const c of raw) h = (h * 31 + c) & 0xFFFF; return h; };

function ratings(rom93) {
    const m93 = readTeams(rom93).map((p) => { const n = splitName(p.raw); return n && { ...n, key: p.raw.toString('latin1'), v: p.r4 & 0xE }; }).filter(Boolean);
    const pim = pims();
    const players = [];
    const r94 = require(path.join(ROOT, 'tools', 'roms.js'));
    const f = r94.findRom(r94.ROMS.retail);
    if (f.ok) players.push(...readTeams(fs.readFileSync(f.path)));
    // (the expansion mod's league: its own players; LEAGUE_SET's is written by the expansion's prebuild, which runs first)
    const league = process.env.LEAGUE_DIR || (process.env.LEAGUE_SET && path.join(ROOT, 'output', 'league-build'));
    if (league) {
        for (const name of fs.existsSync(league) ? fs.readdirSync(league) : []) {
            if (/\.bin$/i.test(name)) try { players.push(...readTeams(fs.readFileSync(path.join(league, name)))); } catch (e) { /* not a league */ }
        }
    }
    const byHash = new Map(), how = { 93: 0, pim: 0, cart: 0 };
    for (const p of players) {
        const cart = p.r4 & 0xE, n = splitName(p.raw);
        let v = CART[cart >> 1], src = 'cart';
        if (n) {
            const a = look(m93, n);
            if (a) { v = a.v; src = '93'; } else { const c = look(pim, n); const pv = c ? fromPim(c.gp, c.pim) : -1; if (pv >= 0) { v = pv; src = 'pim'; } }
        }
        how[src]++;
        if (v === CART[cart >> 1]) continue;            // (FightRating's own default)
        const h = hashOf(p.raw), key = p.raw.toString('latin1');
        const old = byHash.get(h);
        if (!old) byHash.set(h, { v, key });
        else if (old.key !== key || old.v !== v) old.bad = true;   // two names on one hash: both keep the default
    }
    const rows = [...byHash.entries()].filter(([, e]) => !e.bad).sort((a, b) => a[0] - b[0]);
    return { rows, how, n93: m93.length, players: players.length };
}

// the first candidate that is an NHLPA 93 cartridge: { found, from, rom93 } or null
function find93() {
    for (const c of candidates()) {
        try { const b = fs.readFileSync(c); const r = find(b); if (r) return { found: r, from: c, rom93: b }; } catch (e) { /* next */ }
    }
    return null;
}

function main() {
    fs.mkdirSync(OUT, { recursive: true });
    const file = path.join(OUT, 'fight93.asm');
    const got = find93();
    const { found, from, rom93 } = got || {};
    if (!got) {
        fs.rmSync(file, { force: true });
        console.error('fight: the fight mod needs your NHLPA Hockey 93 cartridge (set NHLPA93_ROM to its file, or put a 512 KB *93*.bin / .md / .gen in ../NHLPA93Genesis or this folder)');
        process.exit(1);
    }
    const L = [';fight93.asm: written by mods/fight/extractFight93.js from your NHLPA Hockey 93 cartridge. Not in git.'];
    // the fight mod's setting FIGHT_STYLE (mod.json settings): who starts a fight, as the native port's Fighting row's choices
    const STYLES = { '': 2, on: 2, '93': 0, '92': 1, hybrid: 2, arcade: 3 };   // (hybrid: the old name of the default, On, as the native port's ini keeps it)
    const style = (process.env.FIGHT_STYLE || '').trim().toLowerCase();
    if (!(style in STYLES)) { console.error(`fight: FIGHT_STYLE=${process.env.FIGHT_STYLE} is not one of on, 93, 92, arcade`); process.exit(1); }
    L.push(`FightStyle\tequ\t${STYLES[style]}\t\t\t\t;FIGHT_STYLE: 0 NHL 93's (hard hits, the fight ratings), 1 NHL 92's (a roll on aggression and the hit), 2 On (either, 92's a third as often), 3 Arcade (either in full)`);
    L.push(`FightStyleStart\tequ\t${[2, 3, 0, 4][STYLES[style]]}\t\t\t\t;FIGHT_STYLE as the Fighting line's first value (FightOpt: 0 On, 1 Off, 2 NHLPA 93, 3 NHL 92, 4 Arcade)`);
    const { anim, table, shift } = found;
    // the frames' sprite entries, and the tile runs they use (each copied once, in order): the fight frames, then the
    // injured-on-the-ice ones
    const want = [];
    for (let fr = SPFgloves; fr < SPFPen; fr++) want.push(fr);   // (the gloves on the ice first: 94's glovestruct draws SPFgloves)
    for (let k = 0; k < INJ; k++) want.push(SPFinjury1_93 + k);
    const frames = [];
    const runs = new Map();                            // 93 tile -> count (the longest run asked for from it)
    for (const fr of want) {
        const f = frame(anim, table, fr + shift);
        const ents = [];
        if (f && f.n <= 12) for (let k = 0; k < f.n; k++) {
            const e = f.at + k * 8;
            const size = anim[e + 7] & 0xF, tiles = ((size >> 2) + 1) * ((size & 3) + 1);
            const tile = be16(anim, e + 4);
            if (0xA + (tile + tiles) * 32 > anim.length) continue;
            runs.set(tile, Math.max(runs.get(tile) || 0, tiles));
            ents.push({ x: be16(anim, e), y: be16(anim, e + 2), tile, attr: be16(anim, e + 6) });
        }
        frames.push(ents);
    }
    // lay the tiles out: a run inside an earlier one shares its tiles (addframe2 shares tiles the same way)
    const sorted = [...runs.entries()].sort((a, b) => a[0] - b[0]);
    const place = new Map();
    const chunks = [];
    let next = 0, curFrom = -1, curEnd = -1, curAt = 0;
    for (const [t, n] of sorted) {
        if (t >= curFrom && t + n <= curEnd) { place.set(t, curAt + (t - curFrom)); continue; }
        if (t < curEnd) {                              // overlaps the run before: extend it
            const add = t + n - curEnd;
            chunks.push(anim.subarray(0xA + curEnd * 32, 0xA + (curEnd + add) * 32));
            place.set(t, curAt + (t - curFrom));
            next += add; curEnd += add; continue;
        }
        chunks.push(anim.subarray(0xA + t * 32, 0xA + (t + n) * 32));
        place.set(t, next);
        curFrom = t; curEnd = t + n; curAt = next; next += n;
    }
    if (next >= TILEBASE) throw new Error('fight: too many NHLPA 93 tiles');
    const tiles = Buffer.concat(chunks);
    const h = (v) => '$' + (v & 0xFFFF).toString(16).toUpperCase();
    L.push(`;from ${path.basename(from)} (frame shift ${shift}): ${frames.length} frames, ${next} tiles`);
    L.push(`Fight93Inj\tequ\t${SPFPen - SPFgloves + 1}\t\t\t\t;Fight93Frames' first injured-on-the-ice frame (94's SPFinjury1)`);
    L.push('Fight93Frames\t\t\t\t\t;frame 0 empty, the gloves and fight frames SPFgloves..SPFPen-1 as 1-24, then 93\'s SPFinjury1..+11;');
    L.push('\t\t\t\t\t\t\t\t;94\'s frame table format, tile words from $4000 = Fight93Tiles (FightTileAddr)');
    const N = frames.length + 1;
    let off = (N + 1) * 2;
    const offs = [off];                                // frame 0: empty
    for (const ents of frames) { offs.push(off); off += ents.length * 8; }
    offs.push(off);
    for (let i = 0; i < offs.length; i += 12) L.push('\tdc.w\t' + offs.slice(i, i + 12).map(h).join(','));
    frames.forEach((ents, k) => {
        L.push(`;frame ${want[k]} (93's)`);
        for (const e of ents) L.push(`\tdc.w\t${h(e.x)},${h(e.y)},${h(TILEBASE + place.get(e.tile))},${h(e.attr)}`);
    });
    L.push('Fight93Tiles');
    for (let i = 0; i < tiles.length; i += 32) L.push('\tdc.l\t' + [0, 1, 2, 3, 4, 5, 6, 7].map((j) => '$' + tiles.readUInt32BE(i + j * 4).toString(16).toUpperCase().padStart(8, '0')).join(','));
    // the ratings
    const R = ratings(rom93);
    L.push(`;fight ratings: ${R.players} players read (${R.how[93]} from NHLPA 93, ${R.how.pim} from penalty minutes, ${R.how.cart} kept), ${R.rows.length} differ from the cartridge's`);
    L.push(`FightRateCount\tequ\t${R.rows.length}`);
    L.push('FightRateTable\t\t\t\t\t;name hash (sorted), rating (even, NHLPA 93\'s scale): 4 bytes each');
    for (let i = 0; i < R.rows.length; i += 8) L.push('\tdc.w\t' + R.rows.slice(i, i + 8).map(([k, e]) => `${h(k)},${h(e.v)}`).join(','));
    fs.writeFileSync(file, L.join('\r\n') + '\r\n', 'latin1');
    console.log(`fight: ${['NHL 93', 'NHL 92', 'On', 'Arcade'][STYLES[style]]} fights, ${frames.length} NHLPA 93 frames, ${next} tiles, ${R.rows.length} fight ratings (${R.how[93]} from NHLPA 93 of ${R.players}), from ${path.basename(from)}`);
}
if (require.main === module) main();
module.exports = { readTeams, hashOf, ratings, find93 };
