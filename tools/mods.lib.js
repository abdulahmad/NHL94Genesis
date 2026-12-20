// mods.lib.js: the ROM mods in mods/<name>/ (or mods/<family>/<folder>/, see list()) and how a build applies them.
//
// src/ is the stock ROM and nothing else. A mod lives in mods/<name>/ (a family's in mods/<family>/<folder>/):
//   mod.json     {"title": "...", "about": "...", "include": ["file.asm"] (its new code: included at the end of
//                 nhl94.asm, after the 1 MB fill), "prebuild": "x.js" (optional, in the mod's folder; "prebuildLast": true runs it after every other mod's),
//                 "needs": ["other mod"] (optional), "defines": {"NAME": 1} (optional: assembler /e defines, 0 when the
//                 mod is not picked), "includeTop": [...] (included before the stock code), "first": true (its include
//                 files first, at $100000), "relocate": "x.js" (run between a first and the real assemble with the
//                 stock and the build's listings), "needsEnv": ["VAR"] (the environment the build needs), "needsData" (files from your own discs or another tool: a preset leaves the mod out without them),
//                 "conflicts": ["other mod"] (never built together), "includeHigh": [...] (data only, laid after
//                 every other mod's code, up to 4 MB: see docs/MODS.md "What fits"), "highAligned": true (its includeHigh data
//                 starts on a 128 KB boundary: laid after the other mods' includeHigh), "includeLowGap": [...] (data that
//                 sits in the first MB's free room when it fits, else its own includeHigh does: expansion's colour photos),
//                 "includeBoot": [...] (data read
//                 only at power-on, before any SSF2 window is paged), "includeWindow": [...] (data read only
//                 through the colour cards' reader, which pages SSF2 windows 6 and 7 home first: laid after the pool, may pass
//                 $300000), "includeLast": [...] (data the game never reads, laid last), "saveRam": true (code that runs with
//                 the save RAM mapped in: laid right after the "first" mods and kept below $200000; every other mod's
//                 code may go anywhere up to 4 MB, the savemap mod keeps the ROM mapped there), "group": "x" (shown
//                 under the parent mod x in the menu), "parent": true (a mod that only ticks the mods it needs: they
//                 are its sub-mods, and the ROM is named after it), "needsFiles": [...] (Sega CD disc files its
//                 prebuild reads from SEGACD_DIR, else cdbin/), "hidden": true (a part that other mods list in
//                 "needs", left out of the menu and of check:mods' own combinations), "always": true (built into
//                 every ROM with at least one mod, applied last, left out of the ROM's name: the boot screen), "settings": [{"env": "VAR",
//                 "title": "...", "choices": [{"value": "", "title": "..."}, ...]}] (a choice the mod's build reads
//                 from the environment: the menu cycles it, mods.config.json keeps it, the build sets VAR; the first
//                 choice is the default), "drops": ["Label", "/regex/", ...] (stock data the mod replaces: the build
//                 takes those blocks' bytes out of its copy of the source, keeping the labels, see dropStock)}
//   src/         files the mod adds (copied into the build's source tree at the same paths)
//   src.patch    a unified diff against src/ (paths a/src/..., b/src/...): its changes to stock files
// A modded build copies src/ to modsrc/ (beside src/, so ..\output and ..\Extracted still resolve), lays each
// mod over it in order and assembles modsrc/. src/ itself is never touched.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const MODS = path.join(ROOT, 'mods');
const MODSRC = path.join(ROOT, 'modsrc');
const CONFIG = path.join(ROOT, 'mods.config.json');   // the picks of `npm run mods` (local, not committed)

// Every mod: mods/<name>/mod.json, or in a family folder mods/<family>/<folder>/mod.json. A family folder has a
// group.json ({"title", "about", "prefix"}) instead of a mod.json: its mods are named prefix + folder
// (mods/nose4web/weightfix/ is the mod nose4webweightfix, mods/segacd/skating/ is segacd-skating), unless their
// mod.json says "name" (mods/nose4web/recommended/ is the mod nose4web). A mod's name never depends on where it sits:
// presets, mods.config.json, ROM names, the Studio and the native port all use the name. m.dir is its folder,
// m.rel that folder from the repo ("mods/nose4web/weightfix"). (The include lines a build adds to nhl94.asm still say
// ";mods/<name>": lowFill reads the mod name from them.)
function list() {
    if (!fs.existsSync(MODS)) return [];
    const out = [];
    const read = (dir, folder, prefix) => {
        const j = JSON.parse(fs.readFileSync(path.join(dir, 'mod.json'), 'utf8'));
        out.push({ ...j, name: j.name || prefix + folder, dir, rel: path.relative(ROOT, dir).replace(/\\/g, '/') });
    };
    for (const d of fs.readdirSync(MODS, { withFileTypes: true })) {
        if (!d.isDirectory()) continue;
        const dir = path.join(MODS, d.name);
        if (fs.existsSync(path.join(dir, 'mod.json'))) { read(dir, d.name, ''); continue; }
        const g = path.join(dir, 'group.json');
        if (!fs.existsSync(g)) continue;
        const prefix = JSON.parse(fs.readFileSync(g, 'utf8')).prefix || '';
        for (const e of fs.readdirSync(dir, { withFileTypes: true }))
            if (e.isDirectory() && fs.existsSync(path.join(dir, e.name, 'mod.json'))) read(path.join(dir, e.name), e.name, prefix);
    }
    const seen = new Map();
    for (const m of out) { if (seen.has(m.name)) throw new Error(`two mods named ${m.name}: ${seen.get(m.name)} and ${m.rel}`); seen.set(m.name, m.rel); }
    return out.sort((a, b) => a.name.localeCompare(b.name));
}
// the mod families (mods/<family>/group.json): [{ id: folder, dir, title, about, prefix }]
function groups() {
    if (!fs.existsSync(MODS)) return [];
    return fs.readdirSync(MODS, { withFileTypes: true })
        .filter((d) => d.isDirectory() && fs.existsSync(path.join(MODS, d.name, 'group.json')))
        .map((d) => ({ id: d.name, dir: path.join(MODS, d.name), ...JSON.parse(fs.readFileSync(path.join(MODS, d.name, 'group.json'), 'utf8')) }));
}

// the menu tree every mod menu shares (mods/sections.json): sections() its list, sectionTree(mods) the tree with each
// section's mods. A node: { id, title, parent, children: [nodes], mods: [mods in it, a family's parent mod first] }.
// A section with no mod in it or under it is left out (another place, the native port, may fill it).
function sections() {
    const f = path.join(MODS, 'sections.json');
    return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).sections : [];
}
function sectionTree(mods, secs = sections()) {
    const nodes = new Map(secs.map((s) => [s.id, { ...s, children: [], mods: [] }]));
    const loose = [];
    for (const m of mods) (nodes.get(m.section) || { mods: loose }).mods.push(m);
    for (const n of nodes.values()) n.mods.sort((a, b) => (b.parent ? 1 : 0) - (a.parent ? 1 : 0));   // (a family's parent row first, then by name)
    const roots = [];
    for (const s of secs) { const n = nodes.get(s.id); (s.parent && nodes.has(s.parent) ? nodes.get(s.parent).children : roots).push(n); }
    const full = (n) => n.mods.length > 0 || n.children.some(full);
    const prune = (list) => list.filter(full).map((n) => { n.children = prune(n.children); return n; });
    return { roots: prune(roots), loose, nodes };
}
// every mod in a node and under it
// (a parent mod is the switch for its family, so it is not counted)
function sectionMods(n) { return [...n.mods.filter((m) => !m.parent), ...n.children.flatMap(sectionMods)]; }

// the mods named (in order), with the mods they need put first; throws on an unknown name
function resolve(names) {
    const all = new Map(list().map((m) => [m.name, m]));
    const out = [];
    const add = (n, from) => {
        const m = all.get(n);
        if (!m) throw new Error(`no mod '${n}'${from ? ` (needed by ${from})` : ''}; mods: ${[...all.keys()].join(', ') || 'none'}`);
        if (out.includes(m)) return;
        for (const d of m.needs || []) add(d, n);
        out.push(m);
    };
    for (const n of [...names].sort()) add(n);   // one order for a set of mods: the same ROM and name whatever order they were asked in
    // an "always" mod (the boot screen) comes with any mod, last, so its patch lies over the others'
    if (out.length) for (const m of all.values()) if (m.always && !out.includes(m)) out.push(m);
    const bad = clashes(out.map((m) => m.name));
    if (bad.length) throw new Error(`these mods cannot be built together: ${bad.map((b) => b.join(' and ')).join('; ')}`);
    return out;
}

// the pairs among these mod names that one of them lists in "conflicts" (both do the same job in different ways)
function clashes(names) {
    const all = new Map(list().map((m) => [m.name, m]));
    const out = [];
    // (mod.json "conflictsUnless": {"other": "mod"}: no clash with other when mod is there too)
    for (const n of names) for (const c of (all.get(n) && all.get(n).conflicts) || []) {
        const unless = ((all.get(n).conflictsUnless) || {})[c];
        if (names.includes(c) && !(unless && names.includes(unless))) out.push([n, c]);
    }
    return out;
}

// the names a ROM is called by (output/nhl94-<names>.bin): a parent mod ("parent": true) stands for the mods it
// needs, so they are left out of the name when it is there
function romNames(mods) {
    const covered = new Set(mods.filter((m) => m.parent).flatMap((m) => m.needs || []));
    return mods.filter((m) => !covered.has(m.name) && !m.always && !m.hidden).map((m) => m.name);   // (a hidden part is named by the mod that needs it)
}

// The ROM's file name (output/<file>): nhl94-<labels>.bin. A label is the mod's name without the "segacd-" or
// "nose4web" prefix (nose4webweightfix -> weightfix; the parent nose4web keeps its name) and without dashes (segacd-fourway-play-fix -> fourwayplayfix); season with a league is season32. A pick that is a whole
// preset is named after it (nhl94-allmods.bin). A name that would still be long (past ROM_NAME_MAX characters: Windows
// paths stop at 260) becomes nhl94-<N>mods-<hash>.bin, and the build writes the mod list beside it (<file>.txt).
const ROM_NAME_MAX = 80;
function romLabel(name) { return name.replace(/^segacd-/, '').replace(/^nose4web(?=.)/, '').replace(/-/g, ''); }
function romFile(mods, { dev = false, league = false } = {}) {
    const names = romNames(mods);
    const labels = names.map((n) => romLabel(n) + (n === 'season' && league ? '32' : ''));
    const head = 'nhl94' + (dev ? '-dev' : '');
    if (!labels.length) return { file: head + '.bin', labels, listed: false };
    const key = (ms) => [...new Set(ms.map((m) => m.name))].sort().join(',');
    let p = null;
    // (a preset's build may add the league's mods and the preset's league extras: those don't count)
    const leagueMods = new Set(['expansion', 'segacd-rosters']);
    const keyOf = (ms, p) => { const extra = new Set([...Object.values(p.whenLeague || {}).flat(), ...(p.whenModernLeague || []), ...leagueMods]); return key(ms.filter((m) => !extra.has(m.name))); };
    try { p = presets().find((x) => x.mods.length && keyOf(resolve(x.mods.filter((n) => !leagueMods.has(n))), x) === keyOf(mods, x)); } catch (e) { /* a broken preset names nothing */ }
    if (p) return { file: `${head}-${romLabel(p.name)}${league && mods.some((m) => m.name === 'season') ? '32' : ''}.bin`, labels, listed: true, preset: p.name };
    const base = `${head}-${labels.join('-')}`;
    if (base.length + 4 <= ROM_NAME_MAX) return { file: base + '.bin', labels, listed: false };
    const hash = require('crypto').createHash('sha1').update(labels.join(',')).digest('hex').slice(0, 6);
    return { file: `${head}-${labels.length}mods-${hash}.bin`, labels, listed: true };
}

function readConfig() {
    try { return JSON.parse(fs.readFileSync(CONFIG, 'utf8')).mods || []; } catch (e) { return []; }
}
function readConfigObj() {
    try { return JSON.parse(fs.readFileSync(CONFIG, 'utf8')); } catch (e) { return {}; }
}
function readCustomSnapshot() {
    const o = readConfigObj();
    return {
        mods: Array.isArray(o.customMods) ? o.customMods : (o.mods || []),
        settings: o.customSettings || o.settings || {},
        league: o.customLeague != null ? o.customLeague : (o.league || ''),
    };
}
// ---- the league: the cartridge's own (the default), Sega CD rosters, NHL9X Studio demo sets, or a custom folder ----
const LEAGUES = path.join(ROOT, 'leagues');
const STOCK_LEAGUE = "NHL '94";
const SEGACD_LEAGUE = '__segacd__';
const SEGACD_DISC = ['MAIN.BIN', 'STARTER.BIN', 'HOCKEY.BIN', 'PLAYER.BIN', 'GRAPH2.BIN', 'GTABLE.BIN'];
// NHL9X Studio demo leagues (studio-leagues/leagues/, or STUDIO_LEAGUES): fixed order and menu titles
const STUDIO_LEAGUE_ORDER = ['current', 'opening27', 'deadline', 'opening'];
const STUDIO_LEAGUE_TITLES = {
    current: '2026-27 Current',
    opening27: '2026-27 Opening Night',
    deadline: '2025-26 Trade Deadline',
    opening: '2025-26 Opening Night',
};
const CARTRIDGE_LEAGUE_TITLE = 'Cartridge rosters – 93–94 deadline';
const SEGACD_LEAGUE_TITLE = 'Sega CD rosters — 93–94 expansion draft';
const MODERN_LEAGUE_FOLDER_IDS = new Set(['current', 'opening27']);

function studioLeaguesRoot(env = process.env) {
    const set = env.STUDIO_LEAGUES;
    if (set) return path.resolve(set);
    const sub = path.join(ROOT, 'studio-leagues', 'leagues');
    if (fs.existsSync(path.join(sub, 'current', 'teams.csv'))) return sub;
    const sib = path.join(ROOT, '..', 'nhl9xstudio', 'leagues');
    if (fs.existsSync(path.join(sib, 'current', 'teams.csv'))) return sib;
    return sub;
}

function segacdDiscDir(env = process.env) {
    return env.SEGACD_DIR ? path.resolve(env.SEGACD_DIR) : path.join(ROOT, 'cdbin');
}

function segacdDiscDetect(env = process.env) {
    const dir = segacdDiscDir(env);
    return SEGACD_DISC.every((f) => fs.existsSync(path.join(dir, f)));
}

// a league folder's name as its rosters.ini names it (else the folder's)
function leagueTitle(dir) {
    try { const m = /^\s*name\s*=\s*(.+?)\s*$/m.exec(fs.readFileSync(path.join(dir, 'rosters.ini'), 'latin1')); if (m) return m[1]; } catch (e) { /* none */ }
    return path.basename(dir);
}

function leagueEntry(name, dir, title, kind) {
    return { name, dir: dir ? path.resolve(dir) : null, title, kind };
}

/** rosters.ini rom_settings / preset lines: FIGHT_STYLE=hybrid */
function parseRomSettings(text) {
    return Object.fromEntries(String(text || '').split(/\s+/).filter((x) => x.includes('=')).map((x) => [x.slice(0, x.indexOf('=')), x.slice(x.indexOf('=') + 1)]));
}

function rostersIniKeys(text) {
    return String(text || '').replace(/\r/g, '').split('\n')
        .map((l) => /^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/.exec(l))
        .filter(Boolean)
        .map((m) => [m[1].toLowerCase(), m[2]]);
}

/** NHL9X Studio league editor: rom_preset_<id> = Title | MB | mod mod ... | ENV=value ... */
function leagueRomPresetsFromIni(text) {
    return rostersIniKeys(text).filter(([k]) => /^rom_preset_/.test(k)).map(([k, v]) => {
        const id = k.slice(11);
        const f = v.split('|').map((x) => x.trim());
        return { id, title: f[0] || id, mb: Number(f[1]) || 4, mods: (f[2] || '').split(/[\s,]+/).filter(Boolean), settings: parseRomSettings(f[3]) };
    });
}

/** Default ROM set-up in rosters.ini (rom_preset, rom_mods, rom_size, rom_settings); null when unset */
function leagueRomDefaultFromIni(text) {
    const k = Object.fromEntries(rostersIniKeys(text));
    if (!k.rom_mods) return null;
    return {
        preset: k.rom_preset || 'custom',
        mods: k.rom_mods.split(/[\s,]+/).filter(Boolean),
        mb: Number(k.rom_size) || 4,
        settings: parseRomSettings(k.rom_settings),
    };
}

/** The league folder's ROM set-up (Studio rosters.ini); lg:<id> selects rom_preset_<id> */
function leagueRomSetup(dir) {
    if (!dir) return null;
    const fi = path.join(dir, 'rosters.ini');
    if (!fs.existsSync(fi)) return null;
    const text = fs.readFileSync(fi, 'latin1');
    const def = leagueRomDefaultFromIni(text);
    if (!def) return null;
    const presets = leagueRomPresetsFromIni(text);
    const pref = String(def.preset || '');
    if (/^lg:/i.test(pref)) {
        const id = pref.slice(3).toLowerCase();
        const hit = presets.find((p) => p.id === id);
        if (hit) return { preset: pref, mods: hit.mods, mb: hit.mb, settings: { ...def.settings, ...hit.settings } };
    }
    return def;
}

/** format.ini [build] or [mods]: preset = NAME (or rom_preset) applied when the league is picked in the mods menu */
function leaguePresetName(dir) {
    if (!dir) return null;
    const fi = path.join(dir, 'format.ini');
    if (!fs.existsSync(fi)) return null;
    const src = fs.readFileSync(fi, 'latin1');
    let sec = '';
    for (const l of src.replace(/\r/g, '').split('\n')) {
        const h = /^\s*\[([^\]]+)\]\s*$/.exec(l);
        if (h) { sec = h[1].trim().toLowerCase(); continue; }
        if (!['build', 'mods'].includes(sec) || /^\s*[#;]/.test(l) || !l.trim()) continue;
        const m = /^\s*(preset|rom_preset)\s*=\s*(.*?)\s*(?:[;#].*)?$/i.exec(l);
        if (m && m[2].trim()) return m[2].trim();
    }
    return null;
}

// keep league picks and segacd-rosters in sync (menu, CLI build, writeConfig)
function applyLeagueToPicks(names, leagueName, env = process.env) {
    let picks = [...names];
    const L = league(leagueName, env);
    if (L.kind === 'segacd') {
        picks = picks.filter((n) => n !== 'expansion');
        if (!picks.includes('segacd-rosters')) picks.push('segacd-rosters');
    } else {
        picks = picks.filter((n) => n !== 'segacd-rosters');
        if (L.kind === 'cartridge') picks = picks.filter((n) => n !== 'expansion');
        else if (!picks.includes('expansion')) picks.push('expansion');
    }
    return picks;
}

// the leagues to pick from, in fixed menu order: cartridge, Sega CD (when detectable), Studio sets, custom folders
function leagues(env = process.env) {
    const out = [leagueEntry('', null, CARTRIDGE_LEAGUE_TITLE, 'cartridge')];
    const segacdCache = path.join(LEAGUES, 'segacd');
    if (segacdDiscDetect(env) || (fs.existsSync(path.join(segacdCache, 'teams.csv')))) {
        out.push(leagueEntry(SEGACD_LEAGUE, fs.existsSync(path.join(segacdCache, 'teams.csv')) ? segacdCache : null, SEGACD_LEAGUE_TITLE, 'segacd'));
    }
    const studioRoot = studioLeaguesRoot(env);
    const listed = new Set();
    for (const id of STUDIO_LEAGUE_ORDER) {
        const dir = path.join(studioRoot, id);
        if (!fs.existsSync(path.join(dir, 'teams.csv'))) continue;
        const rel = path.relative(ROOT, dir);
        const name = rel.split(path.sep).join('/');
        listed.add(path.resolve(dir));
        out.push(leagueEntry(name, dir, STUDIO_LEAGUE_TITLES[id] || leagueTitle(dir), 'studio'));
    }
    if (fs.existsSync(LEAGUES)) {
        for (const d of fs.readdirSync(LEAGUES, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
            if (!d.isDirectory() || d.name === 'segacd') continue;
            const dir = path.join(LEAGUES, d.name);
            if (!fs.existsSync(path.join(dir, 'teams.csv'))) continue;
            const abs = path.resolve(dir);
            if (listed.has(abs)) continue;
            out.push(leagueEntry('leagues/' + d.name, dir, leagueTitle(dir), 'custom'));
        }
    }
    const set = firstSet(env);
    if (set && fs.existsSync(path.join(set, 'teams.csv')) && !out.some((l) => l.dir && path.resolve(l.dir) === path.resolve(set))) {
        out.push(leagueEntry(set, path.resolve(set), leagueTitle(set), 'custom'));
    }
    return out;
}

// a league by its name -> leagues() entry; throws
function league(name, env = process.env) {
    if (!name || /^(cartridge|stock|nhl94)$/i.test(name)) return leagues(env)[0];
    const all = leagues(env);
    const sid = /^studio:(.+)$/.exec(name);   // ("studio:ID": an NHL9X Studio league, as Studio's Build page writes it)
    let hit = (sid && all.find((l) => l.kind === 'studio' && l.dir && path.basename(l.dir) === sid[1])) || all.find((l) => l.name === name) || all.find((l) => l.name === 'leagues/' + name)
        || (fs.existsSync(path.join(name, 'teams.csv')) ? leagueEntry(name, path.resolve(name), leagueTitle(name), 'custom') : null);
    if (!hit && (name === SEGACD_LEAGUE || /^segacd$/i.test(name))) {
        hit = all.find((l) => l.kind === 'segacd');
        if (!hit) {
            const segacdCache = path.join(LEAGUES, 'segacd');
            hit = leagueEntry(SEGACD_LEAGUE, fs.existsSync(path.join(segacdCache, 'teams.csv')) ? segacdCache : null, SEGACD_LEAGUE_TITLE, 'segacd');
        }
    }
    if (!hit) throw new Error(`no league '${name}': cartridge, a Studio demo set (git submodule studio-leagues), a folder in leagues/ (npm run league:new -- NAME makes one), or a league folder's path; leagues: ${all.filter((l) => l.name).map((l) => l.name).join(', ') || 'none yet'}`);
    return hit;
}
// the league's rules (format.ini [rules], tools/league/rules.js readFormat) that are mods: a league folder built in with
// the expansion mod (LEAGUE_SET) ticks them. faceoff_dots = 1 -> nose4webfodots, icing = hybrid -> nose4webhybridicing,
// LEAGUE_SET's first roster (several: A;B;..., the expansion mod's multi-roster ROM; roster 1's rules and name lead)
const firstSet = (env = process.env) => (env.LEAGUE_SET || '').split(';').map((x) => x.trim()).filter(Boolean)[0] || '';
// rink = modern / solid -> rink-modern + rink-solid (today's markings on solid lines) / rink-solid, arenas = 1 -> arenas, lines = 4 -> fourlines, overtime_skaters = 4 / 3 ->
// nose4webovertime (the regular season's overtime only: leagueRuleEnv)
// a league folder's format.ini [rules] ({} when it has none)
function leagueRules(dir) {
    const fi = path.join(dir, 'format.ini');
    if (!fs.existsSync(fi)) return {};
    try { return require('./league/rules').readFormat({ 'format.ini': fs.readFileSync(fi) }).rules || {}; } catch (e) { return {}; }
}
// the rule mods a league's rules tick
function ruleModsOf(r) {
    const out = [];
    if (Number(r.faceoff_dots) === 1) out.push('nose4webfodots');
    if (String(r.icing).toLowerCase() === 'hybrid') out.push('nose4webhybridicing');
    if (r.rink === 'modern') out.push('rink-modern', 'rink-solid'); else if (r.rink === 'solid') out.push('rink-solid');
    if (Number(r.arenas) === 1) out.push('arenas');
    if (Number(r.lines) === 4) out.push('fourlines');
    if (otFewer(r)) out.push('nose4webovertime');
    return out;
}
// overtime_skaters (5, 4 or 3: the regular season's overtime; the playoffs' stays 5 on 5) as skaters fewer: 0, 1, 2
function otFewer(r) { const n = Number(r.overtime_skaters); return n === 4 ? 1 : n === 3 ? 2 : 0; }
// the rosters' rules as LgFacts bytes (tools/league/multi.js, mods/rosters: each roster's own at run time): faceoff dots,
// hybrid icing, rink (0 the cartridge's, 1 solid, 2 modern), arenas, 4 lines, overtime skaters fewer; 1 = on
function rulesBytes(r) {
    return [Number(r.faceoff_dots) === 1 ? 1 : 0, String(r.icing).toLowerCase() === 'hybrid' ? 1 : 0,
        r.rink === 'modern' ? 2 : r.rink === 'solid' ? 1 : 0, Number(r.arenas) === 1 ? 1 : 0, Number(r.lines) === 4 ? 1 : 0, otFewer(r)];
}
// the rule mods the league's rules tick: every roster's (several rosters: a mod any of them needs, which then follows each
// roster's own rule at run time: mods/rosters)
function leagueRuleMods(mods, env = process.env) {
    if (!mods.some((m) => m.name === 'expansion') || !env.LEAGUE_SET) return [];
    const sets = env.LEAGUE_SET.split(';').map((x) => x.trim()).filter(Boolean);
    const out = [];
    for (const d of sets) for (const n of ruleModsOf(leagueRules(d))) if (!out.includes(n)) out.push(n);
    return out.filter((n) => !mods.some((m) => m.name === n));
}
// the settings a rule mod ticked by the league plays with (tools/build.js puts them in the environment): overtime_skaters ->
// nose4webovertime with the most skaters fewer of the rosters (each roster's own at run time: LgRuleOT), the regular season only
function leagueRuleEnv(env = process.env) {
    const sets = (env.LEAGUE_SET || '').split(';').map((x) => x.trim()).filter(Boolean);
    const fewer = Math.max(0, ...sets.map((d) => otFewer(leagueRules(d))));
    return fewer ? { N4W_OT_SKATERS: fewer === 2 ? '3' : '4', N4W_OT_LEAGUE: '1' } : {};
}
// the ROM's name for the boot screen (mods.config.json "romName"; '' = "MODDED ROM")
function readRomName() {
    try { return JSON.parse(fs.readFileSync(CONFIG, 'utf8')).romName || ''; } catch (e) { return ''; }
}
function readLeague() {
    try { return JSON.parse(fs.readFileSync(CONFIG, 'utf8')).league || ''; } catch (e) { return ''; }
}

// output/obj/modinfo.inc, written by every modded build for the boot screen (the pcsprites mod's): the league
// (ModLeague: rosters.ini's name, else the folder's; the cartridge's "NHL 94"), the mods (ModList: one line,
// "X OF Y MODS INSTALLED", from modCount), the
// build date (ModDate, YYYY-MM-DD), ModTeams, the league's team count, and ModName, the ROM's name (ROM_NAME, from
// npm run mods' name; else "MODDED ROM"). Strings upper-case ASCII, no quotes.
// the boot screen's mods line: how many of the mods (not hidden parts, not the boot screen, not a parent that only ticks
// its sub-mods) this ROM has, of all there are: "43 OF 66 MODS INSTALLED"
function modCount(mods) {
    const real = (m) => !m.hidden && !m.always && !m.parent;
    return `${mods.filter(real).length} OF ${list().filter(real).length} MODS INSTALLED`;
}
// the boot page's mods list (press A): one line a mod this ROM has, its code then its title (40 columns of the 8x8
// font: code in 8, a space, the title cut to 30), in the menu's order; ModMods = the lines (each 0-ended), ModModsN = how many
function modLines(mods) {
    const real = mods.filter((m) => !m.hidden && !m.always && !m.parent);
    const safe = (t) => String(t).replace(/[^ -~]|['"]/g, '').replace(/\s+/g, ' ').trim();
    const lines = real.map((m) => {
        let t = safe(m.title || m.name);
        if (t.length > 28) t = t.slice(0, 29).replace(/\s+\S*$/, '');
        return `\tdc.b\t'${safe(m.code || romLabel(m.name).toUpperCase().slice(0, 8)).padEnd(8)} ${t}',0`;
    });
    return ['ModMods', ...lines, '\teven', `ModModsN\tequ\t${real.length}`];
}
function modInfo(mods, env = process.env, date = new Date()) {
    const txt = (s, n = 64) => String(s).toUpperCase().replace(/[^ -~]|['"]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
    const exp = mods.some((m) => m.name === 'expansion');
    let name = 'NHL 94', teams = 28;
    if (exp && env.LEAGUE_SET) {
        name = leagueTitle(firstSet(env));
        try {
            const rows = fs.readFileSync(path.join(firstSet(env), 'teams.csv'), 'latin1').replace(/\r/g, '').split('\n').filter((l) => l.trim() && !l.startsWith('#'));
            teams = Math.max(0, rows.length - 1);
        } catch (e) { teams = 0; }
    } else if (exp && env.LEAGUE_DIR) { name = path.basename(env.LEAGUE_DIR); teams = 0; }
    const d = date.toISOString().slice(0, 10);
    return [';\tmodinfo.inc: written by tools/build.js for a modded build (the boot screen shows it)',
        `ModLeague\tdc.b\t'${txt(name) || 'LEAGUE'}',0`, '\teven',
        `ModList\tdc.b\t'${modCount(mods)}',0`, '\teven',   // ("X OF Y INSTALLED": too many mods for the page, Abdul 2026-12-10)
        `ModDate\tdc.b\t'${d}',0`, '\teven',
        ...modLines(mods),
        `ModName\tdc.b\t'${txt(env.ROM_NAME || '', 24) || 'MODDED ROM'}',0`, '\teven',
        `ModTeams\tequ\t${teams}`, ''].join('\r\n');
}

// the saved settings (mods.config.json "settings": { VAR: value })
function readSettings() {
    try { return JSON.parse(fs.readFileSync(CONFIG, 'utf8')).settings || {}; } catch (e) { return {}; }
}
function writeConfig(names, settings, leagueName, romName, { keepCustom = false, activePreset = null } = {}) {
    names = applyLeagueToPicks(names, leagueName);
    const s = Object.fromEntries(Object.entries(settings || {}).filter(([, v]) => v !== '' && v != null));
    const prev = readConfigObj();
    const o = { mods: names };
    if (leagueName !== undefined && leagueName !== null) o.league = leagueName;
    if (romName) o.romName = romName;
    if (Object.keys(s).length) o.settings = s;
    if (!keepCustom) {
        o.customMods = names;
        o.customLeague = leagueName;
        if (Object.keys(s).length) o.customSettings = s;
        else if (prev.customSettings) o.customSettings = prev.customSettings;
    } else {
        if (prev.customMods) o.customMods = prev.customMods;
        if (prev.customLeague != null) o.customLeague = prev.customLeague;
        if (prev.customSettings) o.customSettings = prev.customSettings;
    }
    if (activePreset) o.activePreset = activePreset;
    else if (prev.activePreset) o.activePreset = prev.activePreset;
    fs.writeFileSync(CONFIG, JSON.stringify(o, null, 2) + '\n');
}
// the settings of these mods (resolved: with their needs) -> the environment to build with: the given (saved) value,
// else one already in the environment, else the first choice; throws on a value no choice has
function settingsEnv(mods, given, env = process.env) {
    const out = {};
    for (const m of mods) for (const st of m.settings || []) {
        const v = given[st.env] != null ? String(given[st.env]) : env[st.env] != null ? env[st.env] : st.choices[0].value;
        if (!st.choices.some((c) => c.value === v)) throw new Error(`${m.name}: ${st.env}=${v} is not one of ${st.choices.map((c) => c.value || '(none)').join(', ')}`);
        out[st.env] = v;
    }
    return out;
}

// Apply a unified diff to the tree at dir. Every hunk's context must match exactly (no fuzz); line endings in the patch and the
// file do not matter, the file keeps its own. A hunk moved by an earlier mod is found by its old lines. Throws with the file and hunk on any mismatch.
function applyPatch(patchText, dir, label, opts = {}) {
    const lines = patchText.split(/\r?\n/);
    let i = 0;
    const done = [];
    const fuzzed = [];
    while (i < lines.length) {
        if (!lines[i].startsWith('--- ')) { i++; continue; }
        const to = lines[i + 1] && lines[i + 1].startsWith('+++ ') ? lines[i + 1].slice(4).split('\t')[0].trim() : null;
        if (!to) throw new Error(`${label}: '+++' line missing after line ${i + 1}`);
        const rel = to.replace(/^b\//, '').replace(/^src\//, '');
        const file = path.join(dir, rel);
        i += 2;
        const isNew = lines[i - 2].slice(4).trim() === '/dev/null';
        let text = isNew ? '' : fs.readFileSync(file, 'latin1');
        const eol = /\r\n/.test(text) ? '\r\n' : '\n';
        const endsNl = text === '' || /\n$/.test(text);
        let body = text === '' ? [] : text.replace(/\r?\n$/, '').split(/\r?\n/);
        let shift = 0;
        while (i < lines.length && lines[i].startsWith('@@')) {
            const m = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(lines[i]);
            if (!m) throw new Error(`${label}: bad hunk header '${lines[i]}'`);
            const hunkAt = lines[i];
            i++;
            const ops = [];   // [type, text]: ' ' context, '-' old only, '+' new only
            while (i < lines.length && /^[ +\-\\]/.test(lines[i]) && !lines[i].startsWith('--- ')) {
                if (lines[i][0] !== '\\') ops.push([lines[i][0], lines[i].slice(1)]);
                i++;
            }
            // an empty context line can lose its leading space in some editors
            while (i < lines.length && lines[i] === '' && i + 1 < lines.length && /^[ +\-@]/.test(lines[i + 1]) && !lines[i + 1].startsWith('--- ')) { ops.push([' ', '']); i++; }
            let lead = 0; while (lead < ops.length && ops[lead][0] === ' ') lead++;
            let trail = 0; while (trail < ops.length - lead && ops[ops.length - 1 - trail][0] === ' ') trail++;
            // where the hunk should be, or else the nearest place its old lines match (another mod applied before
            // this one can move lines: patch's offset). Only when a mod is laid over another may it drop up to 2
            // outer context lines (patch's fuzz), never a line it changes.
            let start = -1, oldL, newL, cut = 0;
            for (let f = 0; f <= (opts.fuzz ? 2 : 0) && start < 0; f++) {
                const a = Math.min(f, lead), b = Math.min(f, trail);
                const core = ops.slice(a, ops.length - b);
                oldL = core.filter((o) => o[0] !== '+').map((o) => o[1]);
                newL = core.filter((o) => o[0] !== '-').map((o) => o[1]);
                const want = (oldL.length === 0 ? Number(m[1]) : Number(m[1]) - 1) + shift + a;
                const fits = (at) => at >= 0 && at + oldL.length <= body.length && oldL.every((t, k) => body[at + k] === t);
                for (let d = 0; d <= body.length && start < 0; d++) {
                    if (fits(want - d)) start = want - d; else if (fits(want + d)) start = want + d;
                }
                cut = f;
            }
            if (start < 0) throw new Error(`${label}: ${rel}: hunk ${hunkAt} does not match ${opts.fuzz ? 'src/ with the mods before it' : 'src/ (the stock code changed: update the mod\'s src.patch)'}`);
            if (cut) fuzzed.push(`${rel} ${hunkAt.replace(/ @@.*/, ' @@')}`);
            body.splice(start, oldL.length, ...newL);
            shift += newL.length - oldL.length;
        }
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, body.join(eol) + (endsNl ? eol : ''), 'latin1');
        done.push(rel);
    }
    if (opts.fuzzed) opts.fuzzed.push(...fuzzed);
    return done;
}

function copyTree(from, to) {
    fs.mkdirSync(to, { recursive: true });
    for (const e of fs.readdirSync(from, { withFileTypes: true })) {
        const a = path.join(from, e.name), b = path.join(to, e.name);
        if (e.isDirectory()) copyTree(a, b); else fs.copyFileSync(a, b);
    }
}

// modsrc/ = src/ + the mods in order; returns one line per mod
function prepare(mods) {
    fs.rmSync(MODSRC, { recursive: true, force: true });
    copyTree(path.join(ROOT, 'src'), MODSRC);
    const notes = [];
    for (const m of mods) {
        let added = 0, changed = [];
        const extra = path.join(m.dir, 'src');
        if (fs.existsSync(extra)) { const n0 = count(extra); copyTree(extra, MODSRC); added = n0; }
        // mod.json "patchWith": {"other mod": "file"}: with that mod in the build (laid before this one), this patch in
        // place of src.patch (rocket pass fix over the drop pass's passtoa0 hooks)
        const withName = Object.keys(m.patchWith || {}).find((n) => mods.some((x) => x.name === n));
        const p = path.join(m.dir, withName ? m.patchWith[withName] : 'src.patch');
        const fuzzed = [];
        if (fs.existsSync(p)) changed = applyPatch(fs.readFileSync(p, 'latin1'), MODSRC, `${m.rel}/${path.basename(p)}`, { fuzz: mods.indexOf(m) > 0, fuzzed });
        if (fuzzed.length) changed.fuzz = fuzzed;
        notes.push(`${m.name}: ${added} files added, ${changed.length} stock files patched${changed.fuzz ? ` (${changed.fuzz.length} hunks fitted around earlier mods)` : ''}${(m.include || []).length ? `, ${m.include.length} includes` : ''}`);
    }
    // each mod's new code goes after the 1 MB fill: its "include" files, in mod order, at the end of nhl94.asm
    // (so no mod has to patch the same lines of nhl94.asm as another), then a check that it all stays below the
    // cartridge's backup RAM at $200000
    const top = path.join(MODSRC, 'nhl94.asm');
    let main = fs.readFileSync(top, 'latin1');
    const eol = /\r\n/.test(main) ? '\r\n' : '\n';
    if (!/\n$/.test(main)) main += eol;
    // the stock code fills the first 1 MB almost to the byte; the hooks of several mods together can pass it.
    // A modded ROM keeps no retail addresses, so the fill only pads when there is room.
    const fill = /^(\s+)dcb\.b\s+\$100000-\*,\$FF.*$/m;
    if (!fill.test(main)) throw new Error('nhl94.asm: the 1 MB fill line (dcb.b $100000-*,$FF) is missing');
    // (ModsLowEnd / ModsCodeEnd / ModsRomEnd: where the first MB's code, the mods' code and the whole ROM end, for
    // tools/modcost.py's ROM space numbers; labels only, no bytes)
    // "includeLowGap": data that goes in the first MB's free room when it fits (expansion's colour photos, in pieces
    // that decide for themselves: the rest goes in its "includeHigh")
    const gap = mods.flatMap((m) => (m.includeLowGap || []).map((f) => `${eol}\tinclude\t${f}\t\t;mods/${m.name} (in the first MB's free room)`)).join('');
    main = main.replace(fill, (l, ws) => `ModsLowEnd${gap}${eol}ModsGapEnd${eol}${ws}IF *<$100000${eol}${l}${eol}${ws}ENDIF`);   // (ModsGapEnd: lowFill's measure)
    const lines = [];
    // "first": its code right at $100000; then "saveRam" mods (code that runs with the save RAM mapped in at $200000:
    // savemap, season), which must end below $200000; then every other mod's code, anywhere up to 4 MB (savemap keeps
    // the ROM mapped there except while the save code works)
    const low = (m) => m.first || m.saveRam;
    const order = [...mods.filter((m) => m.first), ...mods.filter((m) => !m.first && m.saveRam), ...mods.filter((m) => !low(m))];
    for (const m of order.filter((m) => m.first)) for (const f of m.include || []) lines.push(`\tinclude\t${f}\t\t;mods/${m.name}`);
    for (const m of order.filter((m) => !m.first && m.saveRam)) for (const f of m.include || []) lines.push(`\tinclude\t${f}\t\t;mods/${m.name}`);
    lines.push('ModsSaveEnd', '\tIF $200000<*', '\t\tinform\t3,"The code that runs with the save RAM mapped (mod.json saveRam: savemap, season) passes $200000"', '\tENDIF');
    if (order.some((m) => m.first)) lines.push(...spillFirstMB(eol));
    for (const m of order.filter((m) => !low(m))) for (const f of m.include || []) lines.push(`\tinclude\t${f}\t\t;mods/${m.name}`);
    // "includeTop": equates the whole build needs before the stock code (expansion: league.inc)
    const topInc = mods.flatMap((m) => (m.includeTop || []).map((f) => `\tinclude\t${f}\t\t;mods/${m.name}`));
    if (topInc.length) {
        const at = main.search(/^\s+include\s+main94\.asm/m);
        if (at < 0) throw new Error('nhl94.asm: no include of main94.asm to put the mods\' includeTop before');
        main = main.slice(0, at) + topInc.join(eol) + eol + main.slice(at);
    }
    // ModsCodeEnd: where the mods' code ends (tools/modcost.py); "includeHigh" data after it, up to the cartridge's 4 MB
    lines.push('ModsCodeEnd', '\tIF ($400000<*)&(MEASURE=0)', '\t\tinform\t3,"The mods\' code is past 4 MB, the most a cartridge maps"', '\tENDIF');
    // the data the game reads first, then a mod whose data starts on a 128 KB boundary ("highAligned": pcsprites' tile
    // pool, which must end below the SSF2 windows at $300000), so the other data does not leave a gap before it; then
    // "includeBoot", data read only at power-on before any SSF2 window is paged (segacd-ealogo), then
    // "includeLast", data the game never reads (expansion's league files for tools), which may pass $300000
    for (const m of [...order.filter((x) => !x.highAligned), ...order.filter((x) => x.highAligned)]) for (const f of m.includeHigh || []) lines.push(`\tinclude\t${f}\t\t;mods/${m.name} (may pass 2 MB)`);
    // "includeWindow": data read only with SSF2 windows 6 and 7 paged home (expansion's colour photos: colourcards'
    // CcMapRom pages them home, CcMapRam back), so it may pass $300000 and leaves room below the pool
    for (const m of order) for (const f of m.includeWindow || []) lines.push(`\tinclude\t${f}\t\t;mods/${m.name} (read with SSF2 windows 6 and 7 home: may pass $300000)`);
    for (const m of order) for (const f of m.includeBoot || []) lines.push(`\tinclude\t${f}\t\t;mods/${m.name} (read only at power-on, SSF2 windows as on the cartridge: may pass $300000)`);
    for (const m of order) for (const f of m.includeLast || []) lines.push(`\tinclude\t${f}\t\t;mods/${m.name} (never read by the game: may pass $300000)`);
    lines.push('ModsRomEnd', '\tIF ($400000<*)&(MEASURE=0)', '\t\tinform\t3,"The mods\' ROM content is past 4 MB, the most a cartridge maps"', '\tENDIF');
    fs.writeFileSync(top, main + lines.join(eol) + eol, 'latin1');
    return notes;
}
// A "first" mod (expansion: the league, whose tables point into themselves) must start at $100000, so every mod's hooks
// share the first MB's 1,264 free bytes. With one, the build moves two stock pictures from the end of the first MB
// (modsrc/graphics94.asm only: src/ is untouched) to after the save RAM code: the Player Cards screen and the NHL logo
// (about 14 KB more room for hooks; read through their labels only, so the assembler points everything at the new
// place). They are never read with the save RAM mapped, so they may pass 2 MB; they stay inside one 128 KB block.
const SPILL = ['PlayerCardsScreenPic', 'NHLLogoMap'];
function spillFirstMB(eol) {
    const f = path.join(MODSRC, 'graphics94.asm');
    const src = fs.readFileSync(f, 'latin1').split(/\r?\n/);
    const start = src.findIndex((l) => l.startsWith(SPILL[0]));
    const end = src.findIndex((l) => l.startsWith('NHLPALogoMap')) - 1;   // (the picture after them)
    if (start < 0 || end < start) throw new Error(`modsrc/graphics94.asm: the pictures to move (${SPILL.join(', ')}) are not where the build expects`);
    const block = src.slice(start, end + 1);
    let size = 0;
    for (const l of block) {
        const m = l.match(/^\s+incbin\s+(\S+)/);
        if (m) { size += fs.statSync(path.join(MODSRC, m[1].replace(/\\/g, '/'))).size; size += size & 1; }
    }
    if (block.filter((l) => /^\s+incbin/.test(l)).length !== SPILL.length) throw new Error('modsrc/graphics94.asm: a mod changed the pictures the build moves past the first MB');
    fs.writeFileSync(f, [...src.slice(0, start), ...src.slice(end + 1)].join(eol), 'latin1');
    return [`;\t(tools/mods.lib.js) stock pictures moved from the end of the first MB: ${SPILL.join(', ')}, ${size} bytes`,
        `\tIF ((*+${size}-1)>>17)<>(*>>17)`, '\t\tcnop\t0,$20000', '\tENDIF', ...block];
}
// lowFill (tools/build.js): move whole mod files from after $100000 into the first MB's free room. listing = an assemble's
// listing of modsrc/nhl94.asm as prepare() wrote it. Candidates: the mods' code ("include", not a "first" mod's) and their
// non-aligned "includeHigh" data, i.e. the lines prepare() wrote with ";mods/NAME" after the "first" mods' code, up to
// the PC sprites pool or the first includeWindow / includeBoot / includeLast line; each one's size = the next line's address minus its own. A mod's
// files go as one (in their order), biggest mod first while the room (ModsLowEnd's gap end up to $FFF00, less a 1 KB margin: moving code can grow a branch) holds it.
function lowFill(listing) {
    const top = path.join(MODSRC, 'nhl94.asm');
    const main = fs.readFileSync(top, 'latin1');
    const eol = /\r\n/.test(main) ? '\r\n' : '\n';
    const src = main.split(/\r?\n/);
    const lst = listing.split(/\r?\n/);
    const addrOf = (line, from) => {   // the listing line whose source is this line (searched forward)
        for (let i = from; i < lst.length; i++) if (lst[i].endsWith(line) && /^[0-9A-F]{8}/.test(lst[i])) return [parseInt(lst[i].slice(0, 8), 16), i];
        return [null, from];
    };
    const fillIf = src.indexOf('ModsGapEnd');
    // (from the first mod file that is not a "first" mod's: the save RAM code may go low too, it only must stay below $200000)
    const firsts = new Set(list().filter((m) => m.first).map((m) => m.name));
    const first = src.findIndex((l) => { const m = l.match(/^\s+include\s+\S+\s+;mods\/(\S+)/); return m && !firsts.has(m[1]); });
    if (fillIf < 0 || first < 0) return { files: [], bytes: 0, room: 0 };
    let [gapEnd, at] = addrOf(src[fillIf], 0);
    if (gapEnd == null) return { files: [], bytes: 0, room: 0 };
    // the top-level lines after the save RAM check, in order, with addresses
    const rows = [];
    for (let i = first; i < src.length; i++) {
        if (!src[i].trim()) continue;
        const [a, j] = addrOf(src[i], at);
        if (a == null) continue;
        at = j + 1;
        rows.push({ i, a, line: src[i] });
    }
    const stop = rows.findIndex((r) => /;mods\/\S+ \(read with SSF2|;mods\/\S+ \(read only at power-on|;mods\/\S+ \(never read/.test(r.line) || /^\s+include\s+pcsprites\\pcspool/.test(r.line));
    const cands = [];
    for (let k = 0; k < (stop < 0 ? rows.length - 1 : stop); k++) {
        const r = rows[k];
        const m = r.line.match(/^\s+include\s+(\S+)\s+;mods\/(\S+)/);
        if (!m || r.a < 0x100000) continue;
        if (process.env.LOWFILL_SKIP && new RegExp(process.env.LOWFILL_SKIP).test(m[1])) continue;
        const size = rows[k + 1].a - r.a;
        if (size > 0) cands.push({ ...r, file: m[1], mod: m[2], size });
    }
    let room = 0xFFF00 - 0x400 - gapEnd;
    const total = room;
    // a mod's files move together, in their order (a bsr.w or bra.w from one of its files to another must stay in reach:
    // the speed thread found one, 2026-12-12): the set of mods that fills the room best (subset sum over even sizes;
    // biggest mod first while it fits left up to a few KB unused, which a 6th PC sprites base template needed, 2026-12-12)
    const groups = new Map();
    for (const c of cands) groups.set(c.mod, [...(groups.get(c.mod) || []), c]);
    const gsize = (g) => g.reduce((n, c) => n + c.size + (c.size & 1), 0);
    const gl = [...groups.values()].sort((x, y) => gsize(y) - gsize(x));
    const cap = Math.max(0, room >> 1);
    const from = new Int16Array(cap + 1).fill(-1);   // from[s]: the group that first reached s/2 words (-2: the start)
    from[0] = -2;
    for (let k = 0; k < gl.length; k++) {
        const w = gsize(gl[k]) >> 1;
        for (let t = cap; t >= w; t--) if (from[t] === -1 && from[t - w] !== -1 && from[t - w] !== k) from[t] = k;
    }
    let best = cap;
    while (best > 0 && from[best] === -1) best--;
    let take = [];
    for (let t = best; t > 0;) { const g = gl[from[t]]; take.push(g); t -= gsize(g) >> 1; }
    room -= best * 2;
    if (!take.length) return { files: [], bytes: 0, room: total };
    take = take.sort((x, y) => x[0].i - y[0].i).flat();
    const gone = new Set(take.map((t) => t.i));
    const ins = [`;\t(tools/mods.lib.js lowFill) mod files moved from after $100000 into the first MB's free room`,
        ...take.map((t) => `${t.line}`), '\teven', '\tIF *>$FFF00', '\t\tinform\t3,"lowFill: the mod files moved into the first MB pass $FFF00"', '\tENDIF'];
    const out = [...src.slice(0, fillIf), ...ins, ...src.slice(fillIf).filter((_, k) => !gone.has(k + fillIf))];
    fs.writeFileSync(top, out.join(eol), 'latin1');
    return { files: take.map((t) => t.file), bytes: take.reduce((n, t) => n + t.size, 0), room: total };
}
function count(d) { return fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(path.join(d, e.name)) : 1), 0); }

// the presets (mods/presets.json): [{ name, title, about, mods }]
function presets() {
    const f = path.join(MODS, 'presets.json');
    return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).presets || [] : [];
}
function preset(name) {
    const n = String(name).toLowerCase();
    const p = presets().find((x) => x.name === n) || presets().find((x) => (x.aliases || []).includes(n));
    if (!p) throw new Error(`no preset '${name}'; presets: ${presets().map((x) => x.name).join(', ') || 'none'}`);
    // an old name kept as an alias with its own league (aliasLeague: recommended-classic / recommended-current, the era presets
    // before 2026-12-14): the same mods, built with that name's league as before
    const al = p.name !== n && p.aliasLeague && p.aliasLeague[n];
    return al ? { ...p, ...al } : p;
}

/** a league whose rosters are from the last couple of NHL seasons (Studio current sets, or 29+ teams) */
function leagueIsModern(leagueName, env = process.env) {
    const L = league(leagueName, env);
    if (L.kind === 'cartridge' || L.kind === 'segacd' || !L.dir) return false;
    const base = path.basename(L.dir);
    if (MODERN_LEAGUE_FOLDER_IDS.has(base)) return true;
    try {
        const rows = fs.readFileSync(path.join(L.dir, 'teams.csv'), 'latin1').replace(/\r/g, '').split('\n').filter((l) => l.trim() && !l.startsWith('#'));
        return rows.length - 1 > 28;
    } catch (e) { return false; }
}

/** preset mod names for a league (whenModernLeague extras, preset.league for cartridge) */
function presetMods(presetName, leagueName = readLeague(), env = process.env) {
    const p = preset(presetName);
    let mods = [...(p.mods || [])];
    const kind = (() => { try { return league(leagueName, env).kind; } catch (e) { return ''; } })();
    const extra = [...(p.whenModernLeague || []).filter(() => leagueIsModern(leagueName, env)),
        ...((p.whenLeague || {})[kind] || []), ...((p.whenLeague || {}).modern || []).filter(() => leagueIsModern(leagueName, env))];
    for (const n of extra) if (!mods.includes(n)) mods.push(n);
    return mods;
}

/** where Recommended ticks a mod (Abdul 2026-12-14: one Recommended for every league, the league brings its era's mods; the
 * menu's "recommended" badge says what Recommended ticks): ['all'] (with every league), ['1993-94 rosters'] (only with the
 * cartridge's or the Sega CD's rosters: its whenLeague cartridge / segacd), or [] (never). A parent mod (nose4web) counts when
 * Recommended ticks every one of its sub-mods. The rule mods a league's format.ini ticks (LEAGUE_RULE_MODS) are the league's,
 * not Recommended's. mod.json "recommended" must agree (npm run check:mods): true when this is not empty, false or left out when it is. */
let recCache = null;
function recommendedEras(name) {
    if (!recCache) { recCache = new Map(); setTimeout(() => { recCache = null; }, 2000).unref(); }   // (read again after a moment: the menu draws every row)
    if (recCache.has(name)) return recCache.get(name);
    const p = presets().find((x) => x.name === 'recommended');
    const m = list().find((x) => x.name === name);
    const w = (p && p.whenLeague) || {};
    const has = (arr) => (n) => (arr || []).includes(n);
    const test = (f) => f(name) || !!(m && m.parent && (m.needs || []).length && m.needs.every(f));
    const out = !p ? [] : test(has(p.mods)) ? ['all'] : test((n) => has(w.cartridge)(n) || has(w.segacd)(n)) ? ['1993-94 rosters'] : [];
    recCache.set(name, out);
    return out;
}
// the mods a league folder's format.ini [rules] can tick (ruleModsOf)
const LEAGUE_RULE_MODS = ['nose4webfodots', 'nose4webhybridicing', 'rink-modern', 'rink-solid', 'arenas', 'fourlines', 'nose4webovertime'];

/** the league a preset builds with, given the league picked now: a preset's "era" keeps a league of its own era
 * ("classic": the cartridge's or the Sega CD's rosters; "modern": a current league) and otherwise takes its "league"
 * ('' = the cartridge's; "studio:ID" = that NHL9X Studio demo set). null = leave the league as it is. Throws when the
 * preset's league is not there (the Studio sets come with the studio-leagues submodule). */
function presetLeague(p, leagueName, env = process.env) {
    if (p.league == null) return null;
    if (p.era === 'classic') { try { if (['cartridge', 'segacd'].includes(league(leagueName, env).kind)) return leagueName; } catch (e) { /* (gone) */ } }
    if (p.era === 'modern' && leagueIsModern(leagueName, env)) return leagueName;
    const m = /^studio:(.+)$/.exec(p.league);
    if (!m) return league(p.league, env).name;
    const hit = leagues(env).find((l) => l.kind === 'studio' && l.dir && path.basename(l.dir) === m[1]);
    if (!hit) throw new Error(`the ${p.title} preset builds with the NHL9X Studio's '${m[1]}' league, which is not here: git submodule update --init studio-leagues (or set STUDIO_LEAGUES, or pick a current league first)`);
    return hit.name;
}

/** the league's name in data folders made per league ("{league}" in a needsData path; the pcsprites data,
 * output/pcs-<id>/): 93-94 for the cartridge's and the Sega CD's rosters (the same teams and jerseys), else the league
 * folder's name (studio current -> current) */
function leagueDataId(leagueName, env = process.env) {
    let L; try { L = league(leagueName, env); } catch (e) { return '93-94'; }
    return L.kind === 'cartridge' || L.kind === 'segacd' || !L.dir ? '93-94' : path.basename(L.dir);
}

/** mod.json "needsData": files the mod's build reads that never come with the repo (made from your own discs or by
 * another tool). [{ "anyOf": ["path or $VAR", ...] (one of them; paths from the repo folder) or "allOf": [...] (each),
 * "what": "...", "how": "..." }]
 * -> the first need not met, or null */
function missingData(m, env = process.env, leagueName = readLeague()) {
    const id = leagueDataId(leagueName, env);
    for (const need of m.needsData || []) {
        const at = (ps) => (ps || []).map((p) => p.startsWith('$') ? env[p.slice(1)] : path.resolve(ROOT, p.replace('{league}', id))).filter(Boolean);
        if (need.anyOf && !at(need.anyOf).some((p) => fs.existsSync(p))) return need;
        if (need.allOf && !need.allOf.every((p) => at([p]).some((q) => fs.existsSync(q)))) return need;
    }
    return null;
}
/** the picks a preset can build here: the picks less every mod whose data is missing, and every mod that needs one of
 * those. -> { picks, left: [{ name, why }] } */
function availablePicks(picks, env = process.env, leagueName = readLeague()) {
    const all = new Map(list().map((m) => [m.name, m]));
    const bad = new Map();
    for (const m of resolve(picks)) { const need = missingData(m, env, leagueName); if (need) bad.set(m.name, `${need.what.replace('{league}', leagueDataId(leagueName, env))} missing (${need.how})`); }
    const uses = (n, seen = new Set()) => { if (bad.has(n)) return n; if (seen.has(n)) return null; seen.add(n); for (const d of (all.get(n) || {}).needs || []) { const b = uses(d, seen); if (b) return b; } return null; };
    const left = [];
    const keep = picks.filter((n) => { const b = uses(n); if (b) left.push({ name: n, why: b === n ? bad.get(n) : `needs ${b}: ${bad.get(b)}` }); return !b; });
    return { picks: keep, left };
}

// the preset rows of the menu, in order (custom: the last picks of your own)
// the menu's one row of presets (Abdul 2026-12-11); one Recommended for every league since 2026-12-14
const MENU_PRESETS = [{ name: 'cartridge', title: 'Cartridge' }, { name: 'recommended', title: 'Recommended' }, { name: 'sega-cd', title: 'Sega CD' }, { name: 'all-mods', title: 'All mods' }, { name: 'custom', title: 'Custom' }];
// (before 2026-12-14 Recommended was two presets, one per era: their names, aliases now, mean the one Recommended in the menu)
const eraPreset = (name) => (/^recommended(-classic|-current)?$/.test(name || '') ? 'recommended' : name);

// dropStock: the stock data a mod replaces (mod.json "drops": labels, or /regex/ for many) leaves the build's copy of the
// source, so the ROM does not carry art and rosters nothing reads. Each block runs from its label (in column 0) to the
// next one; its data lines (incbin, dc, dcb, ds, Player, String) and local labels go, the label itself stays (zero size,
// so a table of the stock's that names it still assembles) and so do even / cnop / IF / include lines. src/ is never
// touched. keep: labels something still points to (the league's tables, relocLeague), left in. Returns { dropped, notes }.
const DROP_DATA = /^\s+(incbin|dcb?\.[bwl]|ds\.[bwl]|Player|String)\b/i;
function dropStock(mods, files, keep = new Set()) {
    const pats = [];
    for (const m of mods) for (const d of m.drops || []) {
        const r = /^\/(.*)\/$/.exec(d);
        pats.push({ mod: m.name, test: r ? ((x) => new RegExp(r[1]).test(x)) : ((x) => x === d) });
    }
    const dropped = [], kept = [], bytesBy = {};
    if (!pats.length) return { dropped, kept, notes: [] };
    for (const file of files) {
        if (!fs.existsSync(file)) continue;
        const eol = /\r\n/.test(fs.readFileSync(file, 'latin1').slice(0, 4000)) ? '\r\n' : '\n';
        const lines = fs.readFileSync(file, 'latin1').split(/\r?\n/);
        let cur = null, changed = false;
        const out = [];
        for (const line of lines) {
            const lab = /^([A-Za-z_][A-Za-z0-9_]*)(?=\s|$)/.exec(line);
            if (lab) {
                const p = pats.find((x) => x.test(lab[1]));
                cur = null;
                if (p && /\bequ\b|=/.test(line.slice(lab[1].length).split(';')[0])) { out.push(line); continue; }
                if (p && keep.has(lab[1])) kept.push(lab[1]);
                else if (p) { cur = p; dropped.push(lab[1]); }
                out.push(line);
                continue;
            }
            if (cur && (DROP_DATA.test(line) || /^\.[A-Za-z0-9_]+(\s|$)/.test(line))) {
                const inc = /^\s+incbin\s+([^\s;]+)/i.exec(line);
                if (inc) {
                    const f = path.resolve(MODSRC, inc[1].replace(/\\/g, '/'));   // (the assembler runs in modsrc/)
                    if (fs.existsSync(f)) bytesBy[cur.mod] = (bytesBy[cur.mod] || 0) + fs.statSync(f).size;
                }
                changed = true;
                continue;
            }
            out.push(line);
        }
        if (changed) fs.writeFileSync(file, out.join(eol), 'latin1');
    }
    const notes = Object.entries(bytesBy).map(([m, b]) => `${m} drops ${Math.round(b / 1024)} KB of stock art`);
    if (kept.length) notes.push(`kept (still used by the league): ${kept.join(', ')}`);
    return { dropped, kept, notes };
}

module.exports = { recommendedEras, LEAGUE_RULE_MODS, leagueRules, leagueRuleEnv, rulesBytes, lowFill, eraPreset, dropStock, sections, sectionTree, sectionMods, leagueRuleMods, ROOT, MODS, MODSRC, CONFIG, LEAGUES, STOCK_LEAGUE, SEGACD_LEAGUE, CARTRIDGE_LEAGUE_TITLE, MENU_PRESETS, MODERN_LEAGUE_FOLDER_IDS, studioLeaguesRoot, segacdDiscDir, segacdDiscDetect, parseRomSettings, leagueRomPresetsFromIni, leagueRomDefaultFromIni, leagueRomSetup, leaguePresetName, leagueIsModern, applyLeagueToPicks, presets, preset, presetMods, presetLeague, missingData, availablePicks, leagueDataId, list, groups, resolve, clashes, romNames, romLabel, romFile, ROM_NAME_MAX, readConfig, readConfigObj, readCustomSnapshot, readSettings, readLeague, readRomName, writeConfig, settingsEnv, leagues, league, leagueTitle, modInfo, applyPatch, prepare };
