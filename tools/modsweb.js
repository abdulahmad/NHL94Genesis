#!/usr/bin/env node
// modsweb.js: the mods picker in your web browser (npm run mods -- --web, or npm run mods:web). The same tree, presets,
// leagues, settings and build as the text menu (tools/mods.js), with each mod's about text, cost and before/after
// pictures (output/previews/MOD/{rom,native}/before|after.png, tools/modpreview.js, when made). It serves a page on
// http://127.0.0.1:PORT (default 8094, --port N) and opens it; --no-open only prints the address. The Build button runs
// tools/mods.js with the picks (it saves them in mods.config.json as the menu does) and shows its output. Nothing here
// leaves your computer: the server answers only 127.0.0.1.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const lib = require('./mods.lib');
const credits = require('./credits');

const args = process.argv.slice(2);
const portArg = args.find((a) => a.startsWith('--port='));
const pi = args.indexOf('--port');
const PORT = Number(portArg ? portArg.slice(7) : pi >= 0 ? args[pi + 1] : process.env.MODS_WEB_PORT || 8094);
const PREVIEWS = path.join(lib.ROOT, 'output', 'previews');

// ---- what the page reads -------------------------------------------------------------------------------------------
function state() {
    const all = lib.list();
    const shown = all.filter((m) => !m.hidden);
    const tree = lib.sectionTree(shown);
    const node = (n) => ({ id: n.id, title: n.title, mods: n.mods.map((m) => m.name), children: n.children.map(node) });
    const pics = (n) => {
        const out = {};
        for (const k of ['rom', 'native']) for (const w of ['before', 'after']) if (fs.existsSync(path.join(PREVIEWS, n, k, w + '.png'))) (out[k] = out[k] || {})[w] = `/preview/${n}/${k}/${w}.png`;
        return out;
    };
    const cfg = lib.readConfigObj();
    const cred = credits.load();   // (who built each mod: its row's 'by')
    return {
        mods: Object.fromEntries(shown.map((m) => [m.name, {
            title: m.title || m.name, code: m.code || '', about: m.about || '', source: m.source || '', by: credits.byLabel(cred, m), section: m.section,
            recommended: lib.recommendedEras(m.name).length ? 1 : m.recommended === false ? -1 : 0, recEra: lib.recommendedEras(m.name).length === 1 ? lib.recommendedEras(m.name)[0] : '', parent: !!m.parent, group: m.group || null,
            needs: m.needs || [], conflicts: m.conflicts || [], cost: m.cost || null, previews: pics(m.name),
            settings: (m.settings || []).map((s) => ({ env: s.env, title: s.title, choices: s.choices.map((c) => ({ value: c.value, title: c.title })) })),
        }])),
        tree: tree.roots.map(node),
        presets: lib.MENU_PRESETS,
        leagues: lib.leagues().map((l) => ({ name: l.name, title: l.title, kind: l.kind })),
        saved: { picks: lib.readConfig(), league: lib.readLeague(), romName: lib.readRomName(), settings: lib.readSettings(), preset: cfg.activePreset || 'custom' },
        sizes: process.env.ROM_SIZES || '4,7,15,32,unlimited',
    };
}

// a preset's picks and league, as the menu applies them
function presetPicks(name, league) {
    name = lib.eraPreset(name, league);
    if (name === 'custom') { const c = lib.readCustomSnapshot(); return { preset: 'custom', picks: c.mods, league: c.league, settings: c.settings || {} }; }
    if (name === 'cartridge') return { preset: 'cartridge', picks: lib.applyLeagueToPicks([], ''), league: '', settings: {} };
    const p = lib.preset(name);
    const l = lib.presetLeague(p, league);
    const lg = l == null ? league : l;
    return { preset: p.name, picks: lib.applyLeagueToPicks(lib.presetMods(p.name, lg), lg), league: lg, settings: p.settings || {} };
}

// the picks checked: the mods they pull in, clashes, what can't be built here, the ROM's file, the cost together
function check(picks, league) {
    const out = { problems: [], left: [] };
    try {
        const r = lib.resolve(picks);
        out.order = r.map((m) => m.name);
        out.file = lib.romFile(r, { league: r.some((m) => m.defines && m.defines.LEAGUE) }).file;
        const a = lib.availablePicks(picks, process.env, league);
        out.left = a.left;
        let ln = 0, bytes = 0, miss = 0;
        for (const m of r) { if (m.hidden) continue; if (!m.cost) { miss++; continue; } ln += m.cost.lines || 0; bytes += m.cost.lowBytes + m.cost.codeBytes + m.cost.highBytes; }
        out.cost = { lines: ln, bytes, unmeasured: miss };
    } catch (e) { out.problems.push(e.message); }
    return out;
}

// ---- the build: tools/mods.js run with the picks, its output kept for the page ----------------------------------------
const job = { running: false, log: '', code: null, started: 0 };
function build(b) {
    if (job.running) return { error: 'a build is running' };
    const a = [path.join(__dirname, 'mods.js')];
    // (a preset as it is: --preset, so its own league and left-out rules apply; picks of your own: their names; none: the stock ROM)
    if (b.preset && b.preset !== 'custom' && !b.changed) a.push('--preset', b.preset);
    else if (b.picks.length) a.push(...b.picks);
    else a.push('--preset', 'cartridge');
    a.push('--league', b.league || 'cartridge');
    if (b.romName != null) a.push('--name', b.romName);
    if (b.sizes) a.push('--sizes', b.sizes);
    for (const [k, v] of Object.entries(b.settings || {})) a.push('--set', `${k}=${v}`);
    Object.assign(job, { running: true, log: `$ node tools/mods.js ${a.slice(1).map((x) => (/\s/.test(x) ? JSON.stringify(x) : x)).join(' ')}\n`, code: null, started: Date.now() });
    const p = spawn(process.execPath, a, { cwd: lib.ROOT, env: { ...process.env, NO_COLOR: '1' } });
    const add = (d) => { job.log += d.toString(); if (job.log.length > 400000) job.log = job.log.slice(-300000); };
    p.stdout.on('data', add);
    p.stderr.on('data', add);
    p.on('close', (code) => { job.running = false; job.code = code; job.log += `\n${code === 0 ? 'Done' : 'Failed'} (${((Date.now() - job.started) / 1000).toFixed(0)} s)\n`; });
    return { ok: true };
}

// ---- the server ------------------------------------------------------------------------------------------------------
const send = (res, code, type, body) => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body); };
const json = (res, o, code = 200) => send(res, code, 'application/json', JSON.stringify(o));
const body = (req) => new Promise((ok) => { let d = ''; req.on('data', (c) => { d += c; if (d.length > 1e6) req.destroy(); }); req.on('end', () => { try { ok(JSON.parse(d || '{}')); } catch (e) { ok({}); } }); });

function handler(req, res) {
    const u = new URL(req.url, 'http://127.0.0.1');
    // (only this page may call the API: a page on another site can't start a build through your browser)
    if (req.method === 'POST' && req.headers.origin && req.headers.origin !== `http://127.0.0.1:${PORT}` && req.headers.origin !== `http://localhost:${PORT}`) return json(res, { error: 'origin' }, 403);
    if (u.pathname === '/') return send(res, 200, 'text/html; charset=utf-8', PAGE);
    if (u.pathname === '/api/state') { try { return json(res, state()); } catch (e) { return json(res, { error: e.message }, 500); } }
    const m = /^\/preview\/([a-z0-9-]+)\/(rom|native)\/(before|after)\.png$/.exec(u.pathname);
    if (m) {
        const f = path.join(PREVIEWS, m[1], m[2], m[3] + '.png');
        return fs.existsSync(f) ? send(res, 200, 'image/png', fs.readFileSync(f)) : send(res, 404, 'text/plain', 'no picture');
    }
    if (u.pathname === '/api/build' && req.method === 'GET') return json(res, job);
    if (req.method !== 'POST') return send(res, 404, 'text/plain', 'not here');
    body(req).then((b) => {
        try {
            if (u.pathname === '/api/preset') return json(res, presetPicks(b.name, b.league || ''));
            if (u.pathname === '/api/check') return json(res, check(b.picks || [], b.league || ''));
            if (u.pathname === '/api/build') return json(res, build(b));
        } catch (e) { return json(res, { error: e.message }, 400); }
        send(res, 404, 'text/plain', 'not here');
    });
}

function open(url) {
    const cmd = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
    try { spawn(cmd[0], cmd[1], { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch (e) { /* (no browser: the address is printed) */ }
}

const PAGE = String.raw`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>NHL 94 ROM mods</title>
<style>
:root { --bg:#14161b; --panel:#1d2027; --line:#2c313b; --text:#e6e8ec; --dim:#9aa1ad; --acc:#4da3ff; --ok:#4cc38a; --warn:#e8b04a; --bad:#ef6b6b; }
* { box-sizing:border-box; } body { margin:0; font:14px/1.4 system-ui, sans-serif; background:var(--bg); color:var(--text); height:100vh; display:flex; flex-direction:column; }
header { display:flex; gap:12px; align-items:center; padding:10px 14px; background:var(--panel); border-bottom:1px solid var(--line); flex-wrap:wrap; }
header h1 { font-size:15px; margin:0 8px 0 0; } label { color:var(--dim); font-size:12px; display:flex; gap:6px; align-items:center; }
select, input { background:#0f1115; color:var(--text); border:1px solid var(--line); border-radius:6px; padding:5px 7px; font:inherit; }
.presets { display:flex; gap:4px; } .presets button { background:#0f1115; color:var(--text); border:1px solid var(--line); border-radius:6px; padding:5px 10px; cursor:pointer; font:inherit; }
.presets button.on { background:var(--acc); border-color:var(--acc); color:#fff; }
button.build { margin-left:auto; background:var(--ok); color:#06140c; border:0; border-radius:6px; padding:7px 16px; font-weight:600; cursor:pointer; }
button.build:disabled { opacity:.5; cursor:default; }
main { flex:1; display:grid; grid-template-columns:230px 1fr 420px; min-height:0; }
nav, #list, #detail { overflow:auto; border-right:1px solid var(--line); } nav { padding:8px 0; }
nav div { display:flex; justify-content:space-between; gap:8px; padding:4px 12px; cursor:pointer; color:var(--dim); } nav div.on { color:var(--text); background:#262a33; } nav div .n { font-size:12px; white-space:nowrap; }
#list { padding:6px 0; } .row { display:flex; gap:10px; align-items:center; padding:6px 14px; cursor:pointer; border-left:3px solid transparent; }
.row:hover { background:#20242c; } .row.sel { border-left-color:var(--acc); background:#22262f; } .row input { width:16px; height:16px; }
.row .t { flex:1; } .row .code { font:12px ui-monospace, monospace; color:var(--dim); } .row.pulled .t::after { content:" (needed)"; color:var(--dim); font-size:12px; }
.by { color:var(--dim); font-size:11px; margin-left:8px; } .badge { font-size:11px; padding:1px 6px; border-radius:9px; } .rec { background:#143a28; color:var(--ok); } .notrec { background:#3a2e14; color:var(--warn); }
.cost { font:12px ui-monospace, monospace; color:var(--dim); } .groupbar { display:flex; gap:6px; padding:6px 14px; } .groupbar button { font-size:12px; }
#detail { padding:14px; border-right:0; } #detail h2 { margin:0 0 4px; font-size:16px; } .src { color:var(--dim); font-size:12px; margin-bottom:10px; }
.pics { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin:10px 0; } .pics figure { margin:0; } .pics img { width:100%; image-rendering:pixelated; border:1px solid var(--line); }
.pics figcaption { font-size:11px; color:var(--dim); } .tabs button { font-size:12px; margin-right:4px; }
footer { border-top:1px solid var(--line); background:var(--panel); padding:8px 14px; font-size:13px; }
footer .warn { color:var(--warn); } footer .bad { color:var(--bad); }
pre#log { max-height:30vh; overflow:auto; background:#0b0c0f; margin:6px 0 0; padding:8px; font:12px ui-monospace, monospace; display:none; white-space:pre-wrap; }
</style></head><body>
<header>
  <h1>NHL 94 ROM mods</h1>
  <label>League <select id="league"></select></label>
  <div class="presets" id="presets"></div>
  <label>ROM name <input id="romName" maxlength="24" placeholder="MODDED ROM" size="14"></label>
  <label>Sizes (MB) <input id="sizes" size="12" title="ROM sizes written when PC sprites are in: 4,7,15,32,unlimited (default) or extended (adds 8, 10)"></label>
  <button class="build" id="build">Build ROM</button>
</header>
<main><nav id="nav"></nav><div id="list"></div><div id="detail"></div></main>
<footer><div id="sum"></div><pre id="log"></pre></footer>
<script>
let S, picks = new Set(), league = '', preset = 'custom', settings = {}, section = null, sel = null, view = 'rom', changed = false, chk = {};
const $ = (id) => document.getElementById(id), esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const post = (u, b) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then((r) => r.json());
const kb = (b) => (b >= 1024 ? (b / 1024).toFixed(b >= 10240 ? 0 : 1) + ' KB' : b + ' B');
const under = (n) => [...n.mods, ...n.children.flatMap(under)];
function needed() { const out = new Set(); const walk = (n) => { for (const d of (S.mods[n] || {}).needs || []) if (!out.has(d)) { out.add(d); walk(d); } }; picks.forEach(walk); return out; }
async function load() {
  S = await fetch('/api/state').then((r) => r.json());
  picks = new Set(S.saved.picks.filter((n) => S.mods[n])); league = S.saved.league; preset = S.saved.preset; settings = S.saved.settings || {};
  $('league').innerHTML = S.leagues.map((l) => '<option value="' + esc(l.name) + '">' + esc(l.title) + '</option>').join(''); $('league').value = league;
  $('romName').value = S.saved.romName; $('sizes').value = S.sizes;
  section = S.tree[0] && S.tree[0].id; draw(); recheck();
}
function flat(list, d = 0, out = []) { for (const n of list) { out.push([n, d]); flat(n.children, d + 1, out); } return out; }
function draw() {
  $('presets').innerHTML = S.presets.map((p) => '<button data-p="' + p.name + '" class="' + (preset === p.name || (p.name === 'recommended' && /^recommended/.test(preset)) ? 'on' : '') + '">' + esc(p.title) + '</button>').join('');
  const need = needed();
  $('nav').innerHTML = flat(S.tree).map(([n, d]) => { const all = under(n).filter((m) => !S.mods[m].parent), on = all.filter((m) => picks.has(m) || need.has(m)).length;
    return '<div data-s="' + n.id + '" class="' + (n.id === section ? 'on' : '') + '" style="padding-left:' + (12 + d * 14) + 'px">' + esc(n.title) + '<span class="n">' + (on ? on + '/' : '') + all.length + '</span></div>'; }).join('');
  const node = flat(S.tree).map((x) => x[0]).find((n) => n.id === section);
  let h = '';
  if (node) {
    const fam = node.mods.filter((m) => S.mods[m].parent);
    for (const f of fam) h += '<div class="groupbar"><b>' + esc(S.mods[f].title) + '</b>: <button data-g="all">Tick all</button><button data-g="rec">Recommended</button><button data-g="none">None</button></div>';
    for (const n of node.mods.filter((m) => !S.mods[m].parent)) {
      const m = S.mods[n], on = picks.has(n), pulled = !on && need.has(n);
      const cost = m.cost ? (m.cost.lines != null ? (m.cost.lines > 0 ? '+' : '') + m.cost.lines.toFixed(1) + ' ln ' : '') + kb(m.cost.lowBytes + m.cost.codeBytes + m.cost.highBytes) : '';
      h += '<div class="row' + (n === sel ? ' sel' : '') + (pulled ? ' pulled' : '') + '" data-m="' + n + '"><input type="checkbox" ' + (on || pulled ? 'checked' : '') + (pulled ? ' disabled' : '') + '><span class="t">' + esc(m.title) + '</span><span class="by">by ' + esc(m.by) + '</span>' +
        (m.recommended > 0 ? '<span class="badge rec">recommended' + (m.recEra ? ' (' + esc(m.recEra) + ')' : '') + '</span>' : m.recommended < 0 ? '<span class="badge notrec">not recommended</span>' : '') + '<span class="code">' + esc(m.code) + '</span><span class="cost">' + cost + '</span></div>';
    }
  }
  $('list').innerHTML = h; detail(); summary();
}
function detail() {
  const m = sel && S.mods[sel];
  if (!m) { $('detail').innerHTML = '<p style="color:var(--dim)">Pick a mod to see what it does.</p>'; return; }
  const pv = m.previews[view] || m.previews.rom || m.previews.native;
  let h = '<h2>' + esc(m.title) + '</h2><div class="src">' + esc(m.code) + ' · ' + esc(m.by) + (m.source ? ' · ' + esc(m.source) : '') + '</div>';
  if (m.previews.rom || m.previews.native) h += '<div class="tabs">' + ['rom', 'native'].filter((k) => m.previews[k]).map((k) => '<button data-v="' + k + '"' + (view === k ? ' disabled' : '') + '>' + (k === 'rom' ? 'Cartridge' : 'Native port') + '</button>').join('') + '</div>';
  if (pv) h += '<div class="pics">' + ['before', 'after'].filter((w) => pv[w]).map((w) => '<figure><img src="' + pv[w] + '"><figcaption>' + (w === 'before' ? 'Before (off)' : 'After (on)') + '</figcaption></figure>').join('') + '</div>';
  else h += '<p class="src">No pictures yet (node tools/modpreview.js ' + esc(sel) + ').</p>';
  h += '<p>' + esc(m.about) + '</p>';
  for (const s of m.settings) h += '<label style="margin:6px 0">' + esc(s.title) + ' <select data-set="' + s.env + '">' + s.choices.map((c) => '<option value="' + esc(c.value) + '"' + (String(settings[s.env] ?? s.choices[0].value) === String(c.value) ? ' selected' : '') + '>' + esc(c.title) + '</option>').join('') + '</select></label>';
  if (m.needs.length) h += '<p class="src">Needs: ' + m.needs.map(esc).join(', ') + '</p>';
  if (m.conflicts.length) h += '<p class="src">Can\'t go with: ' + m.conflicts.map(esc).join(', ') + '</p>';
  if (m.cost) h += '<p class="src">Cost: ' + (m.cost.lines != null ? m.cost.lines.toFixed(1) + ' raster lines a game tick (262 = a frame), ' : '') + kb(m.cost.codeBytes) + ' code and data' + (m.cost.highBytes ? ', ' + kb(m.cost.highBytes) + ' data past the code' : '') + ' (measured ' + esc(m.cost.measured) + ')</p>';
  $('detail').innerHTML = h;
}
function summary() {
  let h = '<b>' + picks.size + '</b> mods ticked';
  if (chk.file) h += ' → <code>output/' + esc(chk.file) + '</code>';
  if (chk.cost) h += ' · about ' + (chk.cost.lines > 0 ? '+' : '') + chk.cost.lines.toFixed(1) + ' raster lines, ' + kb(chk.cost.bytes) + (chk.cost.unmeasured ? ' (' + chk.cost.unmeasured + ' not measured)' : '');
  for (const p of chk.problems || []) h += '<div class="bad">' + esc(p) + '</div>';
  for (const l of chk.left || []) h += '<div class="warn">' + (preset !== 'custom' ? 'Left out ' : 'Can\'t build ') + esc(l.name) + ': ' + esc(l.why) + '</div>';
  $('sum').innerHTML = h; $('build').disabled = !!(chk.problems && chk.problems.length);
}
async function recheck() { chk = await post('/api/check', { picks: [...picks], league }); summary(); }
function tick(n) {
  if (picks.has(n)) picks.delete(n);
  else { picks.add(n); for (const c of S.mods[n].conflicts) picks.delete(c); for (const [o, m] of Object.entries(S.mods)) if (m.conflicts.includes(n)) picks.delete(o); }
  preset = 'custom'; changed = true; draw(); recheck();
}
async function usePreset(p) {
  const r = await post('/api/preset', { name: p, league });
  if (r.error) { chk = { problems: [r.error] }; summary(); return; }
  preset = r.preset; picks = new Set(r.picks.filter((n) => S.mods[n])); league = r.league; $('league').value = league; settings = Object.assign({}, settings, r.settings); changed = false; draw(); recheck();
}
document.addEventListener('click', (e) => {
  const t = e.target, row = t.closest('.row'), nav = t.closest('[data-s]');
  if (t.dataset.p) return usePreset(t.dataset.p);
  if (t.dataset.v) { view = t.dataset.v; return detail(); }
  if (t.dataset.g) { const node = flat(S.tree).map((x) => x[0]).find((n) => n.id === section); for (const n of node.mods.filter((m) => !S.mods[m].parent)) { if (t.dataset.g === 'all' || (t.dataset.g === 'rec' && S.mods[n].recommended > 0)) picks.add(n); else picks.delete(n); } preset = 'custom'; changed = true; draw(); return recheck(); }
  if (nav) { section = nav.dataset.s; return draw(); }
  if (row) { const n = row.dataset.m; if (t.tagName === 'INPUT') return tick(n); sel = n; return draw(); }
});
document.addEventListener('change', (e) => { if (e.target.dataset.set) { settings[e.target.dataset.set] = e.target.value; changed = true; } });
$('league').onchange = (e) => { league = e.target.value; if (preset !== 'custom') usePreset(preset); else recheck(); };
$('build').onclick = async () => {
  const r = await post('/api/build', { picks: [...picks], league, preset, changed, settings, romName: $('romName').value, sizes: $('sizes').value });
  if (r.error) { alert(r.error); return; }
  $('log').style.display = 'block'; $('build').disabled = true; poll();
};
async function poll() {
  const j = await fetch('/api/build').then((r) => r.json());
  const L = $('log'), atEnd = L.scrollTop + L.clientHeight >= L.scrollHeight - 20;
  L.textContent = j.log; if (atEnd) L.scrollTop = L.scrollHeight;
  if (j.running) setTimeout(poll, 700); else $('build').disabled = false;
}
load();
</script></body></html>`;

function main() {
    const srv = http.createServer(handler);
    srv.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `port ${PORT} is in use: --port N for another` : e.message); process.exit(1); });
    srv.listen(PORT, '127.0.0.1', () => {
        const url = `http://127.0.0.1:${PORT}/`;
        console.log(`Mods picker: ${url}  (Ctrl+C stops it)`);
        if (!args.includes('--no-open')) open(url);
    });
}
module.exports = { state, check, presetPicks, handler, main };
if (require.main === module) main();
