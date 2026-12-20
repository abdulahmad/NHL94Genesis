#!/usr/bin/env node
// checkMods.js: every mod in mods/ still fits today's src/ (npm run check:mods).
//   1. each mod's src.patch applies to src/ exactly (no offset searching around other mods, no fuzz)
//   2. each mod builds on its own, and every combination of mods builds (--quick: each alone and all together;
//      --apply-only: no builds, for CI without the retail ROM)
//   0. first: src/ holds no mod code (no assembler switch named after a mod)
// Mods whose prebuild needs a file that is not here (season: the NHL 95 ROM) are skipped with a note.
// Exit 1 on any failure. Run it after changing src/ or a mod.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const lib = require('./mods.lib');

require('./leagueRomIni.test.js');

const quick = process.argv.includes('--quick');
const applyOnly = process.argv.includes('--apply-only');
const mods = lib.list();
let fails = 0;
const say = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) fails++; };

// 0. src/ is the stock ROM: no IF on a mod's switch (mod.json defines, or the mod's own name)
{
    const names = new Set(mods.flatMap((m) => [m.name.toUpperCase(), ...Object.keys(m.defines || {})]).concat(['LEAGUE']));
    const bad = [];
    const walk = (d) => {
        for (const e of fs.readdirSync(d, { withFileTypes: true })) {
            const p = path.join(d, e.name);
            if (e.isDirectory()) { if (e.name !== 'segacd') walk(p); continue; }
            if (!/\.(asm|inc)$/i.test(e.name)) continue;
            fs.readFileSync(p, 'latin1').split(/\r?\n/).forEach((l, i) => {
                const m = /^\S*\s+IF\w*\s+([A-Za-z_]\w*)/i.exec(l.split(';')[0]);
                if (m && names.has(m[1].toUpperCase())) bad.push(`${path.relative(lib.ROOT, p)}:${i + 1}: ${l.trim()}`);
            });
        }
    };
    walk(path.join(lib.ROOT, 'src'));
    say(!bad.length, bad.length ? `src/ has mod switches (move them into the mod's src.patch):\n  ${bad.slice(0, 20).join('\n  ')}` : 'src/ has no mod switches');
}

// 1. strict apply, one mod at a time, into a scratch copy of src/
for (const m of mods) {
    const p = path.join(m.dir, 'src.patch');
    if (!fs.existsSync(p)) { say(true, `${m.name}: no src.patch`); continue; }
    const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'mod-'));
    try {
        fs.cpSync(path.join(lib.ROOT, 'src'), tmp, { recursive: true });
        const files = lib.applyPatch(fs.readFileSync(p, 'latin1'), tmp, `${m.rel}/src.patch`);
        say(true, `${m.name}: src.patch applies to src/ (${files.length} files)`);
    } catch (e) { say(false, e.message); }
    fs.rmSync(tmp, { recursive: true, force: true });
}

// every mod setting ("settings") names an environment variable and its choices; the first is the default
for (const m of lib.list()) for (const st of m.settings || []) {
    const ok = /^[A-Z][A-Z0-9_]*$/.test(st.env || '') && st.title && Array.isArray(st.choices) && st.choices.length >= 2 && st.choices.every((x) => typeof x.value === 'string' && x.title) && new Set(st.choices.map((x) => x.value)).size === st.choices.length;
    say(ok, `${m.name}: setting ${st.env} (${(st.choices || []).map((x) => x.title).join(' / ')})`);
}

// every mod the menu shows sits in a section of mods/sections.json (its page in npm run mods, the native port's Game
// page and the Studio's Build ROM page); every section has a title and a known parent
{
    const secs = lib.sections();
    const ids = new Set(secs.map((x) => x.id));
    for (const x of secs) say(!!x.title && (!x.parent || ids.has(x.parent)), `section ${x.id}: ${x.title || 'no title'}${x.parent && !ids.has(x.parent) ? ` (unknown parent ${x.parent})` : ''}`);
    const bad = mods.filter((m) => !m.hidden && !ids.has(m.section));
    say(!bad.length, bad.length ? `mods with no known section: ${bad.map((m) => `${m.name} (${m.section || 'none'})`).join(', ')}` : 'every mod has a section');
}

// every mod the boot page lists has its own code: 1-8 characters, A-Z and 0-9, no two the same (the boot page's mods
// list, Abdul 2026-12-11: "every mod gets an 8-char code name")
{
    const real = mods.filter((m) => !m.hidden && !m.always && !m.parent);
    const bad = real.filter((m) => !/^[A-Z0-9]{1,8}$/.test(m.code || ''));
    say(!bad.length, bad.length ? `mods with no code (1-8 of A-Z 0-9): ${bad.map((m) => m.name).join(', ')}` : 'every mod has a code');
    const seen = new Map();
    for (const m of real) if (m.code) seen.set(m.code, [...(seen.get(m.code) || []), m.name]);
    const dup = [...seen].filter(([, n]) => n.length > 1);
    say(!dup.length, dup.length ? `codes used twice: ${dup.map(([c, n]) => `${c} (${n.join(', ')})`).join('; ')}` : 'every code is different');
}

// the catalog's rules (tools/catalog.js, the one mod list every menu follows): every mod the menus show has a one-line
// "source" (or credits), and no page holds more than 9 mods (Abdul 2026-12-11: past that, split it into sub-sections)
{
    const bad = require('./catalog').problems();
    for (const b of bad) say(false, b);
    if (!bad.length) say(true, 'catalog: every shown mod has a source, no page holds more than 9 mods');
}

// every mod is documented in its own folder: a README.md (or docs/README.md) that says how it works, and every script
// that makes its data (the prebuild, any .js / .py / .sh in the mod's folder or its tools/ and make/) named in its docs, so
// anyone can make the data again (docs/MODS.md "A mod's own docs")
for (const m of mods) {
    const readme = ['README.md', 'docs/README.md'].map((f) => path.join(m.dir, f)).find((f) => fs.existsSync(f));
    if (!readme) { say(false, `${m.name}: no README.md (or docs/README.md) in ${m.rel}/`); continue; }
    const mds = [];
    const walkMd = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== 'src') walkMd(p); } else if (/\.md$/i.test(e.name)) mds.push(fs.readFileSync(p, 'utf8')); } };
    walkMd(m.dir);
    const text = mds.join('\n');
    const scripts = [];
    for (const sub of ['', 'tools', 'make']) {
        const d = path.join(m.dir, sub);
        if (fs.existsSync(d) && fs.statSync(d).isDirectory()) for (const f of fs.readdirSync(d)) if (/\.(js|py|sh)$/.test(f)) scripts.push(f);
    }
    const missing = scripts.filter((f) => !text.includes(f));
    say(!missing.length, missing.length ? `${m.name}: its docs do not name ${missing.join(', ')} (say what each script does and its command)` : `${m.name}: documented (${path.relative(m.dir, readme)}${scripts.length ? `, ${scripts.length} scripts` : ''})`);
}

// the "recommended" badge (Abdul 2026-12-14): mod.json "recommended" says what the Recommended presets tick, so the
// Studio's ROM mods page (which copies the flag) and the menu agree: true when a Recommended preset ticks the mod
// (lib.recommendedEras), false or left out when none does
for (const m of mods) {
    const eras = lib.recommendedEras(m.name);
    const ok = eras.length ? m.recommended === true : m.recommended !== true || lib.LEAGUE_RULE_MODS.includes(m.name);   // (a league rule mod: recommended where its league's format.ini ticks it)
    if (!ok) say(false, `${m.name}: mod.json "recommended" is ${m.recommended}, but ${eras.length ? `Recommended ticks it (${eras[0] === 'all' ? 'every league' : eras[0]}): set it to true` : 'Recommended does not tick it: take it out (or false)'}`);
}

// 2. builds
// every preset (mods/presets.json) names mods that exist and can be built together
// with each league it may build with: a "classic" preset with the cartridge's and the Sega CD's rosters, a "modern" one
// with a current league (expansion and the preset's modern extras)
for (const p of lib.presets()) {
    const cases = p.name === 'recommended' ? ['', lib.SEGACD_LEAGUE, 'modern'] : p.era === 'modern' ? ['modern'] : p.era === 'classic' ? ['', lib.SEGACD_LEAGUE] : [''];
    for (const lg of cases) {
        const tag = `preset ${p.name}${lg === 'modern' ? ' (a current league)' : lg ? ' (Sega CD rosters)' : ''}`;
        try {
            const names = lg === 'modern'
                ? [...new Set([...(p.mods || []), ...((p.whenLeague || {}).modern || []), ...(p.whenModernLeague || []), 'expansion',
                    ...(p.name === 'recommended' ? ['rink-modern', 'nose4webfodots', 'nose4webhybridicing', 'nose4webovertime'] : [])])]   // (Recommended: a current league's format.ini rule mods, as the Current set ticks them)
                : lib.applyLeagueToPicks(lib.presetMods(p.name, lg), lg);
            const r = lib.resolve(names);
            lib.settingsEnv(r, p.settings || {}, {});
            say(true, `${tag}: ${names.join(', ') || 'no mods'}`);
        } catch (e) { say(false, `${tag}: ${e.message}`); }
    }
}
if (applyOnly) { console.log(fails ? `${fails} failed` : `all ${mods.length} mods apply to src/`); process.exit(fails ? 1 : 0); }
const skip = new Set();
if (!process.env.NHL95_ROM && !require('./roms').romPath('nhl95') && !fs.existsSync(path.join(lib.ROOT, '..', 'NHL95Genesis', 'lst', 'nhl95.bin'))) {
    skip.add('season');
    console.log('note season: skipped in builds (put the NHL 95 Genesis ROM in the repo folder, any file name, or set NHL95_ROM)');
}
// "needsFiles": Sega CD disc files the mod's prebuild reads from SEGACD_DIR, else cdbin/
const discDir = process.env.SEGACD_DIR || path.join(lib.ROOT, 'cdbin');
for (const m of mods) for (const f of m.needsFiles || []) if (!fs.existsSync(path.join(discDir, f)) && !skip.has(m.name)) {
    skip.add(m.name);
    console.log(`note ${m.name}: skipped in builds (${f} is not in ${discDir})`);
}
{
    const fight = require('../mods/fight/extractFight93.js');
    if (!fight.find93()) {
        skip.add('fight');
        console.log('note fight: skipped in builds (set NHLPA93_ROM to your NHLPA Hockey 93 cartridge)');
    }
}
for (const m of mods) for (const e of m.needsEnv || []) if (!process.env[e] && !skip.has(m.name)) {
    skip.add(m.name);
    console.log(`note ${m.name}: skipped in builds (set ${e})`);
}
const usable = mods.filter((m) => !skip.has(m.name) && !m.hidden).map((m) => m.name);   // (a hidden mod comes in through "needs")
const sets = [];
const fine = (s) => !lib.clashes(s).length;
if (quick) {
    for (const n of usable) sets.push([n]);
    // all together, or when two of them conflict, all but one of the pair, each way
    if (fine(usable)) sets.push(usable);
    else for (const n of usable) { const s = usable.filter((x) => x !== n); if (fine(s) && s.length > 1) sets.push(s); }
} else {
    // a parent mod's sub-mods are built each alone and together (as the parent); the combinations with the other
    // mods use the parent, so a group of ten small mods does not multiply the builds by 2^10
    const sub = new Set(mods.filter((m) => m.parent).flatMap((m) => m.needs || []));
    const units = usable.filter((n) => !sub.has(n));
    for (const n of usable) if (sub.has(n)) sets.push([n]);
    for (let k = 1; k < 1 << units.length; k++) { const s = units.filter((_, i) => k & (1 << i)); let ok = true; try { lib.resolve(s); } catch (e) { ok = false; } if (ok) sets.push(s); }
}
const tooBig = [];
for (const s of sets) {
    const r = spawnSync(process.execPath, [path.join(__dirname, 'build.js'), '--mods', s.join(','), '--no-color'], { encoding: 'latin1' });
    const out = (r.stdout || '') + (r.stderr || '');
    const why = (out.match(/FAILED[^\n]*\n[^\n]*/) || [''])[0].replace(/\s+/g, ' ').trim();
    // a set that is simply too big for a cartridge (past the backup RAM at $200000, or code pushing the expansion's
    // league off $100000) is a limit of that combination, not a broken mod
    const big = r.status !== 0 && /overlaps backup RAM|passes \$200000|past 4 MB|must start at \$100000/.test(out);
    if (big) { tooBig.push(s.join(' + ')); console.log(`big  ${s.join(' + ')}: does not fit (${/overlaps|passes \$200000/.test(out) ? 'season code past 2 MB' : /past 4 MB/.test(out) ? 'past 4 MB' : 'first 1 MB full'})`); continue; }
    say(r.status === 0, `build ${s.join(' + ')}${r.status === 0 ? '' : `: ${why}`}`);
}
console.log(fails ? `${fails} failed` : `all ${mods.length} mods fit src/ and ${sets.length - tooBig.length} builds passed${tooBig.length ? `; ${tooBig.length} combinations too big for a cartridge` : ''}`);
process.exit(fails ? 1 : 0);
