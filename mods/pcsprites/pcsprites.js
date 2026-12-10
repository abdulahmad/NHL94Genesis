// pcsprites prebuild: the data is made outside the repo (it comes from NHL 95 PC's pictures and the cartridge's
// sprites, so it is never committed). It is made per league (the jerseys differ): output/pcs-93-94/ for the
// cartridge's and the Sega CD's rosters, output/pcs-<league folder>/ for a league built with the expansion mod
// (LEAGUE_SET), e.g. output/pcs-current/. npm run pcs:data makes them (docs/PIPELINE.md). The build reads output/pcs/:
// this copies the league's set there (output/pcs/SET.txt names it). Data made by hand straight into output/pcs/
// (no SET.txt) is used as it is when no set for the league is there.
const fs = require('fs'), path = require('path');
const out = path.join(__dirname, '..', '..', 'output');
const dir = path.join(out, 'pcs');
const need = ['pcspool.bin', 'pcsteams.bin', 'pcstpl.bin', 'pcslut.bin', 'pcsgeom.bin', 'pcslst.bin', 'pcsclut.bin', 'pcscrest.bin', 'pcsfolut.bin', 'pcsnum.inc', 'pcsalts.bin', 'pcsjname.bin', 'pcsalut.bin', 'pcsanthem.bin', 'pcsacrest.bin'];
const set = process.env.LEAGUE_SET && (process.env.NHL94_MODS || 'expansion').split(',').includes('expansion') ? path.basename(path.resolve(process.env.LEAGUE_SET)) : '93-94';
const src = path.join(out, `pcs-${set}`);
const miss = (d) => need.filter((f) => !fs.existsSync(path.join(d, f)));
if (fs.existsSync(src) && !miss(src).length) {
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(src)) if (fs.statSync(path.join(src, f)).isFile()) fs.copyFileSync(path.join(src, f), path.join(dir, f));
    fs.writeFileSync(path.join(dir, 'SET.txt'), set + '\n');
    console.log(`pcsprites: the ${set} data (output/pcs-${set}/)`);
} else if (!fs.existsSync(path.join(dir, 'SET.txt')) && fs.existsSync(dir) && !miss(dir).length) {
    console.log('warning pcsprites: no output/pcs-' + set + '/: using output/pcs/ as it is (made by hand; it must be the ' + set + ' data)');
} else {
    console.error(`pcsprites: no PC sprite data for the ${set} league: output/pcs-${set}/ is ${fs.existsSync(src) ? 'missing ' + miss(src).join(', ') : 'not there'}. ` +
        `Make it with npm run pcs:data${set === '93-94' ? '' : ` -- ${set}`} (mods/pcsprites/docs/PIPELINE.md).`);
    process.exit(1);
}
// the cartridge's player sprite tiles: drawn from the templates instead, so the build leaves them out (spriteTrim.js)
require('./spriteTrim.js');
