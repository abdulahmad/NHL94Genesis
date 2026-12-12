#!/usr/bin/env node
// modpreview.js: each mod's before and after pictures, for NHL9X Studio's Build ROM page (its api/mods/previews reads
// them) and the native port's Mods pages. What to capture is in mods/previews.json: an input script from power on and a
// frame, per mod.
//   ROM:    the stock ROM and a build with the mod (and the mods it needs), each run in Genesis Plus GX (the C port's
//           oracle core: ORACLE_DIR, default ../NHL94Genesis-C-Port/tools/oracle) to the frame, screenshot.
//   native: the native port (NATIVE_EXE, default ../NHL94Genesis-C-Port/build/nhl94) headless with the mod's rules at 0
//           (before) and as listed (after), same script and frame.
// Writes output/previews/MOD/{rom,native}/{before,after}.png and output/previews/MOD/about.txt. The pictures are made
// from your own ROM: they stay in output/ and are never committed.
//   node tools/modpreview.js [--mods a,b] [--rom-only | --native-only] [--force]
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { romPath } = require('./roms');
const lib = require('./mods.lib');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'output', 'previews');
const PORT = process.env.NHL94_PORT_DIR || path.join(ROOT, '..', 'NHL94Genesis-C-Port');
const ORACLE = process.env.ORACLE_DIR || path.join(PORT, 'tools', 'oracle');
const NATIVE = process.env.NATIVE_EXE || path.join(PORT, 'build', 'nhl94');
const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'mods', 'previews.json'), 'utf8'));

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const only = opt('--mods') ? opt('--mods').split(',') : Object.keys(spec.mods);
const doRom = !args.includes('--native-only'), doNative = !args.includes('--rom-only'), force = args.includes('--force');

const retail = romPath('retail');
if (!retail) { console.error('No NHL 94 retail ROM in the repo folder (see node tools/prebuild.js)'); process.exit(1); }
const scriptOf = (name) => path.join(ORACLE, 'scripts', name + '.txt');
const scriptText = (name) => fs.readFileSync(scriptOf(name), 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#')).join(',');

/** a ROM run to a frame in Genesis Plus GX, the frame saved as a PNG. A modded ROM shows its boot pages first, so the
 *  script and frame move by how much later its title screen settles than the retail ROM's (found by picture) */
function romShot(rom, script, frame, png) {
  const py = `import sys; sys.path.insert(0, ${JSON.stringify(ORACLE)})
from run import Core, CORE, parse_script
from PIL import Image, ImageChops
def grab(c):
    c.screenshot(${JSON.stringify(png)}); return Image.open(${JSON.stringify(png)}).convert('L').resize((80, 56))
def settle(rom, ref, upto):
    c = Core(str(CORE)); c.load(rom)
    for f in range(upto):
        c.run()
        if f % 2 == 0 and ImageChops.difference(ref, grab(c)).getbbox() is None: return f
    raise SystemExit('the title screen never showed in ' + rom)
c = Core(str(CORE)); c.load(${JSON.stringify(retail)})
for f in range(1190): c.run()
ref = grab(c); shift = settle(${JSON.stringify(rom)}, ref, 6000) - settle(${JSON.stringify(retail)}, ref, 1200)
core = Core(str(CORE)); core.load(${JSON.stringify(rom)})
s = parse_script(${JSON.stringify(scriptText(script))}); i = 0
for f in range(${frame} + shift):
    while i < len(s) and s[i][0] + shift <= f:
        core.set_buttons(0, s[i][1]); i += 1
    core.run()
core.screenshot(${JSON.stringify(png)})`;
  const r = spawnSync('python3', ['-c', py], { encoding: 'utf8' });
  if (r.status) throw new Error('Genesis Plus GX: ' + (r.stderr || '').trim().split('\n').pop());
}
/** the native port headless to a frame with these rules, the frame saved as a PNG */
function nativeShot(rules, script, frame, png) {
  const ppm = png.replace(/\.png$/, '.ppm');
  const a = ['--rom', retail, '--headless', '--input', scriptOf(script), '--frames', String(frame), '--shot', ppm];
  for (const r of rules) a.push('--rule', r);
  const r = spawnSync(NATIVE, a, { cwd: path.dirname(path.dirname(NATIVE)), encoding: 'utf8' });
  if (r.status || !fs.existsSync(ppm)) throw new Error('native port: ' + ((r.stderr || r.stdout || '').trim().split('\n').pop() || 'no picture'));
  const c = spawnSync('python3', ['-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).save(sys.argv[2])', ppm, png], { encoding: 'utf8' });
  if (c.status) throw new Error('PPM to PNG: ' + c.stderr.trim());
  fs.unlinkSync(ppm);
}
/** a ROM with these mods (tools/build.js), copied out of output/ */
function buildRom(mods, to) {
  const r = spawnSync('node', ['tools/build.js', '--mods', mods.join(','), '--no-color'], { cwd: ROOT, encoding: 'latin1', env: { ...process.env, ROM_SIZES: '4' } });
  const out = (r.stdout || '').match(/output\/nhl94[^ \n]*\.bin/g);
  if (r.status || !out) throw new Error('build ' + mods.join(',') + ': ' + ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-2).join(' '));
  fs.copyFileSync(path.join(ROOT, out[out.length - 1]), to);
}

const known = new Set(lib.list().map((m) => m.name));
let made = 0, failed = 0;
for (const name of only) {
  const m = spec.mods[name]; if (!m) { console.log(`${name}: not in mods/previews.json`); continue; }
  if (!known.has(name)) { console.log(`${name}: no such mod`); continue; }
  const p = { ...spec.default, ...m }, dir = path.join(OUT, name);
  fs.mkdirSync(dir, { recursive: true });
  if (p.about) fs.writeFileSync(path.join(dir, 'about.txt'), p.about + '\n');
  const sides = [];
  if (doRom) sides.push(['rom', () => {
    const tmp = path.join(OUT, '_rom'); fs.mkdirSync(tmp, { recursive: true });
    // (before: a build with only what every modded ROM has, its boot screen included, so the script's presses land at
    // the same moments in both; the retail ROM boots faster and would be somewhere else at the frame)
    const base = path.join(tmp, '_base.bin');
    if (!fs.existsSync(base)) buildRom(['bootinfo'], base);
    const after = path.join(tmp, name + '.bin'); buildRom([name], after);
    romShot(base, p.script, p.frame, path.join(dir, 'rom', 'before.png'));
    romShot(after, p.script, p.frame, path.join(dir, 'rom', 'after.png'));
  }]);
  if (doNative && m.native && fs.existsSync(NATIVE)) sides.push(['native', () => {
    const rules = [].concat(m.native.rule || []), off = rules.map((r) => r.split('=')[0] + '=0');
    nativeShot(off, p.script, p.frame, path.join(dir, 'native', 'before.png'));
    nativeShot(rules, p.script, p.frame, path.join(dir, 'native', 'after.png'));
  }]);
  // (a picture pair that came out the same shows nothing: the mod needs other data here, or the frame misses it)
  const same = (side) => { const d = path.join(dir, side); return fs.readFileSync(path.join(d, 'before.png')).equals(fs.readFileSync(path.join(d, 'after.png'))); };
  for (const [side, run] of sides) {
    if (!force && fs.existsSync(path.join(dir, side, 'after.png'))) { console.log(`${name} ${side}: kept (--force makes it again)`); continue; }
    fs.mkdirSync(path.join(dir, side), { recursive: true });
    try {
      run();
      if (same(side)) { fs.rmSync(path.join(dir, side), { recursive: true }); throw new Error('before and after are the same picture (missing data, or the frame does not show it)'); }
      made++; console.log(`${name} ${side}: output/previews/${name}/${side}/`);
    } catch (e) { failed++; console.log(`${name} ${side}: FAILED ${e.message}`); }
  }
}
console.log(`${made} made, ${failed} failed`);
process.exit(failed ? 1 : 0);
