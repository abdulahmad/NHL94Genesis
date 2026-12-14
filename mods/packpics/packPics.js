// packPics.js (prebuild, run after every other mod's prebuild: mod.json "prebuildLast"): packs the tiles of the menu
// and season screen pictures with EA's own tile bytecode, the form DecompressGraphics already unpacks (bit 15 of
// the tile count word), so the ROM gains no code. Each picture keeps its palette and map; only its tile block
// shrinks, and the palette and map offsets at its start move with it.
//
// Only pictures whose tiles reach the VDP through DecompressGraphics (label+8, or dobitmap with the jim's own
// header) are packed: the PACK list below, plus every season screen picture (Extracted\NHL94\Season\) that passes
// the same check. A picture is left as it is when any source line uses its label with an offset other than +8,
// in an equ, or near a raw tile read (jimtiles); the in-game pictures (rink, refs, fonts read by the pad
// display, team blocks, face-off) are never packed, so play never unpacks anything new.
//
// With a league (the expansion mod), a picture its tables point into stays as it is: the league's pointers are the
// cartridge's addresses (league.bin + league.rel, league.inc, each roster's in rosters/K), found in the retail ROM, and
// relocLeague.js checks the bytes at each one. The rest of the pictures pack as without a league.
//
// Writes output/packpics/<label>.jim and points the incbin lines of the build's source (modsrc/) at them; the
// stock files in Extracted/ are untouched. output/packpics/packed.txt lists each picture's sizes.
'use strict';
const fs = require('fs');
const path = require('path');
const { encode, decode } = require('../../tools/eapack.js');

const ROOT = path.join(__dirname, '..', '..');
const MODSRC = path.join(ROOT, 'modsrc');
const OUT = path.join(ROOT, 'output', 'packpics');

// stock menu pictures (src/graphics94.asm labels)
const PACK = new Set([
    'TitleScreenImg', 'NHLShieldImg', 'PAlogoImg', 'TitleImg', 'EASportsSplashMap', 'HiScoreImg',
    'GameSetUpMap', 'GameSetUpMap2', 'SetupMenuMap', 'SetupFramerMap', 'LogoBoxMap', 'EASportsBGMap',
    'PlayerCardsScreenPic', 'NHLLogoMap', 'RonBarrMap', 'ScoresMap', 'BigFontMap', 'PrintFont2Map',
    'TeamLogoANH', 'TeamLogoBOS', 'TeamLogoBUF', 'TeamLogoCGY', 'TeamLogoCHI', 'TeamLogoDET', 'TeamLogoEDM',
    'TeamLogoFLA', 'TeamLogoHFD', 'TeamLogoNYI', 'TeamLogoLA', 'TeamLogoDAL', 'TeamLogoMTL', 'TeamLogoNJ',
    'TeamLogoNYR', 'TeamLogoOTW', 'TeamLogoPHI', 'TeamLogoPIT', 'TeamLogoQUE', 'TeamLogoSJ', 'TeamLogoSTL',
    'TeamLogoTB', 'TeamLogoTOR', 'TeamLogoVAN', 'TeamLogoWSH', 'TeamLogoWPG', 'TeamLogoASE', 'TeamLogoASW',
    'Teamblocksmap', 'TeamBitmaps',   // (the team blocks: menus, season screens and the scouting / intermission pages)
]);
const SEASON = /\\Extracted\\NHL94\\Season\\[^\\]+\.map\.jim$/i;
// never: read raw somewhere (or in play)
const NEVER = /^(Rinktilelist|RevRinkTilelist|IceRinkHorMap|NHLPALogoMap|SmallFontMap|FaceOffMap|RefsMap|RefMap2|EnergyBarMap|EASportsMap|Arrowsmap|ReplayMap|FramerMap|HotMap|ColdMap)$/;

// the pictures this build's mods drop (mod.json "drops"; tools/build.js removes them after the prebuilds): not packed,
// so packed.txt counts only what the ROM carries
const DROPS = [];
const PICKED = new Set((process.env.NHL94_MODS || '').split(',').filter(Boolean));
for (const m of PICKED.size ? require('../../tools/mods.lib.js').list().filter((x) => PICKED.has(x.name)) : []) {   // (family folders too)
    const name = m.name;
    for (const d of m.drops || []) {
        const r = /^\/(.*)\/$/.exec(d);
        DROPS.push({ mod: name, test: r ? ((x) => new RegExp(r[1]).test(x)) : ((x) => x === d) });
    }
}

function walk(dir) {
    const r = [];
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) { if (!/^(segacd|cdmods)$/i.test(e.name)) r.push(...walk(p)); }
        else if (/\.(asm|inc)$/i.test(e.name) && !/cd\.asm$/i.test(e.name)) r.push(p);
    }
    return r;
}

const files = walk(MODSRC).map((f) => ({ f, text: fs.readFileSync(f, 'latin1') }));
// each picture: label, the incbin line's file and place
const pics = [];
for (const s of files) {
    const lines = s.text.split('\n');
    for (let i = 0; i < lines.length; i++) {
        const m = lines[i].match(/^(\s+incbin\s+)(\S+\.map\.jim)/i);
        if (!m) continue;
        let j = i - 1;
        while (j >= 0 && (/^\s*$/.test(lines[j]) || /^\s*;/.test(lines[j]))) j--;
        const lab = j >= 0 && lines[j].match(/^([A-Za-z_]\w*)\s*(;.*)?\r?$/);
        if (!lab) continue;
        pics.push({ label: lab[1], file: m[2], src: s, line: i });
    }
}

// a label's uses: any with an offset other than +8, an equ, or a raw tile read nearby rules it out
function safe(label, depth = 0) {
    const re = new RegExp(`\\b${label}\\b`);
    for (const s of files) {
        const lines = s.text.split('\n');
        for (let i = 0; i < lines.length; i++) {
            const code = lines[i].split(';')[0];
            if (!re.test(code) || /^\w/.test(code) && code.match(/^(\w+)/)[1] === label) continue;
            if (/\bincbin\b/i.test(code)) continue;
            if (new RegExp(`\\b${label}\\s*[+-](?!\\s*8\\b)`).test(code)) return `${path.basename(s.f)}:${i + 1} offset`;
            const alias = code.match(new RegExp(`^(\\w+)\\s+equ\\s+${label}\\s*$`, 'i'));
            if (alias) { const w = depth < 3 ? safe(alias[1], depth + 1) : 'alias of an alias'; if (w) return w; continue; }   // (SeasonTeamblocks)
            if (/\bequ\b/i.test(code)) return `${path.basename(s.f)}:${i + 1} equ`;
            const near = lines.slice(i, i + 4).map((l) => l.split(';')[0]).join(' ');
            if (/jimtiles/.test(near)) return `${path.basename(s.f)}:${i + 1} raw tiles`;
        }
    }
    return '';
}

// the league's pointers into the cartridge's first 1 MB (retail addresses), and where each picture sits in the retail ROM
const OBJ = path.join(ROOT, 'output', 'obj');
function leaguePointers() {
    if (!fs.existsSync(path.join(OBJ, 'league.inc'))) return null;
    const ptrs = [];
    const dirs = [OBJ, ...(fs.existsSync(path.join(OBJ, 'rosters')) ? fs.readdirSync(path.join(OBJ, 'rosters')).map((k) => path.join(OBJ, 'rosters', k)) : [])];
    for (const d of dirs) {
        if (!fs.existsSync(path.join(d, 'league.rel'))) continue;
        const lb = fs.readFileSync(path.join(d, 'league.bin'));
        for (const line of fs.readFileSync(path.join(d, 'league.rel'), 'latin1').split(/\r?\n/)) {
            const r = line.match(/^(abs|rel) ([0-9A-F]+)$/);
            if (!r) continue;
            const off = parseInt(r[2], 16), v = lb.readUInt32BE(off), at = 0x100000 + off;
            ptrs.push({ v: r[1] === 'abs' ? v : (at + (v | 0)) >>> 0, at, dir: d });
        }
    }
    const inc = new Map();
    for (const line of fs.readFileSync(path.join(OBJ, 'league.inc'), 'latin1').split(/\r?\n/)) {
        const r = line.match(/^(Lg[A-Za-z0-9_]+) equ \$([0-9A-F]+)$/);
        if (r && r[1] !== 'LgBytes') { inc.set(r[1], parseInt(r[2], 16)); ptrs.push({ v: parseInt(r[2], 16), at: -1 }); }
    }
    // (the league directory, for tools that read a built ROM back: its pointers to a whole picture, at its start, still
    // find it packed, as they find EA's own packed pictures; relocLeague.js takes those as they are)
    const dirFrom = inc.get('LgDirectory') || Infinity;
    const dirTo = Math.min(...[...inc.values()].filter((v) => v > dirFrom), 0x100000 + fs.readFileSync(path.join(OBJ, 'league.bin')).length);
    for (const q of ptrs) q.inDir = q.dir === OBJ && q.at >= dirFrom && q.at < dirTo;
    return ptrs.filter((q) => q.v && q.v < 0x100000);
}
const LEAGUE = leaguePointers();
let RETAIL = null;
if (LEAGUE) { try { RETAIL = require('../../tools/roms.js').romPath('retail'); } catch (e) { /* (said below) */ } }   // (the retail ROM under any name)
const retailRom = RETAIL && fs.existsSync(RETAIL) ? fs.readFileSync(RETAIL) : null;
/** why a picture stays raw for the league ('' = it can pack) */
function leagueHolds(jim) {
    if (!LEAGUE || !LEAGUE.length) return '';
    if (!retailRom) return 'a league, and no nhl94retail.bin to find its pointers in';
    const at = retailRom.indexOf(jim);
    if (at < 0 || at >= 0x100000) return '';   // (not the cartridge's own bytes, a season screen's from NHL 95: no league pointer can land in it)
    const hit = LEAGUE.find((q) => q.v >= at && q.v < at + jim.length && !(q.inDir && q.v === at));
    return hit === undefined ? '' : `the league points into it ($${hit.v.toString(16).toUpperCase()})`;
}

fs.mkdirSync(OUT, { recursive: true });
const report = [];
let before = 0, after = 0;
const edits = new Map();   // file -> lines
for (const p of pics) {
    if (NEVER.test(p.label)) continue;
    if (!PACK.has(p.label) && !SEASON.test(p.file)) continue;
    const drop = DROPS.find((d) => d.test(p.label));
    if (drop) { report.push(`skip ${p.label}: dropped by ${drop.mod}`); continue; }
    const why = safe(p.label);
    if (why) { report.push(`skip ${p.label}: ${why}`); continue; }
    const jim = fs.readFileSync(path.join(MODSRC, p.file.replace(/\\/g, '/')));
    const pal = jim.readUInt32BE(0), map = jim.readUInt32BE(4), count = jim.readUInt16BE(8);
    if (count & 0x8000) { report.push(`skip ${p.label}: packed already`); continue; }
    const held = leagueHolds(jim);
    if (held) { report.push(`skip ${p.label}: ${held}`); continue; }
    const tilesEnd = 10 + count * 32;
    if (pal < tilesEnd || map < tilesEnd || jim.length < tilesEnd) { report.push(`skip ${p.label}: palette or map inside the tiles`); continue; }
    const tiles = jim.subarray(10, tilesEnd);
    let packed = encode(tiles);
    const back = decode(packed);
    if (back.end !== packed.length || !back.data.equals(tiles)) throw new Error(`packpics: ${p.label} does not unpack to its tiles`);
    if (packed.length & 1) packed = Buffer.concat([packed, Buffer.from([0])]);   // the palette and map stay on even addresses
    const delta = tilesEnd - (10 + packed.length);
    if (delta < 16) { report.push(`skip ${p.label}: packs to ${packed.length} of ${tiles.length} bytes`); continue; }
    const head = Buffer.alloc(10);
    head.writeUInt32BE(pal - delta, 0);
    head.writeUInt32BE(map - delta, 4);
    head.writeUInt16BE(count | 0x8000, 8);
    const out = Buffer.concat([head, packed, jim.subarray(tilesEnd)]);
    fs.writeFileSync(path.join(OUT, `${p.label}.jim`), out);
    before += jim.length; after += out.length;
    report.push(`${p.label}\t${jim.length}\t${out.length}\t${p.file}`);
    if (!edits.has(p.src)) edits.set(p.src, p.src.text.split('\n'));
    const lines = edits.get(p.src);
    lines[p.line] = lines[p.line].replace(p.file, `..\\output\\packpics\\${p.label}.jim`);
}
for (const [s, lines] of edits) fs.writeFileSync(s.f, lines.join('\n'), 'latin1');
report.push(`total ${before} -> ${after} bytes, ${before - after} saved`);
fs.writeFileSync(path.join(OUT, 'packed.txt'), report.join('\n') + '\n');
console.log(`packpics: ${report.filter((l) => /\t/.test(l)).length} pictures packed, ${before - after} bytes saved (output/packpics/packed.txt)`);
for (const l of report.filter((x) => /^skip/.test(x))) console.log(`  ${l}`);
