#!/usr/bin/env node
// organEcho.js: the organ mod's sound data (mods/organ; npm run build -- --mods organ).
//   - FM patch 11 (the arena organ every in-game tune $30-$77 plays) becomes a Hammond-style patch:
//     algorithm 7 with 16', 8', 5 1/3' and a 2 2/3' percussion operator, light vibrato/tremolo from the
//     game's 6 Hz LFO, and release rate 8 (the cartridge patch's own range) so short notes don't click.
//   - Each organ tune gets a hardware echo: every organ note again 18 frames later at 45% velocity on
//     a free midi channel (6), patch 11. The driver has 5 FM voices: an echo note only starts when a
//     voice is free and is cut (keyed off) when a real note needs its voice, so echoes never steal
//     the tune's own notes. Channel 7 (PCM drums in some tunes) is left alone.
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
