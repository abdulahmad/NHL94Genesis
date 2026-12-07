// The native port (github.com/abdulahmad/NHL94Genesis-C-Port), whose build/romleague reads and writes league folders:
// found beside this repository or at PORT_DIR, and built when its tool is missing or older than its sources.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { ROOT, romPath } = require('../roms');

function findPort() {
    for (const d of [process.env.PORT_DIR, path.join(ROOT, '..', 'NHL94Genesis-C-Port')].filter(Boolean))
        if (fs.existsSync(path.join(d, 'tools', 'romleague.c'))) return path.resolve(d);
    return null;
}

/** build/romleague of the port (made with make), or null with why on stderr */
function romleague(quiet) {
    const port = findPort();
    if (!port) {
        if (!quiet) console.error('The native port is not found: clone github.com/abdulahmad/NHL94Genesis-C-Port beside this repository, or set PORT_DIR.');
        return null;
    }
    const exe = path.join(port, 'build', process.platform === 'win32' ? 'romleague.exe' : 'romleague');
    try {
        execFileSync('make', ['-C', port, 'build/romleague'], { stdio: quiet ? 'ignore' : ['ignore', 'ignore', 'inherit'] });
    } catch (e) {
        if (!fs.existsSync(exe)) { if (!quiet) console.error(`make -C ${port} build/romleague failed`); return null; }
    }
    return exe;
}

/** the NHL 94 cartridge (any file name in this folder, by its SHA-1), or null */
function cartridge() { return process.env.NHL94_ROM || romPath('retail'); }

module.exports = { findPort, romleague, cartridge };
