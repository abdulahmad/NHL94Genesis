#!/usr/bin/env node
// npm run pcs:data [-- SET ...]: make the pcsprites mod's data (docs/PIPELINE.md, steps 1-5) for each league it is built
// with: 93-94 (the cartridge's and the Sega CD's rosters; the default) and a roster set's folder name (current, ...)
// -> output/pcs-<SET>/, which the mod's prebuild copies to output/pcs/ for a build with that league.
//   Reads: your NHL 95 PC disc (NHL95_ISO, else NHL95.iso in this folder or ../NHL94Genesis-C-Port/build/), the roster
//   sets (PCS_ROSTERS, else ../NHLClassic or ../nhl-classic classic/rosters-modern), the native port (beside this repo:
//   its PC-style gap pictures, and build/romleague for a league's palettes), EA-NHL-Tools (beside this repo) and
//   Extracted/ (npm run build:retail first). Python 3 with numpy and pycdlib. About 10 minutes a set.
//   93-94: PCS_NBASE=3 (the pool must end below $300000). A league set: PCS_NBASE=2 PCS_TABHIGH=1 MAXP=6 (the 12-08 league cartridge's "option B"); its pcsprites.csv picks apply.
const fs = require('fs'), path = require('path');
const { spawnSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..');
const TOOLS = path.join(__dirname, 'tools');
const first = (l) => l.filter(Boolean).find((p) => fs.existsSync(p));
const iso = first([process.env.NHL95_ISO, path.join(ROOT, 'NHL95.iso'), path.join(ROOT, '..', 'NHL94Genesis-C-Port', 'build', 'NHL95.iso')]);
const rosters = first([process.env.PCS_ROSTERS, ...['NHLClassic', 'nhl-classic'].map((d) => path.join(ROOT, '..', d, 'classic', 'rosters-modern'))]);
const py = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const die = (t) => { console.error(`pcs:data: ${t}`); process.exit(1); };
if (!iso) die('no NHL 95 PC disc: set NHL95_ISO, or put NHL95.iso in this folder');
if (!rosters) die('no roster sets: set PCS_ROSTERS (a folder with sets/<set>/pcjerseys.csv ...), or clone the roster sets beside this repo');
if (!fs.existsSync(path.join(ROOT, 'Extracted', 'NHL94', 'Graphics'))) die('no Extracted/NHL94/Graphics: npm run build:retail first');
const sets = process.argv.slice(2).length ? process.argv.slice(2) : ['93-94'];
const run = (args, env) => {
    console.log(`  ${py} ${args.join(' ')}`);
    const r = spawnSync(py, args, { cwd: TOOLS, stdio: 'inherit', env: { ...process.env, ...env } });
    if (r.status !== 0) die(`${args[0]} failed (${r.error ? r.error.message : 'exit ' + r.status})`);
};
for (const set of sets) {
    const work = path.join(ROOT, 'output', `pcs-work-${set}`), out = path.join(ROOT, 'output', `pcs-${set}`);
    const env = { PCS_ROSTERS: rosters, PCS_SET: set === '93-94' ? '93-94' : 'current', PCS_WORK: work, PCS_OUT: out };
    if (set !== '93-94') {
        const lg = path.join(rosters, 'sets', set);
        if (!fs.existsSync(path.join(lg, 'teams.csv'))) die(`no roster set ${set} in ${rosters}/sets`);
        const { checkFolder } = require('../../tools/league/check');
        const r = checkFolder(lg, { season: true, fourlines: true, out: path.join(work, 'league') });
        if (r.errors || !r.league) die(`the ${set} league could not be made (${r.errors ? r.errors + ' errors' : 'the native port\'s romleague or the NHL 94 ROM is missing'})`);
        Object.assign(env, { PCS_LEAGUE: lg, PCS_NBASE: '2', PCS_TABHIGH: '1', MAXP: '6' });
        fs.mkdirSync(work, { recursive: true });
        console.log(`pcs:data ${set}: ${lg}`);
        run(['lgpal.py', r.league], env);
    } else {
        // 3 base templates: the pool (about 290 KB a template) must end below $300000 (the SSF2 windows) after a full
        // set's code; 7 (the tools' default) is 2 MB and passes it in every build
        Object.assign(env, { PCS_NBASE: process.env.PCS_NBASE || '3' });
        fs.mkdirSync(work, { recursive: true }); console.log('pcs:data 93-94');
    }
    run(['extract.py', iso, path.join(work, 'pc95.pkl')], env);
    run(['group3.py'], env);
    run(['fallback2.py', '1.6'], env);
    run(['rom.py'], env);
    console.log(`pcs:data ${set}: output/pcs-${set}/`);
}
