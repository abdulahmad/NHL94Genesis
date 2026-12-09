// The expansion mod's prebuild: the league to put in the ROM, into output/obj/ where the build includes it.
//
//   LEAGUE_SET=FOLDER   a league folder (a roster set: teams.csv, players.csv, art/ ...; npm run league:new makes one). Every
//                       rule it breaks for the cartridge is listed (tools/league/check.js, the same as npm run league:check)
//                       and the build stops; what the cartridge leaves out of it is said as warnings. The native port's
//                       build/romleague then writes it as the cartridge's tables (league.inc, league.bin, league.rel).
//   LEAGUE_DIR=FOLDER   romleague's output already made (league.inc, league.bin and league.rel), as before.
//   LEAGUE_CREST=turned with LEAGUE_SET: each team's centre ice crest from the folder's art/ice/turned/ (its logo turned as its
//                       arena paints it) where it has one, art/ice/ elsewhere (romleague --ice turned).
//   LEAGUE_CREST=full: art/ice/full/ (split full-circle crest; romleague --ice full). When the set has
//                       art/ice/rgba/, composeIceFull.py rebuilds art/ice/full/ from those layers and art/ice/text/
//                       before the pack, so the cartridge and the native port come from one picture.
//                       LEAGUE_CREST=realistic: art/ice/ only,
//                       built from quantized full-colour sources (romleague --ice realistic → same path as upright).
//   LEAGUE_FILES=none   leave the league folder's own text files out of the ROM (they go in by default: tools/league/files.js,
//                       so the native port and NHL9XStudio can open the built ROM again as this league).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const obj = path.join(ROOT, 'output', 'obj');
const set = process.env.LEAGUE_SET || process.env.league_set;
let dir = process.env.LEAGUE_DIR || process.env.league_dir;
const season = (process.env.NHL94_MODS || '').split(',').includes('season');
const fourlines = (process.env.NHL94_MODS || '').split(',').includes('fourlines');

if (set && (process.env.LEAGUE_CREST || process.env.league_crest || '') === 'full'
    && fs.existsSync(path.join(set, 'art', 'ice', 'rgba'))) {
    execFileSync('python3', [path.join(__dirname, 'tools', 'composeIceFull.py'), set, '--all'], { stdio: 'inherit' });
}
if (set) {
    const { checkFolder } = require('../../tools/league/check');
    const out = path.join(ROOT, 'output', 'league-build');
    fs.rmSync(out, { recursive: true, force: true });
    const r = checkFolder(set, { season, fourlines, out });
    for (const l of r.lines) console.log(l);
    if (r.errors) {
        console.error(`\n${set}: ${r.errors} rule${r.errors === 1 ? '' : 's'} broken for the cartridge${season ? ' with the season' : ''} (above). ` +
            'Fix them in the league folder (or NHL9XStudio\'s League editor) and build again.');
        process.exit(1);
    }
    if (!r.league) { console.error('the native port (beside this repository, or PORT_DIR) and your NHL 94 ROM are needed to build a league folder'); process.exit(1); }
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
console.log(`league from ${dir}: ${fs.statSync(path.join(obj, 'league.bin')).size} bytes`);
const keep = set && (process.env.LEAGUE_FILES || process.env.league_files || '') !== 'none';
const files = require('../../tools/league/files').block(keep ? set : null);
fs.writeFileSync(path.join(obj, 'league-files.bin'), files);
console.log(keep ? `league files from ${set}: ${files.length} bytes (LEAGUE_FILES=none leaves them out)` : 'league files: none in the ROM');
