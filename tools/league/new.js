#!/usr/bin/env node
// npm run league:new -- FOLDER [--from WHAT]      (FOLDER a bare name: leagues/FOLDER)
//
// Writes a league folder (a roster set: teams.csv, players.csv, goalies.csv, lines.csv, colours.csv, pictures.csv and
// art/ PNGs; the native port's format, its docs/ROSTERS.md) to start editing from, read out of a game you own:
//
//   --from nhl94 (the default)   NHL '94's 26 teams and two All-Star teams, from your NHL 94 ROM
//   --from segacd                NHL '94 on the Sega CD (31 players fewer, its lines)
//   --from 1993-94-opening       the 1993-94 season's opening night rosters (1993-94-deadline: the trade deadline's)
//   --from nhlpa93               NHLPA Hockey '93 (its ratings on NHL 94's scale), from your NHLPA 93 ROM
//   --from nhl95                 NHL '95, from your NHL 95 ROM
//   --from FILE                  a ROM file: NHLPA 93, NHL 95, or a hack on the 32-team template
//
// ROMs are found in this repository's folder under any name (NHL94_ROM, NHLPA93_ROM, NHL95_ROM to name one). The native
// port (beside this repository, or PORT_DIR) reads them, as data, never run: build/romleague --export. Nothing from them
// goes anywhere but FOLDER. Then: npm run league:check -- FOLDER, and LEAGUE_SET=FOLDER npm run build -- --mods expansion.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { ROOT, romPath } = require('../roms');
const { romleague, cartridge } = require('./port');

/** a ROM in this repository's folder whose header names the game (re: the domestic/overseas names at $120) and whose size is size */
function findByHeader(re, size) {
    for (const f of fs.readdirSync(ROOT)) {
        if (!/\.(bin|md|gen|smd)$/i.test(f)) continue;
        const p = path.join(ROOT, f);
        try {
            if (fs.statSync(p).size !== size) continue;
            const h = Buffer.alloc(0x60);
            const fd = fs.openSync(p, 'r');
            fs.readSync(fd, h, 0, 0x60, 0x120);
            fs.closeSync(fd);
            if (re.test(h.toString('latin1'))) return p;
        } catch (e) { /* (not a ROM) */ }
    }
    return null;
}

const args = process.argv.slice(2);
let dir = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--from');
if (dir && !/[\\/]/.test(dir)) dir = path.join('leagues', dir);   // (a bare name: leagues/NAME, where league folders live)
const fi = args.indexOf('--from');
const from = fi >= 0 ? args[fi + 1] : 'nhl94';
if (!dir) {
    console.error('usage: npm run league:new -- FOLDER [--from nhl94 | segacd | 1993-94-opening | 1993-94-deadline | nhlpa93 | nhl95 | FILE]');
    process.exit(2);
}
let what;
switch ((from || '').toLowerCase()) {
    case 'nhl94': case 'cartridge': what = 'cartridge'; break;
    case 'segacd': case 'sega-cd': what = 'sega-cd'; break;
    case '1993-94-opening': case '1993-94-deadline': what = from.toLowerCase(); break;
    case 'nhlpa93': case 'nhl93':
        what = process.env.NHLPA93_ROM || findByHeader(/NHLPA HOCKEY '93/i, 0x80000);
        if (!what) { console.error('No NHLPA Hockey \'93 ROM in this folder (any file name; or NHLPA93_ROM=path).'); process.exit(1); }
        break;
    case 'nhl95':
        what = process.env.NHL95_ROM || romPath('nhl95') || findByHeader(/NHL '95/i, 0x200000);
        if (!what) { console.error('No NHL \'95 ROM in this folder (any file name; or NHL95_ROM=path).'); process.exit(1); }
        break;
    default:
        if (!fs.existsSync(from)) { console.error(`--from ${from}: none (nhl94, segacd, 1993-94-opening, 1993-94-deadline, nhlpa93, nhl95, or a ROM file)`); process.exit(2); }
        what = path.resolve(from);
}
const rom = cartridge();
if (!rom) { console.error('No NHL 94 ROM in this folder (any file name will do; or NHL94_ROM=path): the art comes from it.'); process.exit(1); }
const exe = romleague();
if (!exe) process.exit(1);
if (fs.existsSync(path.join(dir, 'teams.csv')) && !args.includes('--force')) {
    console.error(`${dir} has a league already (teams.csv): choose another folder, or --force to write over it.`);
    process.exit(1);
}
const r = spawnSync(exe, ['--export', rom, what, path.resolve(dir)], { stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status || 1);
console.log(`\nEdit it (a spreadsheet for the .csv files, a paint program for art/, or NHL9XStudio's League editor), then:\n` +
    `  npm run league:check -- ${dir}\n  LEAGUE_SET=${dir} npm run build -- --mods expansion`);
