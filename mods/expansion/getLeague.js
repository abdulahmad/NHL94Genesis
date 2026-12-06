// The expansion mod's prebuild: copy the roster set's league (LEAGUE_DIR: a folder with league.inc, league.bin and
// league.rel, written by the C port's `build/romleague ROM SET DIR`) into output/obj/, where the build includes it.
const fs = require('fs');
const path = require('path');
const dir = process.env.LEAGUE_DIR || process.env.league_dir;
const obj = path.join(__dirname, '..', '..', 'output', 'obj');
if (!dir || !['league.inc', 'league.bin'].every((f) => fs.existsSync(path.join(dir, f)))) {
    console.error('the expansion mod needs LEAGUE_DIR: a folder with league.inc and league.bin (the C port: build/romleague ROM SET DIR).\n' +
        'New to this? `npm run league:sample` makes a sample 32-team league and prints the build command (mods/expansion/sample/README.md).');
    process.exit(1);
}
fs.mkdirSync(obj, { recursive: true });
for (const f of ['league.inc', 'league.bin', 'league.rel']) if (fs.existsSync(path.join(dir, f))) fs.copyFileSync(path.join(dir, f), path.join(obj, f));
console.log(`league from ${dir}: ${fs.statSync(path.join(obj, 'league.bin')).size} bytes`);
