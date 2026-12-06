// mods.lib.js: the ROM mods in mods/<name>/ and how a build applies them.
//
// src/ is the stock ROM and nothing else. A mod lives in mods/<name>/:
//   mod.json     {"title": "...", "about": "...", "prebuild": "x.js" (optional, run from mods/<name>/),
//                 "needs": ["other mod"] (optional), "env": {"NAME": "what it is"} (optional, documentation)}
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

function list() {
    if (!fs.existsSync(MODS)) return [];
    return fs.readdirSync(MODS, { withFileTypes: true })
        .filter((d) => d.isDirectory() && fs.existsSync(path.join(MODS, d.name, 'mod.json')))
        .map((d) => ({ name: d.name, dir: path.join(MODS, d.name), ...JSON.parse(fs.readFileSync(path.join(MODS, d.name, 'mod.json'), 'utf8')) }))
        .sort((a, b) => a.name.localeCompare(b.name));
}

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
    return out;
}

function readConfig() {
    try { return JSON.parse(fs.readFileSync(CONFIG, 'utf8')).mods || []; } catch (e) { return []; }
}
function writeConfig(names) { fs.writeFileSync(CONFIG, JSON.stringify({ mods: names }, null, 2) + '\n'); }

// Apply a unified diff to the tree at dir. Every hunk's context must match exactly (no fuzz); line endings in the patch and the
// file do not matter, the file keeps its own. A hunk moved by an earlier mod is found by its old lines. Throws with the file and hunk on any mismatch.
function applyPatch(patchText, dir, label) {
    const lines = patchText.split(/\r?\n/);
    let i = 0;
    const done = [];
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
            const oldL = [], newL = [];
            while (i < lines.length && /^[ +\-\\]/.test(lines[i]) && !lines[i].startsWith('--- ')) {
                const t = lines[i][0], s = lines[i].slice(1);
                if (t === ' ') { oldL.push(s); newL.push(s); } else if (t === '-') oldL.push(s); else if (t === '+') newL.push(s);
                i++;
            }
            // an empty context line can lose its leading space in some editors
            while (i < lines.length && lines[i] === '' && i + 1 < lines.length && /^[ +\-@]/.test(lines[i + 1]) && !lines[i + 1].startsWith('--- ')) { oldL.push(''); newL.push(''); i++; }
            // where the hunk should be, or else the nearest place its old lines match (another mod applied
            // before this one can move lines: the same as patch's offset, never fuzz)
            const want = (oldL.length === 0 ? Number(m[1]) : Number(m[1]) - 1) + shift;
            const fits = (at) => at >= 0 && at + oldL.length <= body.length && oldL.every((t, k) => body[at + k] === t);
            let start = -1;
            for (let d = 0; d <= body.length && start < 0; d++) {
                if (fits(want - d)) start = want - d; else if (fits(want + d)) start = want + d;
            }
            if (start < 0) throw new Error(`${label}: ${rel}: hunk ${hunkAt} does not match src/ (the stock code changed: update the mod's src.patch)`);
            body.splice(start, oldL.length, ...newL);
            shift += newL.length - oldL.length;
        }
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, body.join(eol) + (endsNl ? eol : ''), 'latin1');
        done.push(rel);
    }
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
        const p = path.join(m.dir, 'src.patch');
        if (fs.existsSync(p)) changed = applyPatch(fs.readFileSync(p, 'latin1'), MODSRC, `mods/${m.name}/src.patch`);
        notes.push(`${m.name}: ${added} files added, ${changed.length} stock files patched`);
    }
    return notes;
}
function count(d) { return fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(path.join(d, e.name)) : 1), 0); }

module.exports = { ROOT, MODS, MODSRC, CONFIG, list, resolve, readConfig, writeConfig, applyPatch, prepare };
