#!/usr/bin/env node
// mods.js: pick the ROM mods in mods/ and build them (npm run mods). docs/MODS.md has the details.
//   npm run mods -- --web            the picker in your web browser (tools/modsweb.js: previews, about, cost; --no-open, --port N)
//   npm run mods                     text menu, in pages (mods/sections.json, as the native port's Game page): Up/Down move,
//                                    Enter/Right open a section or tick a mod, Left/Esc back, Space ticks, B builds, S saves only, Q quits
//   npm run mods -- organ perf       no menu: build these (and save them as the picks)
//   npm run mods -- --list           list the mods and the saved picks
//   npm run mods -- --credits        the credits of the saved picks (or of --preset NAME, or of the mods named): who each
//                                    mod comes from and the title screen's credit pages (tools/credits.js, mods/credits.json)
//   npm run mods -- --saved          build the saved picks (mods.config.json) without the menu
//   npm run mods -- --preset NAME    build a preset's mods (mods/presets.json: cartridge, all-mods, ...)
//   npm run mods -- --set LEAGUE_CREST=turned ...   a mod's setting ("settings" in its mod.json), kept with the picks
//   npm run mods -- --name "MY ROM"  the ROM's name on the boot screen (in place of MODDED ROM), kept with the picks
//   npm run mods -- --league NAME    the league: a folder in leagues/ (or a path) built in with the expansion mod; cartridge = its own
//   npm run mods -- --also NAME,NAME  more rosters in the same ROM (the expansion mod; any team count, each with its own
//                                    format.ini rules): each one an SSF2 bank, picked on the setup menu's Roster line
//   npm run mods -- --sizes extended the ROM sizes with the PC sprites (default 4,10,32; extended 4,7,8,10,15,32; or a list)
// Add --no-build to only save the picks. The picks are kept in mods.config.json (local, not committed).
const { spawnSync } = require('child_process');
const path = require('path');
const readline = require('readline');
const lib = require('./mods.lib');
const credits = require('./credits');
// --web: the same picker in your web browser (tools/modsweb.js)
if (process.argv.includes('--web')) { require('./modsweb').main(); return; }

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const pi = args.findIndex((a) => a === '--preset' || a.startsWith('--preset='));
const presetName = pi < 0 ? null : args[pi].includes('=') ? args[pi].split('=')[1] : args[pi + 1];
if (pi >= 0 && !args[pi].includes('=')) args.splice(pi + 1, 1);
// --set VAR=value (or --set=VAR=value): a mod setting; saved settings fill the rest
const settings = lib.readSettings();
// --league NAME (or --league=NAME): the league; the saved one otherwise ('' = the cartridge's)
let leagueName = lib.readLeague();
{
    const li = args.findIndex((a) => a === '--league' || a.startsWith('--league='));
    if (li >= 0) { leagueName = args[li].includes('=') ? args[li].slice(9) : args[li + 1] || ''; args.splice(li, args[li].includes('=') ? 1 : 2); }
    try { leagueName = lib.league(leagueName).name; } catch (e) { console.error(e.message); process.exit(1); }
}
// --also NAME,NAME (or --also=...): more rosters in the ROM (expansion, LEAGUE_SET=A;B;...: tools/league/multi.js)
let alsoLeagues = [];
{
    const ai = args.findIndex((a) => a === '--also' || a.startsWith('--also='));
    if (ai >= 0) { alsoLeagues = (args[ai].includes('=') ? args[ai].slice(7) : args[ai + 1] || '').split(',').filter(Boolean); args.splice(ai, args[ai].includes('=') ? 1 : 2); }
    try { alsoLeagues = alsoLeagues.map((n) => { const l = lib.league(n); if (!l.dir) throw new Error(`--also ${n}: not a league folder`); return l.dir; }); } catch (e) { console.error(e.message); process.exit(1); }
}
// --name "TEXT" (or --name=TEXT): the ROM's name on the boot screen; the saved one otherwise
let romName = lib.readRomName();
{
    const ni = args.findIndex((a) => a === '--name' || a.startsWith('--name='));
    if (ni >= 0) { romName = args[ni].includes('=') ? args[ni].slice(7) : args[ni + 1] || ''; args.splice(ni, args[ni].includes('=') ? 1 : 2); }
}
// --sizes LIST (or --sizes=LIST): the ROM sizes a PC sprites build writes (tools/build.js; ROM_SIZES)
{
    const si = args.findIndex((a) => a === '--sizes' || a.startsWith('--sizes='));
    if (si >= 0) { process.env.ROM_SIZES = args[si].includes('=') ? args[si].slice(8) : args[si + 1] || ''; args.splice(si, args[si].includes('=') ? 1 : 2); }
}
const romNameText = () => `ROM name: ${romName ? romName.toUpperCase() : 'MODDED ROM (none given)'}`;
for (let i = 0; i < args.length; i++) {
    if (args[i] !== '--set' && !args[i].startsWith('--set=')) continue;
    const kv = args[i].includes('=') && args[i] !== '--set' ? args[i].slice(6) : args[i + 1];
    if (!kv || !kv.includes('=')) { console.error('--set wants VAR=value'); process.exit(1); }
    settings[kv.split('=')[0]] = kv.slice(kv.indexOf('=') + 1);
    args.splice(i, args[i] === '--set' ? 2 : 1); i--;
}
const names = args.filter((a) => !a.startsWith('--')).flatMap((a) => a.split(',')).filter(Boolean);
const mods = lib.list().filter((m) => !m.hidden);   // (a hidden mod is a part other mods need: ticked through their "needs")
const color = process.stdout.isTTY && !('NO_COLOR' in process.env);
const sgr = (code) => (t) => (color ? `\x1b[${code}m${t}\x1b[0m` : String(t));
// a sub-mod ("group") is shown indented under its parent mod
const name = (m) => (m.group ? '  ' + m.name : m.name);
const width = Math.max(19, ...mods.map((m) => name(m).length));   // the name column fits the longest name
const label = (m) => name(m).padEnd(width);

// what a mod costs (its mod.json "cost", measured by tools/modcost.py: the mod alone against the stock game)
const kb = (b) => (Math.abs(b) >= 1024 ? `${(b / 1024).toFixed(Math.abs(b) >= 10240 ? 0 : 1)} KB` : `${b} B`);
const lnText = (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)}`;
function costBadge(m) {
    const k = m.cost;
    if (!k) return '';
    return `${k.lines == null ? '' : `${lnText(k.lines)} ln `}${kb(k.lowBytes + k.codeBytes + k.highBytes)}`;
}
function costText(m) {
    const k = m.cost;
    if (!k) return 'Cost: not measured yet (python3 tools/modcost.py --mods ' + m.name + ')';
    const sp = k.lines == null ? `speed not measured (${k.note || 'no game reached'})`
        : `${lnText(k.lines)} raster lines of 68000 work a game tick (262 = a frame; under 15 is within the games' noise)${k.ownLines ? `, ${k.ownLines.toFixed(1)} of them in its own code` : ''}, missed frames ${k.missedPct.map((x) => x.toFixed(1)).join(' / ')}% (stock ${k.missedStockPct.map((x) => x.toFixed(1)).join(' / ')}%)`;
    return `Cost: ${sp}. ROM: ${kb(k.codeBytes)} code and data${k.lowBytes ? `, ${kb(k.lowBytes)} in the first MB` : ''}${k.highBytes ? `, ${kb(k.highBytes)} data past the code (may pass 2 MB)` : ''} (measured ${k.measured})`;
}
// the picks together, roughly (each mod was measured alone; the mods it needs are in its own numbers)
function costTotal(picks) {
    let ln = 0, low = 0, code = 0, high = 0, miss = 0;
    for (const m of lib.resolve(picks)) {
        if (!m.cost || m.hidden) { if (!m.hidden) miss++; continue; }
        ln += m.cost.lines || 0; low += m.cost.lowBytes; code += m.cost.codeBytes; high += m.cost.highBytes;
    }
    return `Cost of the picks (about): ${lnText(ln)} raster lines a game loop, ${kb(code)} code and data${low ? `, ${kb(low)} in the first MB` : ''}${high ? `, ${kb(high)} data past the code` : ''}${miss ? ` (${miss} not measured)` : ''}`;
}
const c = { dim: sgr('2'), green: sgr('32'), yellow: sgr('33'), cyan: sgr('36'), bold: sgr('1'), inv: sgr('7') };
// mod.json "recommended" (true / false; the nose4web fixes: NOSE4Web's own recommended set or not): a badge after the title
const recBadge = (m) => (m.recommended === true ? '  ' + c.green('recommended') : m.recommended === false ? '  ' + c.yellow('not recommended') : '');

// the needed-by closure of the ticked mods: name -> list of mods that pull it in
// the ROM's file name for these picks (the same as tools/build.js names it: mods.lib.js romFile)
function romFileFor(picks) {
    const r = lib.resolve(picks);
    return lib.romFile(r, { league: r.some((m) => m.defines && m.defines.LEAGUE) || process.env.LEAGUE === '32' }).file;
}
function pulled(ticked) {
    const by = new Map();
    const walk = (n, from) => {
        const m = mods.find((x) => x.name === n);
        for (const d of (m && m.needs) || []) {
            if (!by.has(d)) by.set(d, []);
            if (!by.get(d).includes(from)) by.get(d).push(from);
            walk(d, from);
        }
    };
    for (const n of ticked) walk(n, n);
    return by;
}

// mod n and every mod it needs, all the way down
function closure(n, out = new Set()) {
    if (out.has(n)) return out;
    out.add(n);
    const m = mods.find((x) => x.name === n) || lib.list().find((x) => x.name === n);
    for (const d of (m && m.needs) || []) closure(d, out);
    return out;
}

// tick or untick mod n; ticking one drops the ticked mods that cannot be built with it (they, or a mod one of them
// needs, conflict with it or a mod it needs: they do the same job another way). Returns the mods dropped.
let dropped = [];
// the page actions that stand in for a family's parent mod (Abdul 2026-12-11)
const ACT_TITLE = { all: 'Tick all here', rec: 'Recommended here', none: 'None here' };
// a ticked family parent (nose4web, segacd: a preset or an old config may tick one) becomes the mods it ticks, so each can
// be changed on its own
function expandGroups(ticked) {
    for (const m of mods) if (m.parent && ticked.has(m.name)) { ticked.delete(m.name); for (const x of m.needs || []) ticked.add(x); }
}
function toggle(ticked, n) {
    dropped = [];
    if (ticked.has(n)) { ticked.delete(n); return; }
    const mine = [...closure(n)];
    for (const t of [...ticked]) if (lib.clashes([...mine, ...closure(t)]).length) { ticked.delete(t); dropped.push(t); }
    ticked.add(n);
    if (n === 'expansion' && !leagueName) {
        const pick = lib.leagues().find((l) => l.kind === 'studio' || l.kind === 'custom');
        if (pick) leagueName = pick.name;
    }
}

// a mod's settings as one line: "Centre ice crest: Turned as arena"
function settingText(m) {
    return (m.settings || []).map((st) => {
        const v = settings[st.env] != null ? settings[st.env] : process.env[st.env] != null ? process.env[st.env] : st.choices[0].value;
        return `${st.title}: ${(st.choices.find((x) => x.value === v) || { title: v }).title}`;
    }).join(', ');
}
function cycleSetting(m, step) {
    const st = (m.settings || [])[0]; if (!st) return;
    const v = settings[st.env] != null ? settings[st.env] : process.env[st.env] != null ? process.env[st.env] : st.choices[0].value;
    const i = Math.max(0, st.choices.findIndex((x) => x.value === v));
    settings[st.env] = st.choices[(i + step + st.choices.length) % st.choices.length].value;
}

// the league row: rosters.ini rom_* (Studio) first, else format.ini preset; then expansion / segacd-rosters
function applyLeaguePreset(ticked, L) {
    if (!L.dir) return;
    const rom = lib.leagueRomSetup(L.dir);
    if (rom && rom.mods.length) {
        try { lib.resolve(lib.applyLeagueToPicks(rom.mods, leagueName)); } catch (e) { console.error(`league ROM set-up (${L.name}): ${e.message}`); return; }
        let builtIn = null; try { builtIn = lib.preset(rom.preset || '').name; } catch (e) { /* (the league's own) */ }
        activePreset = builtIn || 'custom';
        ticked.clear();
        for (const m of lib.applyLeagueToPicks(rom.mods, leagueName)) ticked.add(m);
        Object.keys(settings).forEach((k) => delete settings[k]);
        Object.assign(settings, rom.settings || {});
        return;
    }
    const pn = lib.leaguePresetName(L.dir);
    if (!pn) return;
    try { lib.preset(pn); lib.resolve(lib.presetMods(pn, leagueName)); } catch (e) { return; }
    applyPreset(ticked, pn, { league: false });
}

let activePreset = 'custom';
function applyPreset(ticked, name, { league: touchLeague = true } = {}) {
    name = lib.eraPreset(name, leagueName);
    if (name === 'custom') {
        activePreset = 'custom';
        const c = lib.readCustomSnapshot();
        ticked.clear();
        for (const m of c.mods) ticked.add(m);
        Object.assign(settings, c.settings || {});
        if (touchLeague) leagueName = c.league;
        return;
    }
    if (name === 'cartridge') {
        activePreset = 'cartridge';
        ticked.clear();
        Object.assign(settings, {});
        if (touchLeague) leagueName = '';
        const picks = lib.applyLeagueToPicks([], leagueName);
        for (const m of picks) ticked.add(m);
        return;
    }
    let p, lg = leagueName;
    try {
        p = lib.preset(name);
        if (touchLeague) { const l = lib.presetLeague(p, leagueName); if (l != null) lg = l; }
        lib.resolve(lib.applyLeagueToPicks(lib.presetMods(name, lg), lg));
    } catch (e) { presetError = e.message; return; }
    presetError = '';
    activePreset = p.name;
    leagueName = lg;
    ticked.clear();
    for (const m of lib.applyLeagueToPicks(lib.presetMods(p.name, lg), lg)) ticked.add(m);
    Object.assign(settings, p.settings || {});
}
let presetError = '';
const isPreset = (n) => n !== 'custom' && n !== 'cartridge' && lib.presets().some((x) => x.name === n);

function setLeague(ticked, name) {
    leagueName = name;
    const L = lib.league(leagueName);
    if (isPreset(activePreset)) applyPreset(ticked, activePreset, { league: false });
    else applyLeaguePreset(ticked, L);
    const picks = lib.applyLeagueToPicks([...ticked], leagueName);
    ticked.clear();
    for (const m of picks) ticked.add(m);
}
function cycleLeague(ticked, step) {
    const all = lib.leagues(), i = Math.max(0, all.findIndex((l) => l.name === leagueName));
    setLeague(ticked, all[(i + step + all.length) % all.length].name);
}
const leagueText = () => `League: ${lib.league(leagueName).title}`;

function build(picks) {
    const L = lib.league(leagueName);
    picks = lib.applyLeagueToPicks(picks, leagueName);
    if (L.kind !== 'cartridge' && L.kind !== 'segacd' && !picks.includes('expansion')) picks = [...picks, 'expansion'];
    if (L.kind !== 'cartridge' && L.kind !== 'segacd' && !L.dir && !process.env.LEAGUE_SET && !process.env.LEAGUE_DIR) {
        console.error(`the expansion mod builds a league in: pick one (--league NAME; leagues: ${lib.leagues().filter((l) => l.kind === 'studio' || l.kind === 'custom').map((l) => l.name).join(', ') || 'none yet — init studio-leagues (git submodule update --init) or npm run league:new -- NAME'})`);
        return 1;
    }
    if (L.kind === 'segacd' && !picks.includes('segacd-rosters')) picks = [...picks, 'segacd-rosters'];
    // a preset leaves out the mods whose data (from your own discs, or made by another tool) is not here, and says so;
    // picks of your own stop the build instead (the mod's prebuild says what is missing)
    if (isPreset(activePreset)) {
        try {
            const a = lib.availablePicks(picks, process.env, leagueName);
            for (const x of a.left) console.log(c.yellow(`Left out ${x.name}: ${x.why}`));
            picks = a.picks;
        } catch (e) { console.error(e.message); return 1; }
    }
    try { if (picks.length) lib.settingsEnv(lib.resolve(picks), settings); } catch (e) { console.error(e.message); return 1; }
    lib.writeConfig(picks, settings, leagueName, romName, { keepCustom: activePreset !== 'custom', activePreset });
    if (flags.has('--no-build')) { console.log(`Saved: ${picks.join(', ') || 'none'} (mods.config.json)`); return 0; }
    if (!picks.length) {
        console.log('No mods ticked: building the stock ROM (npm run build:retail).');
        return spawnSync(process.execPath, [path.join(__dirname, 'build.js'), 'retail'], { stdio: 'inherit' }).status;
    }
    let order, env;
    try { const r = lib.resolve(picks); order = r.map((m) => m.name); env = lib.settingsEnv(r, settings); } catch (e) { console.error(e.message); return 1; }
    if (L.kind !== 'cartridge' && L.kind !== 'segacd' && L.dir) env.LEAGUE_SET = [L.dir, ...alsoLeagues].join(';');
    if (alsoLeagues.length && !(env.LEAGUE_SET || '').includes(';')) { console.error('--also needs a league (--league NAME) built in with the expansion mod'); return 1; }
    env.ROM_NAME = romName;
    console.log(`Building with ${order.join(', ')} -> output/${romFileFor(picks)}${order.includes('pcsprites') ? ` + ${(process.env.ROM_SIZES || '4,10,32')} MB sizes (output/${romFileFor(picks).replace(/\.bin$/, '-<N>mb.bin')})` : ''}`);
    console.log(`  ${leagueText()}`);
    console.log(`  ${romNameText()}`);
    for (const m of lib.resolve(picks)) if (m.settings) console.log(`  ${m.name}: ${settingText(m)}`);
    return spawnSync(process.execPath, [path.join(__dirname, 'build.js'), '--mods', order.join(',')], { stdio: 'inherit', env: { ...process.env, ...env } }).status;
}

const tree = lib.sectionTree(mods);
const onCount = (n, ticked, by) => { const ms = lib.sectionMods(n); return `${ms.filter((m) => ticked.has(m.name) || by.has(m.name)).length} of ${ms.length}`; };
// every section heading and mod in page order (the order the key menu shows them in), loose mods first
function walkTree(onNode, onMod) {
    for (const m of tree.loose) onMod(m);
    const go = (n, depth) => {          // (a family's parent mod first: it ticks the sections below it)
        onNode(n, depth);
        for (const m of n.mods) if (m.parent) onMod(m);
        for (const x of n.children) go(x, depth + 1);
        for (const m of n.mods) if (!m.parent) onMod(m);
    };
    for (const n of tree.roots) go(n, 0);
}
const treeOrder = []; walkTree(() => {}, (m) => treeOrder.push(m));

// the credits of a build: who each ticked mod comes from, then the title screen's pages (the same list the game shows)
function creditLines(picks, w = 100) {
    const out = [c.bold('Where these mods come from'), ''];
    const info = credits.byMod(picks).filter((x) => x.source && !/^Our own/.test(x.source));
    for (const x of info) {
        out.push(`  ${x.title}`);
        out.push(...wrapText(x.source, w - 6).map((l) => '      ' + c.cyan(l)));
        if (x.credits && x.credits !== x.source) out.push(...wrapText(x.credits, w - 6).map((l) => '      ' + c.dim(l)));
    }
    const own = credits.byMod(picks).filter((x) => !x.source || /^Our own/.test(x.source)).map((x) => x.title);
    if (own.length) out.push('', ...wrapText(`Our own: ${own.join(', ')}`, w - 2).map((l) => '  ' + c.dim(l)));
    const sizes = (process.env.ROM_SIZES || '4,10,32').split(',').map(Number);
    const ps = credits.pages(picks, { modern: lib.leagueIsModern(leagueName), ssffs: picks.includes('pcsprites') && sizes.some((n) => n >= 32) });
    out.push('', c.bold(`The title screen's credits (${ps.length} pages)`), '');
    ps.forEach((p, i) => out.push(`  ${String(i + 1).padStart(2)}. ${p.lines.filter(Boolean).join(' / ')}` + c.dim(`   ${p.why.length > 60 ? p.why.slice(0, 57) + '...' : p.why}`)));
    return out;
}

function printList() {
    const saved = lib.readConfig();
    if (!mods.length) { console.log('No mods in mods/.'); return; }
    const one = (m) => console.log(`${saved.includes(m.name) ? '[x]' : '[ ]'} ${label(m)} ${m.title || ''}${recBadge(m)}${m.parent ? c.dim(`  (ticks its ${m.needs.length} sub-mods)`) : m.needs ? c.dim(`  (needs ${m.needs.join(', ')})`) : ''}\n      ${c.dim(m.about || '')}${m.credits ? `\n      ${c.dim('Credits: ' + m.credits)}` : ''}\n      ${c.dim(costText(m))}${m.settings ? `\n      ${c.cyan(settingText(m))} ${c.dim(`(--set ${m.settings.map((st) => `${st.env}=${st.choices.map((x) => x.value || "''").join('|')}`).join(' ')})`)}` : ''}`);
    walkTree((n, depth) => console.log(`\n${'  '.repeat(depth)}${c.bold(n.title)}${c.dim(`  (${lib.sectionMods(n).filter((m) => saved.includes(m.name)).length} of ${lib.sectionMods(n).length} saved)`)}`), one);
    console.log(`\nSaved picks: ${saved.join(', ') || 'none'}`);
    console.log(`${leagueText()}${c.dim(`  (--league NAME: ${lib.leagues().map((l) => l.name || 'cartridge').join(', ')})`)}`);
    const ps = lib.presets();
    if (ps.length) console.log(`\nPresets (--preset NAME):\n${ps.map((p) => `  ${p.name.padEnd(12)} ${p.title}: ${p.mods.join(', ') || 'no mods'}`).join('\n')}`);
}

// a menu for terminals without raw key input: type numbers to toggle, Enter on an empty line builds
function lineMenu(ticked) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const show = () => {
        const by = pulled(ticked);
        let i = 0;
        walkTree((n, depth) => console.log(`${'  '.repeat(depth)}${c.bold(n.title)}  ${c.green(onCount(n, ticked, by))}`),
            (m) => console.log(`${String(++i).padStart(2)}. ${ticked.has(m.name) ? '[x]' : by.has(m.name) ? '[+]' : '[ ]'} ${label(m)} ${m.title || ''}${recBadge(m)}`));
        console.log(`    ${leagueText()}`);
        console.log(`    ${romNameText()}`);
        rl.question('Numbers to tick/untick (e.g. 1 3), l for the next league, n NAME to name the ROM, Enter to build, s to save only, q to quit: ', (a) => {
            a = a.trim().toLowerCase();
            if (a === 'q') { rl.close(); process.exit(0); }
            if (a === '' || a === 's') { rl.close(); if (a === 's') flags.add('--no-build'); process.exit(build(mods.filter((m) => ticked.has(m.name)).map((m) => m.name)) || 0); }
            if (a.startsWith('n ')) { romName = a.slice(2).trim(); show(); return; }
            for (const t of a.split(/[\s,]+/)) { if (t === 'l') { cycleLeague(ticked, 1); continue; } const m = treeOrder[Number(t) - 1]; if (m) { toggle(ticked, m.name); if (m.name === 'expansion' && !ticked.has('expansion')) leagueName = ''; } }
            show();
        });
    };
    show();
}

// the key menu: pages, as the native port's Game page (mods/sections.json). The first page lists the league and the
// sections; a section lists its own sections (each with how many of its mods are on), then its mods. Enter or Right opens a
// section, Left / Backspace / Esc goes back up.
function keyMenu(ticked) {
    let at = 0;
    const path_ = [];                                   // (the sections opened, the last the page shown; [] the first page)
    const memo = [];                                    // (the row each page above was left at)
    const out = process.stdout;
    const width = () => (out.columns || 80) - 1;
    // (a line never wider than the window, counting only what shows: a wider line wraps onto a second screen line, the drawing
    // grows past the window and scrolls it, and the next redraw from the top leaves the header repeated above it (Abdul 12-11))
    const cut = (s) => {
        s = String(s);
        if (s.replace(/\x1b\[[0-9;]*m/g, '').length <= width()) return s;
        let vis = 0, o = '';
        for (let i = 0; i < s.length;) {
            const m = /^\x1b\[[0-9;]*m/.exec(s.slice(i));
            if (m) { o += m[0]; i += m[0].length; continue; }
            if (vis >= width() - 1) break;
            o += s[i++]; vis++;
        }
        return o + '…' + (color ? '\x1b[0m' : '');
    };
    const page = () => path_[path_.length - 1];
    // the rows of the page shown: { league } | { node } | { mod }
    const rowsOf = () => {
        const n = page();
        if (!n) return [{ league: true }, ...lib.MENU_PRESETS.map((p) => ({ preset: p.name })), ...tree.roots.map((x) => ({ node: x })), ...tree.loose.map((m) => ({ mod: m }))];
        // (a family's parent mod is no row (Abdul 2026-12-11: every mod its own row): a page with 2 or more mods in and under
        // it starts with Tick all / Recommended / None for them)
        const acts = lib.sectionMods(n).length >= 2 ? ['all', 'rec', 'none'].map((a) => ({ act: a })) : [];
        return [...acts, ...n.children.map((x) => ({ node: x })), ...n.mods.filter((m) => !m.parent).map((m) => ({ mod: m }))];
    };
    const right = (row, text, badge, sel) => {           // the row with badge at the right edge
        const vis = text.replace(/\x1b\[[0-9;]*m/g, '').length;
        if (badge && vis + badge.length + 2 < width()) text += ' '.repeat(width() - badge.length - vis) + (sel ? badge.replace(/\x1b\[[0-9;]*m/g, '') : badge);
        return sel ? c.inv(cut(text)) : cut(text);
    };
    const open = (n) => { memo.push(at); path_.push(n); at = 0; };
    const back = () => { if (!path_.length) return false; path_.pop(); at = memo.pop() || 0; return true; };
    // the menu is drawn on the terminal's alternate screen from the top each time, never taller than the window (a
    // drawing taller than the window scrolled it, and moving the cursor back up then started each redraw lower down)
    const draw = () => {
        const by = pulled(ticked);
        const list = rowsOf();
        if (at >= list.length) at = list.length - 1;
        const crumb = ['NHL 94 mods', ...path_.map((n) => n.title)].join(' › ');
        const keys = 'Up/Down move  Enter/Right open  Left/Esc back  Space tick  ,/. setting  N name  C credits  B build  S save  Q quit  R recommended';
        const head = [cut(c.bold(crumb)), ...wrapText(keys, width() - 2).map((l) => '  ' + c.dim(l)), c.cyan(cut('      ' + romNameText())), ''];
        const rows = list.map((r, i) => {
            const sel = i === at, mark = sel ? '>' : ' ';
            if (r.league) return sel ? c.inv(cut(`${mark}     ${leagueText()}`)) : cut(`${mark}     ${c.cyan(leagueText())}`);
            if (r.preset) {
                const pt = lib.MENU_PRESETS.find((x) => x.name === r.preset);
                const on = activePreset === lib.eraPreset(r.preset, leagueName) || activePreset === r.preset;
                const era = r.preset === 'recommended' ? ` (${lib.leagueIsModern(leagueName) ? 'current' : '93/94'})` : '';
                const row = `${mark}     Preset: ${pt ? pt.title : r.preset}${era}${on ? ' (active)' : ''}`;
                return sel ? c.inv(cut(row)) : cut(row);
            }
            if (r.act) {
                const row = `${mark}     ${ACT_TITLE[r.act]}`;
                return sel ? c.inv(cut(row)) : cut(c.cyan(row));
            }
            if (r.node) return right(r, `${mark}     ${r.node.title} ›`, c.green(onCount(r.node, ticked, by)), sel);
            const m = r.mod;
            const box = ticked.has(m.name) ? c.green('[x]') : by.has(m.name) ? c.yellow('[+]') : '[ ]';
            const row = `${mark} ${box} ${m.title || m.name}${sel ? recBadge(m).replace(/\x1b\[[0-9;]*m/g, '') : recBadge(m)}`;
            return right(r, row, c.dim(costBadge(m)), sel);
        });
        const r = list[at] || {};
        const foot = [''];
        if (r.league) {
            const ls = lib.leagues();
            foot.push(...wrapText('The league the ROM is built with: its teams, players, ratings, lines, jerseys, logos, banners, centre ice and photos. ' +
                `The cartridge's own, or a league folder in leagues/ (npm run league:new -- NAME makes one) built in with the expansion mod. Leagues: ${ls.map((l) => l.title).join(', ')}.`, width() - 2).map((l) => '  ' + c.dim(l)));
        } else if (r.preset) {
            if (isPreset(lib.eraPreset(r.preset, leagueName))) {
                try {
                    const p = lib.preset(lib.eraPreset(r.preset, leagueName));
                    let lg = leagueName;
                    try { const l = lib.presetLeague(p, leagueName); if (l != null) lg = l; } catch (e) { foot.push('  ' + c.yellow(e.message)); }
                    const pm = lib.applyLeagueToPicks(lib.presetMods(p.name, lg), lg);
                    foot.push(...wrapText(p.about || '', width() - 2).map((l) => '  ' + c.dim(l)));
                    foot.push(...wrapText(`League: ${lib.league(lg).title}. Mods: ${pm.join(', ') || 'none'}`, width() - 2).map((l) => '  ' + c.dim(l)));
                    for (const x of lib.availablePicks(pm, process.env, lg).left) foot.push(...wrapText(`Left out when built here: ${x.name} (${x.why})`, width() - 2).map((l) => '  ' + c.yellow(l)));
                } catch (e) { foot.push('  ' + c.dim(e.message)); }
            } else if (r.preset === 'cartridge') foot.push('  ' + c.dim('Stock ROM mods: none. League: Cartridge rosters – 93–94 deadline.'));
            else foot.push('  ' + c.dim('Your last customized picks (saved in mods.config.json as customMods).'));
            foot.push('  ' + c.cyan('Enter/Space: apply this preset'));
        } else if (r.act) {
            const ms = lib.sectionMods(page());
            foot.push(...wrapText(`${ACT_TITLE[r.act]}: ${r.act === 'all' ? 'ticks every mod on this page and its sub-pages' : r.act === 'rec' ? 'ticks the recommended mods on this page and its sub-pages and unticks the rest' : 'unticks every mod on this page and its sub-pages'} (${ms.length} mods${ms.length <= 10 ? ': ' + ms.map((m) => m.title || m.name).join(', ') : ''}).`, width() - 2).map((l) => '  ' + c.dim(l)));
            foot.push('  ' + c.cyan('Enter/Space: do it'));
        } else if (r.node) {
            foot.push('  ' + c.dim(`${r.node.title}: ${lib.sectionMods(r.node).map((m) => m.title || m.name).join(', ')}`));
        } else if (r.mod) {
            const m = r.mod, by2 = by.get(m.name);
            if (m.source) foot.push(...wrapText('Source: ' + m.source, width() - 2).map((l) => '  ' + c.cyan(l)));
            foot.push(...wrapText(m.about || '', width() - 2).map((l) => '  ' + c.dim(l)));
            if (m.credits) foot.push(...wrapText('Credits: ' + m.credits, width() - 2).map((l) => '  ' + c.dim(l)));
            foot.push(...wrapText(costText(m), width() - 2).map((l) => '  ' + c.dim(l)));
            foot.push(by2 ? '  ' + c.yellow(`[+] needed by ${by2.join(', ')}: built in with it`) : m.needs ? '  ' + c.dim(`${m.parent ? 'ticks' : 'needs'} ${m.needs.join(', ')}`) : '');
            const cl = mods.filter((x) => (m.conflicts || []).includes(x.name) || (x.conflicts || []).includes(m.name)).map((x) => x.name);
            if (cl.length) foot.push('  ' + c.dim(`not with ${cl.join(', ')}: ticking one unticks the other`));
            if (m.settings) foot.push('  ' + c.cyan(settingText(m)) + c.dim('  (, and . to change)'));
            if (m.needsEnv) foot.push('  ' + c.dim(`needs ${m.needsEnv.join(', ')} set${m.needsEnv.some((e) => !process.env[e]) ? ' (not set now)' : ''}`));
            foot.push('  ' + c.dim(`mods/${m.name}`));
        }
        if (dropped.length) foot.push('  ' + c.yellow(`unticked ${dropped.join(', ')}: cannot be built with it`));
        if (presetError) foot.push(...wrapText(presetError, width() - 2).map((l) => '  ' + c.yellow(l)));
        const picks = [...ticked];
        let name;
        try { name = picks.length ? `output/${romFileFor(picks)}` : 'output/nhl94.bin (stock)'; }
        catch (e) { name = c.yellow(e.message); }
        foot.push('', cut(`  Output: ${name}`));
        if (picks.length) { try { foot.push(cut(`  ${costTotal(picks)}`)); } catch (e) { /* (a clash: said above) */ } }
        // the list scrolls when the window is too short for all of it
        const room = Math.max(3, (out.rows || 40) - head.length - foot.length);
        const first = rows.length <= room ? 0 : Math.min(Math.max(0, at - Math.floor(room / 2)), rows.length - room);
        const lines = [...head, ...rows.slice(first, first + room), ...foot].slice(0, Math.max(1, (out.rows || 40)));
        out.write('\x1b[H' + lines.map((l) => `\x1b[2K${cut(l)}`).join('\n') + '\x1b[J');
    };
    // N: type the ROM's name (the boot screen shows it in place of MODDED ROM; empty = none)
    // (while the name is typed, the picker's keys are off: before, each letter typed was also a picker key, so an n, b, s or
    // q in the name re-asked, built, saved or quit, and arrows moved the list underneath)
    let naming = false, showing = false;
    const askName = () => {
        naming = true;
        process.stdin.setRawMode(false);
        out.write('\x1b[?25h\x1b[2J\x1b[H');
        const rl = readline.createInterface({ input: process.stdin, output: out });
        rl.question(`ROM name for the boot screen (up to 24 letters, Enter keeps "${romName}", - clears it): `, (a) => {
            rl.close();
            a = a.trim();
            if (a === '-') romName = ''; else if (a) romName = a.slice(0, 24);
            process.stdin.setRawMode(true);
            process.stdin.resume();
            out.write('\x1b[?25l');
            // (the Enter that ended the name is still going through the key listeners: picker keys back on after it)
            setImmediate(() => { naming = false; draw(); });
        });
    };
    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    out.write('\x1b[?1049h\x1b[?25l');
    out.on('resize', draw);
    const done = (code, run) => {
        process.stdin.setRawMode(false);
        process.stdin.pause();
        out.write('\x1b[?25h\x1b[?1049l');
        if (run) code = build(mods.filter((m) => ticked.has(m.name)).map((m) => m.name)) || 0;
        process.exit(code);
    };
    const tick = (m) => { activePreset = 'custom'; expandGroups(ticked); toggle(ticked, m.name); if (m.name === 'expansion' && !ticked.has('expansion')) leagueName = ''; };
    // a page's Tick all / Recommended / None, on every mod in and under it
    const pageAct = (a) => {
        activePreset = 'custom';
        expandGroups(ticked);
        for (const m of lib.sectionMods(page())) {
            const want = a === 'all' || (a === 'rec' && !!m.recommended);
            if (want !== ticked.has(m.name)) toggle(ticked, m.name);
        }
    };
    process.stdin.on('keypress', (s, k) => {
        if (naming) return;
        k = k || {};
        // C: the credits of the ticked mods (any key back)
        if (showing) { showing = false; return draw(); }
        if (k.name === 'c' && !k.ctrl) {
            showing = true;
            const ls = creditLines([...ticked], width());
            out.write('\x1b[H\x1b[2J' + [...ls.slice(0, Math.max(3, (out.rows || 40) - 1)), c.cyan('  Any key: back to the mods')].map((l) => cut(l)).join('\n'));
            return;
        }
        const list = rowsOf(), r = list[at] || {};
        dropped = k.name === 'space' || k.name === 'return' || k.name === 'enter' ? dropped : [];
        presetError = '';
        if (k.ctrl && k.name === 'c') done(130);
        else if (k.name === 'up' || k.name === 'k') at = (at + list.length - 1) % list.length;
        else if (k.name === 'down' || k.name === 'j') at = (at + 1) % list.length;
        else if (r.league && (k.name === 'space' || k.name === 'left' || k.name === 'right' || k.name === 'return' || k.name === 'enter')) {
            // (with a Recommended preset on, a league of the other era takes the other Recommended preset; else the picks become your own)
            const rec = /^recommended-/.test(activePreset);
            if (!rec) activePreset = 'custom';
            cycleLeague(ticked, k.name === 'left' ? -1 : 1);
            if (rec) applyPreset(ticked, lib.leagueIsModern(leagueName) ? 'recommended-current' : 'recommended-classic', { league: false });
        }
        else if (r.preset && (k.name === 'space' || k.name === 'return' || k.name === 'enter')) applyPreset(ticked, r.preset);
        else if (k.name === 'r') applyPreset(ticked, lib.leagueIsModern(leagueName) ? 'recommended-current' : 'recommended-classic');
        else if (r.act && (k.name === 'space' || k.name === 'return' || k.name === 'enter')) pageAct(r.act);
        else if (r.node && (k.name === 'right' || k.name === 'return' || k.name === 'enter' || k.name === 'space')) open(r.node);
        else if (r.mod && (k.name === 'space' || k.name === 'return' || k.name === 'enter')) tick(r.mod);
        else if (r.mod && (s === ',' || s === '.')) { activePreset = 'custom'; cycleSetting(r.mod, s === ',' ? -1 : 1); }
        else if (k.name === 'left' || k.name === 'backspace' || k.name === 'escape') { if (!back() && k.name === 'escape') return done(0); }
        else if (k.name === 'b') return done(0, true);
        else if (k.name === 's') { flags.add('--no-build'); return done(0, true); }
        else if (k.name === 'n') return askName();
        else if (k.name === 'q') return done(0);
        draw();
    });
    draw();
}

function wrapText(t, w) {
    const out = [];
    let line = '';
    for (const word of t.split(/\s+/)) {
        if (line && (line + ' ' + word).length > w) { out.push(line); line = word; } else line = line ? line + ' ' + word : word;
    }
    if (line) out.push(line);
    return out;
}

if (flags.has('--list')) printList();
else if (flags.has('--credits')) {
    let picks = names.length ? names : lib.readConfig();
    if (presetName != null) { try { const p = lib.preset(presetName); const l = lib.presetLeague(p, leagueName); if (l != null) leagueName = l; picks = lib.presetMods(p.name, leagueName); } catch (e) { console.error(e.message); process.exit(1); } }
    try { picks = lib.resolve(picks).map((m) => m.name); } catch (e) { /* (named as given) */ }
    console.log(creditLines(Array.isArray(picks) ? picks : [...picks], process.stdout.columns || 100).join('\n'));
}
else if (presetName != null) {
    let p;
    try { p = lib.preset(presetName); const l = lib.presetLeague(p, leagueName); if (l != null) leagueName = l; lib.resolve(lib.applyLeagueToPicks(lib.presetMods(p.name, leagueName), leagueName)); } catch (e) { console.error(e.message); process.exit(1); }
    Object.assign(settings, p.settings || {});
    const pm = lib.presetMods(p.name, leagueName);
    console.log(`Preset ${p.title}: ${pm.join(', ') || 'no mods'}`);
    activePreset = p.name;
    process.exit(build(pm) || 0);
}
else if (names.length) {
    try { lib.resolve(names); } catch (e) { console.error(e.message); process.exit(1); }
    process.exit(build(names) || 0);
} else if (flags.has('--saved')) process.exit(build(lib.readConfig()) || 0);
else if (!mods.length) console.log('No mods in mods/.');
else {
    const known = new Set(mods.map((m) => m.name));
    const ticked = new Set(lib.readConfig().filter((n) => known.has(n)));
    const savedPreset = lib.readConfigObj().activePreset;
    // ('recommended' follows the league's era; an era's own preset name, saved before 2026-12-11, still loads)
    if (savedPreset && (lib.MENU_PRESETS.some((x) => x.name === savedPreset) || isPreset(savedPreset))) activePreset = lib.eraPreset(savedPreset, leagueName);
    // (a preset saved last time is applied again from mods/presets.json, so a change to the preset reaches the saved picks)
    if (isPreset(activePreset)) applyPreset(ticked, activePreset, { league: false });
    if (process.stdin.isTTY && process.stdout.isTTY && typeof process.stdin.setRawMode === 'function') keyMenu(ticked);
    else lineMenu(ticked);
}
