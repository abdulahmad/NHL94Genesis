// pcsprites prebuild: the jersey data is made outside the repo (it comes from NHL 95 PC's pictures and the
// cartridge's sprites, so it is never committed). The face-off tiles are the retail ROM's own picture, decompressed
// here. Then check that output/pcs/ holds every file the ROM includes.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const dir = path.join(__dirname, '..', '..', 'output', 'pcs');
const { findRom, ROMS } = require('../../tools/roms');
const rom = findRom(ROMS.retail);
if (!rom.ok) {
    console.error('pcsprites: the retail ROM must be in the repo folder (nhl94retail.bin) so the face-off tiles can be decompressed.');
    process.exit(1);
}
fs.mkdirSync(dir, { recursive: true });
execFileSync('python3', [path.join(__dirname, 'tools', 'fotiles.py'), rom.path, path.join(dir, 'pcsfo.bin')], { stdio: 'inherit' });
const need = ['pcspool.bin', 'pcsteams.bin', 'pcstpl.bin', 'pcslut.bin', 'pcsgeom.bin', 'pcslst.bin', 'pcsclut.bin', 'pcscrest.bin', 'pcsfolut.bin', 'pcsfo.bin', 'pcsnum.inc', 'pcsalts.bin', 'pcsjname.bin', 'pcsalut.bin', 'pcsanthem.bin', 'pcsacrest.bin'];
const miss = need.filter(f => !fs.existsSync(path.join(dir, f)));
if (miss.length) {
    console.error(`pcsprites: ${dir} is missing ${miss.join(', ')}. Make it with mods/pcsprites/tools (mods/pcsprites/docs/PIPELINE.md).`);
    process.exit(1);
}
