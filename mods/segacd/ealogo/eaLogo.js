#!/usr/bin/env node
// eaLogo.js: the segacd-ealogo mod's prebuild. Takes the Sega CD's EA SPORTS logo and its "EA SPORTS, it's in the game"
// voice out of the user's own STARTER.BIN and writes them in the cartridge's formats:
//   - The logo: EaLogoSheetA (STARTER.BIN $BC62, 1952 bytes): a palette offset, a frame table offset, the tile word
//     (bit 15 = packed with decompress94's bytecode), the tiles, then the frame table: frame n's sprites run from entry
//     n - 1 to entry n, 8 bytes a sprite (x, y, tile, flags in the top 5 bits and the size in the low byte). The disc's
//     ScreenSetupA (src/segacd/starter/starterscreen94cd.asm) draws frames n down to 1 at (128, 128), from the third on
//     at (128, 136), so a sprite's VDP place is x + 128 - 128 + 128 = x + 128 and y + 128 (+ 8).
//     Written: the 64 colours, the tiles unpacked, and per frame its sprites as VDP sprite table entries (the link is
//     filled in at run time), plus the sprite count with n frames up.
//   - The voice: the PCM bank at STARTER.BIN 50540 up to the first $FF, the Sega CD's RF5C164 sign-magnitude bytes
//     (bit 7 = positive), turned into the cartridge DAC's unsigned bytes ($80 = silence, 0 never: 0 ends a sample),
//     a 0 after it, then a short block of silence the Z80 loops on (z80_dac_next_addr).
// Disc file: SEGACD_DIR, else cdbin/ (STARTER.BIN from your own disc). Writes Extracted/SegaCD/EALogo/ and
// modsrc/cdmods/ealogodata94.asm.
const fs = require('fs');
const path = require('path');
const unpack = require('./unpack.js');
const ROOT = path.join(__dirname, '..', '..', '..');
const MODSRC = path.join(ROOT, 'modsrc');
const DISC = process.env.SEGACD_DIR || path.join(ROOT, 'cdbin');
const OUTDIR = path.join(ROOT, 'Extracted', 'SegaCD', 'EALogo');
const SHEET_AT = 0xBC62, SHEET_LEN = 1952, PCM_AT = 50540, PCM_MAX = 63284;

const file = path.join(DISC, 'STARTER.BIN');
if (!fs.existsSync(file)) { console.error(`segacd-ealogo: STARTER.BIN not in ${DISC} (copy it from your NHL '94 Sega CD disc, or set SEGACD_DIR)`); process.exit(1); }
const b = fs.readFileSync(file);
if (b.length < PCM_AT + PCM_MAX) { console.error('segacd-ealogo: STARTER.BIN is too short (not the NHL \'94 Sega CD file?)'); process.exit(1); }
const d = b.subarray(SHEET_AT, SHEET_AT + SHEET_LEN);
const palAt = d.readUInt32BE(0), tab = d.readUInt32BE(4), tw = d.readUInt16BE(8), ntiles = tw & 0x7FFF;
const tiles = tw & 0x8000 ? unpack(d, 10, ntiles * 32) : Buffer.from(d.subarray(10, 10 + ntiles * 32));
const frames = d.readUInt16BE(tab) / 2 - 1;
if (frames !== 17 || ntiles !== 279) { console.error(`segacd-ealogo: unexpected logo sheet (${frames} frames, ${ntiles} tiles)`); process.exit(1); }

// the voice
const pcm = [];
for (let i = PCM_AT; i < PCM_AT + PCM_MAX && b[i] !== 0xFF; i++) {
    const v = b[i] & 0x7F, u = b[i] & 0x80 ? 0x80 + v : 0x80 - v;
    pcm.push(Math.max(1, u));
}
const voice = Buffer.from([...pcm, 0]);
const silence = Buffer.from([...new Array(255).fill(0x80), 0]);
fs.mkdirSync(OUTDIR, { recursive: true });
fs.writeFileSync(path.join(OUTDIR, 'tiles.bin'), tiles);
fs.writeFileSync(path.join(OUTDIR, 'voice.bin'), voice);
fs.writeFileSync(path.join(OUTDIR, 'silence.bin'), silence);

const hex = (v, n = 4) => '$' + v.toString(16).toUpperCase().padStart(n, '0');
const asm = [
    ';\tmods/segacd/ealogo: the Sega CD\'s EA SPORTS logo and voice (written by eaLogo.js from STARTER.BIN)',
    'CdEaPalette\t\t\t\t\t\t\t;64 colours (EaLogoSheetA\'s)',
];
for (let l = 0; l < 4; l++) {
    const w = []; for (let i = 0; i < 16; i++) w.push(hex(d.readUInt16BE(palAt + 2 * (l * 16 + i)), 3));
    asm.push(`\tdc.w\t${w.join(',')}`);
}
asm.push('CdEaFrames\t\t\t\t\t\t\t;offset of each frame (1-17) from CdEaFrames');
const body = [], counts = [];
let off = frames * 2;
const offs = [];
for (let f = 1; f <= frames; f++) {
    const a = tab + d.readUInt16BE(tab + 2 * (f - 1)), e = tab + d.readUInt16BE(tab + 2 * f), dy = f >= 3 ? 8 : 0;
    const n = (e - a) / 8;
    counts.push(n);
    offs.push(off);
    body.push(`.f${f}\tdc.w\t${n - 1}\t\t\t\t\t;frame ${f}: sprites - 1, then y, size, tile, x`);
    for (let p = a; p < e; p += 8) {
        const x = d.readInt16BE(p) + 128, y = d.readInt16BE(p + 2) + 128 + dy, t = d.readUInt16BE(p + 4), fl = d.readUInt16BE(p + 6);
        body.push(`\tdc.w\t${hex(y)},${hex((fl & 0x0F) << 8)},${hex((fl & 0xF800) | ((t + 16) & 0x7FF))},${hex(x)}`);
    }
    off += 2 + 8 * n;
}
asm.push(`\tdc.w\t${offs.join(',')}`, ...body);
let run = 0;
asm.push('CdEaTotals\t\t\t\t\t\t\t;sprites on screen with 1-17 frames up', `\tdc.w\t${counts.map((c) => (run += c)).join(',')}`);
asm.push(`CdEaTiles\t\t\t\t\t\t\t;${ntiles} tiles, loaded from VRAM tile 16`, '\tincbin\t..\\Extracted\\SegaCD\\EALogo\\tiles.bin');
asm.push('CdEaTilesEnd');
asm.push(`CdEaVoice\t\t\t\t\t\t\t;${pcm.length} bytes at about 23.1 kHz, then 0`, '\tincbin\t..\\Extracted\\SegaCD\\EALogo\\voice.bin');
asm.push('CdEaSilence\t\t\t\t\t\t\t;what the Z80 plays on after the voice', '\tincbin\t..\\Extracted\\SegaCD\\EALogo\\silence.bin', '\teven', '');
fs.mkdirSync(path.join(MODSRC, 'cdmods'), { recursive: true });
fs.writeFileSync(path.join(MODSRC, 'cdmods', 'ealogodata94.asm'), asm.join('\n'), 'latin1');
console.log(`segacd-ealogo: ${ntiles} tiles, ${run} sprites, voice ${pcm.length} bytes`);
