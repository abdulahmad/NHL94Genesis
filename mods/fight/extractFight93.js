#!/usr/bin/env node
// extractFight93.js: the fight mod's fight frames (mods/fight; npm run build -- --mods fight).
//   The 94 cartridge kept the fight frames' numbers (SPFfight 354 to SPFPen-1 376) but not their art: each is one 8 x 8
//   sprite of a blank tile. NHLPA Hockey 93 has them all, in a Sprites.anim of the same format as 94's ($FFFFFFFF, the
//   long offset of the frame table, the tiles from +$A, 8 byte sprite entries: x, y, tile, attributes). This reads them
//   from your own NHLPA 93 cartridge (NHLPA93_ROM, or a 512 KB *93*.bin / .md / .gen in ../NHLPA93Genesis or the repo's
//   root) and writes Extracted/NHL94/Fight93/fight93.asm: a frame table of its own (Fight93Frames, read by the mod's
//   FightFrameTable in addframe2) and the tiles those frames use (Fight93Tiles, placed so that 94's tile numbers from
//   Spritetiles reach them). Rev B numbers its frames one lower from the holding frames on: the offset is found by the
//   wall jump frame both have (SPFPen, first entry at -21, -24, size 8). The same reading as the C port's native/fight93.c.
//   Without the cartridge the file only says FIGHT93 equ 0, and the fighters are drawn with the 94 cartridge's nearest
//   frames (holding, hooking, stumbling, falling, injured), as the port does without it.
// Nothing from the ROM is committed: Extracted/ is not in git.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'Extracted', 'NHL94', 'Fight93');
const SPFfight = 354, SPFPen = 377;                   // (94's numbers: frames94.asm)
const ROM93 = 0x80000;

function candidates() {
    const out = [];
    if (process.env.NHLPA93_ROM) out.push(process.env.NHLPA93_ROM);
    for (const dir of [path.join(ROOT, '..', 'NHLPA93Genesis'), ROOT]) {
        if (!fs.existsSync(dir)) continue;
        // the retail cartridge first, then any other (dev / Rev A builds), each folder in name order
        const fs93 = fs.readdirSync(dir).filter((f) => /93/.test(f) && /\.(bin|md|gen|smd)$/i.test(f)).sort();
        const rank = (f) => (/retail/i.test(f) ? 0 : /dev|rev/i.test(f) ? 2 : 1);
        for (const f of fs93.sort((a, b) => rank(a) - rank(b))) out.push(path.join(dir, f));
    }
    return out;
}

const be16 = (b, i) => (b[i] << 8) | b[i + 1];
const be32 = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;

// -> { anim (Buffer from the marker), table, shift } or null
function find(rom) {
    if (rom.length !== ROM93) return null;
    for (let s = 0x200; s + 12 < rom.length; s += 2) {
        if (be32(rom, s) !== 0xFFFFFFFF) continue;
        const off = be32(rom, s + 4);
        if (off < 0x10000 || off > rom.length - s || rom.length - s - off < 0x600) continue;
        const anim = rom.subarray(s);
        for (let d = -1; d <= 1; d++) {
            const f = frame(anim, off, SPFPen + d);
            if (f && be16(anim, f.at) === 0xFFEB && be16(anim, f.at + 2) === 0xFFE8 && anim[f.at + 7] === 8) return { anim, table: off, shift: d };
        }
    }
    return null;
}

function frame(anim, t, fr) {
    const i = t + fr * 2;
    if (t + 4 > anim.length || i + 4 > anim.length || fr * 2 >= be16(anim, t + 2)) return null;
    const a = t + be16(anim, i), b = t + be16(anim, i + 2);
    if (b < a || b > anim.length || (b - a) % 8) return null;
    return { at: a, n: (b - a) / 8 };
}

function main() {
    fs.mkdirSync(OUT, { recursive: true });
    const file = path.join(OUT, 'fight93.asm');
    let found = null, from = '';
    for (const c of candidates()) {
        try { const r = find(fs.readFileSync(c)); if (r) { found = r; from = c; break; } } catch (e) { /* next */ }
    }
    const L = [';fight93.asm: written by mods/fight/extractFight93.js from your NHLPA Hockey 93 cartridge. Not in git.'];
    if (!found) {
        L.push('FIGHT93\tequ\t0\t\t\t\t;no NHLPA 93 cartridge: the 94 cartridge\'s nearest frames');
        fs.writeFileSync(file, L.join('\r\n') + '\r\n', 'latin1');
        console.log('fight: no NHLPA 93 cartridge (NHLPA93_ROM): fighters drawn with the 94 cartridge\'s nearest frames');
        return;
    }
    const { anim, table, shift } = found;
    // the frames' sprite entries, and the tile runs they use (each copied once, in order)
    const frames = [];
    const runs = new Map();                            // 93 tile -> count (the longest run asked for from it)
    for (let fr = SPFfight; fr < SPFPen; fr++) {
        const f = frame(anim, table, fr + shift);
        const ents = [];
        if (f && f.n <= 8) for (let k = 0; k < f.n; k++) {
            const e = f.at + k * 8;
            const size = anim[e + 7] & 0xF, tiles = ((size >> 2) + 1) * ((size & 3) + 1);
            const tile = be16(anim, e + 4);
            if (0xA + (tile + tiles) * 32 > anim.length) continue;
            runs.set(tile, Math.max(runs.get(tile) || 0, tiles));
            ents.push({ x: be16(anim, e), y: be16(anim, e + 2), tile, attr: be16(anim, e + 6) });
        }
        frames.push(ents);
    }
    // lay the tiles out: a run inside an earlier one shares its tiles (addframe2 shares tiles the same way)
    const sorted = [...runs.entries()].sort((a, b) => a[0] - b[0]);
    const place = new Map();
    const chunks = [];
    let next = 0, curFrom = -1, curEnd = -1, curAt = 0;
    for (const [t, n] of sorted) {
        if (t >= curFrom && t + n <= curEnd) { place.set(t, curAt + (t - curFrom)); continue; }
        if (t < curEnd) {                              // overlaps the run before: extend it
            const add = t + n - curEnd;
            chunks.push(anim.subarray(0xA + curEnd * 32, 0xA + (curEnd + add) * 32));
            place.set(t, curAt + (t - curFrom));
            next += add; curEnd += add; continue;
        }
        chunks.push(anim.subarray(0xA + t * 32, 0xA + (t + n) * 32));
        place.set(t, next);
        curFrom = t; curEnd = t + n; curAt = next; next += n;
    }
    const tiles = Buffer.concat(chunks);
    L.push(`;from ${path.basename(from)} (frame shift ${shift}): ${frames.length} frames, ${next} tiles`);
    L.push('FIGHT93\tequ\t1');
    L.push('Fight93Frames\t\t\t\t\t;the fight frames SPFfight..SPFPen-1 as frames 1..23 (0 empty), 94\'s frame table format');
    const N = frames.length + 1;
    let off = (N + 1) * 2;
    const offs = [off];                                // frame 0: empty
    for (const ents of frames) { offs.push(off); off += ents.length * 8; }
    offs.push(off);
    // (offs: N+1 words = frame 0 .. N-1 starts, then the end)
    const words = [offs[0], ...offs.slice(1)];
    for (let i = 0; i < words.length; i += 12) L.push('\tdc.w\t' + words.slice(i, i + 12).map((w) => '$' + w.toString(16).toUpperCase()).join(','));
    const h = (v) => '$' + (v & 0xFFFF).toString(16).toUpperCase();
    frames.forEach((ents, k) => {
        L.push(`;frame ${SPFfight + k}`);
        for (const e of ents) L.push(`\tdc.w\t${h(e.x)},${h(e.y)},Fight93Tile+${place.get(e.tile)},${h(e.attr)}`);
    });
    L.push('Fight93TilesEnd_table');
    L.push('\tIF ((*-Spritetiles+31)/32)*32-(*-Spritetiles)');
    L.push('\tdcb.b\t((*-Spritetiles+31)/32)*32-(*-Spritetiles),0\t;(94\'s tile numbers count 32 bytes from Spritetiles)');
    L.push('\tENDIF');
    L.push('Fight93Tiles');
    for (let i = 0; i < tiles.length; i += 32) L.push('\tdc.l\t' + [0, 1, 2, 3, 4, 5, 6, 7].map((j) => '$' + tiles.readUInt32BE(i + j * 4).toString(16).toUpperCase().padStart(8, '0')).join(','));
    L.push('Fight93Tile\tequ\t(Fight93Tiles-Spritetiles)/32');
    L.push('\tIF Fight93Tile+' + next + '>$7FFF');
    L.push('\t\tinform\t3,"The fight mod\'s NHLPA 93 tiles are past the reach of 94\'s sprite tile numbers"');
    L.push('\tENDIF');
    fs.writeFileSync(file, L.join('\r\n') + '\r\n', 'latin1');
    console.log(`fight: ${frames.length} NHLPA 93 fight frames, ${next} tiles, from ${path.basename(from)}`);
}
main();
