#!/usr/bin/env node
'use strict';
/**
 * Optional regression check: compare outputs of node tools/league/romleague.js against the
 * legacy C build/romleague from NHL94Genesis-C-Port. Normal builds and npm run league:check
 * use only the Node implementation; this script never replaces it.
 * Skips (exit 0) when there is no NHL 94 ROM, LIBRARY_PATH is unset, or the C port tree
 * has no tools/romleague.c.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { romPath } = require('../roms');

const ROOT = path.join(__dirname, '..', '..');
const SETS = ['current', 'deadline', 'opening', 'opening27'];
const OUTS = ['league.bin', 'league.inc', 'league.rel', 'league-photos.bin'];

function flagList() {
  const out = [];
  for (const photos of [[], ['--photos', 'cart']]) {
    for (const starters of [[], ['--starters']]) {
      for (const ice of [[], ['--ice', 'turned'], ['--ice', 'full'], ['--ice', 'realistic']]) {
        out.push([...photos, ...starters, ...ice]);
      }
    }
  }
  return out;
}

function main() {
  const rom = process.env.NHL94_ROM || romPath('retail');
  if (!rom) {
    console.log('skip: no NHL 94 ROM');
    process.exit(0);
  }
  const port = process.env.PORT_DIR || path.join(ROOT, '..', 'NHL94Genesis-C-Port');
  if (!process.env.LIBRARY_PATH || !fs.existsSync(path.join(port, 'tools', 'romleague.c'))) {
    console.log('skip: C romleague compare needs LIBRARY_PATH and PORT_DIR or ../NHL94Genesis-C-Port');
    process.exit(0);
  }
  const mk = spawnSync('make', ['-C', port, 'build/romleague'], { stdio: 'inherit' });
  if (mk.status) process.exit(mk.status || 1);
  const exe = path.join(port, 'build', process.platform === 'win32' ? 'romleague.exe' : 'romleague');
  const js = path.join(__dirname, 'romleague.js');
  const leagues = path.join(ROOT, 'studio-leagues', 'leagues');
  let matches = 0;
  let compared = 0;
  let mismatches = 0;
  for (const set of SETS) {
    const dir = path.join(leagues, set);
    if (!fs.existsSync(path.join(dir, 'teams.csv'))) {
      console.log(`skip set ${set}: no teams.csv`);
      continue;
    }
    for (const fl of flagList()) {
      const a = fs.mkdtempSync(path.join(os.tmpdir(), 'rlc-'));
      const b = fs.mkdtempSync(path.join(os.tmpdir(), 'rlj-'));
      const label = `${set} ${fl.join(' ') || '(default)'}`;
      const c = spawnSync(exe, [...fl, rom, dir, a], { encoding: 'utf8' });
      const j = spawnSync(process.execPath, [js, ...fl, rom, dir, b], { encoding: 'utf8' });
      if (c.status !== 0 || j.status !== 0) {
        mismatches++;
        console.log(`MISMATCH ${label}: C exit ${c.status} JS exit ${j.status}`);
        if (c.stderr) console.log(c.stderr.trim());
        if (j.stderr) console.log(j.stderr.trim());
        continue;
      }
      for (const name of OUTS) {
        compared++;
        const cb = fs.readFileSync(path.join(a, name));
        const jb = fs.readFileSync(path.join(b, name));
        if (cb.equals(jb)) {
          matches++;
          console.log(`match ${label} ${name}`);
        } else {
          mismatches++;
          console.log(`MISMATCH ${label} ${name} C ${cb.length} JS ${jb.length}`);
        }
      }
    }
  }
  console.log(`matches ${matches} of ${compared}, mismatches ${mismatches}`);
  process.exit(mismatches ? 1 : 0);
}

main();
