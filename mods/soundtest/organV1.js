// organV1.js: the organ mod's FIRST echo fit (mods/organ/organEcho.js up to 2026-12-14), kept only so the sound test
// ROM can play "Organ v1" next to the cartridge and the current mod (v2) for listening checks. Not used by any play ROM.
// v1 took an echo note wherever its own count of the tune's notes left a voice free, which missed two things the driver
// does (a frame's new notes keyed on before the old ones off, and which voice a 6-note chord steals), so in 32 of the
// 72 tunes some notes of the tune itself lost their voices (e.g. $3F's quiet octaves at 4.1 s). organEcho.js has v2.
const { ECHO_DELAY, ECHO_VEL, ECHO_CH, FM_VOICES, ORGAN_PATCH } = require('../organ/organEcho.js');

function isOn(e) { return (e.st & 0xF0) === 0x90 && e.b > 0; }
function isOff(e) { return (e.st & 0xF0) === 0x80 || ((e.st & 0xF0) === 0x90 && e.b === 0); }

function addEcho(events) {
    const organCh = new Set();
    for (const e of events) if ((e.st & 0xF0) === 0xC0 && e.a === ORGAN_PATCH) organCh.add(e.st & 15);
    // notes of the organ channels
    const notes = []; const open = new Map();
    for (const e of events) {
        const ch = e.st & 15;
        if (!organCh.has(ch)) continue;
        if (isOn(e)) open.set(`${ch}:${e.a}`, e);
        else if (isOff(e) && open.has(`${ch}:${e.a}`)) { const s = open.get(`${ch}:${e.a}`); open.delete(`${ch}:${e.a}`); notes.push({ s: s.t, e: e.t, p: e.a, v: s.b }); }
    }
    const end = events.length ? events[events.length - 1].t : 0;
    // timeline of FM voices: real notes on the organ channels (other FM channels don't exist in these tunes)
    const echo = notes.map((n) => ({ s: n.s + ECHO_DELAY, e: n.e + ECHO_DELAY, p: n.p, v: Math.max(8, Math.floor(n.v * ECHO_VEL)) }))
        .filter((n) => n.e <= end + ECHO_DELAY * 4);
    // simulate voices frame by frame at event times
    const times = [...new Set([...notes.flatMap((n) => [n.s, n.e]), ...echo.flatMap((n) => [n.s, n.e])])].sort((x, y) => x - y);
    const realAt = (t) => notes.filter((n) => n.s <= t && n.e > t).length;
    const kept = [];
    const active = [];      // echo notes sounding
    for (const t of times) {
        for (let i = active.length - 1; i >= 0; i--) if (active[i].e <= t) active.splice(i, 1);
        // real notes starting now may need voices taken from echoes
        while (realAt(t) + active.length > FM_VOICES && active.length) {
            active.sort((x, y) => x.s - y.s); const victim = active.shift(); victim.e = t;
        }
        for (const n of echo.filter((x) => x.s === t)) {
            if (realAt(t) + active.length < FM_VOICES && !active.some((x) => x.p === n.p)) { const k = { ...n }; kept.push(k); active.push(k); }
        }
    }
    const out = events.slice();
    const t0 = events.length ? events[0].t : 0;
    out.push({ t: t0, st: 0xC0 | ECHO_CH, a: ORGAN_PATCH, b: 0, pri: -1 });
    for (const k of kept) {
        if (k.e <= k.s) continue;
        out.push({ t: k.s, st: 0x90 | ECHO_CH, a: k.p, b: k.v, pri: 2 });
        out.push({ t: k.e, st: 0x80 | ECHO_CH, a: k.p, b: 0x40, pri: 0 });
    }
    // stable order: original order kept; at the same frame echo key-offs go first, echo key-ons last
    out.forEach((e, i) => { e.i = i; if (e.pri === undefined) e.pri = 1; });
    out.sort((x, y) => x.t - y.t || x.pri - y.pri || x.i - y.i);
    return { out, kept: kept.length, total: echo.length };
}

module.exports = { addEcho };
