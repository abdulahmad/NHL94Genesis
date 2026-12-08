// pcsprites prebuild: the data is made outside the repo (it comes from NHL 95 PC's pictures and the cartridge's
// sprites, so it is never committed): check that output/pcs/ holds it.
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', '..', 'output', 'pcs');
const need = ['pcspool.bin', 'pcsteams.bin', 'pcstpl.bin', 'pcslut.bin', 'pcsgeom.bin', 'pcslst.bin', 'pcsclut.bin', 'pcscrest.bin', 'pcsfolut.bin', 'pcsnum.inc', 'pcsalts.bin', 'pcsjname.bin', 'pcsalut.bin', 'pcsanthem.bin'];
const miss = need.filter(f => !fs.existsSync(path.join(dir, f)));
if (miss.length) {
    console.error(`pcsprites: ${dir} is missing ${miss.join(', ')}. Make it with the jersey-templates scripts (mods/pcsprites/docs/README.md).`);
    process.exit(1);
}
