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
//   LEAGUE_FILES=none   leave the league folder's own text files out of the ROM (they go in by default: tools/league/files.js,
//                       so the native port and NHL9XStudio can open the built ROM again as this league).
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const obj = path.join(ROOT, 'output', 'obj');
const set = process.env.LEAGUE_SET || process.env.league_set;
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

if (set) {
    const { checkFolder } = require('../../tools/league/check');
    const out = path.join(ROOT, 'output', 'league-build');
    fs.rmSync(out, { recursive: true, force: true });
    const r = checkFolder(set, { season, fourlines, out, photos: colour ? 'cart' : '', starters });
    for (const l of r.lines) console.log(l);
    if (r.errors) {
        console.error(`\n${set}: ${r.errors} rule${r.errors === 1 ? '' : 's'} broken for the cartridge${season ? ' with the season' : ''} (above). ` +
            'Fix them in the league folder (or NHL9XStudio\'s League editor) and build again.');
        process.exit(1);
    }
    if (!r.league) { console.error('the native port (beside this repository, or PORT_DIR) with its build/romleague, and your NHL 94 ROM, are needed to build a league folder (the note above says which is missing)'); process.exit(1); }
    dir = r.league;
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
const keep = set && (process.env.LEAGUE_FILES || process.env.league_files || '') !== 'none';
const files = require('../../tools/league/files').block(keep ? set : null);
fs.writeFileSync(path.join(obj, 'league-files.bin'), files);
console.log(keep ? `league files from ${set}: ${files.length} bytes (LEAGUE_FILES=none leaves them out)` : 'league files: none in the ROM');
