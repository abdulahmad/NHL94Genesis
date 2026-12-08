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
// addframe2 (SpeedPieces / SpeedFast): the sprite loop of an unchanged frame. What comes before the loop (the
// frame list read: fight's 93 frames, pcsprites' templates), the tile queue of a changed frame (.nn up to .dup)
// and the exit (.exit on) are not in the copy, so they stay as the other mods make them
on.addframe2 = stock('engine/video94.asm', 'addframe2', [[null, '.sloop'], ['.nn', '.dup'], ['.exit', null]]);

if (!on.checkcx) warn('checkcx is not the stock code (another mod changed it): the stock checkcx runs');
if (!on.checkplcoll) warn('checkplcoll (or checkcx) is not the stock code: the stock checkplcoll runs');
if (!on.checkcoll) warn('checkcoll is not the stock code: the stock checkcoll runs');
if (on.checkcoll && !on.gethot) warn('GetHot is not the stock code: the fast checkcoll calls it instead of having it inline');
if (!on.updatereplay) warn('updatereplay is not the stock code: the stock updatereplay runs');

if (on.checkcx) hook('engine/collide94.asm', 'checkcx', 'FastCheckCx', 2, 6);
if (on.checkplcoll) hook('engine/collide94.asm', 'checkplcoll', 'FastCheckPlColl', 1, 6);
if (on.checkcoll) hook('engine/collide94.asm', 'checkcoll', 'FastCheckColl', 2, 10);
if (on.updatereplay) hook('engine/replay94.asm', 'updatereplay', 'FastUpdateReplay', 1, 6);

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

// the fixed copies in speed/collide94.asm: GetHot inline only while it is stock, checkplcoll's fast copy only when on
{
    const p = path.join(MODSRC, 'speed', 'collide94.asm');
    let t = fs.readFileSync(p, 'latin1');
    if (!on.gethot) t = t.replace(/^[^\n]*;@GetHot\{[\s\S]*?;@GetHot\}[^\n]*$/m, '\tmove.l\ta3,-(sp)\t\t\t;speed mod: GetHot is not the stock one here: call it\n\tjsr\t(GetHot).l');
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

if (!DRY) for (const [rel, f] of Object.entries(files)) if (f.changed) fs.writeFileSync(path.join(MODSRC, rel), f.mod.join(f.eol) + (f.endsNl ? f.eol : ''), 'latin1');
console.log(`speed: hooks in for ${Object.entries(on).filter(([, v]) => v).map(([k]) => k).join(', ')}`);
for (const t of notes) console.log(t);
