#!/usr/bin/env node
// mods.js: pick the ROM mods in mods/ and build them (npm run mods). docs/MODS.md has the details.
//   npm run mods                     text menu: Up/Down move, Space ticks or unticks, Enter builds, S saves only, Q quits
//   npm run mods -- organ perf       no menu: build these (and save them as the picks)
//   npm run mods -- --list           list the mods and the saved picks
//   npm run mods -- --saved          build the saved picks (mods.config.json) without the menu
//   npm run mods -- --preset NAME    build a preset's mods (mods/presets.json: cartridge, all-mods, ...)
//   npm run mods -- --set LEAGUE_CREST=turned ...   a mod's setting ("settings" in its mod.json), kept with the picks
//   npm run mods -- --name "MY ROM"  the ROM's name on the boot screen (in place of MODDED ROM), kept with the picks
//   npm run mods -- --league NAME    the league: a folder in leagues/ (or a path) built in with the expansion mod; cartridge = its own
// Add --no-build to only save the picks. The picks are kept in mods.config.json (local, not committed).
const { spawnSync } = require('child_process');
const path = require('path');
const readline = require('readline');
const lib = require('./mods.lib');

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
// --name "TEXT" (or --name=TEXT): the ROM's name on the boot screen; the saved one otherwise
let romName = lib.readRomName();
{
    const ni = args.findIndex((a) => a === '--name' || a.startsWith('--name='));
    if (ni >= 0) { romName = args[ni].includes('=') ? args[ni].slice(7) : args[ni + 1] || ''; args.splice(ni, args[ni].includes('=') ? 1 : 2); }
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
        : `${lnText(k.lines)} raster lines of 68000 work a game tick (262 = a frame; under 6 is within the games' noise), missed frames ${k.missedPct.map((x) => x.toFixed(1)).join(' / ')}% (stock ${k.missedStockPct.map((x) => x.toFixed(1)).join(' / ')}%)`;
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
function toggle(ticked, n) {
    dropped = [];
    if (ticked.has(n)) { ticked.delete(n); return; }
    const mine = [...closure(n)];
    for (const t of [...ticked]) if (lib.clashes([...mine, ...closure(t)]).length) { ticked.delete(t); dropped.push(t); }
    ticked.add(n);
    if (n === 'expansion' && !leagueName && lib.leagues().length > 1) leagueName = lib.leagues()[1].name;   // (a league to build in: the first)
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

// the league row: picking a league ticks the expansion mod (which builds it in), the cartridge's unticks it
function setLeague(ticked, name) {
    leagueName = name;
    if (name && !ticked.has('expansion')) toggle(ticked, 'expansion');
    if (!name && ticked.has('expansion')) ticked.delete('expansion');
}
function cycleLeague(ticked, step) {
    const all = lib.leagues(), i = Math.max(0, all.findIndex((l) => l.name === leagueName));
    setLeague(ticked, all[(i + step + all.length) % all.length].name);
}
const leagueText = () => `League: ${lib.league(leagueName).title}`;

function build(picks) {
    if (leagueName && !picks.includes('expansion')) picks = [...picks, 'expansion'];
    if (!leagueName && picks.includes('expansion') && !process.env.LEAGUE_SET && !process.env.LEAGUE_DIR) {
        console.error(`the expansion mod builds a league in: pick one (--league NAME; leagues: ${lib.leagues().slice(1).map((l) => l.name).join(', ') || 'none yet, npm run league:new -- NAME makes one'})`);
        return 1;
    }
    try { if (picks.length) lib.settingsEnv(lib.resolve(picks), settings); } catch (e) { console.error(e.message); return 1; }
    lib.writeConfig(picks, settings, leagueName, romName);
    if (flags.has('--no-build')) { console.log(`Saved: ${picks.join(', ') || 'none'} (mods.config.json)`); return 0; }
    if (!picks.length) {
        console.log('No mods ticked: building the stock ROM (npm run build:retail).');
        return spawnSync(process.execPath, [path.join(__dirname, 'build.js'), 'retail'], { stdio: 'inherit' }).status;
    }
    let order, env;
    try { const r = lib.resolve(picks); order = r.map((m) => m.name); env = lib.settingsEnv(r, settings); } catch (e) { console.error(e.message); return 1; }
    if (leagueName) env.LEAGUE_SET = lib.league(leagueName).dir;
    env.ROM_NAME = romName;
    console.log(`Building with ${order.join(', ')} -> output/${romFileFor(picks)}${order.includes('pcsprites') ? ` + output/${romFileFor(picks).replace(/\.bin$/, '-ssf2.bin')} (SSF2, 10 MB)` : ''}`);
    console.log(`  ${leagueText()}`);
    console.log(`  ${romNameText()}`);
    for (const m of lib.resolve(picks)) if (m.settings) console.log(`  ${m.name}: ${settingText(m)}`);
    return spawnSync(process.execPath, [path.join(__dirname, 'build.js'), '--mods', order.join(',')], { stdio: 'inherit', env: { ...process.env, ...env } }).status;
}

function printList() {
    const saved = lib.readConfig();
    if (!mods.length) { console.log('No mods in mods/.'); return; }
    for (const m of mods) console.log(`${saved.includes(m.name) ? '[x]' : '[ ]'} ${label(m)} ${m.title || ''}${recBadge(m)}${m.parent ? c.dim(`  (ticks its ${m.needs.length} sub-mods)`) : m.needs ? c.dim(`  (needs ${m.needs.join(', ')})`) : ''}\n      ${c.dim(m.about || '')}${m.credits ? `\n      ${c.dim('Credits: ' + m.credits)}` : ''}\n      ${c.dim(costText(m))}${m.settings ? `\n      ${c.cyan(settingText(m))} ${c.dim(`(--set ${m.settings.map((st) => `${st.env}=${st.choices.map((x) => x.value || "''").join('|')}`).join(' ')})`)}` : ''}`);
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
        mods.forEach((m, i) => console.log(`${String(i + 1).padStart(2)}. ${ticked.has(m.name) ? '[x]' : by.has(m.name) ? '[+]' : '[ ]'} ${label(m)} ${m.title || ''}${recBadge(m)}`));
        console.log(`    ${leagueText()}`);
        console.log(`    ${romNameText()}`);
        rl.question('Numbers to tick/untick (e.g. 1 3), l for the next league, n NAME to name the ROM, Enter to build, s to save only, q to quit: ', (a) => {
            a = a.trim().toLowerCase();
            if (a === 'q') { rl.close(); process.exit(0); }
            if (a === '' || a === 's') { rl.close(); if (a === 's') flags.add('--no-build'); process.exit(build(mods.filter((m) => ticked.has(m.name)).map((m) => m.name)) || 0); }
            if (a.startsWith('n ')) { romName = a.slice(2).trim(); show(); return; }
            for (const t of a.split(/[\s,]+/)) { if (t === 'l') { cycleLeague(ticked, 1); continue; } const m = mods[Number(t) - 1]; if (m) { toggle(ticked, m.name); if (m.name === 'expansion' && !ticked.has('expansion')) leagueName = ''; } }
            show();
        });
    };
    show();
}

function keyMenu(ticked) {
    let at = 0;
    const out = process.stdout;
    const width = () => (out.columns || 80) - 1;
    const cut = (s) => (s.replace(/\x1b\[[0-9;]*m/g, '').length > width() ? s.slice(0, width() - 1) + '…' : s);
    // the menu is drawn on the terminal's alternate screen from the top each time, never taller than the window (a
    // drawing taller than the window scrolled it, and moving the cursor back up then started each redraw lower down)
    const draw = () => {
        const by = pulled(ticked);
        const head = [c.bold('NHL 94 mods') + c.dim('   Up/Down move  Space tick  Left/Right setting  N name the ROM  Enter build  S save only  Q quit'), c.cyan(cut('      ' + romNameText())), ''];
        // row 0: the league (Left/Right or Space picks the next); then the mods
        const lrow = `${at === 0 ? '>' : ' '}     ${c.cyan(leagueText())}`;
        const rows = [at === 0 ? c.inv(cut(lrow)) : cut(lrow), ...mods.map((m, i) => {
            const box = ticked.has(m.name) ? c.green('[x]') : by.has(m.name) ? c.yellow('[+]') : '[ ]';
            const badge = costBadge(m);
            let row = `${i + 1 === at ? '>' : ' '} ${box} ${label(m)} ${m.title || ''}${i + 1 === at ? recBadge(m).replace(/\x1b\[[0-9;]*m/g, '') : recBadge(m)}`;
            const vis = row.replace(/\x1b\[[0-9;]*m/g, '').length;   // (the box's colour codes take no room)
            if (badge && vis + badge.length + 2 < width()) row = row + ' '.repeat(width() - badge.length - vis) + (i + 1 === at ? badge : c.dim(badge));
            return i + 1 === at ? c.inv(cut(row)) : cut(row);
        })];
        if (at === 0) {
            const ls = lib.leagues();
            const foot0 = ['', ...wrapText('The league the ROM is built with: its teams, players, ratings, lines, jerseys, logos, banners, centre ice and photos. ' +
                `The cartridge's own, or a league folder in leagues/ (npm run league:new -- NAME makes one) built in with the expansion mod. Leagues: ${ls.map((l) => l.title).join(', ')}.`, width() - 2).map((l) => '  ' + c.dim(l))];
            const room0 = Math.max(3, (out.rows || 40) - head.length - foot0.length);
            out.write('\x1b[H' + [...head, ...rows.slice(0, room0), ...foot0].slice(0, Math.max(1, (out.rows || 40))).map((l) => `\x1b[2K${l}`).join('\n') + '\x1b[J');
            return;
        }
        const m = mods[at - 1];
        const by2 = by.get(m.name);
        const foot = ['', ...wrapText(m.about || '', width() - 2).map((l) => '  ' + c.dim(l))];
        if (m.credits) foot.push(...wrapText('Credits: ' + m.credits, width() - 2).map((l) => '  ' + c.dim(l)));
        foot.push(...wrapText(costText(m), width() - 2).map((l) => '  ' + c.dim(l)));
        foot.push(by2 ? '  ' + c.yellow(`[+] needed by ${by2.join(', ')}: built in with it`) : m.needs ? '  ' + c.dim(`needs ${m.needs.join(', ')} (ticked for you)`) : '');
        const cl = mods.filter((x) => (m.conflicts || []).includes(x.name) || (x.conflicts || []).includes(m.name)).map((x) => x.name);
        if (cl.length) foot.push('  ' + c.dim(`not with ${cl.join(', ')}: ticking one unticks the other`));
        if (m.settings) foot.push('  ' + c.cyan(settingText(m)) + c.dim('  (Left/Right to change)'));
        if (m.needsEnv) foot.push('  ' + c.dim(`needs ${m.needsEnv.join(', ')} set${m.needsEnv.some((e) => !process.env[e]) ? ' (not set now)' : ''}`));
        if (dropped.length) foot.push('  ' + c.yellow(`unticked ${dropped.join(', ')}: cannot be built with ${m.name}`));
        const picks = [...ticked];
        let name;
        try { name = picks.length ? `output/${romFileFor(picks)}` : 'output/nhl94.bin (stock)'; }
        catch (e) { name = c.yellow(e.message); }
        foot.push('', cut(`  Output: ${name}`));
        if (picks.length) { try { foot.push(cut(`  ${costTotal(picks)}`)); } catch (e) { /* (a clash: said above) */ } }
        // the mod list scrolls when the window is too short for all of it
        const room = Math.max(3, (out.rows || 40) - head.length - foot.length);
        const first = rows.length <= room ? 0 : Math.min(Math.max(0, at - Math.floor(room / 2)), rows.length - room);
        const lines = [...head, ...rows.slice(first, first + room), ...foot].slice(0, Math.max(1, (out.rows || 40)));
        out.write('\x1b[H' + lines.map((l) => `\x1b[2K${l}`).join('\n') + '\x1b[J');
    };
    // N: type the ROM's name (the boot screen shows it in place of MODDED ROM; empty = none)
    const askName = () => {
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
            draw();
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
    process.stdin.on('keypress', (s, k) => {
        k = k || {};
        if (k.ctrl && k.name === 'c') done(130);
        else if (k.name === 'up' || k.name === 'k') { at = (at + mods.length) % (mods.length + 1); dropped = []; }
        else if (k.name === 'down' || k.name === 'j') { at = (at + 1) % (mods.length + 1); dropped = []; }
        else if (at === 0 && (k.name === 'space' || k.name === 'left' || k.name === 'right')) cycleLeague(ticked, k.name === 'left' ? -1 : 1);
        else if (k.name === 'space') { toggle(ticked, mods[at - 1].name); if (mods[at - 1].name === 'expansion' && !ticked.has('expansion')) leagueName = ''; }
        else if (k.name === 'left' || k.name === 'right') cycleSetting(mods[at - 1], k.name === 'left' ? -1 : 1);
        else if (k.name === 'return' || k.name === 'enter') return done(0, true);
        else if (k.name === 's') { flags.add('--no-build'); return done(0, true); }
        else if (k.name === 'n') return askName();
        else if (k.name === 'q' || k.name === 'escape') return done(0);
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
else if (presetName != null) {
    let p;
    try { p = lib.preset(presetName); lib.resolve(p.mods); } catch (e) { console.error(e.message); process.exit(1); }
    Object.assign(settings, p.settings || {});
    console.log(`Preset ${p.title}: ${p.mods.join(', ') || 'no mods'}`);
    process.exit(build(p.mods) || 0);
}
else if (names.length) {
    try { lib.resolve(names); } catch (e) { console.error(e.message); process.exit(1); }
    process.exit(build(names) || 0);
} else if (flags.has('--saved')) process.exit(build(lib.readConfig()) || 0);
else if (!mods.length) console.log('No mods in mods/.');
else {
    const known = new Set(mods.map((m) => m.name));
    const ticked = new Set(lib.readConfig().filter((n) => known.has(n)));
    if (process.stdin.isTTY && process.stdout.isTTY && typeof process.stdin.setRawMode === 'function') keyMenu(ticked);
    else lineMenu(ticked);
}
