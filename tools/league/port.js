// tools/league/romleague.js reads and writes league folders. Callers spawn it with process.execPath.
const path = require('path');
const { romPath } = require('../roms');

/** path of the JavaScript romleague script (spawn with process.execPath) */
function romleague() { return path.join(__dirname, 'romleague.js'); }

/** the NHL 94 cartridge (any file name in this folder, by its SHA-1), or null */
function cartridge() { return process.env.NHL94_ROM || romPath('retail'); }

module.exports = { romleague, cartridge };
