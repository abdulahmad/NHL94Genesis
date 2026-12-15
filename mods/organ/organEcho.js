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
// How much louder each organ note keys on, in steps of the driver's attenuation (0.75 dB), by MIDI note 24-96 (below and
// above: the ends). The Hammond's level matches the cartridge's patch 11 on a level meter, but the cartridge's patch is
// bright (one operator modulating the others) and the Hammond is close to pure tones, so to the ear (A-weighted level of
// a held note on the YM2612, ymfm) the Hammond is quieter, the more the lower the note: 1.5 dB from C6 up, 3 dB at C5,
// 6 dB at C4, 10.5 dB at C3 ($3F's low notes). The steps make up all of that difference (LOUDEST_ATT 0, Abdul's pick
// "full bass" 2026-12-14): below attenuation $0A the Hammond's four carriers clip the YM2612's channel output a little,
// so the lowest loud notes get some grit; $0A instead would keep them clean but about 3.5 dB short at C3.
const LOUDER_STEPS = [21,20,20,19,18,18,17,17,16,15,15,14,14,13,13,12,12,11,11,10,10,9,9,9,8,8,7,7,7,6,6,6,5,5,5,4,4,4,4,3,3,3,3,3,3,3,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,2,1];
const LOUDEST_ATT = 0x00;
const VELTAB = [0x1A, 0x18, 0x16, 0x14, 0x12, 0x10, 0x0E, 0x0C, 0x0A, 0x08, 0x06, 0x04, 0x03, 0x02, 0x01, 0x00];   // sound94.asm SetChannelVolume .veltab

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

// The organ's notes louder by their pitch (LOUDER_STEPS): each key-on of an organ channel gets the velocity whose
// attenuation (SetChannelVolume: velocity * the voice volume $7F / 128 / 8 -> .veltab) is that many steps less, at most
// none, but not past LOUDEST_ATT. Never quieter; key-offs and the other channels as they are.
function attOf(v) { return VELTAB[((v * 0x7F) >> 7) >> 3]; }
function louder(events) {
    const organCh = new Set();
    for (const e of events) if ((e.st & 0xF0) === 0xC0 && e.a === ORGAN_PATCH) organCh.add(e.st & 15);
    return events.map((e) => {
        if (!organCh.has(e.st & 15) || !isOn(e)) return e;
        const want = Math.max(LOUDEST_ATT, attOf(e.b) - LOUDER_STEPS[Math.min(96, Math.max(24, e.a)) - 24]);
        let i = 0;
        while (VELTAB[i] > want) i++;
        const v = Math.min(127, i * 8 + 4);
        return v > e.b ? { ...e, b: v } : e;
    });
}

function addEcho(events) {
    events = louder(events);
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

module.exports = { HAMMOND, ECHO_DELAY, ECHO_VEL, ECHO_CH, FM_VOICES, ORGAN_PATCH, LOUDER_STEPS, LOUDEST_ATT, louder, parse, addEcho, write, endDelayOf, voiceSim, merge, diverge };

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
