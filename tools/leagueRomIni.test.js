#!/usr/bin/env node
// Parses rosters.ini ROM fields the same way NHL9X Studio lib/rom-mods.js does (test/rom-map.js).
const assert = require('assert');
const lib = require('./mods.lib');

const ini = 'name = X\nrom_preset = lg:big\nrom_mods = season fight\nrom_size = 10\nrom_settings = FIGHT_STYLE=hybrid\nrom_preset_big = Big one | 10 | season fight organ | FIGHT_STYLE=92\n';
assert.deepStrictEqual(lib.leagueRomDefaultFromIni(ini), { preset: 'lg:big', mods: ['season', 'fight'], mb: 10, settings: { FIGHT_STYLE: 'hybrid' } });
assert.deepStrictEqual(lib.leagueRomPresetsFromIni(ini)[0], { id: 'big', title: 'Big one', mb: 10, mods: ['season', 'fight', 'organ'], settings: { FIGHT_STYLE: '92' } });
assert.deepStrictEqual(lib.leagueRomSetup(require('os').tmpdir()), null);

const fs = require('fs');
const path = require('path');
const os = require('os');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lg-'));
fs.writeFileSync(path.join(dir, 'rosters.ini'), ini);
const setup = lib.leagueRomSetup(dir);
assert.deepStrictEqual(setup.mods, ['season', 'fight', 'organ']);
assert.strictEqual(setup.settings.FIGHT_STYLE, '92');
fs.rmSync(dir, { recursive: true, force: true });
console.log('leagueRomIni.test.js ok');