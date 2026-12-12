// speedHooks.js: the speed mod's prebuild. Runs after every mod of the build is laid into modsrc/.
//
// The speed mod replaces whole stock routines with faster copies (speed/*.asm) that give the same result. A copy
// is only right while the routine it copies is the stock one, and other mods change some of those routines
// (fight: updateanim and addframe2's tile path, arenas: updateplayers' y step, ...). So the hooks are not in a
// src.patch: this script puts each one in only when the routine in modsrc/ (with every other mod applied) is
// still the stock code, else it leaves that routine as the other mods made it and says so ("warning ...").
// updateplayers is not a fixed copy at all: FastUpdatePlayers is written here from modsrc/'s updateplayers,
// so another mod's change to it (or to updateanim, which it takes inline) is kept in the fast copy.
//
// A hook is a 6-byte jmp (FastX).l in place of the routine's first instructions (nop-padded to their size), so
// no stock address moves. node speedHooks.js [--dry] (--dry: report only).
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const SRC = path.join(ROOT, 'src');
const MODSRC = path.join(ROOT, 'modsrc');
const DRY = process.argv.includes('--dry');

const files = {};   // rel -> {stock: [lines], mod: [lines], eol, endsNl}
function file(rel) {
    if (files[rel]) return files[rel];
    const s = fs.readFileSync(path.join(SRC, rel), 'latin1');
    const m = fs.readFileSync(path.join(MODSRC, rel), 'latin1');
    files[rel] = { stock: s.replace(/\r?\n$/, '').split(/\r?\n/), mod: m.replace(/\r?\n$/, '').split(/\r?\n/), eol: /\r\n/.test(m) ? '\r\n' : '\n', endsNl: /\n$/.test(m), changed: false };
    return files[rel];
}

const code = (l) => l.replace(/;.*$/, '').replace(/\s+/g, ' ').trim();   // a line without its comment
const isGlobal = (l) => /^[A-Za-z_][\w]*/.test(l);
const labelOf = (l) => (/^([A-Za-z_.][\w]*)/.exec(l) || [])[1];

// [start, end) of routine `name` in lines: its label line up to the next global label, less trailing comments
function routine(lines, name) {
    const at = lines.findIndex((l) => labelOf(l) === name);
    if (at < 0) return null;
    let end = at + 1;
    while (end < lines.length && !isGlobal(lines[end])) end++;
    while (end > at + 1 && code(lines[end - 1]) === '') end--;
    return [at, end];
}
// the routine's code lines, comments and blank lines dropped (what two versions are compared by)
function body(lines, name, skip) {
    const r = routine(lines, name);
    if (!r) return null;
    let out = [], skipping = (skip || []).some((s) => s[0] === null);
    for (let i = r[0]; i < r[1]; i++) {
        const lab = labelOf(lines[i]);
        for (const s of skip || []) { if (lab === s[0]) skipping = true; if (lab === s[1]) skipping = false; }
        if (!skipping && code(lines[i]) !== '') out.push(code(lines[i]));
    }
    return out;
}
// is routine `name` of `rel` the stock code in modsrc/ (skip: [[label, label), ...] left out of the compare; a
// null first label: from the routine's start)?
function stock(rel, name, skip) {
    const f = file(rel);
    const a = body(f.stock, name, skip), b = body(f.mod, name, skip);
    if (!a) throw new Error(`speed mod: ${name} is not in src/${rel}`);
    if (!b) return false;
    return a.length === b.length && a.every((t, i) => t === b[i]);
}

const notes = [];
const warn = (t) => notes.push(`warning speed: ${t}`);

// put `jmp (fast).l` in place of routine `name`'s first `n` instructions (they must be `bytes` long)
function hook(rel, name, fast, n, bytes) {
    const f = file(rel);
    const [at, end] = routine(f.mod, name);
    const take = [];
    for (let i = at + 1; i < end && take.length < n; i++) if (code(f.mod[i]) !== '') take.push(i);
    const as = take.map((i) => code(f.mod[i]).replace(' ', '\t')).join(' / ');
    const lines = [`\tjmp\t(${fast}).l\t\t;speed mod: the whole routine (${bytes} bytes, as: ${as})`];
    for (let b = 6; b < bytes; b += 2) lines.push('\tnop');
    f.mod.splice(take[0], take[take.length - 1] - take[0] + 1, ...lines);
    f.changed = true;
}

const on = {};
// checkcx: the early tests; checkplcoll: the x test before checkcx (its full path is checkcx+6, so it needs the
// stock checkcx); checkcoll: the quick wall test and GetHot inline; updatereplay: one register per slot
on.checkcx = stock('engine/collide94.asm', 'checkcx');
on.checkplcoll = on.checkcx && stock('engine/collide94.asm', 'checkplcoll');
on.checkcoll = stock('engine/collide94.asm', 'checkcoll');
on.gethot = stock('engine/logic94.asm', 'GetHot');
on.updatereplay = stock('engine/replay94.asm', 'updatereplay');
on.playeracc = stock('engine/logic94.asm', 'playeracc');
// addframe2 (SpeedPieces / SpeedFast): the sprite loop of an unchanged frame. What comes before the loop (the
// frame list read: fight's 93 frames, pcsprites' templates), the tile queue of a changed frame (.nn up to .dup)
// and the exit (.exit on) are not in the copy, so they stay as the other mods make them
on.addframe2 = stock('engine/video94.asm', 'addframe2', [[null, '.sloop'], ['.nn', '.dup'], ['.exit', null]]);

if (!on.checkcx) warn('checkcx is not the stock code (another mod changed it): the stock checkcx runs');
if (!on.checkplcoll) warn('checkplcoll (or checkcx) is not the stock code: the stock checkplcoll runs');
if (!on.checkcoll) warn('checkcoll is not the stock code: the stock checkcoll runs');
if (!on.updatereplay) warn('updatereplay is not the stock code: the stock updatereplay runs');
if (!on.playeracc) warn('playeracc is not the stock code (another mod changed it): the stock playeracc runs');

if (on.checkcx) hook('engine/collide94.asm', 'checkcx', 'FastCheckCx', 2, 6);
if (on.checkplcoll) hook('engine/collide94.asm', 'checkplcoll', 'FastCheckPlColl', 1, 6);
if (on.checkcoll) hook('engine/collide94.asm', 'checkcoll', 'FastCheckColl', 2, 10);
if (on.updatereplay) hook('engine/replay94.asm', 'updatereplay', 'FastUpdateReplay', 1, 6);
if (on.playeracc) hook('engine/logic94.asm', 'playeracc', 'FastPlayerAcc', 2, 6);

// addframe2: the four lines before the sprite loop -> SpeedPieces (same size), carry set = all pieces written
{
    const rel = 'engine/video94.asm', f = file(rel);
    const want = ['subq.w #1,d5', 'adda.w 0(a2,d4.w),a2', 'clr.w d3', 'clr.w d4'];
    const [at, end] = routine(f.mod, 'addframe2');
    let k = -1;
    const sl = f.mod.findIndex((l, i) => i > at && i < end && labelOf(l) === '.sloop');
    for (let i = at; i < end - 3 && k < 0; i++) if (want.every((w, j) => code(f.mod[i + j]) === w)) k = i;
    if (k >= 0 && f.mod.slice(k + 4, sl).some((l) => code(l) !== '')) k = -1;   // (right before the loop)
    if (on.addframe2 && k >= 0) {
        f.mod.splice(k, 4, '\tjsr\t(SpeedPieces).l\t\t;speed mod: these four, then (frame unchanged) every piece, carry set',
            '\tbcs.w\t.exit');
        f.changed = true;
    } else on.addframe2 = false, warn('addframe2\'s sprite loop is not the stock code: the stock loop runs for every frame');
}

// addframe2's head (up to the SpeedPieces call) and exit as one fast entry, FastAddFrame2, written from the build's own
// addframe2: SpeedPieces is inline, and so are short hooks other mods put there (PC sprites' PcsFrameTable and
// PcsAF2Exit): each was a jsr/rts (or jmp) per sprite object a frame. A changed frame goes back to the stock loop
// (SpeedAF2Loop, an equate at its .sloop: no stock address moves). Only while SpeedPieces is in (on.addframe2).
function modLines(name) {   // routine `name` from any mod file in modsrc/ (not the stock tree): its lines, label first
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : /\.asm$/i.test(e.name) ? [path.join(d, e.name)] : []);
    for (const fp of walk(MODSRC)) {
        if (fp.includes(`${path.sep}speed${path.sep}`)) continue;
        const L = fs.readFileSync(fp, 'latin1').replace(/\r?\n$/, '').split(/\r?\n/);
        const r = routine(L, name);
        if (r) return L.slice(r[0], r[1]);
    }
    return null;
}
// a macro's lines when `c` (a code line) is a macro call with no arguments, from any mod file
let macros = null;
function macroOf(c) {
    if (!macros) {
        macros = {};
        const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : /\.(asm|inc)$/i.test(e.name) ? [path.join(d, e.name)] : []);
        for (const fp of walk(MODSRC)) {
            const L = fs.readFileSync(fp, 'latin1').split(/\r?\n/);
            for (let i = 0; i < L.length; i++) {
                const m = /^([A-Za-z_]\w*)\s+macro\s*(;.*)?$/i.exec(L[i]);
                if (!m) continue;
                const b = [];
                for (let j = i + 1; j < L.length && !/^\s+endm\b/i.test(L[j]); j++) b.push(L[j].replace(/;.*$/, '').replace(/\s+$/, ''));
                macros[m[1]] = b.filter((l) => l.trim() !== '');
            }
        }
    }
    return /^\w+$/.test(c) && macros[c] ? macros[c] : null;
}
// a short routine's body, inline: local labels renamed (.x -> .<tag>_x), a last rts dropped (`keepRts`: kept), any
// other rts -> a branch to its end. null if it calls anything (jsr/bsr) or reads its own return address
function inlineBody(name, tag, keepRts) {
    const L = modLines(name);
    if (!L) return null;
    let body = L.slice(1).map((l) => l.replace(/;.*$/, '').replace(/\s+$/, '')).filter((l) => l.trim() !== '');
    for (let n = 0; n < 4; n++) body = body.flatMap((l) => { const m = macroOf(code(l)); return m || [l]; });   // (macros
    // written out: lowFill may put this file before the mod's macro definitions)
    body = body.flatMap((l) => { const m = /^(\.?\w+)\s+(\S.*)$/.exec(l); return m && labelOf(l) ? [m[1], `\t${m[2]}`] : [l]; });   // (a label
    // with its instruction on the same line: two lines, so an rts there is seen)
    if (body.some((l) => /\b(jsr|bsr|jmp)\b/i.test(l))) return null;
    if (!keepRts && body.some((l) => /\(sp\)/.test(l) && !/^\s*movem|\ta0,-\(sp\)|\(sp\)\+,a0$/.test(l))) return null;
    const ren = (l) => l.replace(/(^|[\s,(])\.(\w+)/g, (m, a, b) => `${a}.${tag}_${b}`);
    let out = body.map(ren);
    const last = out.length - 1;
    if (code(out[last]) !== 'rts') return null;
    if (!keepRts) {
        out = out.slice(0, last).map((l) => (code(l) === 'rts' ? `\tbra.w\t.${tag}_end` : l));
        out.push(`.${tag}_end`);
    }
    return out;
}
if (!on.addframe2 && !DRY) fs.writeFileSync(path.join(MODSRC, 'speed', 'addframe94.asm'), ';	speed mod: addframe2\'s fast entry is not used (see the build\'s warnings)\n', 'latin1');
if (on.addframe2) {
    const rel = 'engine/video94.asm', f = file(rel);
    const [at, end] = routine(f.mod, 'addframe2');
    const sp = f.mod.findIndex((l, i) => i > at && i < end && /jsr\s+\(SpeedPieces\)\.l/.test(l));
    const sl = f.mod.findIndex((l, i) => i > at && i < end && labelOf(l) === '.sloop');
    const ex = f.mod.findIndex((l, i) => i > at && i < end && labelOf(l) === '.exit');
    const first2 = f.mod.slice(at + 1, sp).filter((l) => code(l) !== '').slice(0, 2).map(code);
    let why = null;
    if (sp < 0 || sl !== sp + 2 || ex < 0) why = 'its SpeedPieces call or .exit is not where expected';
    else if (first2.join(' / ') !== 'move.w attribute(a3),-(sp) / movem.l d0-d5/a0-a2,-(sp)') why = 'its first two lines are not the stock ones';
    const head = why ? [] : f.mod.slice(at + 1, sp).filter((l) => code(l) !== '');
    const tail = why ? [] : f.mod.slice(ex, end).filter((l) => code(l) !== '');
    // the head's labels must all be .exit (or none): it is copied as it is
    if (!why && head.some((l) => labelOf(l))) why = 'it has labels before the sprite loop';
    if (!why && tail.slice(1).some((l) => labelOf(l))) why = 'its exit has labels';
    let inl = [];
    // a jsr (head) or jmp (exit) to a short routine in another mod's file (PC sprites, fight, ...): written in
    const sub = (lines, op, keep) => lines.flatMap((l) => {
        const m = new RegExp(`^\\s+${op}\\s+\\((\\w+)\\)\\.l`).exec(l);
        const b = m && modLines(m[1]) && modLines(m[1]).length <= 48 ? inlineBody(m[1], m[1].toLowerCase(), keep) : null;
        if (!b) return [l];
        inl.push(m[1]);
        return [`;\t${m[1]}, inline`, ...b];
    });
    const h2 = sub(head, 'jsr', false);
    const t2 = sub(tail, 'jmp', true);
    if (why) warn(`addframe2: ${why}: the fast entry is not used`);
    else {
        const t = [
            ';	addframe2 (engine/video94.asm) up to its sprite loop, and its exit: written by mods/speed/speedHooks.js from',
            ';	the build\'s own addframe2, with SpeedPieces' + (inl.length ? ` and ${inl.join(', ')}` : '') + ' inline. The stock entry jumps here; a',
            ';	changed frame goes on in the stock loop (SpeedAF2Loop = its .sloop).',
            'FastAddFrame2',
            ...h2,
            '\tsubq.w\t#1,d5\t\t\t\t\t;SpeedPieces, inline',
            '\tadda.w\t0(a2,d4.w),a2',
            '\tclr.w\td3',
            '\tclr.w\td4',
            '\tmove.w\tframe(a3),d2',
            '\tandi.w\t#$7FF,d2',
            '\tcmp.w\toldframe(a3),d2',
            '\tbne.s\t.stock\t\t\t\t\t;frame changed: the stock loop queues the tiles',
            '\tjsr\t(SpeedFast).l',
            '\tbra.s\t.exit',
            '.stock',
            '\tandi\t#$FE,ccr',
            '\tjmp\t(SpeedAF2Loop).l',
            ...t2, ''];
        f.mod.splice(sl, 0, 'SpeedAF2Loop\tequ\t*\t\t\t;speed mod: FastAddFrame2 goes on here for a changed frame');
        hook(rel, 'addframe2', 'FastAddFrame2', 2, 8);
        on.addframe2fast = true;
        if (!DRY) fs.writeFileSync(path.join(MODSRC, 'speed', 'addframe94.asm'), t.join('\n'), 'latin1');
    }
    if (why && !DRY) fs.writeFileSync(path.join(MODSRC, 'speed', 'addframe94.asm'), ';	speed mod: addframe2\'s fast entry is not used (see the build\'s warnings)\n', 'latin1');
}

// find3d with the arenas mod: its jsr (ArenaView).l (sub Hpos / sub Vpos where they are drawn) is called for every
// sprite object. FastFind3d is the build's own find3d with ArenaView's cartridge-rink path inline (an arena-length
// rink still calls it). Without the arenas mod find3d is left alone (there is nothing to gain).
{
    const rel = 'engine/video94.asm', f = file(rel);
    const out = path.join(MODSRC, 'speed', 'find3d94.asm');
    const r = routine(f.mod, 'find3d');
    const L = r ? f.mod.slice(r[0] + 1, r[1]) : [];
    const at = L.findIndex((l) => code(l) === 'jsr (ArenaView).l');
    const av = modLines('ArenaView');
    const avb = av ? av.slice(1).map(code).filter((c) => c !== '') : [];
    let why = null;
    if (at < 0) why = '';
    else if (code(L[at + 1] || '') !== 'nop') why = 'its ArenaView call is not the arenas mod\'s as known';
    else if (avb.slice(0, 5).join('|') !== ['sub.w (Hpos).w,d0', 'tst.l (ArenaRec).w', 'bne.s .cut', 'sub.w (Vpos).w,d1', 'rts'].join('|')) why = 'ArenaView is not the arenas mod\'s as known';
    else if (code(L.find((l) => code(l) !== '') || '') !== 'btst #sfhor,(sflags).w') why = 'its first line is not the stock one';
    if (why === null) {
        const cr = L.findIndex((l, k) => k > at + 1 && code(l) !== '');
        if (labelOf(L[cr]) !== '.crange') { why = 'its ArenaView call is not followed by .crange'; }
    }
    if (why === null) {
        // only the vertical view's path (sfhor clear) jumps here, in place of the jsr: the horizontal view is untouched
        const F = L.slice(at + 2);
        const t = [';	find3d (engine/video94.asm) from its ArenaView call on (the vertical view): written by mods/speed/speedHooks.js',
            ';	from the build\'s own find3d (the arenas mod\'s), with ArenaView\'s cartridge-rink path inline. find3d\'s',
            ';	jsr (ArenaView).l / nop jumps here; an arena-length rink calls ArenaView as before.',
            'FastFind3dV',
            '\ttst.l\t(ArenaRec).w', '\tbne.w\t.av', '\tsub.w\t(Hpos).w,d0', '\tsub.w\t(Vpos).w,d1',
            ...F,
            '.av', '\tjsr\t(ArenaView).l\t\t\t;an arena rink: as before', '\tbra.w\t.crange', ''];
        const k = r[0] + 1 + at;
        f.mod.splice(k, 2, '\tjmp\t(FastFind3dV).l\t\t;speed mod: ArenaView inline and the rest of find3d (vertical view)', '\tnop');
        f.changed = true;
        on.find3d = true;
        if (!DRY) fs.writeFileSync(out, t.join('\n'), 'latin1');
    } else {
        if (why) warn(`find3d: ${why}: it is left as it is`);
        if (!DRY) fs.writeFileSync(out, ';	speed mod: find3d is left as it is (no arenas mod, or see the build\'s warnings)\n', 'latin1');
    }
}

// the fixed copies in speed/collide94.asm: GetHot inline only while it is stock, checkplcoll's fast copy only when on
{
    const p = path.join(MODSRC, 'speed', 'collide94.asm');
    let t = fs.readFileSync(p, 'latin1');
    // GetHot changed by another mod in one line only, to a jsr to a short routine of its own (shotblock's BlockHotList
    // for 'movea.l #HotList,a1'): that routine is written into the inline GetHot (its a0, GetHot's object, is a3 here)
    let hotInline = null;
    if (!on.gethot && on.checkcoll) {
        const f = file('engine/logic94.asm');
        const a = body(f.stock, 'GetHot'), b = body(f.mod, 'GetHot');
        const d = a && b && a.length === b.length ? a.map((x, i) => i).filter((i) => a[i] !== b[i]) : [];
        const m = d.length === 1 ? /^jsr \((\w+)\)\.l$/.exec(b[d[0]]) : null;
        const ib = m ? inlineBody(m[1], 'gh' + m[1].toLowerCase(), false) : null;
        const tl = ib && t.split('\n').findIndex((l) => code(l) === a[d[0]]);
        if (ib && tl >= 0 && ib.every((l) => !/\ba[124-6]\b|\(a1/.test(code(l)) || /^movea\.l #\w+(-\w+\*2)?,a1$/.test(code(l)))) {
            hotInline = m[1];
            const T = t.split('\n');
            T.splice(tl, 1, `\t;${m[1]} (another mod's change to GetHot), inline`, ...ib.map((l) => l.replace(/\(a0\)/g, '(a3)')));
            t = T.join('\n');
        }
    }
    if (!on.gethot && !hotInline) t = t.replace(/^[^\n]*;@GetHot\{[\s\S]*?;@GetHot\}[^\n]*$/m, '\tmove.l\ta3,-(sp)\t\t\t;speed mod: GetHot is not the stock one here: call it\n\tjsr\t(GetHot).l');
    if (on.checkcoll && !on.gethot && !hotInline) warn('GetHot is not the stock code: the fast checkcoll calls it instead of having it inline');
    if (!on.checkplcoll) t = t.replace(/\tbsr\.w\tFastCheckPlColl/, '\tjsr\t(checkplcoll).l');
    if (!DRY) fs.writeFileSync(p, t, 'latin1');
}

// ---- FastUpdatePlayers, written from modsrc/'s updateplayers ----
const local = (l) => (/^\.(\w+)/.exec(l) || [])[1];
const BRANCH = /^(b(?:ra|eq|ne|cc|cs|hi|ls|ge|gt|le|lt|mi|pl|vc|vs|hs|lo)(?:\.[swb])?|db\w+|jmp)\s/;

// the routine's text taken inline: its local labels prefixed, every rts a branch to `done`; null if it
// branches out of itself anywhere except to an rts
function inline(lines, name, prefix, done) {
    const r = routine(lines, name);
    const out = [];
    const locals = new Set();
    for (let i = r[0] + 1; i < r[1]; i++) { const l = local(lines[i]); if (l) locals.add(l); }
    const ren = (s) => s.replace(/(^|[\s,(])\.(\w+)\b/g, (m, a, n) => locals.has(n) ? `${a}.${prefix}${n}` : m);
    const rtsLabel = (n) => { const r2 = routine(lines, n); return r2 && body(lines, n).length === 1 && body(lines, n)[0] === 'rts'; };
    let lastCode = -1;
    for (let i = r[0] + 1; i < r[1]; i++) {
        let l = lines[i];
        const c = code(l);
        if (c === '') { out.push(l); continue; }
        const semi = l.indexOf(';');
        let [ins, com] = semi >= 0 ? [l.slice(0, semi), l.slice(semi)] : [l, ''];
        ins = ren(ins);
        if (/^rts$/.test(c)) { ins = `\tbra.w\t.${done}`; lastCode = out.length; out.push(ins + (com ? '\t' + com : '')); continue; }
        const bm = /^(bsr(?:\.[sw])?)\s+([A-Za-z_]\w*)$/.exec(c);
        if (bm) ins = `\tjsr\t(${bm[2]}).l`;
        else if (BRANCH.test(c)) {
            const tgt = c.split(/[\s,]+/).pop();
            if (/^[A-Za-z_]/.test(tgt)) {
                if (/^b/.test(c) && rtsLabel(tgt)) ins = ins.replace(tgt, `.${done}`);
                else return null;
            }
        }
        lastCode = out.length;
        out.push(ins + com);
    }
    if (lastCode >= 0 && out[lastCode].startsWith(`\tbra.w\t.${done}`)) out.splice(lastCode, 1);
    return out;
}

function fastUpdatePlayers() {
    const f = file('engine/logic94.asm');
    const r = routine(f.mod, 'updateplayers');
    let L = f.mod.slice(r[0], r[1]);
    const says = [];
    L[0] = 'FastUpdatePlayers';
    const find = (re, from = 0) => { for (let i = from; i < L.length; i++) if (re.test(code(L[i]))) return i; return -1; };
    // every way out: the one rts at the end, and no branch to another routine (bsr/jsr calls are fine)
    for (const l of L.slice(1)) {
        const c = code(l);
        if (BRANCH.test(c) && /^[A-Za-z_]/.test(c.split(/[\s,]+/).pop())) return `it branches to ${c.split(/[\s,]+/).pop()}`;
    }
    const rts = L.map((l, i) => (code(l) === 'rts' ? i : -1)).filter((i) => i >= 0);
    if (rts.length !== 1) return 'it has more than one rts';
    // 1. the position step, worked out once: a stack slot from just before the object loop to the rts
    const st = find(/^moveq #\$11,d4$/);
    const seq = st >= 0 ? L.slice(st, st + 6).map(code) : [];
    const lab = seq[2] && /^beq\.w (\.\w+)$/.exec(seq[2]);
    const loop = find(/^movea\.w #\(SortCords-M68K_RAM\),a3$/);
    if (lab && seq[1] === 'tst.w (PalMode).w' && seq[3] === 'moveq #$16,d4' && code(L[st + 4]).startsWith(lab[1]) && labelOf(L[st + 4]) === lab[1]
        && seq[5] === 'mulu.w d7,d4' && loop >= 0 && loop < st && /^(tst|cmp)/.test(code(L[st + 6]))) {
        L.splice(st, 6, '\tmove.l\t(sp),d4\t\t\t\t\t;speed mod: 17 (PAL 22) times d7, as the stock mulu leaves it');
        L.splice(rts[0] - 5, 1, '\taddq.l\t#4,sp\t\t\t\t\t;speed mod: the step slot (addq.l leaves no flags)', '\trts');
        L.splice(loop, 0,
            '\tsubq.l\t#4,sp\t\t\t\t\t;speed mod: the position step (NTSC $11, PAL $16 times d7),',
            '\tmove.l\td4,-(sp)\t\t\t\t;the same for every object: worked out once, kept in a stack',
            '\tmoveq\t#$11,d4\t\t\t\t\t;slot; d4 keeps the caller\'s value until the first object\'s',
            '\ttst.w\t(PalMode).w',
            '\tbeq.w\t.ntsc',
            '\tmoveq\t#$16,d4',
            '.ntsc',
            '\tmulu.w\td7,d4',
            '\tmove.l\td4,4(sp)',
            '\tmovem.l\t(sp)+,d4');
    } else says.push('the position step is not the stock code: it is worked out for each object');
    // 2. the two bclr on pflags3 as one andi.b (the next instruction sets the flags again)
    const bc = find(/^bclr #pf3break,pflags3\(a3\)$/);
    if (bc >= 0 && code(L[bc + 1]) === 'bclr #pf3oside,pflags3(a3)') {
        let n = bc + 2; while (n < L.length && (code(L[n]) === '' || labelOf(L[n]))) n++;
        if (/^(bsr|jsr|tst|cmp)/.test(code(L[n])) || code(L[n]) === '') L.splice(bc, 2, '\tandi.b\t#~((1<<pf3break)|(1<<pf3oside)),pflags3(a3)\t;speed mod: both bits in one (updateanim sets the flags again)');
    }
    // 3. updateanim inline
    const ua = find(/^bsr(\.w)? updateanim$/);
    if (ua >= 0) {
        const t = inline(f.mod, 'updateanim', 'ua', 'uadone');
        if (t) L.splice(ua, 1, ';	updateanim, inline (speed mod: no bsr/rts)', ...t, '.uadone');
        else says.push('updateanim branches out of itself: it is called, not inline');
    }
    // 4. loadTeamStruct inline (while it is the stock one)
    if (stock('engine/scoreboard94.asm', 'loadTeamStruct')) {
        let n = 0;
        for (let i = find(/^jsr \(loadTeamStruct\)\.l$/); i >= 0; i = find(/^jsr \(loadTeamStruct\)\.l$/, i)) {
            n++;
            L.splice(i, 1, '\tmovea.w\t#(tmstruct-M68K_RAM),a2\t;speed mod: loadTeamStruct inline', '\tlea\ttmsize(a2),a1',
                '\tbtst\t#pfteam,pflags(a3)', `\tbeq.s\t.lts${n}`, '\texg\ta1,a2', `.lts${n}`);
        }
    } else says.push('loadTeamStruct is not the stock code: it is called');
    // 5. calls: checkcoll straight to the fast copy, every bsr a jsr (x).l (a bsr cannot reach this far)
    for (let i = 0; i < L.length; i++) {
        const c = code(L[i]);
        const semi = L[i].indexOf(';'), com = semi >= 0 ? L[i].slice(semi) : '';
        if (on.checkcoll && c === 'jsr (checkcoll).l') L[i] = '\tjsr\t(FastCheckColl).l\t;speed mod: straight to the fast copy';
        const bm = /^bsr(?:\.[sw])? ([A-Za-z_]\w*)$/.exec(c);
        if (bm) L[i] = `\tjsr\t(${bm[1]}).l\t\t\t${com}`;
    }
    // 6. arenas: ArenaMoveY's cartridge-rink path inline (muls, add to Ypos); an arena rink still calls it
    {
        const ap = path.join(MODSRC, 'engine', 'arenas94.asm');
        const at = L.findIndex((l) => code(l) === 'jsr (ArenaMoveY).l');
        if (at >= 0 && fs.existsSync(ap)) {
            const A = fs.readFileSync(ap, 'latin1').split(/\r?\n/);
            const b = body(A, 'ArenaMoveY') || [];
            if (b.slice(1, 6).join('|') === ['muls.w d4,d0', 'tst.l (ArenaRec).w', 'bne.s .cut', 'add.l d0,Ypos(a3)', 'rts'].join('|')) {
                L.splice(at, 1, '\ttst.l\t(ArenaRec).w\t\t\t;speed mod: ArenaMoveY inline on a cartridge-length rink', '\tbne.s\t.amy',
                    '\tmuls.w\td4,d0', '\tadd.l\td0,Ypos(a3)', '\tbra.s\t.amyd', '.amy\tjsr\t(ArenaMoveY).l', '.amyd');
            } else says.push('ArenaMoveY is not the arenas mod\'s as known: it is called');
        }
    }
    for (const s of says) warn(`updateplayers: ${s}`);
    return [
        ';	updateplayers (engine/logic94.asm), whole routine: written by mods/speed/speedHooks.js from the',
        ';	build\'s own updateplayers (with every other mod applied). The stock entry jumps here. Changes, none of',
        ';	which changes a result: the position step (17 or 22 times d7) worked out once a call and kept in a',
        ';	stack slot (dropped at the end) instead of a mulu for each object; the two bclr on pflags3 one andi.b;',
        ';	loadTeamStruct and updateanim inline; checkcoll straight to FastCheckColl; jsr (x).l for bsr.',
        ...L, ''];
}
{
    const out = path.join(MODSRC, 'speed', 'logic94.asm');
    const t = fastUpdatePlayers();
    if (typeof t === 'string') {
        warn(`updateplayers: ${t}: the stock updateplayers runs`);
        if (!DRY) fs.writeFileSync(out, ';	speed mod: updateplayers is left as it is (see the build\'s warnings)\n', 'latin1');
    } else {
        hook('engine/logic94.asm', 'updateplayers', 'FastUpdatePlayers', 1, 6);
        if (!DRY) fs.writeFileSync(out, t.join('\n'), 'latin1');
    }
}

// ---- FastShowCrowd, written from modsrc/'s showcrowd: the crowd frames' sprites in groups of 8 ----
// A crowd frame has up to 80 sprites round the whole rink, about a third of them in view. A table made here from
// the cartridge's Crowd.anim gives each group of 8 sprites (in the frame's own order) its box; a group wholly outside
// the view window is passed over without testing its sprites. The sprites drawn, and their order, are the stock ones.
function fastShowCrowd() {
    const rel = 'engine/video94.asm', f = file(rel);
    const r = routine(f.mod, 'showcrowd');
    if (!r) return 'no showcrowd';
    const anim = path.join(ROOT, 'Extracted', 'NHL94', 'Graphics', 'Crowd.anim');
    if (!fs.existsSync(anim)) return 'no Extracted/NHL94/Graphics/Crowd.anim';
    let L = f.mod.slice(r[0], r[1]);
    const idx = (want, from = 0) => { for (let i = from; i < L.length; i++) if (code(L[i]) === want) return i; return -1; };
    const win = ['cmp.w seY(a0),d2', 'bgt.w .next', 'cmp.w seY(a0),d3', 'blt.w .next', 'cmp.w (a0),d0', 'bgt.w .next', 'cmp.w (a0),d1', 'blt.w .next'];
    // arenas: each sprite's y where it is drawn (ArenaCrowdY, in ArenaTmp); on a cartridge rink (no ArenaRec) and in
    // the horizontal view that is its own y, so the groups are used then
    const winA = ['jsr (ArenaCrowdY).l', 'bgt.s .next', 'cmp.w (ArenaTmp).w,d3', 'blt.w .next', 'cmp.w (a0),d0', 'bgt.w .next', 'cmp.w (a0),d1', 'blt.w .next'];
    const lp = L.findIndex((l) => labelOf(l) === '.loop');
    let k = lp + 1; const got = [];
    while (k < L.length && got.length < 8) { if (code(L[k]) !== '') got.push(code(L[k])); k++; }
    const arenas = got.join('|') === winA.join('|');
    if (lp < 0 || (got.join('|') !== win.join('|') && !arenas)) return 'its window test is neither the stock code nor the arenas mod\'s';
    const pre = idx('move.w (sp)+,d4'), push = idx('movem.l d0-d5,-(sp)'), pop = idx('movem.l (sp)+,d0-d5');
    const nx = L.findIndex((l) => labelOf(l) === '.next');
    if (pre < 0 || pre > lp || push < 0 || push > pre || pop < 0 || nx < 0 || code(L[nx + 1]) !== 'addq.w #8,a0' || code(L[nx + 2]) !== 'dbf d4,.loop' || labelOf(L[nx + 3]) !== '.ex')
        return 'the frame loop is not the stock code';
    for (const l of L.slice(1)) {
        const c = code(l);
        if (BRANCH.test(c) && /^[A-Za-z_]/.test(c.split(/[\s,]+/).pop()) && !/\brtss2$/.test(c)) return `it branches to ${c.split(/[\s,]+/).pop()}`;
    }
    // what a sprite in view writes (the lines after the window test, up to .next), for the groups' own loop
    const emit = L.slice(k, nx);
    if (emit.some((l) => labelOf(l))) return 'a label inside its sprite loop';
    const gEmit = emit.map((l) => {
        let t = l;
        if (arenas) t = t.replace('(ArenaTmp).w', 'seY(a0)');
        if (code(t) === 'beq.w .ex') t = t.replace('.ex', '.gx40');
        return t;
    });
    // every local label prefixed (the copy sits in the speed mod's code), rtss2 (an rts elsewhere) a local rts
    const ren = (l) => {
        const semi = l.indexOf(';');
        const [a, b] = semi >= 0 ? [l.slice(0, semi), l.slice(semi)] : [l, ''];
        return a.replace(/(^|[\s,(])\.(\w+)\b/g, '$1.fsc$2').replace(/\brtss2\b/, '.fscrts') + b;
    };
    // (edits from the end up, so the line numbers above stay right) the groups' loop after the stock loop
    L[pop] = L[pop].replace('d0-d5', 'd0-d5/d7/a2');
    L.splice(nx + 3, 0,
        '\tbra.w\t.ex',
        '.gfast\tadd.w\td7,d7\t\t\t\t\t;speed mod: the frame\'s groups (SpeedCrowdP: its first in SpeedCrowdG)',
        '\tlea\tSpeedCrowdP,a2',
        '\tmove.w\t0(a2,d7.w),d7',
        '\tbmi.w\t.loop',
        '\tlea\tSpeedCrowdG,a2',
        '\tadda.w\td7,a2',
        '.grp\tcmp.w\t2(a2),d2\t\t\t\t;the group\'s box: above the window (its lowest sprite)',
        '\tbgt.w\t.skip',
        '\tcmp.w\t(a2),d3\t\t\t\t\t;below it',
        '\tblt.w\t.skip',
        '\tcmp.w\t6(a2),d0\t\t\t\t;left of it',
        '\tbgt.w\t.skip',
        '\tcmp.w\t4(a2),d1\t\t\t\t;right of it',
        '\tblt.w\t.skip',
        '\tmoveq\t#7,d7',
        '.gloop\tcmp.w\tseY(a0),d2\t\t\t\t;each sprite of a group in view: as the stock loop',
        '\tbgt.w\t.gnext',
        '\tcmp.w\tseY(a0),d3',
        '\tblt.w\t.gnext',
        '\tcmp.w\t(a0),d0',
        '\tbgt.w\t.gnext',
        '\tcmp.w\t(a0),d1',
        '\tblt.w\t.gnext',
        ...gEmit,
        '.gnext\taddq.w\t#8,a0',
        '\tsubq.w\t#1,d7\t\t\t\t\t;after a group\'s last sprite, test the next group',
        '\tbmi.s\t.gng',
        '\tdbf\td4,.gloop',
        '\tbra.s\t.gx',
        '.gng\taddq.w\t#8,a2',
        '\tdbf\td4,.grp',
        '\tbra.s\t.gx',
        '.skip\taddq.w\t#8,a2\t\t\t\t\t;a group out of view: its 8 sprites passed over',
        '\tsubq.w\t#8,d4',
        '\tbmi.s\t.skl',
        '\tlea\t64(a0),a0',
        '\tbra.w\t.grp',
        '.skl\taddi.w\t#8+1,d4\t\t\t\t;the frame\'s last group: a0 past its last sprite, as the stock loop leaves it',
        '\tlsl.w\t#3,d4',
        '\tadda.w\td4,a0',
        ...(arenas ? ['.gx\tmove.w\tseY-8(a0),(ArenaTmp).w\t;ArenaTmp as ArenaCrowdY leaves it: the last sprite\'s y', '\tbra.w\t.ex',
            '.gx40\tmove.w\tseY(a0),(ArenaTmp).w', '\tbra.w\t.ex'] : ['.gx', '.gx40\tbra.w\t.ex']));
    L.splice(lp, 0,
        '\ttst.w\td4\t\t\t\t\t\t;speed mod: the frame\'s sprites in groups (.gfast), unless the frame list is',
        '\tbmi.w\t.loop\t\t\t\t\t;not the cartridge\'s (a mod\'s)',
        '\tcmpa.l\t#CrowdSprites+SpeedCrowdFrom,a0',
        '\tblo.w\t.loop',
        '\tcmpa.l\t#CrowdSprites+SpeedCrowdTo,a0',
        '\tbhs.w\t.loop',
        ...(arenas ? ['\ttst.l\t(ArenaRec).w\t\t\t;(arenas: only where each sprite is drawn at its own y)', '\tbeq.s\t.raw',
            '\tbtst\t#sfhor,(sflags).w', '\tbeq.w\t.loop', '.raw'] : []),
        '\tbra.w\t.gfast');
    L.splice(push + 1, 0, '\tmove.w\td0,d7\t\t\t\t\t;speed mod: the frame (its groups)');
    L[push] = L[push].replace('d0-d5', 'd0-d5/d7/a2');
    L = L.map(ren);
    L[0] = 'FastShowCrowd';
    L.push('.fscrts\trts');
    // the groups: per frame, every 8 sprites (from the frame's first) one box: ymin, ymax, xmin, xmax
    const d = fs.readFileSync(anim), jd = d.readUInt32BE(4), nf = d.readUInt16BE(jd + 2) / 2;
    let from = d.length, to = 0;
    const P = [], G = [];
    for (let i = 0; i < nf - 1; i++) {
        const a = jd + d.readUInt16BE(jd + 2 * i), b = jd + d.readUInt16BE(jd + 2 * i + 2);
        if (b <= a) { P.push(-1); continue; }
        from = Math.min(from, a); to = Math.max(to, b);
        P.push(8 * G.length);
        for (let s = a; s < b; s += 64) {
            let y0 = 32767, y1 = -32768, x0 = 32767, x1 = -32768;
            for (let t = s; t < Math.min(b, s + 64); t += 8) {
                const x = d.readInt16BE(t), y = d.readInt16BE(t + 2);
                y0 = Math.min(y0, y); y1 = Math.max(y1, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x);
            }
            G.push([y0, y1, x0, x1]);
        }
    }
    while (P.length < 64) P.push(-1);   // (frames past the table: no groups)
    const w = (v) => '$' + (v & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
    const rows = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push('\tdc.w\t' + a.slice(i, i + n).map(w).join(',')); return o; };
    return [
        ';	showcrowd (engine/video94.asm), whole routine: written by mods/speed/speedHooks.js from the build\'s own',
        ';	showcrowd. The stock entry jumps here. A crowd frame\'s sprites are taken 8 at a time: a group whose box',
        ';	(SpeedCrowdG) is wholly outside the view window is passed over; the others are tested sprite by sprite',
        ';	as in the stock code. Same sprites, same order, same registers at return (the flags are not kept: the',
        ';	caller\'s next code, showref, tests only Z after its bclr).',
        `SpeedCrowdFrom\tequ\t$${from.toString(16).toUpperCase()}\t\t\t\t;Crowd.anim's sprite lists (from the file's start)`,
        `SpeedCrowdTo\tequ\t$${to.toString(16).toUpperCase()}`,
        ...L, '', '\teven',
        'SpeedCrowdP\t\t\t\t\t\t\t;per frame: its first group in SpeedCrowdG (bytes), -1 none',
        ...rows(P, 16),
        'SpeedCrowdG\t\t\t\t\t\t\t;each group of 8 sprites: ymin, ymax, xmin, xmax',
        ...rows(G.flat(), 16), '\teven', ''];
}
{
    const out = path.join(MODSRC, 'speed', 'crowd94.asm');
    const t = fastShowCrowd();
    if (typeof t === 'string') {
        warn(`showcrowd: ${t}: the stock showcrowd runs`);
        if (!DRY) fs.writeFileSync(out, ';	speed mod: showcrowd is left as it is (see the build\'s warnings)\n', 'latin1');
    } else {
        hook('engine/video94.asm', 'showcrowd', 'FastShowCrowd', 1, 6);
        on.showcrowd = true;
        if (!DRY) fs.writeFileSync(out, t.join('\n'), 'latin1');
    }
}

if (!DRY) for (const [rel, f] of Object.entries(files)) if (f.changed) fs.writeFileSync(path.join(MODSRC, rel), f.mod.join(f.eol) + (f.endsNl ? f.eol : ''), 'latin1');
console.log(`speed: hooks in for ${Object.entries(on).filter(([, v]) => v).map(([k]) => k).join(', ')}`);
for (const t of notes) console.log(t);
