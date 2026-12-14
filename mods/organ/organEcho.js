#!/usr/bin/env node
// organEcho.js: the organ mod's sound data (mods/organ; npm run build -- --mods organ).
//   - FM patch 11 (the arena organ every in-game tune $30-$77 plays) becomes a Hammond-style patch:
//     algorithm 7 with 16', 8', 5 1/3' and a 2 2/3' percussion operator, light vibrato/tremolo from the
//     game's 6 Hz LFO, and release rate 8 (the cartridge patch's own range) so short notes don't click.
//   - Each organ tune gets a hardware echo: every organ note again 18 frames later at 45% velocity on
//     a free midi channel (6), patch 11. The driver has 5 FM voices: an echo note only starts when a
//     voice is free and is cut (keyed off) when a real note needs its voice. Then every echo note is
//     checked on a copy of the driver's voice choice (voiceSim): it stays only if the tune's own notes
//     hold voices exactly as on the cartridge, frame by frame; otherwise it ends where it would first
//     change them, or goes. So echoes never steal or move the tune's own notes (v2, 2026-12-14: the
//     first fit lost notes in 32 of the 72 tunes, e.g. the quiet octaves of $3F at 4.1 s).
//     Channel 7 (PCM drums in some tunes) is left alone.
// Reads Extracted/NHL94/Sound/{fm_instrument_patches,fmtune_id_XX_cmdstream}.bin, writes the same names
// to Extracted/NHL94/Sound/organ/. Stream format: a delay byte, then 4-byte events
// [status, d1, d2, delay to the next event]; status $8x key off, $9x key on (d2 = velocity, 0 = off),
// $Cx program, $FF skipped (filler for delays over 255 frames), 0 = end.
const fs = require('fs');
const path = require('path');
const SND = path.join(__dirname, '..', '..', 'Extracted', 'NHL94', 'Sound');
const OUT = path.join(SND, 'organ');

const HAMMOND = '06110253000000005F1F1F1F111F809F00000000F8180818000000002FD3';  // 30 register bytes
const ECHO_DELAY = 18;        // frames
const ECHO_VEL = 0.45;
const ECHO_CH = 6;
const FM_VOICES = 5;
const ORGAN_PATCH = 11;
const HELD_FRAMES = 12;       // an organ note held this long or longer ...
const HELD_BOOST = 16;        // ... keys on this much louder (2 steps of the driver's volume table: about 3 dB)

function parse(buf) {
    // -> { events: [{t, st, a, b}] } with absolute frame times, filler dropped
    let t = buf[0];
    const events = [];
    for (let i = 1; ; i += 4) {
        const st = buf[i], a = buf[i + 1], b = buf[i + 2], d = buf[i + 3];
        if (st === 0) break;
        if (st !== 0xFF) events.push({ t, st, a, b });
        t += d;
    }
    return events;
}

function isOn(e) { return (e.st & 0xF0) === 0x90 && e.b > 0; }
function isOff(e) { return (e.st & 0xF0) === 0x80 || ((e.st & 0xF0) === 0x90 && e.b === 0); }

// The tune's events plus the kept echo notes, in the order the stream plays them: at the same frame echo key-offs
// first, the tune's own events in their order, echo key-ons last.
function merge(events, kept) {
    const out = events.slice();
    const t0 = events.length ? events[0].t : 0;
    out.push({ t: t0, st: 0xC0 | ECHO_CH, a: ORGAN_PATCH, b: 0, pri: -1 });
    for (const k of kept) {
        if (k.e <= k.s) continue;
        out.push({ t: k.s, st: 0x90 | ECHO_CH, a: k.p, b: k.v, pri: 2 });
        out.push({ t: k.e, st: 0x80 | ECHO_CH, a: k.p, b: 0x40, pri: 0 });
    }
    const r = out.map((e, i) => ({ t: e.t, st: e.st, a: e.a, b: e.b, pri: e.pri === undefined ? 1 : e.pri, i }));
    r.sort((x, y) => x.t - y.t || x.pri - y.pri || x.i - y.i);
    return r;
}

// The driver's FM voice choice (src/sound/sound94.asm handle_command_00 / handle_command_10, p_music_vblank's
// ageing), from a clean start: 5 voices, each on/off, key (midi channel), note, patch, age. A key-on takes the first
// off voice (from the last) that has its patch, else the last off one it saw; with none off, the oldest (ties: the
// lowest), or voice 0 when the oldest has its patch.
// Returns, at each frame with events, the tune's own notes (not the echo channel) that hold a voice: [[t, 'n,n']].
function voiceSim(evs) {
    let V = [];
    for (let v = 0; v < FM_VOICES; v++) V.push({ on: false, ch: -1, note: -1, patch: -1, age: 0 });
    const prog = {};
    const snaps = [];
    let last = evs.length ? evs[0].t : 0;
    const snap = (t) => snaps.push([t, V.filter((x) => x.on && x.ch !== ECHO_CH).map((x) => x.note).sort((a, b) => a - b).join(',')]);
    for (const e of evs) {
        if (e.t !== last) {
            snap(last);
            const gap = e.t - last;
            for (const x of V) x.age = Math.min(255, x.age + gap);
            last = e.t;
        }
        const kind = e.st & 0xF0, ch = e.st & 15;
        if (kind === 0xC0) { prog[ch] = e.a; continue; }
        const patch = prog[ch] === undefined ? 0 : prog[ch];
        if (patch >= 0x60) continue;            // PCM patches play on the PCM channel
        if (kind === 0x80 || (kind === 0x90 && e.b === 0)) {
            for (let j = FM_VOICES - 1; j >= 0; j--) if (V[j].on && V[j].ch === ch && V[j].note === e.a) { V[j].on = false; break; }
            continue;
        }
        if (kind !== 0x90) continue;
        let old = FM_VOICES - 1;
        for (let j = FM_VOICES - 2; j >= 0; j--) if (V[j].age >= V[old].age) old = j;
        let pick = -1;
        for (let j = FM_VOICES - 1; j >= 0; j--) {
            if (V[j].on) continue;
            pick = j;
            if (V[j].patch === patch) break;
        }
        // No voice off: the oldest is meant to go, but when it already has the patch the driver keys the note on the
        // last voice it looked at (a2, voice 0) instead (handle_command_10 .0 branches to .keyon, which uses a2).
        if (pick < 0) pick = V[old].patch === patch ? 0 : old;
        V[pick] = { on: true, ch, note: e.a, patch, age: 0 };
    }
    if (evs.length) snap(last);
    return snaps;
}

// The first frame where two voiceSim runs differ in the tune's own notes, or -1.
function diverge(a, b) {
    let i = 0, j = 0, ca = '', cb = '';
    while (i < a.length || j < b.length) {
        const t = Math.min(i < a.length ? a[i][0] : Infinity, j < b.length ? b[j][0] : Infinity);
        while (i < a.length && a[i][0] === t) ca = a[i++][1];
        while (j < b.length && b[j][0] === t) cb = b[j++][1];
        if (ca !== cb) return t;
    }
    return -1;
}

// Held organ notes louder: the cartridge's patch 11 swells while a note is held (its carriers' slower attack), so its
// long notes sound about 2-3 dB louder than its short ones; the Hammond is level from the first frame, so without this
// the long notes (e.g. $3F's held octaves) come out about 3 dB quieter than on the cartridge. A note of the organ
// channels held HELD_FRAMES or longer keys on HELD_BOOST louder (at most 127); short notes keep their velocity.
function louderHeld(events) {
    const organCh = new Set();
    for (const e of events) if ((e.st & 0xF0) === 0xC0 && e.a === ORGAN_PATCH) organCh.add(e.st & 15);
    const out = events.map((e) => ({ ...e }));
    const open = new Map();
    for (const e of out) {
        const ch = e.st & 15;
        if (!organCh.has(ch)) continue;
        const k = `${ch}:${e.a}`;
        if (isOn(e)) open.set(k, e);
        else if (isOff(e) && open.has(k)) { const s = open.get(k); open.delete(k); if (e.t - s.t >= HELD_FRAMES) s.b = Math.min(127, s.b + HELD_BOOST); }
    }
    return out;
}

function addEcho(events) {
    events = louderHeld(events);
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
    // A tune often keys a frame's new notes on before it keys the old ones off: in that frame the notes ending then
    // still hold their voices when the new ones need theirs, so they count too.
    const onsAt = new Set(notes.map((n) => n.s));
    const realAt = (t) => notes.filter((n) => n.s <= t && (n.e > t || (n.e === t && onsAt.has(t)))).length;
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
    // Then each echo note is checked on a copy of the driver's voice choice: it stays only if the tune's own notes
    // hold voices exactly as on the cartridge, frame by frame; otherwise it ends where it would first change them,
    // or goes.
    const stock = voiceSim(merge(events, []));
    const ok = [];
    for (const k of kept) {
        if (k.e <= k.s) continue;
        const at = diverge(stock, voiceSim(merge(events, ok.concat([k]))));
        if (at < 0) { ok.push(k); continue; }
        if (at > k.s) {
            const cut = { s: k.s, e: at, p: k.p, v: k.v };
            if (diverge(stock, voiceSim(merge(events, ok.concat([cut])))) < 0) ok.push(cut);
        }
    }
    const out = merge(events, ok);
    return { out, kept: ok.length, total: echo.length };
}

function write(events, endDelay) {
    const bytes = [];
    let t = events.length ? events[0].t : 0;
    bytes.push(Math.min(255, t));
    // the first delay is at most 255 in these tunes; check
    if (t > 255) throw new Error('first delay over 255');
    for (let i = 0; i < events.length; i++) {
        const e = events[i];
        let d = i + 1 < events.length ? events[i + 1].t - e.t : endDelay;
        bytes.push(e.st, e.a & 0x7F, e.b & 0x7F);
        while (d > 255) { bytes.push(255, 0xFF, 0xFF, 0xFF); d -= 255; }
        bytes.push(d);
    }
    bytes.push(0, 0xFF, 0xFF, 0);
    return Buffer.from(bytes);
}

function endDelayOf(buf) {
    // delay byte of the last real event (frames between the last event and the end marker)
    let last = 0;
    for (let i = 1; ; i += 4) { if (buf[i] === 0) break; last = buf[i + 3]; }
    return last;
}

module.exports = { HAMMOND, ECHO_DELAY, ECHO_VEL, ECHO_CH, FM_VOICES, ORGAN_PATCH, HELD_FRAMES, HELD_BOOST, louderHeld, parse, addEcho, write, endDelayOf, voiceSim, merge, diverge };

if (require.main === module) {
    fs.mkdirSync(OUT, { recursive: true });
    const patches = Buffer.from(fs.readFileSync(path.join(SND, 'fm_instrument_patches.bin')));
    Buffer.from(HAMMOND, 'hex').copy(patches, ORGAN_PATCH * 32);
    fs.writeFileSync(path.join(OUT, 'fm_instrument_patches.bin'), patches);
    let kept = 0, total = 0, grow = 0;
    for (let id = 0x30; id <= 0x77; id++) {
        const name = `fmtune_id_${id.toString(16).toUpperCase()}_cmdstream.bin`;
        const src = path.join(SND, name);
        const buf = fs.readFileSync(src);
        const r = addEcho(parse(buf));
        const out = write(r.out, endDelayOf(buf));
        fs.writeFileSync(path.join(OUT, name), out);
        kept += r.kept; total += r.total; grow += out.length - buf.length;
    }
    console.log(`organ: Hammond patch 11, echo notes kept ${kept} of ${total}, streams +${grow} bytes`);
}
