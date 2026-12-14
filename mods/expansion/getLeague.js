// The expansion mod's prebuild: the league to put in the ROM, into output/obj/ where the build includes it.
//
//   LEAGUE_SET=FOLDER   a league folder (a roster set: teams.csv, players.csv, art/ ...; npm run league:new makes one). Every
//                       rule it breaks for the cartridge is listed (tools/league/check.js, the same as npm run league:check)
//                       and the build stops; what the cartridge leaves out of it is said as warnings. The native port's
//                       build/romleague then writes it as the cartridge's tables (league.inc, league.bin, league.rel).
//   LEAGUE_DIR=FOLDER   romleague's output already made (league.inc, league.bin and league.rel), as before.
//   LEAGUE_CREST=turned with LEAGUE_SET: each team's centre ice crest from the folder's art/ice/turned/ (its logo turned as its
//                       arena paints it) where it has one, art/ice/ elsewhere (romleague --ice turned).
//   LEAGUE_CREST=full: art/ice/full/ (Realistic + text: whole circle with arena text; romleague --ice full).
//   LEAGUE_CREST=realistic: art/ice/realistic/ (Realistic: the logo alone in the stock ring; romleague --ice realistic).
//                       Both are whole-circle pictures laid by the split loader (docs/CENTRE_ICE_ROM.md).
//   LEAGUE_SET=A;B;...  several rosters in one ROM (any team counts, each with its own format.ini rules): tools/league/multi.js
//                       lays them out alike; roster 1 is the ROM's own, the others go in SSF2 banks the setup menu's Roster
//                       line pages in (mods/rosters).
//   LEAGUE_FILES=none   leave the league folder's own text files out of the ROM (they go in by default: tools/league/files.js,
//                       so the native port and NHL9XStudio can open the built ROM again as this league).
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const obj = path.join(ROOT, 'output', 'obj');
const sets = (process.env.LEAGUE_SET || process.env.league_set || '').split(';').map((x) => x.trim()).filter(Boolean);
const set = sets[0];
let dir = process.env.LEAGUE_DIR || process.env.league_dir;
const season = (process.env.NHL94_MODS || '').split(',').includes('season');
const fourlines = (process.env.NHL94_MODS || '').split(',').includes('fourlines');
// with the colourcards mod the league's photos are its art/photos/cart ones in colour (romleague --photos cart), laid by
// the build in the first MB's free room and after the PC sprites pool (league_photos_low.asm, league_photos_win.asm)
const colour = (process.env.NHL94_MODS || '').split(',').includes('colourcards');
// photos for each team's first line only (romleague --starters; the rest show the cartridge's stand-ins, NoPicSkater/
// NoPicGoalie by hand) on every size but the unlimited one (PCS_SIZE 999), unless LEAGUE_PHOTO_SET says
const photoSet = process.env.LEAGUE_PHOTO_SET || '';
const starters = photoSet === 'starters' || (photoSet !== 'all' && Number(process.env.PCS_SIZE || 0) !== 999);

const rostersDir = path.join(obj, 'rosters');
const modsLib = require('../../tools/mods.lib');
const buildMods = (process.env.NHL94_MODS || '').split(',').filter(Boolean);
// several rosters with the rink-art mod: each roster's own rink (its format.ini [rules] rink: cartridge, solid or modern;
// none: the build's) and, with the arenas mod, the arena rinks drawn from it: parts of each roster's league (multi.js),
// so window 2 brings them with the roster. LgRinkPic / LgRinkRev (graphics94.asm's Rinktilelist / RevRinkTilelist) and
// LgArenaData (league_arenas.asm: each arena's record, its map, its reverse record as an offset). Returns the parts or null
function rosterRinks() {
    if (!buildMods.includes('rink-art')) return null;
    const { redrawBoth, arenaMaps } = require('../rink-art/rinkArt');
    const GFX = path.join(ROOT, 'Extracted', 'NHL94', 'Graphics');
    const styles = { cartridge: [], solid: ['rink-solid'], modern: ['rink-modern', 'rink-solid'] };
    const arenas = buildMods.includes('arenas');
    // (every roster on the build's own rink: none of this; the arenas mod then reads Arenas.asm, gated by each roster's rule)
    const styleOf = (d) => { const r = modsLib.leagueRules(d).rink; return r in styles ? r : 'build'; };
    if (new Set(sets.map(styleOf)).size === 1) {
        const own = styleOf(sets[0]);
        const mine = buildMods.includes('rink-modern') ? (buildMods.includes('rink-solid') ? 'modern' : 'modern-dithered') : buildMods.includes('rink-solid') ? 'solid' : 'cartridge';
        if (own === 'build' || own === mine) return null;
    }
    const pcs = buildMods.includes('pcsprites');
    const benchOf = [];
    let arenaIdx = null;
    const bufs = sets.map((d) => {
        const rink = modsLib.leagueRules(d).rink;
        const mods = rink in styles ? buildMods.filter((m) => m !== 'rink-solid' && m !== 'rink-modern').concat(styles[rink]) : buildMods;
        const pics = {}, bench = [];
        const drawn = redrawBoth((name) => fs.readFileSync(path.join(GFX, `${name}.map.jim`)), { mods, crease: process.env.RINK_CREASE });
        for (const name of ['IceRink94', 'IceRink94Reverse']) {
            const r = drawn[name];
            pics[name] = r.jim; bench.push(JSON.stringify(r.bench || null));
        }
        const out = [pics.IceRink94, pics.IceRink94Reverse];
        // (the PC sprites' bench tiles, RinkBench.asm's lists, are this rink's: two blocks, home then visitors, forward
        // rink then reverse, each list ending -1; benchOf: the words of each block, to pad them alike)
        if (pcs) {
            const words = (b, s) => (b ? b[s].flat() : []).concat(-1);
            const blk = bench.map((b) => { const B = JSON.parse(b); return [...words(B, 'home'), ...words(B, 'vis')]; });
            benchOf.push(blk);
        }
        if (arenas) {
            const a = arenaMaps(pics);
            // (Arenas.asm's records, laid as bytes: dc.l 0, the map's offset, 5 words, the reverse record (an offset here);
            // then the map)
            const recs = [...a.asm.replace(/\r/g, '').matchAll(/^(Arena\w+)\t[^\n]*\n\tdc\.l\t0,[^\n]+\n\tdc\.w\t([\d,]+)\n\tdc\.l\t(\w+)\n\w+\tincbin\t[^\n]*\\(\w+\.map)/gm)];
            if (recs.length !== 6) throw new Error('rinkArt.js arenaMaps: its Arenas.asm is not the 6 records this reads');
            const at = {}, parts = [];
            let o = 0;
            for (const [, nm, words, , file] of recs) { at[nm] = o; o += 22 + a.files[file].length; o += o & 1; }
            for (const [, nm, words, rev, file] of recs) {
                const b = Buffer.alloc(22);
                b.writeUInt32BE(22, 4);
                words.split(',').forEach((w, j) => b.writeUInt16BE(Number(w), 8 + 2 * j));
                b.writeInt32BE(at[rev] - at[nm], 18);
                parts.push(b, a.files[file]);
                if ((22 + a.files[file].length) & 1) parts.push(Buffer.alloc(1));
            }
            out.push(Buffer.concat(parts));
            const idx = ['ArenaBOS', 'ArenaBUF', 'ArenaCHI'].map((n) => at[n]).join(',');
            if (arenaIdx === null) arenaIdx = idx; else if (arenaIdx !== idx) throw new Error('the arena records differ in size between rosters');
        }
        return out;
    });
    if (arenas) {
        const at = arenaIdx.split(',').map(Number);
        fs.mkdirSync(path.join(ROOT, 'modsrc', 'expansion'), { recursive: true });
        fs.writeFileSync(path.join(ROOT, 'modsrc', 'expansion', 'league_arenas.asm'), [
            ';\tmods/expansion (getLeague.js): the arenas mod with several rosters: the arena rinks are in each roster\'s league',
            ';\t(LgArenaData), drawn from its own rink; the home teams are each roster\'s (LgArenaTeams)',
            'ArenaTeams\t\t\t\t\t\t;the arenas (in LgArenaTeams\' order); ends with -1',
            ...at.map((o, j) => `\tdc.w\t${j}\n\tdc.l\tLgArenaData+${o}`), '\tdc.w\t-1', ''].join('\r\n'), 'latin1');
    }
    // (moddefs.inc: ROSTERRINKS 1, tools/build.js wrote 0)
    const defs = path.join(ROOT, 'modsrc', 'moddefs.inc');
    fs.writeFileSync(defs, fs.readFileSync(defs, 'latin1').replace(/^ROSTERRINKS\tequ\t0/m, 'ROSTERRINKS\tequ\t1'), 'latin1');
    const names = ['LgRinkPic', 'LgRinkRev'];
    if (arenas) names.push('LgArenaData');
    if (pcs) {   // (LgRinkBench: the forward block, then the reverse one, each at the most words any roster's has)
        const most = [0, 1].map((j) => Math.max(...benchOf.map((b) => b[j].length)));
        benchOf.forEach((b, k) => {
            const buf = Buffer.alloc(2 * (most[0] + most[1]));
            b[0].forEach((w, i) => buf.writeInt16BE(w, 2 * i));
            b[1].forEach((w, i) => buf.writeInt16BE(w, 2 * (most[0] + i)));
            bufs[k].push(buf);
        });
        names.push('LgRinkBench');
        fs.mkdirSync(path.join(ROOT, 'modsrc', 'expansion'), { recursive: true });
        fs.writeFileSync(path.join(ROOT, 'modsrc', 'expansion', 'league_bench.asm'), [
            ';\tmods/expansion (getLeague.js): the PC sprites\' bench tiles with several rosters: each roster\'s rink\'s, in its league',
            'RinkBenchH\tequ\tLgRinkBench\t\t\t;home, then the visitors (each list ends -1)',
            `RinkBenchHR\tequ\tLgRinkBench+${2 * most[0]}\t;the reverse rink's`, ''].join('\r\n'), 'latin1');
    }
    return { names, bufs, dma: ['LgRinkPic', 'LgRinkRev'] };
}
fs.rmSync(rostersDir, { recursive: true, force: true });
const rosterNames = [];
if (set) {
    const { checkFolder } = require('../../tools/league/check');
    const outs = [];
    sets.forEach((one, k) => {
        const out = path.join(ROOT, 'output', k ? `league-build-${k + 1}` : 'league-build');
        fs.rmSync(out, { recursive: true, force: true });
        const r = checkFolder(one, { season, fourlines, out, photos: colour ? 'cart' : '', starters });
        for (const l of r.lines) console.log(l);
        if (r.errors) {
            console.error(`\n${one}: ${r.errors} rule${r.errors === 1 ? '' : 's'} broken for the cartridge${season ? ' with the season' : ''} (above). ` +
                'Fix them in the league folder (or NHL9XStudio\'s League editor) and build again.');
            process.exit(1);
        }
        if (!r.league) { console.error('the native port (beside this repository, or PORT_DIR) with its build/romleague, and your NHL 94 ROM, are needed to build a league folder (the note above says which is missing)'); process.exit(1); }
        outs.push(r.league);
        const nm = (fs.readFileSync(path.join(r.league, 'league.inc'), 'latin1').match(/^;\s*The league of the roster set (.*?) \(/m) || [])[1];
        rosterNames.push(nm || path.basename(path.resolve(one)));
    });
    dir = outs[0];
    if (outs.length > 1) {   // (several rosters: one layout; roster 1 is the ROM's own, the others' league.bin/rel in output/obj/rosters/K)
        const { layout } = require('../../tools/league/multi');
        const lay = path.join(ROOT, 'output', 'league-multi');
        fs.rmSync(lay, { recursive: true, force: true });
        let r;
        try { r = layout(outs, lay, sets.map((d) => modsLib.rulesBytes(modsLib.leagueRules(d))), rosterRinks()); } catch (e) { console.error(`LEAGUE_SET: ${e.message}`); process.exit(1); }
        console.log(`${outs.length} rosters, each ${r.bytes} bytes at $100000 (one SSF2 bank each past the first); their photos ${r.photos} bytes (${r.photosEach.reduce((a, b) => a + b, 0)} without sharing)`);
        if (r.teamsDiffer.length && (process.env.NHL94_MODS || '').split(',').includes('pcsprites'))
            console.log(`warning pcsprites: the PC jerseys are roster 1's, by team number; ${r.teamsDiffer.map((d) => path.basename(d)).join(', ')} list other teams or another order, whose players wear roster 1's jerseys of that number`);
        dir = r.rosters[0];
        r.rosters.slice(1).forEach((d, k) => {
            const o = path.join(rostersDir, String(k + 2));
            fs.mkdirSync(o, { recursive: true });
            for (const f of ['league.bin', 'league.rel']) fs.copyFileSync(path.join(d, f), path.join(o, f));
        });
    }
}
if (!dir || !['league.inc', 'league.bin'].every((f) => fs.existsSync(path.join(dir, f)))) {
    console.error('the expansion mod needs LEAGUE_SET: a league folder (npm run league:new -- FOLDER makes one from your ROM),\n' +
        'or LEAGUE_DIR: a folder with league.inc and league.bin (the native port: build/romleague ROM SET DIR).\n' +
        'New to this? `npm run league:sample` makes a sample 32-team league (mods/expansion/sample/README.md).');
    process.exit(1);
}
fs.mkdirSync(obj, { recursive: true });
for (const f of ['league.inc', 'league.bin', 'league.rel']) if (fs.existsSync(path.join(dir, f))) fs.copyFileSync(path.join(dir, f), path.join(obj, f));
{   // the photos in colour (romleague --photos cart), else none. Cut into pieces of whole photos (~32 KB): the build lays
    // as many as fit in the first MB's free room (league_photos_low.asm, mod.json "includeLowGap"), the rest after the
    // PC sprites pool (league_photos_win.asm, "includeWindow"; grey ones after the code: league_photos.asm); relocLeague.js points each photo at its piece (league-photos.json)
    const pf = path.join(dir, 'league-photos.bin'), raw = fs.existsSync(pf) ? fs.readFileSync(pf) : Buffer.alloc(0);
    // each colour photo packed (tools/photopack.js, a "CCLZ" record: about 55% of its size; colourcards' CcInflate reads
    // it); league-photos-map.json: [offset in league-photos.bin, offset here] a record, for relocLeague.js
    const parts = [], recMap = [];
    for (let o = 0, n = 0; o < raw.length; ) {
        const cclr = raw.toString('latin1', o, o + 4) === 'CCLR';
        const len = cclr ? 8 + 30 + 2 + 36 * 32 : 8 + 2 + 36 * 24;
        if (o + len > raw.length) { console.error(`league-photos.bin: no photo at offset ${o}`); process.exit(1); }
        const rec = cclr ? require('../../tools/photopack').packRecord(raw.subarray(o, o + len)) : raw.subarray(o, o + len);
        recMap.push([o, n]); parts.push(rec); o += len; n += rec.length;
    }
    const data = Buffer.concat(parts);
    const recLen = new Map(recMap.map(([, n], k) => [n, parts[k].length]));   // (a packed record's length, by its offset here)
    for (const f of fs.readdirSync(obj)) if (/^league-photos/.test(f)) fs.rmSync(path.join(obj, f), { force: true });
    // (a piece holds colour (CCLR) records only or grey ones only: a grey one is read by the game's own UnpackPicture,
    // so it stays below the SSF2 windows; colourcards' reader pages the windows home, so colour pieces may go there)
    const pieces = [], colourPiece = [];
    for (let o = 0, start = 0, kind = null; o <= data.length; ) {
        const cclr = o < data.length && data.toString('latin1', o, o + 4) === 'CCLZ';
        if (o === data.length || o - start >= 0x8000 || (o > start && cclr !== kind)) {
            if (o > start) { pieces.push([start, o - start]); colourPiece.push(kind); fs.writeFileSync(path.join(obj, `league-photos-${pieces.length - 1}.bin`), data.subarray(start, o)); }
            start = o;
            if (o === data.length) break;
        }
        kind = cclr;
        const len = cclr ? (recLen.get(o) || 0)
            : data.subarray(o, o + 8).every((x) => !x) && data.readUInt16BE(o + 8) === 0x24 ? 8 + 2 + 36 * 24 : 0;
        if (!len || o + len > data.length) { console.error(`league-photos.bin: no photo at offset ${o}`); process.exit(1); }
        o += len;
    }
    fs.writeFileSync(path.join(obj, 'league-photos.json'), JSON.stringify(pieces));
    fs.writeFileSync(path.join(obj, 'league-photos-map.json'), JSON.stringify(recMap));
    const exp = path.join(ROOT, 'modsrc', 'expansion'), crlf = (l) => l.join('\r\n') + '\r\n';
    fs.mkdirSync(exp, { recursive: true });
    // low: piece k while it and every piece before it fit below $100000 (a 256 byte margin, so no pass of the assembler
    // decides otherwise); LgPhLowK: 1 where piece k went low
    const low = [';\tmods/expansion: the league\'s colour photos that fit in the first MB\'s free room (getLeague.js)', 'LgPhLow\tset\t1'];
    const high = [';\tmods/expansion: the league\'s grey photos that did not fit in the first MB (getLeague.js)'];
    // window: the colour ones that did not fit, after the PC sprites pool (mod.json "includeWindow": may pass $300000)
    const win = [';\tmods/expansion: the league\'s colour photos that did not fit in the first MB (getLeague.js; read by colourcards\'',
        ';\tCcUnpack with SSF2 windows 6 and 7 paged home)'];
    pieces.forEach(([, n], k) => {
        // (a colour piece never goes low: they all fit the window area, and the first MB's room goes to the mods' code
        // and data instead (tools/build.js lowFill), which moves the PC sprites pool down: more base templates)
        if (colourPiece[k]) low.push(`LgPhLow${k}\tequ\t0`);
        else low.push(`\tIF LgPhLow&((*+${n})<=$FFF00)`, `LgPhotos${k}`, `\tincbin\t..\\output\\obj\\league-photos-${k}.bin`, '\tELSE', 'LgPhLow\tset\t0', '\tENDIF', `LgPhLow${k}\tequ\tLgPhLow`);
        (colourPiece[k] ? win : high).push(`\tIF LgPhLow${k}=0`, `LgPhotos${k}`, `\tincbin\t..\\output\\obj\\league-photos-${k}.bin`, '\tENDIF');
    });
    fs.writeFileSync(path.join(exp, 'league_photos_low.asm'), crlf(low), 'latin1');
    fs.writeFileSync(path.join(exp, 'league_photos.asm'), crlf(high), 'latin1');
    fs.writeFileSync(path.join(exp, 'league_photos_win.asm'), crlf(win), 'latin1');
    if (data.length) console.log(`league photos in colour: ${data.length} bytes in ${pieces.length} pieces`);
    else if (colour) console.log('warning colourcards: the league has no colour photos (art/photos/cart): its photos stay grey');
}
console.log(`league from ${dir}: ${fs.statSync(path.join(obj, 'league.bin')).size} bytes`);
{   // the rosters' names (mods/rosters rosters94.asm): upper case (small font), the setup menu's Roster line values (20
    // characters: a long name's season "2026-27" as "26-27") and the save pop-up's (setup font, 30 characters)
    const names = rosterNames.length ? rosterNames : [path.basename(path.resolve(dir))];
    const txt = (n) => n.toUpperCase().replace(/[^A-Z0-9 .\-]/g, ' ').slice(0, 34);   // (the small font's characters)
    const short = (n) => { let s = n.replace(/[^A-Za-z0-9 .\-]/g, ' ').replace(/\s+/g, ' ').trim(); if (s.length > 20) s = s.replace(/\b(?:19|20)(\d\d)-(\d\d)\b/, '$1-$2'); return s.slice(0, 20).padEnd(20); };
    fs.writeFileSync(path.join(ROOT, 'modsrc', 'expansion', 'league_rosters.asm'), [
        ';\tmods/expansion: the rosters of this ROM (getLeague.js, LEAGUE_SET=A;B;...)',
        `LgRostersBuilt\tequ\t${names.length}`, 'LgRosterNames', ...names.map((n) => `\tdc.b\t'${txt(n)}',0`), '\teven',
        'LgRosterStrings', ...names.map((n) => `\tString\t'${short(n)}'`), '\teven',
        'LgRosterTitles', ...names.map((n) => `\tdc.b\t'${n.replace(/[^A-Za-z0-9 .\-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 30)}',0`), '\teven', ''].join('\r\n'), 'latin1');
}
const keep = set && (process.env.LEAGUE_FILES || process.env.league_files || '') !== 'none';
const files = require('../../tools/league/files').block(keep ? set : null);
fs.writeFileSync(path.join(obj, 'league-files.bin'), files);
console.log(keep ? `league files from ${set}: ${files.length} bytes (LEAGUE_FILES=none leaves them out)` : 'league files: none in the ROM');
